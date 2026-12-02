"""
routers/webhooks.py の統合テスト
"""
from unittest.mock import patch


def make_welcome_email_envelope(email: str = "test@example.com", first_name: str = "テスト") -> dict:
    """WelcomeEmailEnvelope 形式のリクエストボディを生成するヘルパー"""
    return {
        "id": "evt-test-1",
        "type": "user.registered",
        "version": 1,
        "aggregate_id": "user:clx1234",
        "idempotency_key": "user.registered:clx1234",
        "data": {
            "email": email,
            "first_name": first_name,
        },
    }


class TestWelcomeEmailWebhook:
    def test_正常なリクエストは200を返す(self, client, mock_qstash_receiver, mock_send_email):
        response = client.post(
            "/webhooks/send-welcome-email",
            json=make_welcome_email_envelope(),
            headers={"upstash-signature": "valid-signature"},
        )
        assert response.status_code == 200
        assert response.json()["status"] == "success"

    def test_署名なしは401を返す(self, client):
        response = client.post(
            "/webhooks/send-welcome-email",
            json=make_welcome_email_envelope(),
            # upstash-signature ヘッダーなし
        )
        assert response.status_code == 401

    def test_署名が無効な場合は401を返す(self, client):
        with patch("api.infrastructure.security.receiver") as mock_receiver:
            mock_receiver.verify.side_effect = Exception("Invalid signature")
            response = client.post(
                "/webhooks/send-welcome-email",
                json=make_welcome_email_envelope(),
                headers={"upstash-signature": "invalid-signature"},
            )
        assert response.status_code == 401

    def test_emailが不正な場合は422を返す(self, client, mock_qstash_receiver):
        payload = make_welcome_email_envelope(email="not-an-email")
        response = client.post(
            "/webhooks/send-welcome-email",
            json=payload,
            headers={"upstash-signature": "valid-signature"},
        )
        assert response.status_code == 422
        data = response.json()
        assert data["error"] == "validation_error"

    def test_emailが欠けている場合は422を返す(self, client, mock_qstash_receiver):
        payload = make_welcome_email_envelope()
        del payload["data"]["email"]
        response = client.post(
            "/webhooks/send-welcome-email",
            json=payload,
            headers={"upstash-signature": "valid-signature"},
        )
        assert response.status_code == 422

    def test_first_nameが欠けている場合は422を返す(self, client, mock_qstash_receiver):
        payload = make_welcome_email_envelope()
        del payload["data"]["first_name"]
        response = client.post(
            "/webhooks/send-welcome-email",
            json=payload,
            headers={"upstash-signature": "valid-signature"},
        )
        assert response.status_code == 422

    def test_メール送信失敗時は503を返しマーカーを登録しない(
        self,
        client,
        mock_qstash_receiver,
        mock_send_email,
    ):
        with (
            patch(
                "api.services.mail_service.has_processed_event",
                return_value=False,
            ),
            patch(
                "api.services.mail_service.mark_event_processed",
            ) as mock_mark_event_processed,
        ):
            mock_send_email.side_effect = Exception("Resend API error")

            response = client.post(
                "/webhooks/send-welcome-email",
                json=make_welcome_email_envelope(),
                headers={"upstash-signature": "valid-signature"},
            )

        assert response.status_code == 503
        mock_mark_event_processed.assert_not_called()