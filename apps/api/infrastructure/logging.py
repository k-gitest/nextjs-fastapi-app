"""
structlog 設定

設計方針:
- 自アプリログのみ構造化する（uvicorn access logはaccess_log_middlewareが別途JSON出力するため対象外）
- 本番環境: JSON 形式
- 開発環境: コンソール形式
- contextvars で request スコープのコンテキストを自動伝播
- stdlib.LoggerFactory で Sentry / pytest caplog と統合可能にする
"""
import copy
import logging

import structlog

from api.config import settings

_LOGGED_MARKER = "_app_logged"


def mark_exception_logged(exc: BaseException) -> None:
    """アプリ側のログに記録した例外に印を付ける。"""
    setattr(exc, _LOGGED_MARKER, True)


class UvicornLoggedExceptionFilter(logging.Filter):
    """
    アプリ側で記録済みの例外を、Uvicorn が再び出力しないようにする Filter。

    印のない例外（例外ハンドラー自体の失敗など）は、そのまま出力する。
    """

    def filter(self, record: logging.LogRecord) -> bool:
        exc = record.exc_info[1] if record.exc_info else None
        return not getattr(exc, _LOGGED_MARKER, False)


_uvicorn_logged_exception_filter = UvicornLoggedExceptionFilter()


class AppLogFormatter(logging.Formatter):
    """
    自アプリ（api.*）のログに、標準形式の Traceback を追記しない Formatter。

    例外は structlog が整形してメッセージに含めるため、そのままでは同じ例外が二重に出力される。
    元の LogRecord は Sentry や caplog も参照するので、コピー側だけを変更する。
    """

    def format(self, record: logging.LogRecord) -> str:
        if record.name.startswith("api."):
            record = copy.copy(record)
            record.exc_info = None
            record.exc_text = None
        return super().format(record)


def configure_structlog() -> None:
    """アプリ起動時に一度だけ呼ぶ。Sentry 初期化より前に呼ぶこと。"""

    shared_processors: list[structlog.types.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
    ]

    is_development = settings.ENVIRONMENT == "development"

    if is_development:
        processors: list[structlog.types.Processor] = [
            *shared_processors,
            structlog.dev.ConsoleRenderer(
                exception_formatter=structlog.dev.RichTracebackFormatter(
                    show_locals=False
                )
            ),
        ]
    else:
        processors = [
            *shared_processors,
            structlog.processors.ExceptionRenderer(
                structlog.tracebacks.ExceptionDictTransformer(show_locals=False)
            ),
            structlog.processors.JSONRenderer(),
        ]

    structlog.configure(
        processors=processors,
        wrapper_class=structlog.stdlib.BoundLogger,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # 自アプリログの基本設定のみ。uvicorn access log は access_log_middleware で JSON 出力
    handler = logging.StreamHandler()
    handler.setFormatter(AppLogFormatter(logging.BASIC_FORMAT))
    logging.basicConfig(level=logging.INFO, handlers=[handler])

    # uvicorn.access のデフォルト出力（プレーンテキスト）を無効化する。
    # access log は AccessLogMiddleware が structlog 経由で JSON 出力するため不要。
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)

    # アプリ側で記録済みの例外は、uvicorn の "Exception in ASGI application" に出さない。
    logging.getLogger("uvicorn.error").addFilter(_uvicorn_logged_exception_filter)