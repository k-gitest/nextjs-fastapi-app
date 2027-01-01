"use client";

import { useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useApiMutation } from "@/hooks/useApiMutation";
import { ApiError } from "@/errors/api-error";
import type { SimilarTodosResponse, TodoListFilters, TodoWithImageSummaries } from "../types";
import { DEFAULT_TODO_FILTERS } from "../types";
import { deleteTodoFetch } from "./todoApi";
import {
    TODO_QUERY_KEY,
    TODO_SEARCH_QUERY_KEY,
    todoQueryKey,
} from "@/features/todos/lib/queryKeys";
import {
    finishPendingDelete,
    refreshTodoSearch,
    startPendingDelete,
} from "@/features/todos/lib/searchCache";

// 同じTodoの削除が重なった場合は、実行中のリクエストを共有する。
// 別々に送ると成否が食い違い、削除済みの項目がロールバックで戻ることがある。
const deleteRequests = new WeakMap<QueryClient, Map<string, Promise<void>>>();

const deleteOnce = (queryClient: QueryClient, id: string) => {
    const requests = deleteRequests.get(queryClient) ?? new Map<string, Promise<void>>();
    deleteRequests.set(queryClient, requests);

    let request = requests.get(id);
    if (!request) {
        request = deleteTodoFetch(id).finally(() => requests.delete(id));
        requests.set(id, request);
    }
    return request;
};

// 削除は判定を要さず、表示中の一覧キャッシュと全検索キャッシュから対象IDを
// 無条件で除去する（どの条件下でも削除された事実は変わらないため）。
export const useDeleteTodo = (filters: TodoListFilters = DEFAULT_TODO_FILTERS) => {
    const queryClient = useQueryClient();
    const queryKey = todoQueryKey(filters);

    return useApiMutation<
        void,
        ApiError,
        string,
        {
            previousTodos: TodoWithImageSummaries[];
            removedResults: [QueryKey, SimilarTodosResponse["results"][number]][];
        }
    >({
        mutationFn: (id) => deleteOnce(queryClient, id),
        onMutate: async (id) => {
            startPendingDelete(queryClient);

            await queryClient.cancelQueries({ queryKey });
            await queryClient.cancelQueries({ queryKey: TODO_SEARCH_QUERY_KEY });

            const previousTodos = queryClient.getQueryData<TodoWithImageSummaries[]>(queryKey) ?? [];
            queryClient.setQueryData<TodoWithImageSummaries[]>(queryKey, (old = []) =>
                old.filter((t) => t.id !== id),
            );

            // 失敗時は自分が除去した項目だけを戻すため、除去前に控えておく。
            const removedResults = queryClient
                .getQueriesData<SimilarTodosResponse>({ queryKey: TODO_SEARCH_QUERY_KEY })
                .flatMap(([key, data]) =>
                    (data?.results ?? [])
                        .filter((t) => t.id === id)
                        .map((t): [QueryKey, typeof t] => [key, t]),
                );
            queryClient.setQueriesData<SimilarTodosResponse>(
                { queryKey: TODO_SEARCH_QUERY_KEY },
                (old) => {
                    if (!old) return old;
                    const results = old.results.filter((t) => t.id !== id);
                    return { ...old, results, count: results.length };
                },
            );

            return { previousTodos, removedResults };
        },
        onError: (_err, _variables, context) => {
            // 一覧も全体は戻さず、失敗した項目だけを元の並びの位置に戻す。
            const index = context?.previousTodos.findIndex((t) => t.id === _variables) ?? -1;
            if (context && index >= 0) {
                const removed = context.previousTodos[index];
                const followingIds = context.previousTodos.slice(index + 1).map((t) => t.id);
                queryClient.setQueryData<TodoWithImageSummaries[]>(queryKey, (old) => {
                    if (!old || old.some((t) => t.id === removed.id)) return old;
                    const next = old.findIndex((t) => followingIds.includes(t.id));
                    const position = next === -1 ? old.length : next;
                    return [...old.slice(0, position), removed, ...old.slice(position)];
                });
            }
            // キャッシュ全体を戻すと、並行する別の削除の結果まで巻き戻るため、
            // 削除に失敗した項目だけを類似度の順に戻す。
            context?.removedResults.forEach(([key, removed]) => {
                queryClient.setQueryData<SimilarTodosResponse>(key, (old) => {
                    if (!old || old.results.some((t) => t.id === removed.id)) return old;
                    const results = [...old.results, removed].sort((a, b) => b.score - a.score);
                    return { ...old, results, count: results.length };
                });
            });
        },
        onSettled: () => {
            // 他の削除が実行中に再取得すると、未確定の削除対象が戻るため、
            // 最後の削除が完了した時だけ再取得する。
            if (!finishPendingDelete(queryClient)) return;

            queryClient.invalidateQueries({ queryKey: TODO_QUERY_KEY });
            void refreshTodoSearch(queryClient);
        },
    });
};