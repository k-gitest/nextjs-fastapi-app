"""
共通デコレーター

FastAPI側ではWebhook処理を担当し、DB操作は行わない。
そのため、サービス層の業務例外と予期せぬ例外の分類、
Webhook呼び出しの構造化ログ出力に責務を限定する。

設計方針:
- service_error_handler: サービス層の業務例外(Warning)と予期せぬ例外(Critical)を分類
- log_webhook_call: Webhook呼び出しの開始・終了・失敗を固定イベント名で構造化ログ出力
- structlogを使用する
- 例外のスタックトレースは、1つの例外につき1回だけログに出す。
  想定外の例外は error_handlers が出力するため、デコレーターでは出力しない
"""
import asyncio
import functools
from fastapi import Request
from starlette.exceptions import HTTPException

import structlog

from .error_reporting import ErrorMonitor
from .exceptions import BaseAppError

logger = structlog.get_logger(__name__)

# error_handlers の専用ハンドラーが処理し、スタックトレースを出力しない例外
_NOT_TRACED_BY_HANDLERS = (BaseAppError, HTTPException)


def service_error_handler(func):
    """
    Service層のエラーハンドリングデコレーター

    - 独自例外はログ出力して再送出
    - 予期しないエラーはSentryに送信して再送出

    使用例:
        class MailService:
            @staticmethod
            @service_error_handler
            def send_welcome_email(email: str, first_name: str):
                ...
    """
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
    	# サービス名を取得
        if args and hasattr(args[0], "__class__") and not isinstance(args[0], (str, dict, list)):
            class_name = args[0].__class__.__name__
        else:
            class_name = "ServiceFunction"

        operation = func.__name__

        try:
            return func(*args, **kwargs)

        except BaseAppError as exc:
            # 独自例外はログ出力して再送出
            # NOTE: internal_info は外部ライブラリの例外メッセージ(str(e))等を含みうるため、
            # 生値はログに出力しない（ログ・Sentryの Breadcrumbs に載るため）。
            # internal_info は例外オブジェクトに保持するのみで、ここでは有無だけを記録する。
            if hasattr(exc, "internal_info") and exc.internal_info:
                logger.warning(
                    "service_error",
                    service="api",
                    component=class_name,
                    operation=operation,
                    has_internal_info=True,
                )
            raise

        except Exception as e:
        	# 予期しないエラーはSentryに送信して再送出
            # スタックトレースは error_handlers が出力するため、ここでは出力しない
            logger.error(
                "service_unexpected_error",
                service="api",
                component=class_name,
                operation=operation,
                exception_type=e.__class__.__name__,
            )
            # Sentry連携(ErrorMonitor)のために例外オブジェクト e は必要なので維持
            ErrorMonitor.log_error(
                exception=e,
                context={
                    "operation": operation,
                    "error_type": "unexpected",
                },
                tags={
                    "component": class_name,
                    "error_category": "unexpected",
                    "severity": "critical",
                },
                fingerprint=None,
            )
            raise

    return wrapper


def _log_webhook_failure(exc: Exception, webhook_name: str, client_host: str) -> None:
    """webhook_failed を出力する。except 節の中から呼ぶ。"""
    log = (
        logger.exception
        if isinstance(exc, _NOT_TRACED_BY_HANDLERS)
        else logger.error
    )
    log(
        "webhook_failed",
        webhook=webhook_name,
        client_host=client_host,
        exception_type=exc.__class__.__name__,
    )


def log_webhook_call(webhook_name: str):
    """
    Webhook呼び出しのロギングデコレーター

    async def / def の両方に対応。
    FastAPIは def エンドポイントをスレッドプールで実行するため、
    async wrapper を被せると def と認識されなくなる。
    そのため asyncio.iscoroutinefunction() で分岐する。
    """
    def decorator(func):
        if asyncio.iscoroutinefunction(func):
            @functools.wraps(func)
            async def async_wrapper(*args, **kwargs):
                request = kwargs.get("request") or next(
                    (a for a in args if isinstance(a, Request)), None
                )
                client_host = (
                    request.client.host if request and request.client else "unknown"
                )
                logger.info(
                    "webhook_started",
                    webhook=webhook_name,
                    client_host=client_host,
                )
                try:
                    response = await func(*args, **kwargs)
                    logger.info("webhook_completed", webhook=webhook_name)
                    return response
                except Exception as e:
                    # 1. ハンドラー側で出力されない例外だけ、ここでスタックトレースを残す
                    _log_webhook_failure(e, webhook_name, client_host)
                    ErrorMonitor.log_error(
                        exception=e,
                        context={"webhook": webhook_name, "remote_addr": client_host},
                        tags={
                            "component": "webhook",
                            "error_category": "external",
                            "severity": "high",
                            "webhook_name": webhook_name,
                        },
                        fingerprint=["WebhookHandler", webhook_name, "webhook"],
                    )
                    raise
            return async_wrapper

        else:
            @functools.wraps(func)
            def sync_wrapper(*args, **kwargs):
                request = kwargs.get("request") or next(
                    (a for a in args if isinstance(a, Request)), None
                )
                client_host = (
                    request.client.host if request and request.client else "unknown"
                )
                logger.info(
                    "webhook_started",
                    webhook=webhook_name,
                    client_host=client_host,
                )
                try:
                    response = func(*args, **kwargs)
                    logger.info("webhook_completed", webhook=webhook_name)
                    return response
                except Exception as e:
                    # 1. 同上
                    _log_webhook_failure(e, webhook_name, client_host)
                    ErrorMonitor.log_error(
                        exception=e,
                        context={"webhook": webhook_name, "remote_addr": client_host},
                        tags={
                            "component": "webhook",
                            "error_category": "external",
                            "severity": "high",
                            "webhook_name": webhook_name,
                        },
                        fingerprint=["WebhookHandler", webhook_name, "webhook"],
                    )
                    raise
            return sync_wrapper

    return decorator