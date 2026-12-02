
"""
services/mail_service.py のユニットテスト
"""
import pytest
from unittest.mock import patch

from api.services.mail_service import MailService
from api.exceptions import EmailDeliveryError


@pytest.fixture
def mock_send_email():
    with patch("api.services.mail_service.send_email") as mock:
        yield mock


@pytest.fixture
def mock_has_processed_event():
    with patch(
        "api.services.mail_service.has_processed_event",
        return_value=False,
    ) as mock:
        yield mock


@pytest.fixture
def mock_mark_event_processed():
    with patch(
        "api.services.mail_service.mark_event_processed",
    ) as mock:
        yield mock


class TestMailServiceSendWelcomeEmail:
    def test_メール送信成功(
        self,
        mock_send_email,
        mock_has_processed_event,
        mock_mark_event_processed,
    ):
        MailService.send_welcome_email(
            idempotency_key="idem-mail-1",
            email="test@example.com",
            first_name="テスト",
        )

        mock_send_email.assert_called_once()
        mock_mark_event_processed.assert_called_once_with(
            "idem-mail-1",
            "send_welcome_email",
        )

        params = mock_send_email.call_args.kwargs["params"]
        assert params["to"] == ["test@example.com"]
        assert "テスト" in params["html"]

    def test_送信先メールアドレスが正しい(
        self,
        mock_send_email,
        mock_has_processed_event,
        mock_mark_event_processed,
    ):
        MailService.send_welcome_email(
            idempotency_key="idem-mail-2",
            email="user@example.com",
            first_name="ユーザー",
        )

        params = mock_send_email.call_args.kwargs["params"]
        assert "user@example.com" in params["to"]

    def test_first_nameがhtmlに含まれる(
        self,
        mock_send_email,
        mock_has_processed_event,
        mock_mark_event_processed,
    ):
        MailService.send_welcome_email(
            idempotency_key="idem-mail-3",
            email="test@example.com",
            first_name="山田太郎",
        )

        params = mock_send_email.call_args.kwargs["params"]
        assert "山田太郎" in params["html"]

    def test_ResendにOutboxの冪等キーを渡す(
        self,
        mock_send_email,
        mock_has_processed_event,
        mock_mark_event_processed,
    ):
        MailService.send_welcome_email(
            idempotency_key="idem-mail-4",
            email="test@example.com",
            first_name="テスト",
        )

        assert (
            mock_send_email.call_args.kwargs["idempotency_key"]
            == "idem-mail-4"
        )

    def test_Resend失敗時はEmailDeliveryErrorを送出しマーカー登録しない(
        self,
        mock_send_email,
        mock_mark_event_processed,
    ):
        mock_send_email.side_effect = Exception("Resend API Error")

        with pytest.raises(EmailDeliveryError) as exc_info:
            MailService.send_welcome_email(
                idempotency_key="idem-mail-5",
                email="test@example.com",
                first_name="テスト",
            )

        assert exc_info.value.code == "email_delivery_error"
        assert exc_info.value.status_code == 503
        assert exc_info.value.internal_info is not None
        assert "Resend API Error" in exc_info.value.internal_info

        mock_mark_event_processed.assert_not_called()

    def test_EmailDeliveryErrorのinternal_infoはメッセージに含まれない(
        self,
        mock_send_email,
        mock_mark_event_processed,
    ):
        mock_send_email.side_effect = Exception(
            "DB connection string: postgresql://..."
        )

        with pytest.raises(EmailDeliveryError) as exc_info:
            MailService.send_welcome_email(
                idempotency_key="idem-mail-6",
                email="test@example.com",
                first_name="テスト",
            )

        assert "postgresql://" not in exc_info.value.message
        assert exc_info.value.internal_info is not None
        assert "postgresql://" in exc_info.value.internal_info

        mock_mark_event_processed.assert_not_called()

    def test_処理済みイベントはメール送信とマーカー登録をスキップする(
        self,
        mock_send_email,
        mock_mark_event_processed,
    ):
        with patch(
            "api.services.mail_service.has_processed_event",
            return_value=True,
        ) as mock_has_processed_event:
            MailService.send_welcome_email(
                idempotency_key="idem-dup-1",
                email="test@example.com",
                first_name="テスト",
            )

        mock_has_processed_event.assert_called_once_with(
            "idem-dup-1",
            "send_welcome_email",
        )
        mock_send_email.assert_not_called()
        mock_mark_event_processed.assert_not_called()

    def test_メール送信後にマーカー登録する(
        self,
        mock_send_email,
        mock_has_processed_event,
        mock_mark_event_processed,
    ):
        events = []

        mock_send_email.side_effect = lambda **kwargs: events.append(
            "send_email"
        )
        mock_mark_event_processed.side_effect = lambda *args: events.append(
            "mark_event_processed"
        )

        MailService.send_welcome_email(
            idempotency_key="idem-order-1",
            email="test@example.com",
            first_name="テスト",
        )

        assert events == [
            "send_email",
            "mark_event_processed",
        ]

    def test_送信成功後にマーカー記録が失敗した場合は例外を送出する(
        self,
        mock_send_email,
        mock_has_processed_event,
        mock_mark_event_processed,
    ):
        mock_mark_event_processed.side_effect = RuntimeError("db down")

        # service_error_handler が別の例外型に変換する場合は、ここを実際の型に合わせる
        with pytest.raises(RuntimeError, match="db down"):
            MailService.send_welcome_email(
                idempotency_key="idem-mark-fail-1",
                email="test@example.com",
                first_name="テスト",
            )

        mock_send_email.assert_called_once()
        mock_mark_event_processed.assert_called_once_with(
            "idem-mark-fail-1",
            "send_welcome_email",
        )