import type { QueryClient } from "@tanstack/react-query";
import { TODO_SEARCH_QUERY_KEY } from "./queryKeys";

// 先に始まった初回取得はinvalidateだけでは取り直されないので、中断してから無効化する。
export const refreshTodoSearch = async (queryClient: QueryClient) => {
  await queryClient.cancelQueries({ queryKey: TODO_SEARCH_QUERY_KEY });
  await queryClient.invalidateQueries({ queryKey: TODO_SEARCH_QUERY_KEY });
};