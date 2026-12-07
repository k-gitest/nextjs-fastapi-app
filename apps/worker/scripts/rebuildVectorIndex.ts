import { prisma } from "../src/db";

const FASTAPI_URL = process.env.FASTAPI_PUBLIC_URL;
const INTERNAL_TOKEN = process.env.INTERNAL_API_SECRET;

// Gemini のレート制限による 429 を避けるため、1回に送る Todo を暫定的に90件に制限し、
// 送信の間隔を空ける。429 が起きないことを保証するものではない。
const CHUNK_SIZE = 90;
const REQUEST_INTERVAL_MS = 70_000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

async function main() {
  if (!FASTAPI_URL || !INTERNAL_TOKEN) {
    console.error(
      "FASTAPI_PUBLIC_URL と INTERNAL_API_SECRET が必要です"
    );
    process.exit(1);
  }

  const args = process.argv.slice(2);
  const userId = args[0];

  // ユーザー指定があれば1ユーザーのみ、なければ全ユーザー
  const where = userId ? { userId } : {};

  console.log(
    userId
      ? `[INFO] ユーザー ${userId} のTodoを再構築します`
      : "[INFO] 全ユーザーのTodoを再構築します"
  );

  // ユーザーごとにグループ化して送信
  const todos = await prisma.todo.findMany({
    where,
    select: {
      id: true,
      todo_title: true,
      priority: true,
      progress: true,
      userId: true,
      createdAt: true,
    },
  });

  if (todos.length === 0) {
    console.error("[ERROR] 対象Todoが存在しません");
    process.exit(1);
  }

  console.log(`[INFO] 対象Todo: ${todos.length} 件`);

  // ユーザーIDでグループ化
  const grouped = todos.reduce<Record<string, typeof todos>>(
    (acc, todo) => {
      if (!acc[todo.userId]) acc[todo.userId] = [];
      acc[todo.userId]!.push(todo);
      return acc;
    },
    {}
  );

  // ユーザーごとのTodoを、さらに CHUNK_SIZE 件ずつに分ける
  const requests = Object.entries(grouped).flatMap(([uid, userTodos]) =>
    Array.from(
      { length: Math.ceil(userTodos.length / CHUNK_SIZE) },
      (_, i) => ({
        uid,
        chunk: userTodos.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      })
    )
  );

  let successCount = 0;
  let errorCount = 0;

  for (const [index, { uid, chunk }] of requests.entries()) {
    // API は受付後に非同期で処理するため、次の送信まで間隔を空ける
    if (index > 0) {
      console.log(`[INFO] ${REQUEST_INTERVAL_MS / 1000} 秒待機します`);
      await sleep(REQUEST_INTERVAL_MS);
    }

    console.log(
      `[INFO] (${index + 1}/${requests.length}) userId=${uid} の ${chunk.length} 件を送信中...`
    );

    const payload = {
      user_id: uid,
      todos: chunk.map((t) => ({
        todo_id: t.id,
        todo_title: t.todo_title,
        priority: t.priority,
        progress: t.progress,
        user_id: t.userId,
        created_at: t.createdAt.toISOString(),
      })),
    };

    try {
      const response = await fetch(
        `${FASTAPI_URL}/internal/rebuild-vector-index`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Internal-Token": INTERNAL_TOKEN,
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const text = await response.text();
        console.error(
          `[ERROR] userId=${uid} 送信失敗: ${response.status} ${text}`
        );
        errorCount++;
      } else {
        console.log(`[OK]  userId=${uid} 受付`);
        successCount++;
      }
    } catch (e) {
      console.error(
        `[ERROR] userId=${uid} ネットワークエラー: ${e instanceof Error ? e.message : String(e)}`
      );
      errorCount++;
    }
  }

  console.log(
    `[INFO] 送信完了: 受付=${successCount} 失敗=${errorCount}(処理結果は API のログで確認)`
  );

  if (errorCount > 0) {
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });