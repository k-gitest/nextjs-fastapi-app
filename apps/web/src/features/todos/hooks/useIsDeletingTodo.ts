"use client";

import { useMutationState } from "@tanstack/react-query";
import { TODO_DELETE_MUTATION_KEY } from "@/features/todos/lib/queryKeys";

/**
 * 対象のTodoが削除中かを返す。
 * mutationのisPendingは呼び出し元のコンポーネントに閉じるため、
 * 検索と一覧の切り替えで作り直されても判定できるようにキャッシュ全体を参照する。
 */
export const useIsDeletingTodo = (id: string) =>
    useMutationState({
        filters: {
            mutationKey: TODO_DELETE_MUTATION_KEY,
            status: "pending",
            predicate: (mutation) => mutation.state.variables === id,
        },
    }).length > 0;