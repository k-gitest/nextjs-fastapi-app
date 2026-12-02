import structlog
import sentry_sdk
import resend

from api.config import settings
from api.exceptions import EmailDeliveryError
from api.error_decorators import service_error_handler
from api.infrastructure.idempotency import (
    has_processed_event,
    mark_event_processed,
)
from api.infrastructure.mail_client import send_email

logger = structlog.get_logger(__name__)


class MailService:
    """
    メール送信サービス

    Resend APIを使ってメールを送信する。
    routerからリクエスト内で同期的に呼ばれる（BackgroundTasksは使わない）。
    送信に失敗した場合は EmailDeliveryError(503) を送出し、QStashの再試行に任せる。
    """

    @staticmethod
    @service_error_handler
    def send_welcome_email(
        idempotency_key: str,
        email: str,
        first_name: str,
        correlation_id: str | None = None,
    ) -> None:
        """
        ウェルカムメールを送信する

        冪等性:
          - processed_events に記録済みの idempotency_key は送信しない
          - Resend へ idempotency_key を冪等性キーとして渡す（保持期間24時間）
          - 送信成功後に processed_events へマーカーを記録する
          - exactly-once は保証しない（24時間超の再試行では Resend 側の重複排除が効かない）

        Args:
            idempotency_key: 重複排除キー（Outbox の idempotency_key）
            email:           送信先メールアドレス
            first_name:      ユーザーの名前
            correlation_id:  分散トレース用ID

        Raises:
            EmailDeliveryError: Resend APIエラー時（HTTP 503、QStashが再試行する）
        """
        log = logger.bind(
            component="mail-service",
            idempotency_key=idempotency_key,
            email_domain=email.split("@")[-1],
        )
        if correlation_id:
            log = log.bind(correlation_id=correlation_id)

        handler_name = "send_welcome_email"

        # 冪等性チェック（メール送信は副作用が大きいため最優先）
        if has_processed_event(idempotency_key, handler_name):
            return

        # correlation_idはcardinalityが高いためSentry Contextsへ格納する（tagsは使わない）
        if correlation_id:
            sentry_sdk.set_context("correlation", {"correlation_id": correlation_id})

        params: resend.Emails.SendParams = {
            "from": settings.RESEND_FROM_EMAIL,
            "to": [email],
            "subject": "ようこそ！",
            "html": f"""
                <h1>ようこそ、{first_name}さん！</h1>
                <p>アカウントの登録が完了しました。</p>
                <p>
                    <a href="{settings.FRONTEND_URL}/dashboard">
                        ダッシュボードへ
                    </a>
                </p>
            """,
        }

        try:
            send_email(
                params=params,
                idempotency_key=idempotency_key,
            )
        except Exception as e:
            log.exception("welcome_email_failed")
            raise EmailDeliveryError(
                internal_details=str(e),
            ) from e

        # 送信成功を先に記録する（マーカー記録に失敗しても、送信済みであることを追跡できる）
        log.info("welcome_email_sent")

        try:
            mark_event_processed(idempotency_key, handler_name)
        except Exception:
            # 送信済みだがマーカー未記録。例外はそのまま再送出し、5xxでQStashに再試行させる。
            # 再試行時は同じ idempotency_key を Resend に渡すため、24時間以内は重複送信されない。
            log.exception("welcome_email_marker_failed")
            raise