"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SimilarTodosResponse } from "../types";
import { todoSearchQueryKey } from "@/features/todos/lib/queryKeys";

const fetchSimilarTodos = async (
  query: string,
  signal: AbortSignal,
  topK = 5,
  minScore = 0.5
): Promise<SimilarTodosResponse> => {
  const params = new URLSearchParams({
    q: query,
    top_k: String(topK),
    min_score: String(minScore),
  });

  const res = await fetch(`/api/todos/search?${params}`, { signal });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail ?? "検索に失敗しました");
  }
  return res.json();
};

interface UseTodoSearchOptions {
  topK?: number;
  minScore?: number;
  /** trueの場合のみ検索を実行（デフォルト: queryが2文字以上の場合）*/
  enabled?: boolean;
}

/**
 * セマンティック検索フック
 *
 * - queryが空の場合は検索しない
 * - 300msのdebounceはコンポーネント側で実装する
 * - staleTime: 30秒（同じクエリの再検索を抑制）
 *
 * 使用例:
 *   const { data, isLoading, error } = useTodoSearch("会議関連");
 */
export const useTodoSearch = (
  query: string,
  options: UseTodoSearchOptions = {}
) => {
  const { topK = 10, minScore = 0.5, enabled } = options;
  const queryClient = useQueryClient();

  const isEnabled =
    enabled !== undefined ? enabled : query.trim().length >= 2;

  return useQuery<SimilarTodosResponse, Error>({
    queryKey: todoSearchQueryKey(query.trim(), topK, minScore),
    queryFn: ({ signal }) => fetchSimilarTodos(query.trim(), signal, topK, minScore),
    enabled: isEnabled,
    staleTime: 1000 * 30, // 30秒（同じクエリは再取得しない）
    retry: false, // 検索エラーはリトライしない
    // 検索中のチラつきを防ぐため前の結果を保持する。ただし、キャッシュから
    // 破棄されたクエリには削除の反映が届かないため、その結果は引き継がない。
    placeholderData: (previousData, previousQuery) =>
      previousQuery &&
        queryClient.getQueryCache().get(previousQuery.queryHash) === previousQuery
        ? previousData
        : undefined,
  });
};