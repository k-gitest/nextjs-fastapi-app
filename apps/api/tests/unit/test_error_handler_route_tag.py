"""
error_handlers.py の route タグのユニットテスト

通常のリクエストと BackgroundTask の両方で、
ルートのテンプレートが Sentry タグに入ることを検証する。
"""
from unittest.mock import patch

from fastapi import BackgroundTasks, FastAPI, Request
from fastapi.testclient import TestClient

from api.error_handlers import _route_label, register_exception_handlers
from api.exceptions import VectorError


def _build_app() -> FastAPI:
    app = FastAPI()
    register_exception_handlers(app)

    @app.get("/items/{item_id}")
    def raise_vector_error(item_id: str):
        raise VectorError(internal_details="boom")

    @app.get("/unexpected/{item_id}")
    def raise_unexpected(item_id: str):
        raise RuntimeError("boom")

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


def _tags_from_calls(mock_log_error) -> list[dict]:
    return [
        call.kwargs["tags"]
        for call in mock_log_error.call_args_list
    ]


class TestRouteTag:
    def test_BaseAppErrorはルートのテンプレートをrouteタグに入れる(self):
        client = TestClient(
            _build_app(),
            raise_server_exceptions=False,
        )

        with patch(
            "api.error_handlers.ErrorMonitor.log_error"
        ) as mock_log_error:
            response = client.get("/items/abc123")

        assert response.status_code == 503

        tags = _tags_from_calls(mock_log_error)
        assert tags[0]["route"] == "/items/{item_id}"
        assert tags[0]["error_type"] == "vector_error"

    def test_未ハンドリング例外もルートのテンプレートをrouteタグに入れる(self):
        client = TestClient(
            _build_app(),
            raise_server_exceptions=False,
        )

        with patch(
            "api.error_handlers.ErrorMonitor.log_error"
        ) as mock_log_error:
            response = client.get("/unexpected/abc123")

        assert response.status_code == 500

        tags = _tags_from_calls(mock_log_error)
        assert tags[0]["route"] == "/unexpected/{item_id}"
        assert tags[0]["unhandled"] == "true"

    def test_BackgroundTask内の例外にもrouteタグが付く(self):
        with (
            TestClient(
                _build_app(),
                raise_server_exceptions=False,
            ) as client,
            patch(
                "api.error_handlers.ErrorMonitor.log_error"
            ) as mock_log_error,
        ):
            response = client.post("/background/abc123")

        assert response.status_code == 202

        tags = _tags_from_calls(mock_log_error)

        unhandled_tags = [
            tag
            for tag in tags
            if tag.get("unhandled") == "true"
        ]

        assert unhandled_tags, (
            "BackgroundTask の例外が unhandled イベントとして記録されていない"
        )
        assert unhandled_tags[0]["route"] == "/background/{item_id}"
        assert not [
            tag
            for tag in tags
            if tag.get("error_type")
        ]

    def test_route情報がない場合は実際のpathにフォールバックする(self):
        request = Request(
            {
                "type": "http",
                "method": "GET",
                "path": "/fallback/abc123",
                "headers": [],
            }
        )

        assert _route_label(request) == "/fallback/abc123"
