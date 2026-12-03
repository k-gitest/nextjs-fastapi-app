"""
Todo Webhook処理サービス

設計方針:
- Webhookの受付・検証・冪等性チェックを担当する
- FastAPIはDBを持たないため、Todo/Userの状態はNext.jsのRoute Handlerから
  payloadとして受け取る
- TodoEmbeddingService / TodoVectorService は純粋な機能提供に徹し、
  DBの状態（重複チェック）を知らない（単一責任の原則）
- BackgroundTasks から呼ばれるため同期関数として実装
- BackgroundTaskではcontextvarsが引き継がれないため、
  logger.bind() で必要なコンテキストを明示的に渡す
"""
import structlog
import sentry_sdk

from api.error_decorators import service_error_handler
from api.infrastructure.idempotency import is_new_event
from api.schemas.webhook import VectorIndexingPayload, VectorOperation
from api.services.todo_vector_service import TodoVectorService

logger = structlog.get_logger(__name__)


class TodoWebhookService:
    """
    Todo Webhook処理サービス

    QStashから呼ばれるWebhook処理をカプセル化
    """

    @staticmethod
    @service_error_handler
    def handle_vector_indexing(
        idempotency_key: str,
        payload: VectorIndexingPayload,
        correlation_id: str | None = None,
    ) -> None:
        """
        Todoのベクトルインデックス処理

        Args:
            idempotency_key: 重複排除キー
            payload:         ベクトル操作に必要なデータ

        Returns:
            dict: 処理結果

        Raises:
            ResourceNotFoundError: upsert時に必要な情報が不足している場合
            VectorError: ベクトル処理エラー
        """
        # BackgroundTask は contextvars が引き継がれないため明示的にbind
        log = logger.bind(
            component="todo-webhook",
            idempotency_key=idempotency_key,
            todo_id=payload.todo_id,
            operation=payload.operation,
        )
        if correlation_id:
            log = log.bind(correlation_id=correlation_id)

        # 冪等性チェック。マーカーは業務処理より先に記録される。
        if not is_new_event(idempotency_key, "vector_indexing"):
            return

        # correlation_idはcardinalityが高いためSentry Contextsへ格納する（tagsは使わない）
        if correlation_id:
            sentry_sdk.set_context("correlation", {"correlation_id": correlation_id})

        # マーカー記録後の失敗は再送で回復しないため、対象をログに残す。
        # 例外メッセージやpayloadの内容はログに出さない。
        try:
            vector_service = TodoVectorService()

            if payload.operation == VectorOperation.delete:
                vector_service.delete_todo(todo_id=payload.todo_id)
                log.info("vector_deleted")

            elif payload.operation == VectorOperation.upsert:
                if (
                    payload.todo_title is None
                    or payload.user_id is None
                    or payload.priority is None
                    or payload.progress is None
                ):
                    raise ValueError(
                        "upsert requires todo_title, user_id, priority, progress"
                    )

                vector_service.add_todo(
                    todo_id=payload.todo_id,
                    todo_title=payload.todo_title,
                    priority=payload.priority,
                    progress=payload.progress,
                    user_id=payload.user_id,
                    created_at=payload.created_at or "",
                )
                log.info("vector_upserted")

        except Exception as exc:
            log.error(
                "vector_indexing_failed",
                exception_type=exc.__class__.__name__,
            )
            raise

    @staticmethod
    @service_error_handler
    def handle_bulk_vector_indexing(
        idempotency_key: str,
        user_id: str,
        todos: list[dict],
    ) -> None:
        """
        ユーザーの全Todoを一括インデックス

        Args:
            user_id: ユーザーID
            todos: Todoのリスト（Next.jsがpayloadに含めて送信）
                各要素: {todo_id, todo_title, priority, progress, created_at}

        Returns:
            dict: 処理結果
        """
        # BackgroundTask は contextvars が引き継がれないため明示的にbind
        log = logger.bind(
            component="todo-webhook",
            idempotency_key=idempotency_key,
            user_id=user_id,
            todo_count=len(todos),
        )

        if not is_new_event(idempotency_key, "bulk_vector_indexing"):
            return

        vector_service = TodoVectorService()
        vector_service.add_todos_batch(todos=todos)

        log.info("bulk_vector_indexing_completed")
