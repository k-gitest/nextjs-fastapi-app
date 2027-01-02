import type { TodoListFilters } from "../types";

// 一覧取得のfilters単位でキャッシュを分割する。
// invalidateQueries({ queryKey: TODO_QUERY_KEY }) は前方一致のため、
// todoQueryKey(filters) で生成した全filtersのキャッシュに対して
// 変更なく有効に機能する。
export const TODO_QUERY_KEY = ["todos"] as const;

export const todoQueryKey = (filters: TodoListFilters) =>
  [...TODO_QUERY_KEY, filters] as const;

// セマンティック検索は一覧とデータ形状が異なるため、別のルートキーにする。
export const TODO_SEARCH_QUERY_KEY = ["todoSearch"] as const;

export const todoSearchQueryKey = (query: string, topK: number, minScore: number) =>
  [...TODO_SEARCH_QUERY_KEY, query, topK, minScore] as const;

// 削除中の項目を各コンポーネントから参照するためのキー。
export const TODO_DELETE_MUTATION_KEY = ["deleteTodo"] as const;