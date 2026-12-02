"""
冪等性チェック基盤

設計方針:
- INSERT ... ON CONFLICT DO NOTHING を使ったアトミック操作
- SELECT → INSERT の2ステップは競合状態が発生するため使わない
- BackgroundTasks で非同期実行される場合も同じリクエストが2件来ると
  INSERT がほぼ同時になるが、UNIQUE制約により片方だけ処理される
- 保持期間は QStash の最大リトライ期間の 3 倍（デフォルト30日）で十分

BackgroundTasks は同期コンテキストで実行されるため、
ここでは psycopg の同期接続（psycopg.connect）を使う。
"""
import structlog
from datetime import datetime, timezone
 
import psycopg
 
from api.config import settings
 
logger = structlog.get_logger(__name__)

def is_new_event(idempotency_key: str, handler_name: str) -> bool:
    """
    idempotency_key を processed_events テーブルに INSERT し、
    初回（新規）かどうかを返す。
 
    Args:
        idempotency_key: イベントの一意キー（outbox_events.idempotency_key）
        handler_name:    どの Webhook ハンドラが処理したか（デバッグ用）
 
    Returns:
        True:  初回処理（INSERT 成功）
        False: 重複（既に処理済み）
 
    Notes:
        ON CONFLICT DO NOTHING により、同時リクエストでも
        UNIQUE 制約レベルでアトミックに排他できる。
    """
    with psycopg.connect(settings.DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO processed_events (idempotency_key, handler_name, processed_at)
                VALUES (%s, %s, %s)
                ON CONFLICT (handler_name, idempotency_key) DO NOTHING
                RETURNING id
                """,
                (idempotency_key, handler_name, datetime.now(timezone.utc)),
            )
            inserted = cur.fetchone() is not None
        conn.commit()
 
    if not inserted:
        logger.info(
            "duplicate_event_skipped",
            idempotency_key=idempotency_key,
            handler=handler_name,
        )
 
    return inserted

def has_processed_event(idempotency_key: str, handler_name: str) -> bool:
    with psycopg.connect(settings.DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT 1
                FROM processed_events
                WHERE handler_name = %s
                  AND idempotency_key = %s
                LIMIT 1
                """,
                (handler_name, idempotency_key),
            )
            return cur.fetchone() is not None


def mark_event_processed(idempotency_key: str, handler_name: str) -> None:
    with psycopg.connect(settings.DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO processed_events (
                    idempotency_key,
                    handler_name,
                    processed_at
                )
                VALUES (%s, %s, %s)
                ON CONFLICT (handler_name, idempotency_key) DO NOTHING
                """,
                (idempotency_key, handler_name, datetime.now(timezone.utc)),
            )
        conn.commit()