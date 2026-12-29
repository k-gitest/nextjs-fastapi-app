import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { PrismaClient } from "@repo/db";
import * as Sentry from "@sentry/node";
import {
  claimStorageCleanupTasks,
  runStorageCleanupOnce,
} from "../../src/storageCleanupWorkerService";
import { deleteB2Object } from "../../src/lib/b2";
import { logger } from "../../src/utils/logger";
import { STORAGE_CLEANUP_MAX_RETRIES } from "../../src/config";

vi.mock("../../src/lib/b2", () => ({
  B2_REQUEST_TIMEOUT_MS: 10_000,
  deleteB2Object: vi.fn(),
}));

vi.mock("@sentry/node", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@sentry/node")>()),
  captureMessage: vi.fn(),
}));

const prisma = new PrismaClient();
const KEY_PREFIX = "test-storage-cleanup/";

async function createTask(options: {
  name: string;
  status: "pending" | "processing";
  lockedSecondsAgo?: number;
  nextRetryInSeconds?: number;
}) {
  return prisma.storageCleanupTask.create({
    data: {
      storageKey: `${KEY_PREFIX}${options.name}`,
      reason: "image_create_failed",
      status: options.status,
      lockedAt:
        options.lockedSecondsAgo === undefined
          ? null
          : new Date(Date.now() - options.lockedSecondsAgo * 1000),
      nextRetryAt: new Date(
        Date.now() + (options.nextRetryInSeconds ?? -60) * 1000,
      ),
    },
  });
}

const findTask = (id: string) =>
  prisma.storageCleanupTask.findUniqueOrThrow({ where: { id } });

const TEST_AUTH0_ID = "test-storage-cleanup-user";

// taskと同じstorageKeyを参照するImageを作る
async function createImage(storageKey: string) {
  const user = await prisma.user.upsert({
    where: { auth0Id: TEST_AUTH0_ID },
    create: {
      auth0Id: TEST_AUTH0_ID,
      email: `${TEST_AUTH0_ID}@example.com`,
    },
    update: {},
  });
  return prisma.image.create({
    data: {
      storageKey,
      originalFileName: "test.png",
      mimeType: "image/png",
      fileSize: 1,
      userId: user.id,
    },
  });
}

// ImageはUserの削除に伴って削除される
const deleteTestUser = () =>
  prisma.user.deleteMany({ where: { auth0Id: TEST_AUTH0_ID } });

const deleteTestTasks = () =>
  prisma.storageCleanupTask.deleteMany({
    where: { storageKey: { startsWith: KEY_PREFIX } },
  });

describe("storageCleanupWorkerService 統合テスト（実DB使用）", () => {
  beforeEach(async () => {
    vi.mocked(deleteB2Object).mockReset().mockResolvedValue(undefined);
    vi.mocked(Sentry.captureMessage).mockClear();
    await deleteTestTasks();
    await deleteTestUser();

    // claimは全行が対象のため、テスト以外の未完了タスクがあるDBでは実行しない
    // （B2を呼ばないまま、実データがresolvedになるのを防ぐ）
    const others = await prisma.storageCleanupTask.count({
      where: { status: { in: ["pending", "processing"] } },
    });
    if (others > 0) {
      throw new Error(
        `未完了のStorageCleanupTaskが${others}件あるDBでは実行できません`,
      );
    }
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await deleteTestTasks();
    await deleteTestUser();
  });

  it("期限切れのprocessingを再claimして完了し、retryCountを増やさずwarnを出す", async () => {
    const warn = vi.spyOn(logger, "warn");
    const stale = await createTask({
      name: "stale",
      status: "processing",
      lockedSecondsAgo: 200,
      nextRetryInSeconds: 3600,
    });
    const pending = await createTask({ name: "pending", status: "pending" });

    await runStorageCleanupOnce(prisma);

    const updated = await findTask(stale.id);
    expect(updated.status).toBe("resolved");
    expect(updated.retryCount).toBe(0);
    expect(updated.lockedAt).toBeNull();
    expect((await findTask(pending.id)).status).toBe("resolved");

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "storage_cleanup_stale_processing_reclaimed",
      expect.objectContaining({ storage_cleanup_task_id: stale.id }),
    );
  }, 15_000);

  it("claimは更新前のstatusを返す", async () => {
    const stale = await createTask({
      name: "stale",
      status: "processing",
      lockedSecondsAgo: 200,
    });
    const pending = await createTask({ name: "pending", status: "pending" });

    const claimed = await claimStorageCleanupTasks(prisma);

    const previous = new Map(claimed.map((t) => [t.id, t.previousStatus]));
    expect(previous.get(stale.id)).toBe("processing");
    expect(previous.get(pending.id)).toBe("pending");
    expect(claimed.every((t) => t.status === "processing")).toBe(true);
  }, 15_000);

  it("期限内のprocessing、lockedAtがNULLのprocessing、実行時刻前のpendingはclaimしない", async () => {
    await createTask({
      name: "fresh",
      status: "processing",
      lockedSecondsAgo: 100,
    });
    await createTask({ name: "no-lock", status: "processing" });
    await createTask({
      name: "future",
      status: "pending",
      nextRetryInSeconds: 3600,
    });

    expect(await claimStorageCleanupTasks(prisma)).toHaveLength(0);
  }, 15_000);

  it("B2削除の失敗は、retryCountを増やしてpendingに戻す", async () => {
    vi.mocked(deleteB2Object).mockRejectedValue(new Error("b2 down"));
    const task = await createTask({ name: "b2-error", status: "pending" });

    await runStorageCleanupOnce(prisma);

    const updated = await findTask(task.id);
    expect(updated.status).toBe("pending");
    expect(updated.retryCount).toBe(1);
    expect(updated.lastError).toBe("b2 down");
  }, 15_000);

  it("B2削除失敗時に再登録された行を上書きせず、後続のWorker実行で再処理する", async () => {
    const task = await createTask({ name: "reregistered-fail", status: "pending" });
    await prisma.storageCleanupTask.update({
      where: { id: task.id },
      data: { retryCount: STORAGE_CLEANUP_MAX_RETRIES - 1 },
    });

    const logError = vi.spyOn(logger, "error");
    const captureMessage = vi.mocked(Sentry.captureMessage);
    const warn = vi.spyOn(logger, "warn");

    vi.mocked(deleteB2Object).mockImplementationOnce(async () => {
      // registerStorageCleanupTask() のUPSERT後、B2削除中にpendingへ戻った状態を再現する。
      await prisma.storageCleanupTask.update({
        where: { id: task.id },
        data: { status: "pending" },
      });
      throw new Error("b2 down");
    });

    await runStorageCleanupOnce(prisma);

    const skipped = await findTask(task.id);
    expect(skipped.status).toBe("pending");
    expect(skipped.retryCount).toBe(STORAGE_CLEANUP_MAX_RETRIES - 1);
    expect(logError).not.toHaveBeenCalledWith(
      "storage_cleanup_failed_max_retries",
      expect.anything(),
    );
    expect(captureMessage).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      "storage_cleanup_state_update_skipped",
      expect.objectContaining({
        storage_cleanup_task_id: task.id,
        operation: "fail",
        cause: "ownership_lost",
      }),
    );

    // pendingの再試行可能時刻とロック期限を過ぎた状態にし、次回Worker実行で再claimさせる。
    await prisma.storageCleanupTask.update({
      where: { id: task.id },
      data: {
        lockedAt: new Date(Date.now() - 200_000),
        nextRetryAt: new Date(Date.now() - 60_000),
      },
    });
    vi.mocked(deleteB2Object).mockResolvedValue(undefined);

    await runStorageCleanupOnce(prisma);

    const resolved = await findTask(task.id);
    expect(resolved.status).toBe("resolved");
    expect(resolved.retryCount).toBe(STORAGE_CLEANUP_MAX_RETRIES - 1);
    expect(captureMessage).not.toHaveBeenCalled();
  }, 15_000);

  it("別Workerが再claimした後は、古いWorkerの状態更新をスキップする", async () => {
    const task = await createTask({ name: "reclaimed", status: "pending" });
    const warn = vi.spyOn(logger, "warn");

    const reclaimedAt: { value: Date | null } = { value: null };
    vi.mocked(deleteB2Object).mockImplementation(async () => {
      const claimed = await findTask(task.id);
      reclaimedAt.value = new Date(claimed.lockedAt!.getTime() + 5_000);
      await prisma.storageCleanupTask.update({
        where: { id: task.id },
        data: { status: "processing", lockedAt: reclaimedAt.value },
      });
    });

    await runStorageCleanupOnce(prisma);

    const updated = await findTask(task.id);
    expect(updated.status).toBe("processing");
    expect(updated.lockedAt?.getTime()).toBe(reclaimedAt.value?.getTime());
    expect(warn).toHaveBeenCalledWith(
      "storage_cleanup_state_update_skipped",
      expect.objectContaining({
        storage_cleanup_task_id: task.id,
        operation: "resolve",
        cause: "ownership_lost",
      }),
    );
  }, 15_000);

  it("処理中に再登録されpendingへ戻った行を、古いWorkerは上書きしない", async () => {
    const task = await createTask({ name: "reregistered", status: "pending" });
    const warn = vi.spyOn(logger, "warn");

    vi.mocked(deleteB2Object).mockImplementation(async () => {
      // registerStorageCleanupTask() のUPSERT後の状態を再現する。
      await prisma.storageCleanupTask.update({
        where: { id: task.id },
        data: { status: "pending" },
      });
    });

    await runStorageCleanupOnce(prisma);

    expect((await findTask(task.id)).status).toBe("pending");
    expect(warn).toHaveBeenCalledWith(
      "storage_cleanup_state_update_skipped",
      expect.objectContaining({
        storage_cleanup_task_id: task.id,
        operation: "resolve",
        cause: "ownership_lost",
      }),
    );
  }, 15_000);

  it("削除後のDB更新の失敗は、retryCountを増やさず、後続を処理してから例外を投げる", async () => {
    const broken = await createTask({ name: "broken", status: "pending" });
    const next = await createTask({ name: "next", status: "pending" });
    const failing = prisma.$extends({
      query: {
        storageCleanupTask: {
          async updateMany({ args, query }) {
            if (args.where?.id === broken.id) throw new Error("db down");
            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;

    const logError = vi.spyOn(logger, "error");

    await expect(runStorageCleanupOnce(failing)).rejects.toThrow(broken.id);

    expect(logError).toHaveBeenCalledWith(
      "storage_cleanup_task_processing_error",
      expect.objectContaining({ storage_cleanup_task_id: broken.id }),
    );

    const updated = await findTask(broken.id);
    expect(updated.status).toBe("processing");
    expect(updated.retryCount).toBe(0);
    expect((await findTask(next.id)).status).toBe("resolved");
  }, 15_000);

  it("Imageが参照するstorageKeyは削除せず、resolvedにしてwarnを出す", async () => {
    const warn = vi.spyOn(logger, "warn");
    const task = await createTask({ name: "referenced", status: "pending" });
    const image = await createImage(task.storageKey);

    await runStorageCleanupOnce(prisma);

    expect(deleteB2Object).not.toHaveBeenCalled();
    const updated = await findTask(task.id);
    expect(updated.status).toBe("resolved");
    expect(updated.retryCount).toBe(0);
    expect(updated.lockedAt).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      "storage_cleanup_skipped_image_exists",
      expect.objectContaining({
        storage_cleanup_task_id: task.id,
        image_id: image.id,
      }),
    );
  }, 15_000);

  it("Imageの確認に失敗したら削除せず、processingのまま後続を処理する", async () => {
    const broken = await createTask({
      name: "check-broken",
      status: "pending",
    });
    const next = await createTask({ name: "check-next", status: "pending" });
    const failing = prisma.$extends({
      query: {
        image: {
          async findUnique({ args, query }) {
            if (args.where.storageKey === broken.storageKey) {
              throw new Error("db down");
            }
            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;

    await expect(runStorageCleanupOnce(failing)).rejects.toThrow(broken.id);

    expect(deleteB2Object).toHaveBeenCalledTimes(1);
    expect(deleteB2Object).toHaveBeenCalledWith(next.storageKey);
    const updated = await findTask(broken.id);
    expect(updated.status).toBe("processing");
    expect(updated.retryCount).toBe(0);
    expect((await findTask(next.id)).status).toBe("resolved");
  }, 15_000);

  it("Imageがあっても、確認中に再登録された行は上書きしない", async () => {
    const warn = vi.spyOn(logger, "warn");
    const task = await createTask({
      name: "referenced-reregistered",
      status: "pending",
    });
    await createImage(task.storageKey);
    const reregistering = prisma.$extends({
      query: {
        image: {
          async findUnique({ args, query }) {
            await prisma.storageCleanupTask.update({
              where: { id: task.id },
              data: { status: "pending" },
            });
            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;

    await runStorageCleanupOnce(reregistering);

    expect(deleteB2Object).not.toHaveBeenCalled();
    expect((await findTask(task.id)).status).toBe("pending");
    expect(warn).not.toHaveBeenCalledWith(
      "storage_cleanup_skipped_image_exists",
      expect.anything(),
    );
  }, 15_000);
});
