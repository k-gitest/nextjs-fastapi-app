"""BaseAppError ハンドラーのログが、1回だけ・生の internal_info なしで出ることを確認する。"""

from unittest.mock import Mock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import error_handlers
from api.error_reporting import ErrorMonitor
from api.exceptions import (
    BaseAppError,
    DatabaseError,
    InvalidTokenError,
    ResourceNotFoundError,
)

SECRET = "secret-internal-detail"


@pytest.fixture
def logger(monkeypatch):
    mock = Mock()
    monkeypatch.setattr(error_handlers, "logger", mock)
    return mock


@pytest.fixture
def report(monkeypatch):
    mock = Mock()
    monkeypatch.setattr(ErrorMonitor, "log_error", mock)
    return mock


def _get(exc: BaseAppError):
    app = FastAPI()
    error_handlers.register_exception_handlers(app)

    @app.get("/boom")
    def boom() -> None:
        raise exc

    return TestClient(app).get("/boom")


class TestAppErrorHandlerLog:
    def test_5xx_logs_application_error_once_at_error_level(self, logger, report):
        response = _get(DatabaseError(internal_details=SECRET))

        assert response.status_code == 500
        assert logger.error.call_count == 1
        assert logger.error.call_args.args == ("application_error",)
        logger.warning.assert_not_called()
        report.assert_called_once()
        assert report.call_args.kwargs["context"]["has_internal_info"] is True

    def test_4xx_with_internal_info_logs_warning_once_and_not_error(self, logger, report):
        response = _get(InvalidTokenError(SECRET))

        assert response.status_code == 401
        assert logger.warning.call_count == 1
        assert logger.warning.call_args.args == ("application_error",)
        logger.error.assert_not_called()
        report.assert_not_called()

    def test_4xx_without_internal_info_logs_warning_once(self, logger, report):
        response = _get(ResourceNotFoundError("Todo"))

        assert response.status_code == 404
        assert logger.warning.call_count == 1
        logger.error.assert_not_called()
        report.assert_not_called()

    def test_internal_info_is_never_logged_or_returned(self, logger, report):
        response = _get(DatabaseError(internal_details=SECRET))

        assert SECRET not in response.text
        assert SECRET not in repr(logger.mock_calls)
        assert SECRET not in repr(report.call_args)