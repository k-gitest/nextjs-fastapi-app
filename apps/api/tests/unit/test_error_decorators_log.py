"""デコレーターのログが、ハンドラー側とスタックトレースを重複させないことを確認する。"""

import asyncio
from unittest.mock import Mock

import pytest
from fastapi import HTTPException

from api import error_decorators
from api.error_reporting import ErrorMonitor
from api.exceptions import BaseAppError


class _AppError(BaseAppError):
    def __init__(self) -> None:
        Exception.__init__(self, "app error")


@pytest.fixture
def logger(monkeypatch):
    mock = Mock()
    monkeypatch.setattr(error_decorators, "logger", mock)
    return mock


@pytest.fixture
def report(monkeypatch):
    mock = Mock()
    monkeypatch.setattr(ErrorMonitor, "log_error", mock)
    return mock


def _call_webhook(exc: Exception, is_async: bool) -> None:
    decorate = error_decorators.log_webhook_call("sample")

    if is_async:

        async def async_endpoint():
            raise exc

        asyncio.run(decorate(async_endpoint)())
    else:

        def endpoint():
            raise exc

        _ = decorate(endpoint)()


class TestServiceErrorHandlerLog:
    def test_unexpected_error_is_logged_without_traceback(self, logger, report):
        error = ValueError("boom")

        @error_decorators.service_error_handler
        def handle() -> None:
            raise error

        with pytest.raises(ValueError):
            handle()

        logger.exception.assert_not_called()
        logger.error.assert_called_once_with(
            "service_unexpected_error",
            service="api",
            component="ServiceFunction",
            operation="handle",
            exception_type="ValueError",
        )
        assert report.call_args.kwargs["exception"] is error


@pytest.mark.parametrize("is_async", [False, True])
class TestWebhookLog:
    def test_unexpected_error_is_logged_without_traceback(
        self, logger, report, is_async
    ):
        with pytest.raises(ValueError):
            _call_webhook(ValueError("boom"), is_async)

        logger.exception.assert_not_called()
        logger.error.assert_called_once_with(
            "webhook_failed",
            webhook="sample",
            client_host="unknown",
            exception_type="ValueError",
        )
        report.assert_called_once()

    @pytest.mark.parametrize(
        "error", [_AppError(), HTTPException(status_code=400)], ids=["app", "http"]
    )
    def test_keeps_traceback_when_handler_does_not_log_it(
        self, logger, report, is_async, error
    ):
        with pytest.raises(type(error)):
            _call_webhook(error, is_async)

        logger.exception.assert_called_once()
        logger.error.assert_not_called()
        report.assert_called_once()