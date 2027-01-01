import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act, cleanup } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@tests/mocks/server";
import { useTodo } from "@/features/todos/hooks/useTodo";
import { useTodoSearch } from "@/features/todos/hooks/useTodoSearch";
import { useCreateTodo } from "@/features/todos/hooks/useCreateTodo";
import { useUpdateTodo } from "@/features/todos/hooks/useUpdateTodo";
import { useDeleteTodo } from "@/features/todos/hooks/useDeleteTodo";
import {
  queryClientWrapper,
  createQueryClientWrapper,
} from "@tests/test-utils/vitest-util";
import type { Todo, SimilarTodosResponse } from "@/features/todos/types";
import { todoQueryKey } from "@/features/todos/lib/queryKeys";
import { DEFAULT_TODO_FILTERS } from "@/features/todos/types";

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

const useTodoWithDelete = () => ({
  todos: useTodo().todos,
  deleteMutation: useDeleteTodo(),
});

const searchResponse: SimilarTodosResponse = {
  results: [
    {
      id: "clx1111",
      score: 0.92,
      title: "テストタスク1",
      priority: "HIGH",
      progress: 50,
    },
    {
      id: "clx2222",
      score: 0.81,
      title: "テストタスク2",
      priority: "MEDIUM",
      progress: 0,
    },
  ],
  count: 2,
  query: "テスト",
};

// fetchを差し替え、各リクエストの応答をテストから任意のタイミングで返す
const holdFetch = () => {
  const searches: ((res: Response) => void)[] = [];
  const deletes: ((res: Response) => void)[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(
    (_input, init) =>
      new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
        (init?.method === "DELETE" ? deletes : searches).push(resolve);
      }),
  );
  return { searches, deletes };
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 });
const noContent = () => new Response(null, { status: 204 });

const setup = () => {
  const api = holdFetch();
  const { Wrapper, queryClient } = createQueryClientWrapper();
  const view = renderHook(
    ({ query }) => ({ search: useTodoSearch(query), remove: useDeleteTodo() }),
    { wrapper: Wrapper, initialProps: { query: "テスト" } },
  );
  const ids = () => view.result.current.search.data?.results.map((t) => t.id);
  return { ...api, ...view, queryClient, ids };
};

describe("useDeleteTodo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Todo削除が成功する", async () => {
    server.use(
      http.get("*/api/todos", () => HttpResponse.json(mockTodos)),
      http.delete(
        "*/api/todos/:id",
        () => new HttpResponse(null, { status: 204 }),
      ),
    );

    const { result } = renderHook(() => useTodoWithDelete(), {
      wrapper: queryClientWrapper(),
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });

    await act(async () => {
      await result.current.deleteMutation.mutateAsync("clx1111");
    });

    await waitFor(() => {
      expect(result.current.deleteMutation.isSuccess).toBe(true);
    });
  });

  it("削除中は楽観的更新でリストから除外される", async () => {
    server.use(
      http.get("*/api/todos", () => HttpResponse.json(mockTodos)),
      http.delete("*/api/todos/:id", async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const { result } = renderHook(() => useTodoWithDelete(), {
      wrapper: queryClientWrapper(),
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });

    act(() => {
      result.current.deleteMutation.mutate("clx1111");
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(1);
      expect(
        result.current.todos.find((t) => t.id === "clx1111"),
      ).toBeUndefined();
    });
  });

  it("削除失敗時はロールバックされる", async () => {
    server.use(
      http.get("*/api/todos", () => HttpResponse.json(mockTodos)),
      http.delete("*/api/todos/:id", () =>
        HttpResponse.json({ error: "Server Error" }, { status: 500 }),
      ),
    );

    const { result } = renderHook(() => useTodoWithDelete(), {
      wrapper: queryClientWrapper(),
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });

    await act(async () => {
      try {
        await result.current.deleteMutation.mutateAsync("clx1111");
      } catch {
        // エラーは期待通り
      }
    });

    await waitFor(() => {
      expect(result.current.todos).toHaveLength(2);
    });
  });
});

describe("useDeleteTodo: 検索キャッシュ", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("表示中の検索結果から、削除の完了を待たずに除去し、完了後に再取得する", async () => {
    const { searches, deletes, result, ids } = setup();
    await waitFor(() => expect(searches).toHaveLength(1));
    searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));

    act(() => result.current.remove.mutate("clx1111"));

    await waitFor(() => expect(ids()).toEqual(["clx2222"]));
    expect(result.current.search.data?.count).toBe(1);

    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](noContent());

    // 再取得の応答を返す前も、削除済みTodoは表示されない
    await waitFor(() => expect(searches).toHaveLength(2));
    expect(ids()).toEqual(["clx2222"]);
  });

  it("検索欄を消してから削除し、再検索しても削除済みTodoが表示されない", async () => {
    const { searches, deletes, result, rerender, ids } = setup();
    await waitFor(() => expect(searches).toHaveLength(1));
    searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));

    rerender({ query: "" });
    act(() => result.current.remove.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](noContent());
    await waitFor(() => expect(result.current.remove.isSuccess).toBe(true));

    // 非表示の検索は再取得しない
    expect(searches).toHaveLength(1);

    rerender({ query: "テスト" });
    // 再取得の応答は返していない
    expect(ids()).toEqual(["clx2222"]);
  });

  it("削除失敗時は検索結果とcountが元に戻る", async () => {
    const { searches, deletes, result, ids } = setup();
    await waitFor(() => expect(searches).toHaveLength(1));
    searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));

    act(() => result.current.remove.mutate("clx1111"));
    await waitFor(() => expect(ids()).toHaveLength(1));
    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](new Response(null, { status: 500 }));

    await waitFor(() => expect(ids()).toEqual(["clx1111", "clx2222"]));
    expect(result.current.search.data?.count).toBe(2);
  });

  it("削除前に始まった検索の応答で、削除済みTodoが復活しない", async () => {
    const { searches, deletes, result, ids } = setup();
    await waitFor(() => expect(searches).toHaveLength(1));

    act(() => result.current.remove.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));
    searches[0](json(searchResponse)); // 中断済みの応答
    // 応答が反映される時間を置いてから、削除を完了させる
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(ids()).toBeUndefined();
    deletes[0](noContent());

    await waitFor(() => expect(searches).toHaveLength(2));
    expect(ids()).toBeUndefined();

    searches[1](
      json({
        ...searchResponse,
        results: [searchResponse.results[1]],
        count: 1,
      }),
    );
    await waitFor(() => expect(ids()).toEqual(["clx2222"]));
  });

  it("削除中に始まった検索は、削除の完了後に取り直す", async () => {
    const { searches, deletes, result, rerender, ids } = setup();
    await waitFor(() => expect(searches).toHaveLength(1));
    searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));

    rerender({ query: "" });
    act(() => result.current.remove.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));

    rerender({ query: "別の検索" }); // 削除の確定前に始まる初回取得
    await waitFor(() => expect(searches).toHaveLength(2));
    deletes[0](noContent());

    await waitFor(() => expect(searches).toHaveLength(3));
    searches[2](
      json({
        ...searchResponse,
        results: [searchResponse.results[1]],
        count: 1,
      }),
    );
    await waitFor(() => expect(ids()).toEqual(["clx2222"]));
  });
});

// 同じQueryClientで2件の削除を並行させる（コンポーネントごとに別のmutationになる）
const setupTwoDeletes = () => {
  const api = holdFetch();
  const { Wrapper, queryClient } = createQueryClientWrapper();
  const view = renderHook(
    ({ query }) => ({
      search: useTodoSearch(query),
      first: useDeleteTodo(),
      second: useDeleteTodo(),
    }),
    { wrapper: Wrapper, initialProps: { query: "テスト" } },
  );
  const ids = () => view.result.current.search.data?.results.map((t) => t.id);
  const removeBoth = async (deletes: unknown[]) => {
    act(() => view.result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));
    act(() => view.result.current.second.mutate("clx2222"));
    await waitFor(() => expect(deletes).toHaveLength(2));
  };
  const settled = (count: number) =>
    waitFor(() => {
      const { first, second } = view.result.current;
      expect([first, second].filter((m) => m.isSuccess || m.isError)).toHaveLength(count);
    });
  return { ...api, ...view, queryClient, ids, removeBoth, settled };
};

describe("useDeleteTodo: 並行削除のロールバック", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("並行した削除が両方失敗しても、検索結果が元の順で戻る", async () => {
    const { searches, deletes, rerender, ids, removeBoth, settled } = setupTwoDeletes();
    await waitFor(() => expect(searches).toHaveLength(1));
    searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));
    rerender({ query: "" }); // 非表示にして、再取得ではなくロールバックの結果を確認する

    await removeBoth(deletes);
    deletes[0](new Response(null, { status: 500 }));
    await settled(1);
    deletes[1](new Response(null, { status: 500 }));
    await settled(2);

    rerender({ query: "テスト" });
    expect(ids()).toEqual(["clx1111", "clx2222"]);
  });

  it("並行した削除の片方だけが失敗しても、成功した側は復活しない", async () => {
    const { searches, deletes, rerender, ids, removeBoth, settled } = setupTwoDeletes();
    await waitFor(() => expect(searches).toHaveLength(1));
    searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));
    rerender({ query: "" }); // 非表示にして、再取得ではなくロールバックの結果を確認する

    await removeBoth(deletes);
    deletes[0](new Response(null, { status: 500 }));
    await settled(1);
    deletes[1](noContent());
    await settled(2);

    rerender({ query: "テスト" });
    expect(ids()).toEqual(["clx1111"]);
  });
});

describe("useDeleteTodo: 並行削除の再取得", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const start = async () => {
    const api = setupTwoDeletes();
    await waitFor(() => expect(api.searches).toHaveLength(1));
    api.searches[0](json(searchResponse));
    await waitFor(() => expect(api.ids()).toHaveLength(2));
    await api.removeBoth(api.deletes);
    return api;
  };

  it("先に完了した削除では再取得せず、削除中のTodoは戻らない", async () => {
    const { searches, deletes, ids, settled } = await start();

    deletes[0](noContent());
    await settled(1);
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(searches).toHaveLength(1);
    expect(ids()).toEqual([]);

    deletes[1](noContent());
    await waitFor(() => expect(searches).toHaveLength(2));
  });

  it("2件の応答が同時に返っても再取得する", async () => {
    const { searches, deletes, settled } = await start();

    deletes[0](noContent());
    deletes[1](noContent());
    await settled(2);

    await waitFor(() => expect(searches).toHaveLength(2));
  });
});

describe("useDeleteTodo: 並行削除の一覧ロールバック", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const listKey = todoQueryKey(DEFAULT_TODO_FILTERS);
  const todos = [{ id: "clx1111" }, { id: "clx2222" }, { id: "clx3333" }];

  it.each([
    { name: "A→Bの順に失敗", order: [0, 1], statuses: [500, 500], expected: ["clx1111", "clx2222", "clx3333"] },
    { name: "B→Aの順に失敗", order: [1, 0], statuses: [500, 500], expected: ["clx1111", "clx2222", "clx3333"] },
    { name: "Aだけ失敗", order: [0, 1], statuses: [500, 204], expected: ["clx1111", "clx3333"] },
    { name: "Bだけ失敗", order: [0, 1], statuses: [204, 500], expected: ["clx2222", "clx3333"] },
  ])("$name", async ({ order, statuses, expected }) => {
    const { deletes, queryClient, removeBoth, settled } = setupTwoDeletes();
    queryClient.setQueryData(listKey, todos);
    await removeBoth(deletes);

    for (const [done, i] of order.entries()) {
      deletes[i](new Response(null, { status: statuses[i] }));
      await settled(done + 1);
    }

    const ids = queryClient.getQueryData<{ id: string }[]>(listKey)?.map((t) => t.id);
    expect(ids).toEqual(expected);
  });
});

describe("useDeleteTodo: 削除が重なる順序", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const ready = async () => {
    const t = setupTwoDeletes();
    await waitFor(() => expect(t.searches).toHaveLength(1));
    t.searches[0](json(searchResponse));
    await waitFor(() => expect(t.ids()).toHaveLength(2));
    return t;
  };
  const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));

  it("先の削除の中断が終わる前に次の削除が始まっても、再取得しない", async () => {
    const { searches, deletes, result, queryClient, ids } = await ready();
    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));

    // 先の削除のonSettledが呼ぶcancelQueriesの完了を保留する
    const cancel = queryClient.cancelQueries.bind(queryClient);
    let release: (() => void) | undefined;
    vi.spyOn(queryClient, "cancelQueries").mockImplementationOnce((filters) => {
      const done = cancel(filters);
      return new Promise<void>((resolve) => {
        release = () => void done.then(resolve);
      });
    });
    deletes[0](noContent());
    await waitFor(() => expect(release).toBeDefined());

    act(() => result.current.second.mutate("clx2222"));
    await waitFor(() => expect(deletes).toHaveLength(2));
    release?.();
    await tick();

    expect(searches).toHaveLength(1);
    expect(ids()).toEqual([]);

    deletes[1](noContent());
    await waitFor(() => expect(searches).toHaveLength(2));
  });

  it.each([
    { name: "失敗", status: 500, expected: ["clx1111", "clx2222"] },
    { name: "成功", status: 204, expected: ["clx2222"] },
  ])("同じTodoの重複削除は1回のリクエストにまとめ、$name時も食い違わない", async ({ status, expected }) => {
    const { searches, deletes, result, queryClient, ids, settled } = await ready();
    const listKey = todoQueryKey(DEFAULT_TODO_FILTERS);
    queryClient.setQueryData(listKey, [{ id: "clx1111" }, { id: "clx2222" }]);

    act(() => {
      result.current.first.mutate("clx1111");
      result.current.second.mutate("clx1111");
    });
    await waitFor(() => expect(deletes).toHaveLength(1));
    await tick();
    expect(deletes).toHaveLength(1);
    deletes[0](new Response(null, { status }));
    await settled(2);

    const list = queryClient.getQueryData<{ id: string }[]>(listKey)?.map((t) => t.id);
    expect(list).toEqual(expected);
    expect(ids()).toEqual(expected);
    // 2つのmutationが完了しても、再取得は1回だけ
    await tick();
    expect(searches).toHaveLength(2);
  });
});

describe("削除中に作成・更新が完了する場合", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(["作成", "更新"])("%sが完了しても再取得せず、削除中のTodoは戻らない", async (kind) => {
    let searchCount = 0;
    let finishDelete: ((res: Response) => void) | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      if (init?.method === "DELETE") {
        return new Promise<Response>((resolve) => (finishDelete = resolve));
      }
      if (init?.method) return json({ id: "clx9999" });
      searchCount += 1;
      return json(searchResponse); // 削除の確定前なので、削除対象も返る
    });
    const { Wrapper } = createQueryClientWrapper();
    const { result } = renderHook(
      () => ({
        search: useTodoSearch("テスト"),
        remove: useDeleteTodo(),
        create: useCreateTodo(),
        update: useUpdateTodo(),
      }),
      { wrapper: Wrapper },
    );
    const ids = () => result.current.search.data?.results.map((t) => t.id);
    await waitFor(() => expect(ids()).toHaveLength(2));

    act(() => result.current.remove.mutate("clx1111"));
    await waitFor(() => expect(finishDelete).toBeDefined());
    await act(async () => {
      if (kind === "作成") await result.current.create.mutateAsync({ todo_title: "新規" });
      else await result.current.update.mutateAsync({ id: "clx2222", todo_title: "更新" });
    });
    await act(() => new Promise<void>((r) => setTimeout(r, 20)));

    expect(searchCount).toBe(1);
    expect(ids()).toEqual(["clx2222"]);

    finishDelete?.(noContent());
    await waitFor(() => expect(searchCount).toBe(2));
  });
});

describe("削除中に同じTodoの更新が成功し、削除が失敗した場合", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("検索結果は更新後の値になる", async () => {
    let title = "テストタスク1";
    let finishDelete: ((res: Response) => void) | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      if (init?.method === "DELETE") {
        return new Promise<Response>((resolve) => (finishDelete = resolve));
      }
      if (init?.method === "PATCH") {
        title = "更新済みタスク";
        return json({ id: "clx1111" });
      }
      return json({
        ...searchResponse,
        results: [{ ...searchResponse.results[0], title }],
        count: 1,
      });
    });
    const { Wrapper } = createQueryClientWrapper();
    const { result } = renderHook(
      () => ({
        search: useTodoSearch("テスト"),
        remove: useDeleteTodo(),
        update: useUpdateTodo(),
      }),
      { wrapper: Wrapper },
    );
    const titles = () => result.current.search.data?.results.map((t) => t.title);
    await waitFor(() => expect(titles()).toEqual(["テストタスク1"]));

    act(() => result.current.remove.mutate("clx1111"));
    await waitFor(() => expect(finishDelete).toBeDefined());
    await act(async () => {
      await result.current.update.mutateAsync({ id: "clx1111", todo_title: "更新済みタスク" });
    });
    finishDelete?.(new Response(null, { status: 500 }));

    await waitFor(() => expect(titles()).toEqual(["更新済みタスク"]));
  });
});