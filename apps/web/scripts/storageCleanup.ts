/**
 * StorageCleanupTaskの手動回収スクリプト。
 *
 * 対象はimage_create_failed（B2 PUT成功後にImage DB作成が失敗し、B2オブジェクトが孤立するケース）
 * 
 * Worker統合前からの暫定運用スクリプト。実行場所をapps/webとしているのは、
 * B2クライアント（lib/b2.ts）がweb専用実装であるため。
 *
 * --dry-run: pendingとprocessingのタスクを一覧表示するだけ。B2への破壊的操作は一切行わない。
 *            processingは、lockedAtと経過時間も表示する。
 * --run    : pendingタスクを取得し、実際にdeleteB2Objectを再試行する。
 *            同じstorageKeyを参照するImageがあるタスクは、削除せずにresolvedにする。
 *            Imageの確認に失敗したタスクは、削除せず、変更しない。
 *
 * --runの取得条件は status="pending" のみ（nextRetryAtはWorker側のバックオフ制御用の
 * フィールドであり、この手動スクリプトでは条件に使わない）。
 * 残ったprocessingは、--runではなくWorkerがロック期限の経過後に回収する。
 *
 * 実行方法:
 *   npx tsx apps/web/scripts/storageCleanup.ts --dry-run
 *   npx tsx apps/web/scripts/storageCleanup.ts --run
 * 
 * 【運用ルール】
 * apps/workerにStorageCleanupTaskの自動回収Worker
 * （storageCleanupWorker.ts / storageCleanupWorkerService.ts）が実装されており、
 * Workerが自動回収の正規経路である。
 *
 * このスクリプトの --run は、原子的claim（FOR UPDATE SKIP LOCKED）を使用しない
 * 単純なfindMany+updateのため、Worker稼働中に実行すると同一タスクの二重処理が
 * 発生しうる（B2 DeleteObject自体は冪等だが、DB状態更新が競合する可能性がある）。
 *
 * 通常運用では --run を使用しない。緊急時に手動回収が必要な場合は、
 * 必ずWorkerを停止した状態（Renderサービスの一時停止、またはローカルWorkerプロセスの
 * 停止）で実行すること。
 *
 * --dry-run は確認用途のため、Worker稼働中でも引き続き使用可能。
 */
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@repo/db";
import { deleteB2Object } from "../src/lib/b2";

const projectDir = path.resolve(__dirname, "..");
loadEnvConfig(projectDir);

const prisma = new PrismaClient();

const DEFAULT_BATCH_SIZE = 100;

const maskDatabaseUrl = (url: string): string => {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.username}:***@${parsed.host}${parsed.pathname}`;
  } catch {
    return "***(parse failed)***";
  }
};

const printEnvironmentInfo = (): void => {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const b2Bucket = process.env.B2_BUCKET ?? "";

  console.log("========================================");
  console.log(`DATABASE_URL : ${databaseUrl ? maskDatabaseUrl(databaseUrl) : "(未設定)"}`);
  console.log(`B2_BUCKET    : ${b2Bucket || "(未設定)"}`);
  console.log("========================================");
};

const formatLockedAt = (lockedAt: Date | null): string => {
  if (!lockedAt) return "(none)";
  const elapsedSeconds = Math.floor((Date.now() - lockedAt.getTime()) / 1000);
  return `${lockedAt.toISOString()} (${elapsedSeconds}秒経過)`;
};

const formatTask = (task: {
  id: string;
  storageKey: string;
  reason: string;
  status: string;
  retryCount: number;
  lastError: string | null;
  createdAt: Date;
  lastAttemptAt: Date | null;
  lockedAt: Date | null;
}): string => {
  return [
    `id           : ${task.id}`,
    `storageKey   : ${task.storageKey}`,
    `reason       : ${task.reason}`,
    `status       : ${task.status}`,
    `retryCount   : ${task.retryCount}`,
    `lastError    : ${task.lastError ?? "(none)"}`,
    `createdAt    : ${task.createdAt.toISOString()}`,
    `lastAttemptAt: ${task.lastAttemptAt?.toISOString() ?? "(none)"}`,
    `lockedAt     : ${formatLockedAt(task.lockedAt)}`,
  ].join("\n");
};

async function runDryRun(): Promise<void> {
  console.log("Storage Cleanup Dry Run");
  printEnvironmentInfo();

  const tasks = await prisma.storageCleanupTask.findMany({
    where: { status: { in: ["pending", "processing"] } },
    orderBy: { createdAt: "asc" },
    take: DEFAULT_BATCH_SIZE,
  });

  console.log(`対象件数: ${tasks.length}`);
  console.log("（B2への削除リクエストは送信していません）");
  console.log("========================================");

  tasks.forEach((task, index) => {
    console.log(`\n[${index + 1}]`);
    console.log(formatTask(task));
  });

  console.log("\n========================================");
  console.log(`Dry Run完了: ${tasks.length} 件`);
}

async function runCleanup(): Promise<void> {
  console.log("Storage Cleanup Run");
  printEnvironmentInfo();

  const tasks = await prisma.storageCleanupTask.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    take: DEFAULT_BATCH_SIZE,
  });

  console.log(`対象件数: ${tasks.length}`);
  console.log("========================================");

  let resolvedCount = 0;
  let failedCount = 0;
  let updateFailedCount = 0;
  let recordFailedCount = 0;
  let skippedCount = 0;
  let checkFailedCount = 0;

  for (const task of tasks) {
    // 参照中のオブジェクトを消さないように、削除の前にImageの有無を確認する
    let image: { id: string } | null;
    try {
      image = await prisma.image.findUnique({
        where: { storageKey: task.storageKey },
        select: { id: true },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      checkFailedCount++;
      console.error(
        `[check-failed] ${task.storageKey} (id=${task.id}): Imageの確認に失敗したため削除しない: ${errorMessage}`,
      );
      continue;
    }

    if (image) {
      try {
        await prisma.storageCleanupTask.update({
          where: { id: task.id },
          data: {
            status: "resolved",
            resolvedAt: new Date(),
            lastAttemptAt: new Date(),
            lockedAt: null,
          },
        });
        skippedCount++;
        console.warn(
          `[skipped]  ${task.storageKey} (id=${task.id}): Imageが参照しているため削除しない (imageId=${image.id})`,
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        updateFailedCount++;
        console.error(
          `[update-failed] ${task.storageKey} (id=${task.id}): Imageがあるため削除していない。DB更新に失敗: ${errorMessage}`,
        );
      }
      continue;
    }

    // B2削除の失敗と、削除後のDB更新の失敗は分けて扱う
    try {
      await deleteB2Object(task.storageKey);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      failedCount++;
      console.error(`[failed]   ${task.storageKey}: ${errorMessage}`);

      // 失敗の記録に失敗しても、後続のタスクは処理する
      try {
        await prisma.storageCleanupTask.update({
          where: { id: task.id },
          data: {
            retryCount: { increment: 1 },
            lastError: errorMessage,
            lastAttemptAt: new Date(),
          },
        });
      } catch (updateError) {
        const updateErrorMessage =
          updateError instanceof Error ? updateError.message : String(updateError);
        recordFailedCount++;
        console.error(
          `[record-failed] ${task.storageKey} (id=${task.id}): B2削除に失敗し、失敗の記録にも失敗: ${updateErrorMessage}`,
        );
      }
      continue;
    }

    try {
      await prisma.storageCleanupTask.update({
        where: { id: task.id },
        data: {
          status: "resolved",
          resolvedAt: new Date(),
          lastAttemptAt: new Date(),
          lockedAt: null,
        },
      });
      resolvedCount++;
      console.log(`[resolved] ${task.storageKey}`);
    } catch (error) {
      // B2の削除は成功しているため、retryCountは増やさない
      const errorMessage = error instanceof Error ? error.message : String(error);
      updateFailedCount++;
      console.error(
        `[update-failed] ${task.storageKey} (id=${task.id}): B2削除は成功、DB更新に失敗: ${errorMessage}`,
      );
    }
  }

  console.log("========================================");
  console.log(
    `完了: resolved=${resolvedCount}, failed=${failedCount}, update-failed=${updateFailedCount}, record-failed=${recordFailedCount}, skipped=${skippedCount}, check-failed=${checkFailedCount}`,
  );
  console.log("========================================");

  if (updateFailedCount > 0 || recordFailedCount > 0 || checkFailedCount > 0) {
    process.exitCode = 1;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes("--dry-run");
  const isRun = args.includes("--run");

  if (isDryRun === isRun) {
    console.error("必ず --dry-run または --run のいずれか一方を指定してください");
    process.exit(1);
  }

  if (isDryRun) {
    await runDryRun();
    return;
  }

  await runCleanup();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });