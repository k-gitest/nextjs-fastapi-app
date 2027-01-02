import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, waitFor, act, cleanup } from "@testing-library/react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useDeleteTodo } from "@/features/todos/hooks/useDeleteTodo";
import { useIsDeletingTodo } from "@/features/todos/hooks/useIsDeletingTodo";
import { useTodoSearch } from "@/features/todos/hooks/useTodoSearch";
import { todoQueryKey } from "@/features/todos/lib/queryKeys";
import { DEFAULT_TODO_FILTERS } from "@/features/todos/types";
import { createQueryClientWrapper } from "@tests/test-utils/vitest-util";
import type { SimilarTodosResponse } from "@/features/todos/types";

const searchResponse: SimilarTodosResponse = {
  results: [
    { id: "clx1111", score: 0.92, title: "テストタスク1", priority: "HIGH", progress: 50 },
    { id: "clx2222", score: 0.81, title: "テストタスク2", priority: "MEDIUM", progress: 0 },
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

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const noContent = () => new Response(null, { status: 204 });
const failed = () => new Response(null, { status: 500 });

const setup = () => {
  const api = holdFetch();
  const { Wrapper, queryClient } = createQueryClientWrapper();
  const view = renderHook(
    ({ query }) => ({
      search: useTodoSearch(query),
      first: useDeleteTodo(),
      second: useDeleteTodo(),
      isFirstDeleting: useIsDeletingTodo("clx1111"),
      isSecondDeleting: useIsDeletingTodo("clx2222"),
    }),
    { wrapper: Wrapper, initialProps: { query: "テスト" } },
  );
  const ids = () => view.result.current.search.data?.results.map((t) => t.id);
  const ready = async () => {
    await waitFor(() => expect(api.searches).toHaveLength(1));
    api.searches[0](json(searchResponse));
    await waitFor(() => expect(ids()).toHaveLength(2));
  };
  return { ...api, ...view, queryClient, ids, ready };
};

describe("useDeleteTodo: 削除中の状態と検索キャッシュ", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("削除中は検索結果に残して削除中と判定し、成功後に除去して再取得する", async () => {
    const { searches, deletes, result, ids, ready } = setup();
    await ready();

    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(result.current.isFirstDeleting).toBe(true));
    expect(result.current.isSecondDeleting).toBe(false);
    expect(ids()).toHaveLength(2);

    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](noContent());

    await waitFor(() => expect(searches).toHaveLength(2));
    // 再取得の応答を返す前に除去されている
    await waitFor(() => expect(ids()).toEqual(["clx2222"]));
    expect(result.current.search.data?.count).toBe(1);
    expect(result.current.isFirstDeleting).toBe(false);
  });

  it("失敗した場合は残し、削除中を解除して再取得する", async () => {
    const { searches, deletes, result, ids, ready } = setup();
    await ready();

    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](failed());

    await waitFor(() => expect(searches).toHaveLength(2));
    expect(result.current.isFirstDeleting).toBe(true);
    searches[1](json(searchResponse));
    await waitFor(() => expect(result.current.isFirstDeleting).toBe(false));
    expect(ids()).toEqual(["clx1111", "clx2222"]);
  });

  it("後から呼び出したコンポーネントでも削除中と判定する", async () => {
    const { deletes, result, ready, queryClient } = setup();
    await ready();
    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));

    const other = renderHook(() => useIsDeletingTodo("clx1111"), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    expect(other.result.current).toBe(true);
    deletes[0](noContent());
    await waitFor(() => expect(other.result.current).toBe(false));
  });

  it("削除前に始まった検索の応答で、削除済みTodoが復活しない", async () => {
    const { searches, deletes, result, ids } = setup();
    await waitFor(() => expect(searches).toHaveLength(1));

    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](noContent());

    await waitFor(() => expect(searches).toHaveLength(2));
    searches[0](json(searchResponse)); // 中断済みの応答
    searches[1](json({ ...searchResponse, results: [searchResponse.results[1]], count: 1 }));

    await waitFor(() => expect(ids()).toEqual(["clx2222"]));
  });

  it("非表示の検索キャッシュからも除去し、再検索で表示されない", async () => {
    const { searches, deletes, result, rerender, ids, ready } = setup();
    await ready();
    rerender({ query: "" });

    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes).toHaveLength(1));
    deletes[0](noContent());
    await waitFor(() => expect(result.current.first.isSuccess).toBe(true));
    expect(searches).toHaveLength(1);

    rerender({ query: "テスト" });
    expect(ids()).toEqual(["clx2222"]);
  });

  it.each([
    { name: "両方成功", statuses: [204, 204], expected: [] },
    { name: "先が成功し後が失敗", statuses: [204, 500], expected: ["clx2222"] },
    { name: "先が失敗し後が成功", statuses: [500, 204], expected: ["clx1111"] },
    { name: "両方失敗", statuses: [500, 500], expected: ["clx1111", "clx2222"] },
  ])("並行した削除: $name", async ({ statuses, expected }) => {
    const { searches, deletes, result, ids, ready } = setup();
    await ready();

    act(() => result.current.first.mutate("clx1111"));
    act(() => result.current.second.mutate("clx2222"));
    await waitFor(() => expect(deletes).toHaveLength(2));
    let answered = 1; // 検索の再取得には、サーバーで残っている結果を返す
    let remaining = searchResponse.results;
    const answerSearches = () => {
      for (; answered < searches.length; answered += 1) {
        searches[answered](json({ ...searchResponse, results: remaining, count: remaining.length }));
      }
    };
    const respond = (i: number) => {
      if (statuses[i] === 204) {
        remaining = remaining.filter((t) => t.id !== searchResponse.results[i].id);
      }
      deletes[i](new Response(null, { status: statuses[i] }));
    };
    const finished = (value: () => boolean) =>
      waitFor(() => {
        answerSearches();
        expect(value()).toBe(false);
      });

    respond(0);
    await finished(() => result.current.isFirstDeleting);
    // 後の削除は、完了するまで削除中のまま
    expect(result.current.isSecondDeleting).toBe(true);

    respond(1);
    await finished(() => result.current.isSecondDeleting);
    await waitFor(() => expect(ids()).toEqual(expected));
  });
});

// 表示中の一覧を持つ構成。サーバーは、削除が確定したTodoを返さない
const setupList = () => {
  let serverIds = ["clx1111", "clx2222"];
  // committedは、サーバー側で削除が確定したか（応答のstatusとは別に指定できる）
  const deletes = new Map<string, (status: number, committed?: boolean) => void>();
  const lists: (() => void)[] = [];
  let holdList = false;
  const listResponse = (ids: string[]) => json(ids.map((id) => ({ id })));
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    if (init?.method === "DELETE") {
      const id = String(input).split("/").pop()!;
      return new Promise<Response>((resolve) =>
        deletes.set(id, (status, committed = status === 204) => {
          if (committed) serverIds = serverIds.filter((x) => x !== id);
          resolve(new Response(null, { status }));
        }),
      );
    }
    if (!holdList) return Promise.resolve(listResponse(serverIds));
    const snapshot = [...serverIds]; // 応答は、リクエスト時点の内容
    return new Promise<Response>((resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      );
      lists.push(() => resolve(listResponse(snapshot)));
    });
  });

  const { Wrapper, queryClient } = createQueryClientWrapper();
  const view = renderHook(
    ({ completedOnly }) => {
      const filters = { ...DEFAULT_TODO_FILTERS, completedOnly };
      return {
        list: useQuery({
          queryKey: todoQueryKey(filters),
          queryFn: async ({ signal }): Promise<{ id: string }[]> =>
            (await fetch("/api/todos", { signal })).json(),
        }),
        first: useDeleteTodo(),
        second: useDeleteTodo(),
        isFirstDeleting: useIsDeletingTodo("clx1111"),
        isSecondDeleting: useIsDeletingTodo("clx2222"),
      };
    },
    { wrapper: Wrapper, initialProps: { completedOnly: false } },
  );
  const ids = () => view.result.current.list.data?.map((t) => t.id);
  return {
    ...view,
    queryClient,
    ids,
    deletes,
    lists,
    hold: () => {
      holdList = true;
    },
  };
};

describe("useDeleteTodo: 一覧キャッシュ", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each([
    { name: "両方成功", statuses: [204, 204], expected: [] },
    { name: "先が成功し後が失敗", statuses: [204, 500], expected: ["clx2222"] },
    { name: "先が失敗し後が成功", statuses: [500, 204], expected: ["clx1111"] },
    { name: "両方失敗", statuses: [500, 500], expected: ["clx1111", "clx2222"] },
  ])("並行した削除: $name", async ({ statuses, expected }) => {
    const { deletes, result, ids } = setupList();
    await waitFor(() => expect(ids()).toHaveLength(2));

    act(() => result.current.first.mutate("clx1111"));
    act(() => result.current.second.mutate("clx2222"));
    await waitFor(() => expect(deletes.size).toBe(2));
    expect(ids()).toHaveLength(2);

    act(() => deletes.get("clx1111")!(statuses[0]));
    await waitFor(() => expect(result.current.isFirstDeleting).toBe(false));
    await waitFor(() => expect(result.current.list.isFetching).toBe(false));
    // 後の削除は、再取得の後も削除中のまま一覧に残る
    expect(result.current.isSecondDeleting).toBe(true);
    expect(ids()).toContain("clx2222");

    act(() => deletes.get("clx2222")!(statuses[1]));
    await waitFor(() => expect(result.current.isSecondDeleting).toBe(false));
    await waitFor(() => expect(ids()).toEqual(expected));
  });

  it("応答が失われた場合は、進行中の初回取得を中断して取り直し、完了まで削除中のままにする", async () => {
    const { deletes, lists, hold, result, rerender, ids } = setupList();
    await waitFor(() => expect(ids()).toHaveLength(2));

    act(() => result.current.first.mutate("clx1111"));
    await waitFor(() => expect(deletes.size).toBe(1));
    hold();
    rerender({ completedOnly: true }); // 削除の確定前に始まる初回取得
    await waitFor(() => expect(lists).toHaveLength(1));

    // サーバー側では削除が確定し、クライアントには500が返る
    act(() => deletes.get("clx1111")!(500, true));
    await waitFor(() => expect(lists).toHaveLength(2));
    await act(() => new Promise<void>((r) => setTimeout(r, 20)));
    expect(result.current.isFirstDeleting).toBe(true);
    expect(result.current.first.isError).toBe(false);

    act(() => lists[0]()); // 中断済みの古い応答
    act(() => lists[1]());

    await waitFor(() => expect(ids()).toEqual(["clx2222"]));
    await waitFor(() => expect(result.current.isFirstDeleting).toBe(false));
    expect(result.current.first.isError).toBe(true);
  });
});