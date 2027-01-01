import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { useTodo } from "@/features/todos/hooks/useTodo";
import { useCreateTodo } from "@/features/todos/hooks/useCreateTodo";
import { useTodoSearch } from "@/features/todos/hooks/useTodoSearch";
import {
  queryClientWrapper,
  createQueryClientWrapper,
} from "@tests/test-utils/vitest-util";
import { todoSearchQueryKey } from "@/features/todos/lib/queryKeys";
import type { Todo } from "@/features/todos/types";

const mockTodos: Todo[] = [
  {
    id: "clx1111",
    todo_title: "テストタスク1",
    priority: "HIGH",
    progress: 50,
    updatedAt: new Date(),
  },
  {
    id: "clx2222",
    todo_title: "テストタスク2",
    priority: "MEDIUM",
    progress: 0,
    updatedAt: new Date(),
  },
];

const mockCreatedTodo: Todo = {
  id: "clxnew",
  todo_title: "新しいタスク",
  priority: "LOW",
  progress: 0,
  updatedAt: new Date(),
};

const useTodoWithCreate = () => ({
  todos: useTodo().todos,
  createMutation: useCreateTodo(),
});

describe("useCreateTodo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Todo作成が成功する", async () => {
    server.use(
      http.get("*/api/todos", () => HttpResponse.json(mockTodos)),
      http.post("*/api/todos", () =>
        HttpResponse.json(mockCreatedTodo, { status: 201 }),
      ),
    );

    const { result } = renderHook(() => useTodoWithCreate(), {
      wrapper: queryClientWrapper(),
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });

    await act(async () => {
      await result.current.createMutation.mutateAsync({
        todo_title: "新しいタスク",
        priority: "LOW",
        progress: 0,
      });
    });

    await waitFor(() => {
      expect(result.current.createMutation.isSuccess).toBe(true);
    });
  });

  // 作成時は楽観的更新を行わず、onSettledでのinvalidateQueriesによる
  // 再取得後に一覧へ反映される設計のため。
  it("作成完了後、invalidateによる再取得でリストに反映される", async () => {
    let fetchCount = 0;

    server.use(
      http.get("*/api/todos", () => {
        fetchCount += 1;
        // 1回目（初期表示）は既存2件、2回目以降（作成後のinvalidate）は
        // 新規Todoを含む3件を返す
        if (fetchCount === 1) {
          return HttpResponse.json(mockTodos);
        }
        return HttpResponse.json([...mockTodos, mockCreatedTodo]);
      }),
      http.post("*/api/todos", () =>
        HttpResponse.json(mockCreatedTodo, { status: 201 }),
      ),
    );

    const { result } = renderHook(() => useTodoWithCreate(), {
      wrapper: queryClientWrapper(),
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });

    await act(async () => {
      await result.current.createMutation.mutateAsync({
        todo_title: "新しいタスク",
        priority: "LOW",
        progress: 0,
      });
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(3);
      expect(
        result.current.todos.some((t) => t.todo_title === "新しいタスク"),
      ).toBe(true);
    });
  });

  // 作成時は楽観的追加をしないため、失敗時にロールバックすべき対象がない。
  // 確認すべきは「一覧が変化しないまま維持されること」。
  it("作成失敗時は一覧が変化しないこと", async () => {
    server.use(
      http.get("*/api/todos", () => HttpResponse.json(mockTodos)),
      http.post("*/api/todos", () =>
        HttpResponse.json({ error: "Server Error" }, { status: 500 }),
      ),
    );

    const { result } = renderHook(() => useTodoWithCreate(), {
      wrapper: queryClientWrapper(),
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });

    await act(async () => {
      try {
        await result.current.createMutation.mutateAsync({
          todo_title: "失敗するタスク",
          priority: "HIGH",
          progress: 0,
        });
      } catch {
        // エラーは期待通り
      }
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });
  });
});

describe("useCreateTodo: 検索キャッシュ", () => {
  afterEach(() => vi.restoreAllMocks());

  it("完了後に表示中の検索は再取得し、非表示の検索は無効化だけする", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        async () =>
          new Response(
            JSON.stringify({ results: [], count: 0, query: "テスト" }),
          ),
      );
    const searchCalls = () =>
      fetchSpy.mock.calls.filter(([url]) =>
        String(url).includes("/api/todos/search"),
      ).length;
    const { Wrapper, queryClient } = createQueryClientWrapper();
    const inactiveKey = todoSearchQueryKey("非表示", 10, 0.5);
    queryClient.setQueryData(inactiveKey, {
      results: [],
      count: 0,
      query: "非表示",
    });
    const { result } = renderHook(
      () => ({ search: useTodoSearch("テスト"), mutation: useCreateTodo() }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(result.current.search.isSuccess).toBe(true));

    await act(async () => {
      await result.current.mutation.mutateAsync({ todo_title: "新規" });
    });

    await waitFor(() => expect(searchCalls()).toBe(2));
    expect(queryClient.getQueryState(inactiveKey)?.isInvalidated).toBe(true);
  });
});
