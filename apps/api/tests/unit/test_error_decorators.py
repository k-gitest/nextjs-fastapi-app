"""service_error_handler の service_error ログに関する回帰テスト。

internal_info の生値（外部例外の str(e) 等）が、構造化ログ経由で
ログ・Sentry の Breadcrumbs に出力された問題の再発を防ぐ。
ログには has_internal_info: bool のみを記録する。
"""

import logging
import re

import pytest
import structlog

from api.config import settings
from api.error_decorators import service_error_handler
from api.exceptions import BaseAppError, VectorError
from api.infrastructure.logging import configure_structlog

SECRET = "postgresql://user:secret-password@host/db"


@pytest.fixture
def captured_logging(monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture):
    """configure_structlog() 適用後のログを caplog で捕捉する。

    出力形式（JSON / Console）には依存せず、ログに internal_info の
    生値が含まれないことを検証するために使う。
    """
    monkeypatch.setattr(settings, "ENVIRONMENT", "staging")
    structlog.reset_defaults()
    structlog.contextvars.clear_contextvars()
    configure_structlog()
    caplog.set_level(logging.INFO)
    yield caplog
    structlog.reset_defaults()
    structlog.contextvars.clear_contextvars()


def _decorator_records(caplog: pytest.LogCaptureFixture) -> list[logging.LogRecord]:
    return [r for r in caplog.records if r.name == "api.error_decorators"]


def _strip_ansi(text: str) -> str:
    return re.sub(r"\x1b\[[0-9;]*m", "", text)


class TestServiceErrorLogDoesNotLeakInternalInfo:
    def test_has_internal_info_is_logged_without_raw_value(self, captured_logging):
        @service_error_handler
        def op() -> None:
            raise BaseAppError(message="x", internal_info=SECRET)

        with pytest.raises(BaseAppError):
            op()

        records = _decorator_records(captured_logging)
        assert records, "service_error ログが捕捉できていない"
        output = _strip_ansi(records[-1].getMessage())

        assert "service_error" in output
        assert "has_internal_info=True" in output
        # NOTE: " internal_info=" の検査は Console 形式の key=value を前提とする。
        # 形式に依存しない主検査は SECRET / "secret-password" の不在確認。
        assert " internal_info=" not in output
        assert SECRET not in output
        assert "secret-password" not in output

    def test_subclass_internal_details_is_not_logged(self, captured_logging):
        @service_error_handler
        def op() -> None:
            raise VectorError(internal_details=SECRET)

        with pytest.raises(VectorError):
            op()

        records = _decorator_records(captured_logging)
        assert records, "service_error ログが捕捉できていない"
        output = _strip_ansi(records[-1].getMessage())

        assert "service_error" in output
        assert "has_internal_info=True" in output
        # NOTE: 形式依存の検査。理由は上のテストを参照。
        assert " internal_info=" not in output
        assert SECRET not in output
        assert "secret-password" not in output

    def test_no_log_when_internal_info_is_empty(self, captured_logging):
        @service_error_handler
        def op() -> None:
            raise BaseAppError(message="x", internal_info=None)

        with pytest.raises(BaseAppError):
            op()

        assert not _decorator_records(captured_logging)

    def test_original_exception_is_reraised(self, captured_logging):
        @service_error_handler
        def op() -> None:
            raise BaseAppError(message="x", internal_info=SECRET)

        with pytest.raises(BaseAppError) as exc_info:
            op()

        # 例外オブジェクト自体は internal_info を保持している
        assert exc_info.value.internal_info == SECRET