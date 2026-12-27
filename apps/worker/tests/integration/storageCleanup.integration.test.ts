import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { PrismaClient } from "@repo/db";
import {
  claimStorageCleanupTasks,
  runStorageCleanupOnce,
} from "../../src/storageCleanupWorkerService";
import { deleteB2Object } from "../../src/lib/b2";
import { logger } from "../../src/utils/logger";

vi.mock("../../src/lib/b2", () => ({
  B2_REQUEST_TIMEOUT_MS: 10_000,
  deleteB2Object: vi.fn(),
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

const deleteTestTasks = () =>
  prisma.storageCleanupTask.deleteMany({
    where: { storageKey: { startsWith: KEY_PREFIX } },
  });

describe("storageCleanupWorkerService 統合テスト（実DB使用）", () => {
  beforeEach(async () => {
    vi.mocked(deleteB2Object).mockReset().mockResolvedValue(undefined);
    await deleteTestTasks();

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

  it("削除後のDB更新の失敗は、retryCountを増やさず、後続を処理してから例外を投げる", async () => {
    const broken = await createTask({ name: "broken", status: "pending" });
    const next = await createTask({ name: "next", status: "pending" });
    const failing = prisma.$extends({
      query: {
        storageCleanupTask: {
          async update({ args, query }) {
            if (args.where.id === broken.id) throw new Error("db down");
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
});