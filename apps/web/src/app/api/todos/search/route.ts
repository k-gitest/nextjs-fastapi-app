export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth0";
import { searchRatelimit } from "@/lib/ratelimit";
import { checkRateLimit } from "@/lib/ratelimit-helper";
import { logServiceError } from "@/lib/server-logger";
import { todoService } from "@/features/todos/services";
import {
  searchQuerySchema,
  similarTodosResponseSchema,
} from "@/features/todos/schemas";

/**
 * FastAPIが契約外の応答（JSONとして読めない・スキーマ不一致・件数超過）を返した場合の
 * 502応答を作る。
 *
 * レスポンス本文・検索結果のタイトル・検索クエリ本文は記録しない。
 * 記録するのは、ケースを識別するreasonと、件数・Zod issuesのパスのみ。
 * ユーザー向けのdetailは固定文言とし、FastAPIの内部情報を含めない。
 */
const invalidUpstreamResponse = (
  userId: string,
  queryLength: number,
  context: Record<string, unknown>
) => {
  logServiceError(new Error("FastAPI search returned an invalid response"), {
    component: "todo-search-fastapi",
    context: { user_id: userId, query_length: queryLength, ...context },
  });

  return NextResponse.json(
    {
      error: "search_error",
      detail: "検索サービスから不正な応答が返されました。",
    },
    { status: 502 }
  );
};

/**
 * GET /api/todos/search?q=検索クエリ&top_k=5&min_score=0.5
 *
 * セマンティック検索Route Handler
 * 認証チェック後にFastAPIの内部APIを呼び出す
 *
 * FastAPI（Upstash Vector由来）の検索結果には、Todo削除からVector削除が完了する
 * までの間や、Vector削除の失敗で残った孤立ベクトルに由来する、DBに存在しない
 * TodoのIDが含まれうる。そのため、結果をPostgreSQLと照合し、ログインユーザーが
 * 所有して実在するTodoだけを返す。
 * FastAPIはDBを持たない設計のため、照合はこのRoute Handler（Next.js側）で行う。
 */
export async function GET(req: Request) {
  const { user, response } = await requireAuth();
  if (!user) return response;

  // レート制限
  // 検索はGemini API呼び出しコストがあるため厳しめに制限
  const rateLimitResponse = await checkRateLimit(searchRatelimit, user.id);
  if (rateLimitResponse) return rateLimitResponse;

  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q");

  if (!query || query.trim().length === 0) {
    return NextResponse.json(
      { error: "validation_error", detail: "検索クエリが必要です" },
      { status: 400 }
    );
  }

  // top_kは、レスポンス件数の検証（results.length <= top_k）の前提となるため、
  // FastAPI側のスキーマ（1〜20の整数）と同じ範囲でここでも検証する。
  const parsedQuery = searchQuerySchema.safeParse({
    top_k: searchParams.get("top_k"),
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      {
        error: "validation_error",
        detail: parsedQuery.error.issues[0]?.message ?? "検索条件が不正です",
      },
      { status: 400 }
    );
  }

  const top_k = parsedQuery.data.top_k;
  const min_score = Number(searchParams.get("min_score") ?? "0.5");
  const trimmedQuery = query.trim();

  let fastapiRes: Response;
  try {
    fastapiRes = await fetch(
      `${process.env.BACKEND_API_URL}/search/similar-todos`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // 内部APIトークンでFastAPIを認証
          "X-Internal-Token": process.env.INTERNAL_API_SECRET!,
        },
        body: JSON.stringify({
          query: trimmedQuery,
          user_id: user.id,
          top_k,
          min_score,
        }),
      }
    );
  } catch (e) {
    // fetch自体の失敗（ネットワークエラー・タイムアウト等）
    logServiceError(e instanceof Error ? e : new Error(String(e)), {
      component: "todo-search",
      context: { user_id: user.id, query_length: trimmedQuery.length },
    });
    return NextResponse.json(
      { error: "search_error", detail: "検索処理に失敗しました" },
      { status: 500 }
    );
  }

  if (!fastapiRes.ok) {
    const error = await fastapiRes.json().catch(() => ({}));

    // 5xxのみSentryへ記録。4xxは業務上想定される応答のためログ不要。
    if (fastapiRes.status >= 500) {
      logServiceError(new Error(`FastAPI search failed with status ${fastapiRes.status}`), {
        component: "todo-search-fastapi",
        context: {
          user_id: user.id,
          query_length: trimmedQuery.length,
          fastapi_status: fastapiRes.status,
        },
      });
    }

    return NextResponse.json(
      {
        error: "search_error",
        detail: error.detail ?? "検索処理に失敗しました",
      },
      { status: fastapiRes.status }
    );
  }

  // FastAPIのレスポンスはunknownとして受け、スキーマで検証してから利用する。
  let body: unknown;
  try {
    body = await fastapiRes.json();
  } catch {
    return invalidUpstreamResponse(user.id, trimmedQuery.length, {
      reason: "invalid_json",
    });
  }

  const parsed = similarTodosResponseSchema.safeParse(body);
  if (!parsed.success) {
    return invalidUpstreamResponse(user.id, trimmedQuery.length, {
      reason: "schema_mismatch",
      // 項目名のパスのみ記録する（レスポンス本文・値は記録しない）
      issue_paths: parsed.error.issues.map((issue) => issue.path.map(String).join(".")),
    });
  }

  // 要求したtop_kを超える件数は、契約違反として扱う（DB照合のIN句のID数の防御も兼ねる）
  if (parsed.data.results.length > top_k) {
    return invalidUpstreamResponse(user.id, trimmedQuery.length, {
      reason: "too_many_results",
      result_count: parsed.data.results.length,
      top_k,
    });
  }

  // DB照合。失敗した場合は、未照合の検索結果を返さない。
  const ids = parsed.data.results.map((result) => result.id);
  let existingIds: Set<string>;
  try {
    existingIds = await todoService.getExistingTodoIds(user.id, ids);
  } catch (e) {
    logServiceError(e instanceof Error ? e : new Error(String(e)), {
      component: "todo-search-verify",
      context: {
        user_id: user.id,
        query_length: trimmedQuery.length,
        result_count: ids.length,
      },
    });
    return NextResponse.json(
      { error: "search_error", detail: "検索処理に失敗しました" },
      { status: 500 }
    );
  }

  // DBに存在しないTodoを除外する。検索の順位（スコア順）は維持する。
  // 除外は正常時にも起こりうる（Vector削除の完了待ち）ため、ログやSentryには出さない。
  const results = parsed.data.results.filter((result) => existingIds.has(result.id));

  return NextResponse.json({
    results,
    count: results.length,
    query: parsed.data.query,
  });
}