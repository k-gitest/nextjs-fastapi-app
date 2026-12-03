"""
FastAPI統一エラーハンドラー
フロントエンド errorHandler と連携

FastAPIで発生するHTTPExceptionなどを捕捉し、
フロントエンドのApiErrorが扱える共通レスポンス形式に変換する。
main.py の app に register_exception_handlers(app) で登録する。

フロントエンドへのレスポンス形式:
{
    "error": "エラーコード",       # ApiError での判定用
    "detail": "エラーメッセージ",   # ApiError.serverMessage
    "data": {...}                   # ApiError.data（オプション）
}
"""
import structlog

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .exceptions import BaseAppError
from .error_reporting import ErrorMonitor

logger = structlog.get_logger(__name__)


def _route_label(request: Request) -> str:
    """
    Sentryのタグ用にルートを返す。

    実際のパスではなく、ルートのテンプレートを優先する。
    テンプレートが取得できない場合は、実際のパスにフォールバックする。
    """
    route = request.scope.get("route")
    template = getattr(route, "path", None)

    if isinstance(template, str) and template:
        return template

    path = request.scope.get("path")
    return path if isinstance(path, str) and path else "unknown"


def register_exception_handlers(app: FastAPI) -> None:
    """
    FastAPIアプリケーションに例外ハンドラーを登録する

    main.py で呼び出す:
        from api.error_handlers import register_exception_handlers
        register_exception_handlers(app)
    """

    @app.exception_handler(BaseAppError)
    async def app_error_handler(request: Request, exc: BaseAppError) -> JSONResponse:
        """
        独自例外（BaseAppError系）の統一ハンドラー
        internal_info はログ・Sentryのみ、フロントエンドには返さない
        """
        # 4xxはwarning、5xxはerror
        log_method = logger.error if exc.status_code >= 500 else logger.warning
        log_method(
            "application_error",
            error_code=exc.code,
            status_code=exc.status_code,
        )
        
        # internal_info をログに出力
        if hasattr(exc, "internal_info") and exc.internal_info:
            logger.error(
                "application_error",
                error_code=exc.code,
                status_code=exc.status_code,
            )

        # 500系はSentryに送信
        if exc.status_code >= 500:
            ErrorMonitor.log_error(
                exception=exc,
                context={
                    "route": request.scope.get("path", "unknown"),
                    "method": request.method,
                    "error_code": exc.code,
                    "has_internal_info": bool(exc.internal_info),
                    **(exc.safe_context or {}),
                },
                tags={
                    "component": "api",
                    "error_category": "application",
                    "severity": "high",
                    "error_type": exc.code,
                    "route": _route_label(request),
                },
            )

        response_data: dict = {
            "error": exc.code,
            "detail": exc.message,
        }
        if exc.data:
            response_data["data"] = exc.data  # internal_info は含まない

        return JSONResponse(
            status_code=exc.status_code,
            content=response_data,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        """
        Pydanticバリデーションエラーの統一ハンドラー
        DRFのフィールドエラー形式に合わせる
        """
        errors = exc.errors()
        affected_fields = [
            ".".join(str(x) for x in e["loc"][1:])
            for e in errors[:5]
        ]
        logger.warning(
            "validation_error",
            error_count=len(errors),
            fields=affected_fields,
        )

        # 最初のエラーメッセージを取得
        first_error = errors[0] if errors else {}
        # field = ".".join(str(loc) for loc in first_error.get("loc", [])[1:])  # bodyを除く
        message = first_error.get("msg", "入力内容に誤りがあります")

        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={
                "error": "validation_error",
                "detail": message,
                "data": {
                    "fields": {
                        ".".join(str(loc) for loc in e["loc"][1:]): e["msg"]
                        for e in errors
                    }
                },
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        """
        未ハンドリング例外（500）の統一ハンドラー
        必ずSentryに送信する
        """
        logger.exception(
            "unhandled_exception",
            route=request.scope.get("path", "unknown"),
            method=request.method,
            exception_type=exc.__class__.__name__,
        )

        ErrorMonitor.log_error(
            exception=exc,
            context={
                "path": request.scope.get("path", "unknown"),
                "method": request.method,
            },
            tags={
                "component": "api",
                "error_category": "unexpected",
                "severity": "critical",
                "unhandled": "true",
                "route": _route_label(request),
            },
            fingerprint=None,
        )

        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "internal_server_error",
                "detail": "サーバー内部で予期しないエラーが発生しました。",
            },
        )
