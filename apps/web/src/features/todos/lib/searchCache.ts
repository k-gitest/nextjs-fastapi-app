import type { QueryClient } from "@tanstack/react-query";
import { TODO_SEARCH_QUERY_KEY } from "./queryKeys";

// 実行中の削除の件数。isMutating()は、onSettledの実行中の削除も実行中に数えるため、
// 応答が同時に返ると全件が「他にも実行中」と判定し、再取得されないことがある。
const pendingDeletes = new WeakMap<QueryClient, number>();

export const startPendingDelete = (queryClient: QueryClient) => {
  pendingDeletes.set(queryClient, (pendingDeletes.get(queryClient) ?? 0) + 1);
};

/** 残りの削除がなければtrueを返す */
export const finishPendingDelete = (queryClient: QueryClient) => {
  const remaining = (pendingDeletes.get(queryClient) ?? 1) - 1;
  pendingDeletes.set(queryClient, remaining);
  return remaining === 0;
};

// 削除の実行中に再取得すると削除対象が戻るため、最後の削除の完了時に任せる。
// 先に始まった初回取得はinvalidateだけでは取り直されないので、中断してから無効化する。
export const refreshTodoSearch = async (queryClient: QueryClient) => {
  if (pendingDeletes.get(queryClient)) return;
  await queryClient.cancelQueries({ queryKey: TODO_SEARCH_QUERY_KEY });
  // 中断を待つ間に削除が始まる場合がある
  if (pendingDeletes.get(queryClient)) return;
  await queryClient.invalidateQueries({ queryKey: TODO_SEARCH_QUERY_KEY });
};