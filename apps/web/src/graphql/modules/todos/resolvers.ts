/**
 * Todo GraphQL リゾルバー（サーバー側）
 *
 * 責務:
 * - 認証チェック
 * - 引数を受け取り既存todoServiceを呼ぶ
 * - GraphQL型への変換
 *
 * ビジネスロジックは features/todos/services/todoService.ts に委譲
 */
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../../context";
import { todoService } from "@/features/todos/services/todoService";
import { ValidationError } from "@/errors/validation-error";
import { NotFoundError } from "@/errors/not-found-error";
import type { Todo, TodoWithImageSummaries } from "@/features/todos/types";
import { fromGqlFilterInput, type GqlTodoListFilterInput } from "@/features/todos/lib/graphqlFilters";

// ===== 型変換ヘルパー =====

// Service契約（Todo）はREST公開DTOと同一の最小契約であり、
// userId/createdAtを含まない（Issue #30: GraphQL公開契約をREST側と整合させる）。
function toGraphQLTodo(todo: Todo | TodoWithImageSummaries) {
  const images = "images" in todo ? todo.images : [];
  return {
    id: todo.id,
    todoTitle: todo.todo_title,
    priority: todo.priority,
    progress: todo.progress,
    images: images.map((img) => ({
      id: img.id,
      originalFileName: img.originalFileName,
      mimeType: img.mimeType,
      fileSize: img.fileSize,
      order: img.order,
    })),
    updatedAt: todo.updatedAt.toISOString(),
  };
}
// Mutation用
function requireAuth(context: GraphQLContext) {
  if (!context.user) {
    return {
      __typename: "AuthenticationError" as const,
      category: "AUTHENTICATION",
      message: "認証が必要です",
      code: "authentication_error",
    };
  }
  return null;
}

// Query用 (エラーオブジェクトを返すのではなく throw する)
function requireAuthForQuery(context: GraphQLContext) {
  if (!context.user) {
    throw new GraphQLError("認証が必要です", {
      extensions: {
        __typename: "AuthenticationError",
        code: "authentication_error",
        category: "AUTHENTICATION",
      },
    });
  }
}

// ===== Query リゾルバー =====

export const todoQueryResolvers = {
  todos: async (
    _: unknown,
    { filter }: { filter?: GqlTodoListFilterInput | null },
    context: GraphQLContext,
  ) => {
    requireAuthForQuery(context);

    // priorityの入力値検証（REST側のtodoListFiltersSchemaに相当する検証は
    // GraphQL SDLのenum型チェック（Priority）で既に保証されているため、
    // ここでは追加のZod検証を行わない）。
    const todos = await todoService.getTodos(context.user!.id, fromGqlFilterInput(filter));
    return todos.map(toGraphQLTodo);
  },

  priorityStats: async (_: unknown, __: unknown, context: GraphQLContext) => {
    requireAuthForQuery(context);

    return await todoService.getTodoStats(context.user!.id);
  },

  progressStats: async (_: unknown, __: unknown, context: GraphQLContext) => {
    requireAuthForQuery(context);

    const stats = await todoService.getProgressStats(context.user!.id);

    return {
      range020: stats.find(s => s.range === "0-20%")?.count ?? 0,
      range2140: stats.find(s => s.range === "21-40%")?.count ?? 0,
      range4160: stats.find(s => s.range === "41-60%")?.count ?? 0,
      range6180: stats.find(s => s.range === "61-80%")?.count ?? 0,
      range81100: stats.find(s => s.range === "81-100%")?.count ?? 0,
    };
  },

  searchTodos: async (
    _: unknown,
    { input }: { input: { query: string; topK?: number; minScore?: number } },
    context: GraphQLContext,
  ) => {
    requireAuthForQuery(context);

    const appBaseUrl = process.env.APP_BASE_URL;

    if (!appBaseUrl) {
      throw new Error("APP_BASE_URL is not configured");
    }

    const url = new URL("/api/todos/search", appBaseUrl);
    url.searchParams.set("q", input.query);
    url.searchParams.set("top_k", String(input.topK ?? 5));
    url.searchParams.set("min_score", String(input.minScore ?? 0.5));

    const res = await fetch(url, {
      headers: { cookie: context.cookieHeader ?? "" },
    });

    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? []).map(
      (r: {
        id: string;
        title: string;
        priority: string;
        progress: number;
        score: number;
      }) => ({
        id: r.id,
        todoTitle: r.title,
        priority: r.priority,
        progress: r.progress,
        score: r.score,
      }),
    );
  },
};

// ===== Mutation リゾルバー =====

export const todoMutationResolvers = {
  createTodo: async (
    _: unknown,
    {
      input,
      correlationId,
    }: {
      input: {
        todoTitle: string;
        priority: string;
        progress: number;
        imageIds?: string[];
      };
      correlationId: string;
    },
    context: GraphQLContext,
  ) => {
    const authError = requireAuth(context);
    if (authError) return authError;

    try {
      const todo = await todoService.createTodo(
        {
          todo_title: input.todoTitle,
          priority: input.priority as "HIGH" | "MEDIUM" | "LOW",
          progress: input.progress ?? 0,
          userId: context.user!.id,
        },
        correlationId,
        input.imageIds,
      );

      return {
        __typename: "CreateTodoPayload" as const,
        todo: toGraphQLTodo(todo),
      };
    } catch (e) {
      if (e instanceof ValidationError) {
        return {
          __typename: "ValidationError" as const,
          category: "VALIDATION",
          message: e.message,
          code: "validation_error",
        };
      }
      return {
        __typename: "InternalError" as const,
        category: "INTERNAL",
        message: "Todo作成に失敗しました",
        code: "internal_error",
      };
    }
  },

  updateTodo: async (
    _: unknown,
    {
      id,
      input,
      correlationId,
    }: {
      id: string;
      input: {
        todoTitle?: string;
        priority?: string;
        progress?: number;
        imageIds?: string[];
      };
      correlationId: string;
    },
    context: GraphQLContext,
  ) => {
    const authError = requireAuth(context);
    if (authError) return authError;

    if (!context.user) return authError;

    try {
      const todo = await todoService.updateTodo(
        {
          id,
          ...(input.todoTitle && { todo_title: input.todoTitle }),
          ...(input.priority && {
            priority: input.priority as "HIGH" | "MEDIUM" | "LOW",
          }),
          ...(input.progress !== undefined && { progress: input.progress }),
        },
        context.user.id,
        correlationId,
        input.imageIds,
      );

      return {
        __typename: "UpdateTodoPayload" as const,
        todo: toGraphQLTodo(todo),
      };
    } catch (e) {
      if (e instanceof NotFoundError) {
        return {
          __typename: "NotFoundError" as const,
          category: "NOT_FOUND",
          message: e.message,
          code: "not_found",
        };
      }
      if (e instanceof ValidationError) {
        return {
          __typename: "ValidationError" as const,
          category: "VALIDATION",
          message: e.message,
          code: "validation_error",
        };
      }
      return {
        __typename: "InternalError" as const,
        category: "INTERNAL",
        message: "Todo更新に失敗しました",
        code: "internal_error",
      };
    }
  },

  deleteTodo: async (
    _: unknown,
    { id, correlationId }: { id: string; correlationId: string },
    context: GraphQLContext,
  ) => {
    const authError = requireAuth(context);
    if (authError) return authError;

    if (!context.user) return authError;

    try {
      const deleted = await todoService.deleteTodo(id, context.user.id, correlationId);
      return {
        __typename: "DeleteTodoPayload" as const,
        todo: toGraphQLTodo(deleted),
        deletedId: id,
        message: "Todoを削除しました",
      };
    } catch {
      return {
        __typename: "InternalError" as const,
        category: "INTERNAL",
        message: "Todo削除に失敗しました",
        code: "internal_error",
      };
    }
  },
};