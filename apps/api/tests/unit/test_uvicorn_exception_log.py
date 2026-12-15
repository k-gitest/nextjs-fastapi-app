"""アプリ側で記録済みの例外だけ、Uvicorn の重複出力を抑制することを確認する。"""

import logging

import pytest
from fastapi import BackgroundTasks, FastAPI
from fastapi.testclient import TestClient

import api.main  # noqa: F401  # 起動時と同じくフィルターを登録する
from api.error_handlers import register_exception_handlers
from api.error_reporting import ErrorMonitor
from api.infrastructure.logging import UvicornLoggedExceptionFilter


def _fail() -> None:
    raise ValueError("boom")


def _raised_from(path: str) -> BaseException:
    """ハンドラーを通ったあと、サーバー（Uvicorn）まで届く例外を返す。"""
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/sync")
    def sync() -> None:
        _fail()

    @app.get("/background")
    def background(tasks: BackgroundTasks) -> None:
        tasks.add_task(_fail)

    with pytest.raises(Exception) as info:
        TestClient(app).get(path)
    return info.value


def _passes(exc: BaseException) -> bool:
    record = logging.LogRecord(
        "uvicorn.error",
        logging.ERROR,
        __file__,
        1,
        "Exception in ASGI application\n",
        None,
        (type(exc), exc, exc.__traceback__),
    )
    return UvicornLoggedExceptionFilter().filter(record)


class TestUvicornLoggedExceptionFilter:
    def test_filter_is_registered(self):
        filters = logging.getLogger("uvicorn.error").filters

        assert any(isinstance(f, UvicornLoggedExceptionFilter) for f in filters)

    @pytest.mark.parametrize("path", ["/sync", "/background"])
    def test_drops_exception_logged_by_handler(self, path):
        assert _passes(_raised_from(path)) is False

    def test_keeps_failure_of_handler_itself(self, monkeypatch):
        def fail_to_report(**kwargs):
            raise RuntimeError("report failed")

        monkeypatch.setattr(ErrorMonitor, "log_error", fail_to_report)

        exc = _raised_from("/sync")

        assert str(exc) == "report failed"
        assert _passes(exc) is True

    def test_keeps_record_without_exception(self):
        record = logging.LogRecord(
            "uvicorn.error", logging.INFO, __file__, 1, "Started", None, None
        )

        assert UvicornLoggedExceptionFilter().filter(record) is True