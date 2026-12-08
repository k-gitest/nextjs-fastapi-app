/**
 * Todo サービス切り替えスイッチ
 *
 * true にしたメソッドは GraphQL（/api/graphql 経由）
 * false にしたメソッドは REST（/api/todos 経由・Prisma直接）
 *
 * フック層・UI層はこのファイルをインポートするだけで
 * REST/GraphQLを意識せずに使用できる
 *
 * ただし、getExistingTodoIdsは切り替え対象ではなく、REST専用のメソッドとして
 * 公開している（下記参照）。
 */
import { todoService as rest } from "./todoService";
import { todoServiceGraphQL as graphql } from "./todoServiceGraphQL";

const useGraphQL = {
  getTodos: false,
  createTodo: false,
  updateTodo: false,
  deleteTodo: false,
  getTodoStats: true,
  getProgressStats: true,
} as const;

export const todoService = {
  getTodos: useGraphQL.getTodos ? graphql.getTodos : rest.getTodos,
  createTodo: useGraphQL.createTodo ? graphql.createTodo : rest.createTodo,
  updateTodo: useGraphQL.updateTodo ? graphql.updateTodo : rest.updateTodo,
  deleteTodo: useGraphQL.deleteTodo ? graphql.deleteTodo : rest.deleteTodo,
  getTodoStats: useGraphQL.getTodoStats ? graphql.getTodoStats : rest.getTodoStats,
  getProgressStats: useGraphQL.getProgressStats
    ? graphql.getProgressStats
    : rest.getProgressStats,
  // REST専用（切り替え対象外）。セマンティック検索のRoute Handler
  // （GET /api/todos/search）が、検索結果のIDをDBと照合するためだけに使う。
  // GraphQL側に対応するクエリは存在せず、GraphQLのsearchTodosもこのRoute Handlerを
  // 内部で呼ぶため、REST版の1箇所で両経路の整合性が保たれる。
  // useGraphQLに載せると、対応するGraphQL実装が必要になるため載せない。
  getExistingTodoIds: rest.getExistingTodoIds,
};