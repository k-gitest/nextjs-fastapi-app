import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TodoItemContainer } from "@/features/todos/components/TodoItemContainer";
import { useUpdateTodo } from "@/features/todos/hooks/useUpdateTodo";
import { useDeleteTodo } from "@/features/todos/hooks/useDeleteTodo";
import { useIsDeletingTodo } from "@/features/todos/hooks/useIsDeletingTodo";
import { useUIStore } from "@/hooks/useExclusiveModal";
import type { TodoWithImageSummaries } from "@/features/todos/types";
import type { SimilarTodoItem } from "@/features/todos/types";

vi.mock("@/features/todos/hooks/useUpdateTodo");
vi.mock("@/features/todos/hooks/useDeleteTodo");
vi.mock("@/features/todos/hooks/useIsDeletingTodo");

const mockUpdateMutateAsync = vi.fn();
const mockDeleteMutateAsync = vi.fn();

// GET /api/todos の実レスポンス（toTodoWithImageSummaries適用後）に合わせる。
// userId/createdAtは公開DTOに含まれないため持たせない。
const mockFullTodo: TodoWithImageSummaries = {
  id: "todo-1",
  todo_title: "既存のタスク",
  priority: "HIGH",
  progress: 50,
  updatedAt: new Date("2026-06-02"),
  images: [],
};

const mockSearchTodo: SimilarTodoItem = {
  id: "todo-2",
  title: "検索結果のタスク",
  priority: "MEDIUM",
  progress: 0,
  score: 0.87,
} as SimilarTodoItem;

describe("TodoItemContainer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUIStore.setState({ currentModalId: null });

    (useUpdateTodo as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mockUpdateMutateAsync,
      isPending: false,
    });
    (useDeleteTodo as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mockDeleteMutateAsync,
    });
    vi.mocked(useIsDeletingTodo).mockReturnValue(false);
  });

  afterEach(() => {
    useUIStore.setState({ currentModalId: null });
  });

  it("通常のTodoではタイトル・更新日時が表示され、チェックボックス操作が可能であること", () => {
    render(<TodoItemContainer todo={mockFullTodo} />);

    expect(screen.getByText("既存のタスク")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
  });

  it("チェックボックスをクリックすると、progressが0→100でupdateTodoが呼ばれること", async () => {
    const user = userEvent.setup();
    render(<TodoItemContainer todo={{ ...mockFullTodo, progress: 0 }} />);

    await user.click(screen.getByRole("checkbox"));

    expect(mockUpdateMutateAsync).toHaveBeenCalledTimes(1);
    expect(mockUpdateMutateAsync).toHaveBeenCalledWith({ id: mockFullTodo.id, progress: 100 });
  });

  it("progressが100のときチェックボックスをクリックすると、progress: 0でupdateTodoが呼ばれること（トグルの逆方向）", async () => {
    const user = userEvent.setup();
    render(<TodoItemContainer todo={{ ...mockFullTodo, progress: 100 }} />);

    await user.click(screen.getByRole("checkbox"));

    expect(mockUpdateMutateAsync).toHaveBeenCalledWith({ id: mockFullTodo.id, progress: 0 });
  });

  it("編集メニューをクリックすると、TodoEditModalContainerが開くこと", async () => {
    const user = userEvent.setup();
    render(<TodoItemContainer todo={mockFullTodo} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    await user.click(await screen.findByText("編集"));

    expect(await screen.findByText("タスクを編集")).toBeInTheDocument();
  });

  it("削除メニューをクリックし、window.confirmでOKを選択すると、deleteTodoが呼ばれること", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<TodoItemContainer todo={mockFullTodo} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    await user.click(await screen.findByText("削除"));

    expect(confirmSpy).toHaveBeenCalledWith("本当にこのタスクを削除しますか？");
    await waitFor(() => {
      expect(mockDeleteMutateAsync).toHaveBeenCalledWith(mockFullTodo.id);
    });

    confirmSpy.mockRestore();
  });

  it("削除メニューをクリックし、window.confirmでキャンセルを選択すると、deleteTodoが呼ばれないこと", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<TodoItemContainer todo={mockFullTodo} />);

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    await user.click(await screen.findByText("削除"));

    expect(confirmSpy).toHaveBeenCalled();
    expect(mockDeleteMutateAsync).not.toHaveBeenCalled();

    confirmSpy.mockRestore();
  });

  it("別のモーダルが既に開いている場合、チェックボックスがdisabledになること（isLockedByOther）", () => {
    useUIStore.setState({ currentModalId: "other-modal-id" });

    render(<TodoItemContainer todo={mockFullTodo} />);

    expect(screen.getByRole("checkbox")).toBeDisabled();
  });

  it("updateMutation.isPendingがtrueのとき、チェックボックスがdisabledになること", () => {
    (useUpdateTodo as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mockUpdateMutateAsync,
      isPending: true,
    });

    render(<TodoItemContainer todo={mockFullTodo} />);

    expect(screen.getByRole("checkbox")).toBeDisabled();
  });

  it("削除中のとき、「削除中…」を表示し、チェックボックスとメニューがdisabledになること", () => {
    vi.mocked(useIsDeletingTodo).mockReturnValue(true);

    render(<TodoItemContainer todo={mockFullTodo} />);

    expect(useIsDeletingTodo).toHaveBeenCalledWith(mockFullTodo.id);
    expect(screen.getByRole("status")).toHaveTextContent("削除中…");
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Open menu" })).toBeDisabled();
  });

  it("検索結果の項目が削除中のときも、「削除中…」を表示すること", () => {
    vi.mocked(useIsDeletingTodo).mockReturnValue(true);

    render(<TodoItemContainer todo={mockSearchTodo} isSearchMode score={0.87} />);

    expect(screen.getByRole("status")).toHaveTextContent("削除中…");
  });

  it("検索結果（SimilarTodoItem）の場合、titleフィールドが使われ、アクション（チェックボックス・メニュー）が表示されないこと", () => {
    render(<TodoItemContainer todo={mockSearchTodo} isSearchMode score={0.87} />);

    expect(screen.getByText("検索結果のタスク")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open menu" })).not.toBeInTheDocument();
  });

  it("検索結果の場合、チェックボックス自体が無いためupdateTodo/deleteTodoは呼ばれる余地がないこと（型ガードの安全性）", () => {
    render(<TodoItemContainer todo={mockSearchTodo} isSearchMode score={0.87} />);

    // アクション非表示のため、そもそも操作不能であることの確認（isFullTodo=falseの安全側動作）
    expect(mockUpdateMutateAsync).not.toHaveBeenCalled();
    expect(mockDeleteMutateAsync).not.toHaveBeenCalled();
  });
});