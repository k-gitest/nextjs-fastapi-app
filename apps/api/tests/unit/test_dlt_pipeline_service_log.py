"""dlt 失敗時のログが、スタックトレースを重複させないことを確認する。"""

from unittest.mock import MagicMock, patch

import pytest

from api.error_reporting import ErrorMonitor
from api.exceptions import AnalyticsError
from api.services import dlt_pipeline_service
from api.services.dlt_pipeline_service import DltPipelineService


@pytest.fixture
def logger(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(dlt_pipeline_service, "logger", mock)
    return mock.bind.return_value


@pytest.fixture
def report(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(ErrorMonitor, "log_error", mock)
    return mock


@pytest.fixture
def run_failure():
    error = RuntimeError("dlt boom")
    with patch("api.services.dlt_pipeline_service.settings") as settings, patch(
        "api.services.dlt_pipeline_service.RedisClient"
    ) as redis_cls, patch("api.services.dlt_pipeline_service.sql_database"), patch(
        "api.services.dlt_pipeline_service.dlt"
    ) as dlt:
        settings.PIPELINE_DATABASE_URL = "postgresql://user:pass@host/db"
        settings.DLT_LOCK_KEY = "dlt_pipeline:lock"
        settings.DLT_LOCK_TIMEOUT = 600
        redis_cls.return_value.acquire_lock.return_value = "lock-id"
        dlt.pipeline.return_value.run.side_effect = error
        yield error


class TestDltPipelineFailureLog:
    def test_failure_is_logged_without_traceback(self, logger, report, run_failure):
        with pytest.raises(AnalyticsError):
            DltPipelineService.execute_postgres_to_motherduck()

        logger.exception.assert_not_called()
        logger.error.assert_called_once_with(
            "dlt_pipeline_failed", exception_type="RuntimeError"
        )

    def test_cause_is_kept_for_the_webhook_log(self, logger, report, run_failure):
        with pytest.raises(AnalyticsError) as exc_info:
            DltPipelineService.execute_postgres_to_motherduck()

        assert exc_info.value.__cause__ is run_failure

    def test_error_monitor_still_receives_the_original_exception(
        self, logger, report, run_failure
    ):
        with pytest.raises(AnalyticsError):
            DltPipelineService.execute_postgres_to_motherduck()

        report.assert_called_once()
        assert report.call_args.kwargs["exception"] is run_failure
        assert report.call_args.kwargs["tags"]["event_type"] == "dlt_pipeline_failed"