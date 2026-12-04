"""
BackgroundTask 内の例外の流れのユニットテスト

Vector の Sentry Alert Rule は、BackgroundTask の失敗が
unhandled_exception_handler（logger: api.error_handlers）に到達し、
RuntimeError として記録されることを前提にしている。
Starlette / FastAPI の更新でこの挙動が変わると通知が止まるため、ここで検知する。
"""
from unittest.mock import patch

from fastapi import BackgroundTasks, FastAPI
from fastapi.testclient import TestClient

from api.error_handlers import register_exception_handlers
from api.exceptions import VectorError


def _build_app() -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)

    def _fail_in_background() -> None:
        raise VectorError(internal_details="boom")

    @app.post("/background/{item_id}", status_code=202)
    def raise_in_background(
        item_id: str,
        background_tasks: BackgroundTasks,
    ):
        background_tasks.add_task(_fail_in_background)
        return {"status": "accepted"}

    return app


class TestBackgroundTaskErrorFlow:
    def test_BackgroundTask内の例外はunhandled_exception_handlerに到達する(self):
        with (
            TestClient(
                _build_app(),
                raise_server_exceptions=False,
            ) as client,
            patch("api.error_handlers.logger") as mock_logger,
            patch(
                "api.error_handlers.ErrorMonitor.log_error"
            ) as mock_log_error,
        ):
            response = client.post("/background/abc123")

        assert response.status_code == 202

        unhandled_logs = [
            call
            for call in mock_logger.exception.call_args_list
            if call.args and call.args[0] == "unhandled_exception"
        ]
        assert unhandled_logs, (
            "BackgroundTask の例外が unhandled_exception として記録されていない"
        )
        assert unhandled_logs[0].kwargs["exception_type"] == "RuntimeError"

        # BackgroundTask の失敗では error_type 付きのイベントは送られない
        log_error_calls = mock_log_error.call_args_list
        assert log_error_calls
        assert not [
            call
            for call in log_error_calls
            if call.kwargs["tags"].get("error_type")
        ]