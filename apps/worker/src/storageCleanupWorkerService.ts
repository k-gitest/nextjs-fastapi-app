import { PrismaClient, Prisma, type StorageCleanupTask } from "@repo/db";
import { B2_REQUEST_TIMEOUT_MS, deleteB2Object } from "./lib/b2";
import { logger } from "./utils/logger";
import { STORAGE_CLEANUP_MAX_RETRIES } from "./config";
import * as Sentry from "@sentry/node";

const CLAIM_BATCH_SIZE = 10;
// lockedAtがこの時間より古いタスクは、処理が止まったとみなして再claimする。
// claimした分は直列に処理するため、全件がB2のタイムアウトまで待っても
// 超えない時間に、DB更新などの余裕を加える。
const LOCK_TIMEOUT_MARGIN_MS = 30_000;
const LOCK_TIMEOUT_MS =
  CLAIM_BATCH_SIZE * B2_REQUEST_TIMEOUT_MS + LOCK_TIMEOUT_MARGIN_MS;
// 指数バックオフ + ジッター（Outboxの考え方を踏襲するが、
// StorageCleanupは単純な外部I/O再試行のため独自の定数を持つ）
const BASE_DELAY_MS = 5_000; // 初回リトライ: 5秒
const MAX_DELAY_MS = 10 * 60 * 1000; // 上限: 10分

type ClaimedStorageCleanupTask = StorageCleanupTask & {
  previousStatus: StorageCleanupTask["status"];
};

/**
 * claim時のlockedAtを所有権トークンとして状態を更新する。
 * 再claimまたは再登録後なら条件に一致せず、古いWorkerは状態を変更できない。
 */
async function updateClaimedTask(
  prisma: PrismaClient,
  task: StorageCleanupTask,
  data: Prisma.StorageCleanupTaskUpdateManyMutationInput,
  operation: "resolve" | "retry" | "fail",
): Promise<boolean> {
  if (!task.lockedAt) {
    logger.warn("storage_cleanup_state_update_skipped", {
      storage_cleanup_task_id: task.id,
      reason: task.reason,
      operation,
      cause: "missing_lock_token",
    });
    return false;
  }

  const result = await prisma.storageCleanupTask.updateMany({
    where: {
      id: task.id,
      status: "processing",
      lockedAt: task.lockedAt,
    },
    data,
  });

  if (result.count === 0) {
    logger.warn("storage_cleanup_state_update_skipped", {
      storage_cleanup_task_id: task.id,
      reason: task.reason,
      operation,
      cause: "ownership_lost",
    });
    return false;
  }

  return true;
}

/**
 * StorageCleanupTaskの原子的claim。
 *
 * 既存Outbox Worker（worker.ts pollOnce相当）と同じ
 * `UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED) RETURNING ...`
 * パターンを踏襲する。findFirst/findMany + updateMany のような非原子的な
 * claimでは複数Workerインスタンス間の二重処理を防げないため、$queryRawで
 * 実装する（プロジェクト全体では$queryRaw回避が原則だが、Outbox Workerでも
 * 並行制御が必要な箇所でのみ例外的に採用されている前例に倣う）。
 *
 * Worker（定期実行）専用。apps/web/scripts/storageCleanup.tsの--runは
 * このclaimロジックを使わない独立した実装のため、Worker稼働中は
 * 通常使用しない運用ルールとする（詳細はstorageCleanup.tsのコメント参照）。
 *
 * claimの対象は次の2つ。
 *   - 実行時刻（nextRetryAt）を過ぎたpending
 *   - lockedAtがLOCK_TIMEOUT_MSより古いprocessing（停止などで残ったもの）。
 *     nextRetryAtは条件にしない。lockedAtがNULLの行は対象外。
 * B2のDeleteObjectは存在しないキーでも成功するため、再実行できる。
 * 再claimではretryCountを増やさない（B2削除の失敗とは数えない）。
 *
 * UPDATEのRETURNINGは更新後の値しか返さないため、行ロックを取るCTEで
 * 更新前のstatus（previousStatus）も取得する。
 */
export async function claimStorageCleanupTasks(
  prisma: PrismaClient,
): Promise<ClaimedStorageCleanupTask[]> {
  return prisma.$queryRaw<ClaimedStorageCleanupTask[]>`
    WITH target AS (
      SELECT id, status AS "previousStatus"
      FROM "StorageCleanupTask"
      WHERE (
          status = 'pending'
          AND "nextRetryAt" <= NOW()
          AND (
            "lockedAt" IS NULL
            OR "lockedAt" < NOW() - ${LOCK_TIMEOUT_MS} * INTERVAL '1 millisecond'
          )
        )
        OR (
          status = 'processing'
          AND "lockedAt" < NOW() - ${LOCK_TIMEOUT_MS} * INTERVAL '1 millisecond'
        )
      ORDER BY "createdAt" ASC
      LIMIT ${CLAIM_BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "StorageCleanupTask" AS task
    SET status = 'processing',
        "lockedAt" = NOW()
    FROM target
    WHERE task.id = target.id
    RETURNING
      task.id,
      task."storageKey",
      task.reason,
      task.status,
      task."retryCount",
      task."nextRetryAt",
      task."lockedAt",
      task."lastError",
      task."createdAt",
      task."lastAttemptAt",
      task."resolvedAt",
      target."previousStatus"
  `;
}

/**
 * claimしたタスク1件分の処理（B2削除リトライ）。
 *
 * 失敗時のリトライ方針（Outboxより簡略化）:
 *   指数バックオフでnextRetryAtを更新する点はOutboxと同様だが、
 *   PermanentError/TransientErrorの区分・DLQ相当の仕組みは導入しない
 *   （B2 DeleteObjectは単純な外部I/Oであり、エラー種別による分岐の必要性が低いため）。
 *   retryCountがSTORAGE_CLEANUP_MAX_RETRIESに達したらfailedへ遷移し、Sentryで通知する
 *   （failed = 自動リトライ上限に達し、Workerの自動処理対象から外れた状態。
 *    以降は手動調査・手動再実行の対象になる）。
 *
 * B2を削除する前に、同じstorageKeyを参照するImageがないことを確認する。
 *   - Imageがある: 削除せずにresolvedにし、警告ログを出す。
 *   - 確認に失敗: 削除せずに例外を投げる（retryCountを増やさず、processingのまま残す。
 *     ロック期限を過ぎると再claimされる）。
 * 確認からB2削除までの間に作成されるImageは防げない。
 *
 * B2削除に成功した後のDB更新の失敗は、削除の失敗とは扱わない
 * （retryCountを増やさず、processingのまま残して例外を投げる。
 *  ロック期限を過ぎると再claimされる）。
 */
export async function processStorageCleanupTask(
  prisma: PrismaClient,
  task: StorageCleanupTask,
): Promise<void> {
  // B2削除のtryの外で確認する（確認の失敗を、削除の失敗として数えないため）
  const image = await prisma.image.findUnique({
    where: { storageKey: task.storageKey },
    select: { id: true },
  });
  if (image) {
    const updated = await updateClaimedTask(
      prisma,
      task,
      {
        status: "resolved",
        resolvedAt: new Date(),
        lastAttemptAt: new Date(),
        lockedAt: null,
      },
      "resolve",
    );
    if (!updated) return;

    logger.warn("storage_cleanup_skipped_image_exists", {
      storage_cleanup_task_id: task.id,
      reason: task.reason,
      image_id: image.id,
    });
    return;
  }

  try {
    await deleteB2Object(task.storageKey);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const nextRetryCount = task.retryCount + 1;
    const exceededMaxRetries = nextRetryCount >= STORAGE_CLEANUP_MAX_RETRIES;

    if (exceededMaxRetries) {
      const updated = await updateClaimedTask(
        prisma,
        task,
        {
          status: "failed",
          retryCount: { increment: 1 },
          lastError: errorMessage,
          lastAttemptAt: new Date(),
          lockedAt: null,
        },
        "fail",
      );
      if (!updated) return;

      logger.error("storage_cleanup_failed_max_retries", {
        storage_cleanup_task_id: task.id,
        reason: task.reason,
        retry_count: nextRetryCount,
        error: errorMessage,
      });

      Sentry.withScope((scope) => {
        scope.setTag("component", "storage-cleanup-worker");
        scope.setTag("storage_cleanup_reason", task.reason);
        scope.setLevel("error");
        scope.setContext("storage_cleanup_task", {
          id: task.id,
          b2_object_path: task.storageKey,
          retry_count: nextRetryCount,
        });
        Sentry.captureMessage(
          `[Error] StorageCleanupTask exceeded max retries: ${task.id}`,
        );
      });
    } else {
      const baseDelay = Math.min(
        Math.pow(2, task.retryCount) * BASE_DELAY_MS,
        MAX_DELAY_MS,
      );
      const jitter = Math.random() * 1000;
      const nextRetryAt = new Date(Date.now() + baseDelay + jitter);

      const updated = await updateClaimedTask(
        prisma,
        task,
        {
          status: "pending",
          retryCount: { increment: 1 },
          lastError: errorMessage,
          lastAttemptAt: new Date(),
          nextRetryAt,
          lockedAt: null,
        },
        "retry",
      );
      if (!updated) return;

      logger.warn("storage_cleanup_retry_scheduled", {
        storage_cleanup_task_id: task.id,
        reason: task.reason,
        retry_count: nextRetryCount,
        next_retry_at: nextRetryAt.toISOString(),
        error: errorMessage,
      });
    }
    return;
  }

  try {
    const updated = await updateClaimedTask(
      prisma,
      task,
      {
        status: "resolved",
        resolvedAt: new Date(),
        lastAttemptAt: new Date(),
        lockedAt: null,
      },
      "resolve",
    );
    if (!updated) return;
  } catch (error) {
    logger.error("storage_cleanup_resolve_update_failed", {
      storage_cleanup_task_id: task.id,
      reason: task.reason,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }

  logger.info("storage_cleanup_resolved", {
    storage_cleanup_task_id: task.id,
    reason: task.reason,
  });
}

/**
 * 1回分のclaimと処理。
 *
 * 1件で例外が起きても、claim済みの残りは処理を続ける。最後にまとめて投げ、
 * 呼び出し元（storageCleanupWorker.ts）のCron Monitorに失敗として記録させる。
 */
export async function runStorageCleanupOnce(prisma: PrismaClient): Promise<void> {
  const tasks = await claimStorageCleanupTasks(prisma);

  if (tasks.length === 0) {
    logger.info("storage_cleanup_no_pending_tasks");
    return;
  }

  // 処理の途中で再び停止しても記録が残るように、処理を始める前にまとめて出す
  for (const task of tasks) {
    if (task.previousStatus === "processing") {
      logger.warn("storage_cleanup_stale_processing_reclaimed", {
        storage_cleanup_task_id: task.id,
        reason: task.reason,
        retry_count: task.retryCount,
      });
    }
  }

  const failures: string[] = [];

  for (const task of tasks) {
    try {
      await processStorageCleanupTask(prisma, task);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      failures.push(`${task.id}: ${errorMessage}`);
      logger.error("storage_cleanup_task_processing_error", {
        storage_cleanup_task_id: task.id,
        reason: task.reason,
        error: errorMessage,
      });
    }
  }

  if (failures.length > 0) {
    throw new Error(
      `StorageCleanupTask processing failed (${failures.length}/${tasks.length}): ${failures.join("; ")}`,
    );
  }
}