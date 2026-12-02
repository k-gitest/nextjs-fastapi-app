import resend
from api.config import settings

# Resend APIキーを設定
# このモジュールをimportした時点で設定される
resend.api_key = settings.RESEND_API_KEY


def send_email(
    params: resend.Emails.SendParams,
    idempotency_key: str,
) -> resend.Emails.SendResponse:
    """
    Resend でメールを送信する。

    idempotency_key は Resend の Idempotency-Key ヘッダとして送られる。
    同じキーと同じ内容のリクエストは、24時間以内なら再送されない。
    """
    options: resend.Emails.SendOptions = {
        "idempotency_key": idempotency_key,
    }

    return resend.Emails.send(params, options)