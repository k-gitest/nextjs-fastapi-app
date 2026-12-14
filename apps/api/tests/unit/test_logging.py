"""configure_structlog() の例外ログ出力に関する回帰テスト。

dict_tracebacks（show_locals=True がデフォルト）が原因で、スタックフレームの
ローカル変数（Authorization ヘッダー等）がログに出力された問題の再発を防ぐ。
"""

import json
import logging
import re
import sys

import pytest
import structlog

from api.config import settings
from api.infrastructure.logging import configure_structlog
from api.infrastructure.logging import AppLogFormatter

SECRET = "Bearer test-secret-token-do-not-log"

# ソース行に値そのものが現れないよう、実行時に組み立てる
RUNTIME_TOKEN = "-".join(["rt", "zz91", "value"])
ANSI = re.compile(r"\x1b\[[0-9;]*m")


@pytest.fixture
def json_logging(monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture):
    """本番・staging と同じ JSON 分岐で structlog を設定する。"""
    monkeypatch.setattr(settings, "ENVIRONMENT", "staging")
    structlog.reset_defaults()
    structlog.contextvars.clear_contextvars()
    configure_structlog()
    caplog.set_level(logging.INFO)
    yield caplog
    structlog.reset_defaults()
    structlog.contextvars.clear_contextvars()


@pytest.fixture
def console_logging(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
):
    """開発環境と同じ ConsoleRenderer 分岐で structlog を設定する。"""
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    structlog.reset_defaults()
    structlog.contextvars.clear_contextvars()
    configure_structlog()
    caplog.set_level(logging.INFO)
    yield caplog
    structlog.reset_defaults()
    structlog.contextvars.clear_contextvars()


def _raise_with_secret_local() -> None:
    # ローカル変数に秘密文字列を持った状態で例外を発生させる
    headers = {"Authorization": SECRET}  # noqa: F841
    token = SECRET  # noqa: F841
    raise ValueError("boom")


def _log_exception_output(caplog: pytest.LogCaptureFixture) -> str:
    logger = structlog.get_logger("test_logging")
    try:
        _raise_with_secret_local()
    except ValueError:
        logger.exception("unhandled_exception", route="/test")

    records = [r for r in caplog.records if r.name == "test_logging"]
    assert records, "ログが捕捉できていない（設定または捕捉方法を確認）"
    return records[-1].getMessage()


def _plain(output: str) -> str:
    """色コード、枠線、折り返しを取り除く。"""
    return "".join(line.strip("│ ") for line in ANSI.sub("", output).splitlines())


def _raise_with_runtime_token():
    # 秘密情報をローカル変数に持った状態で例外を発生させる（未使用は意図どおり）
    headers = {"Authorization": f"Bearer {RUNTIME_TOKEN}"}  # noqa: F841
    raise ValueError("boom")


def _record_with_exception(logger_name: str) -> logging.LogRecord:
    try:
        raise ValueError("boom")
    except ValueError:
        exc_info = sys.exc_info()
    return logging.LogRecord(
        logger_name, logging.ERROR, __file__, 1, "message", None, exc_info
    )


class TestExceptionLogDoesNotLeakLocals:
    def test_locals_and_secret_are_not_in_output(self, json_logging):
        output = _log_exception_output(json_logging)

        assert SECRET not in output
        assert "test-secret-token" not in output
        assert '"locals"' not in output

    def test_stack_trace_is_preserved(self, json_logging):
        output = _log_exception_output(json_logging)
        payload = json.loads(output)

        exceptions = payload["exception"]
        assert exceptions[0]["exc_type"] == "ValueError"
        assert exceptions[0]["exc_value"] == "boom"

        frames = exceptions[0]["frames"]
        assert any(f["name"] == "_raise_with_secret_local" for f in frames)
        assert all("filename" in f and "lineno" in f for f in frames)

    def test_existing_log_fields_are_kept(self, json_logging):
        output = _log_exception_output(json_logging)
        payload = json.loads(output)

        assert payload["event"] == "unhandled_exception"
        assert payload["route"] == "/test"
        assert payload["level"] == "error"
        assert payload["logger"] == "test_logging"
        assert "timestamp" in payload


class TestConsoleExceptionDoesNotLeakLocals:
    def test_local_values_are_not_in_output(self, console_logging):
        try:
            _raise_with_runtime_token()
        except ValueError:
            structlog.get_logger("test").exception("failed")
        output = _plain(console_logging.text)

        assert RUNTIME_TOKEN not in output
        assert "Bearer rt-" not in output
        assert "ValueError" in output
        assert "boom" in output
        # Rich は任意の位置で折り返すため、位置の確認は空白をすべて除いて行う
        compact = re.sub(r"\s+", "", output)
        assert re.search(r"test_logging\.py:\d+in_raise_with_runtime_token", compact)


class TestAppLogFormatter:
    @pytest.mark.parametrize("cached", [False, True])
    def test_app_logger_has_no_traceback_and_record_is_unchanged(self, cached):
        record = _record_with_exception("api.error_handlers")
        assert record.exc_info is not None
        if cached:  # 先に別のハンドラーが整形して exc_text が入っている場合
            record.exc_text = logging.Formatter().formatException(record.exc_info)
        exc_info, exc_text = record.exc_info, record.exc_text

        output = AppLogFormatter(logging.BASIC_FORMAT).format(record)

        assert output == "ERROR:api.error_handlers:message"
        assert record.exc_info is exc_info
        assert record.exc_text == exc_text

    def test_other_logger_keeps_traceback(self):
        record = _record_with_exception("other.lib")

        output = AppLogFormatter(logging.BASIC_FORMAT).format(record)

        assert "Traceback (most recent call last)" in output
        assert "ValueError: boom" in output