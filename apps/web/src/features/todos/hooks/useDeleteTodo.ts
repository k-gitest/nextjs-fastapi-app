"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useApiMutation } from "@/hooks/useApiMutation";
import { ApiError } from "@/errors/api-error";
import type { SimilarTodosResponse, TodoWithImageSummaries } from "../types";
import { deleteTodoFetch } from "./todoApi";
import {
    TODO_DELETE_MUTATION_KEY,
    TODO_QUERY_KEY,
    TODO_SEARCH_QUERY_KEY,
} from "@/features/todos/lib/queryKeys";
import { refreshTodoSearch } from "@/features/todos/lib/searchCache";

// 削除の成功後に、すべての一覧・検索キャッシュから対象を除去する。
// 先に始まった取得の応答で戻らないように、中断してから除去する。
const removeFromCaches = async (queryClient: QueryClient, id: string) => {
    await queryClient.cancelQueries({ queryKey: TODO_QUERY_KEY });
    await queryClient.cancelQueries({ queryKey: TODO_SEARCH_QUERY_KEY });

    queryClient.setQueriesData<TodoWithImageSummaries[]>(
        { queryKey: TODO_QUERY_KEY },
        (old) => old?.filter((t) => t.id !== id),
    );
    queryClient.setQueriesData<SimilarTodosResponse>(
        { queryKey: TODO_SEARCH_QUERY_KEY },
        (old) => {
            if (!old) return old;
            const results = old.results.filter((t) => t.id !== id);
            return { ...old, results, count: results.length };
        },
    );
};

// 進行中の初回取得はinvalidateだけでは取り直されないので、中断してから無効化する。
const refetchTodos = async (queryClient: QueryClient) => {
    const refetchList = async () => {
        await queryClient.cancelQueries({ queryKey: TODO_QUERY_KEY });
        await queryClient.invalidateQueries({ queryKey: TODO_QUERY_KEY });
    };
    await Promise.all([refetchList(), refreshTodoSearch(queryClient)]);
};

// 通信中の項目はキャッシュに残し、画面側で「削除中」と表示する（useIsDeletingTodo）。
export const useDeleteTodo = () => {
    const queryClient = useQueryClient();

    return useApiMutation<void, ApiError, string>({
        mutationKey: TODO_DELETE_MUTATION_KEY,
        // 「削除中」を保つ処理はmutationFn内で待つ。useApiMutationは
        // onSuccessやonSettledが返すPromiseを待たない。
        mutationFn: async (id) => {
            try {
                await deleteTodoFetch(id);
            } catch (error) {
                // 失敗扱いでもサーバー側で削除されている場合があるため、
                // 状態を確認できるまで「削除中」のままにする。
                await refetchTodos(queryClient);
                throw error;
            }
            await removeFromCaches(queryClient, id);
            void refetchTodos(queryClient);
        },
    });
};