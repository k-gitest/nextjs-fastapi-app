import { Todo as PrismaTodo, Priority } from "@repo/db";

export type { PrismaTodo };

/**
 * Todo公開DTO（REST API境界での公開契約）。
 *
 * PrismaのTodoモデルをそのまま公開せず、UIが実際に必要とするフィールドのみで
 * 構成する（README.md「公開DTOの設計原則」）。
 *
 * 除外するフィールドと理由:
 * - userId: 所有権情報。Service層内部でのownership checkにのみ必要で、
 *   UIはこの値を必要としない。
 * - createdAt: UIのどこも参照していない（一覧のソートはサーバー側の
 *   orderByで完結している）。
 *
 * 将来的にこれらのフィールドが必要になった場合は、都度この型定義を
 * 明示的に変更すること。
 *
 * このDTOはREST Route Handler境界（todoImageMapper.ts）でのみ適用する。
 * Service層・GraphQL ResolverはPrismaTodo（内部型）を扱う
 * （GraphQL側の公開フィールド整理は別Issueで扱う）。
 */
export interface Todo {
  id: string;
  todo_title: string;
  priority: Priority;
  progress: number;
  updatedAt: Date;
}

/**
 * Todoに紐付いた画像1件分の内部データ（Service層・GraphQL Resolver用）。
 *
 * Prismaの Image 型をそのまま使わず、TodoServiceがTodo画像として返す
 * フィールド（id/originalFileName/mimeType/fileSize）+ TodoImage.order を
 * 明示的に列挙する。storageKey・userId・albumId・createdAt・updatedAt等の
 * Prisma内部表現をこの型に持ち込まない。
 *
 * features/images/types の ImageSummary とは別契約（ImageSummaryは
 * usageCount等、Album/未所属一覧側の公開契約を表す。TodoImageDtoは
 * 「Todoに紐付いた画像＋order」というTodo側の契約であり、意図的に
 * 共通化しない）。
 *
 * todoService.getTodos は Prisma の image オブジェクトを丸ごと
 * スプレッドするのではなく、この4フィールド+orderを明示的に
 * マッピングして返す（Prisma生成型を内部型にも直接持ち込まないための境界）。
 *
 * REST/GraphQL双方がこの形をそのまま利用できるため（既にPrisma非依存・
 * 絞り込み済み）、旧TodoImageSummaryのような別名の軽量型は設けない。
 */
export interface TodoImageDto {
  id: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  order: number;
}

// Service層・GraphQL Resolver用の内部型（PrismaTodoベース、絞り込み前）。
export type TodoWithImages = PrismaTodo & { images: TodoImageDto[] };

// フォーム用（ユーザーが入力する値だけを抽出）
export type TodoFormValues = Pick<Todo, "todo_title" | "priority" | "progress">;

/**
 * Todo作成の入力契約（REST/GraphQL共通のServiceインターフェース）。
 *
 * 旧: Prisma.TodoUncheckedCreateInput をそのまま転用していたが、
 * DB書き込みモデルとアプリケーションの入力契約を同一視しない方針に変更した。
 *
 * 役割分担:
 * - CreateTodoInput: Serviceの受け口としてのTypeScript型（このファイル）
 * - todoSchema（schemas/index.ts）: 正規化後のTodo入力に対するバリデーション
 * - PrismaTodo: DBから返る内部モデル
 * - Todo: RESTで公開するDTO
 *
 * priority/progressが任意なのは、Service層でデフォルト補完（?? MEDIUM, ?? 0）
 * した後にtodoSchema（全フィールド必須）で検証する、という現行の正規化フローを
 * 反映したもの。「ドメインZodスキーマを単一の情報源とする」原則は検証ロジックの
 * 重複を避けることが主眼であり、todoSchemaは既にその役割を担っている。
 * CreateTodoInputはZodのinferred型と一致させる必要はない。
 *
 * userIdはCreateAlbumInputと同じパターンで、REST/GraphQL両実装が共有する
 * 入力型にそのまま含める（GraphQL側はcontext.userを使うためuserIdを無視する。
 * Serviceの別引数に分離するのではなく、既存のCreateAlbumInputパターンに揃える）。
 */
export interface CreateTodoInput {
  todo_title: string;
  priority?: Priority;
  progress?: number;
  userId: string;
}

// 更新用：IDは必須、それ以外は任意
export type UpdateTodoInput = {
  id: string;
  todo_title?: string;
  priority?: Priority;
  progress?: number;
};

// NOTE: images（複数添付ファイル）は todoService.createTodo / updateTodo の
// 第4引数として別パラメータで渡す（features/images/schemas の ImageListInput）。
// CreateTodoInput / UpdateTodoInput には含めない。

// REST公開DTO用（images込み）。トップレベルはTodo（公開DTO）、imagesは
// TodoImageDto（既にPrisma非依存・絞り込み済みのため、GraphQL/REST用に
// 別途軽量型を設ける必要がなくなった。旧TodoImageSummaryは廃止）。
export type TodoWithImageSummaries = Todo & { images: TodoImageDto[] };

/**
 * Todo一覧のソート順（createdAt基準）。
 */
export type TodoSortOrder = "asc" | "desc";

/**
 * Todo一覧取得条件（REST/GraphQL共通のService契約）。
 *
 * priorityは未指定(undefined)で「全件（絞り込みなし）」を表す。GraphQL Enumに
 * ALL相当の値を追加するとPriority自体の意味が汚染されるため採用しない
 * （優先度セレクトで「高」を選んだ際に中・低が混在表示される設計は
 * 意味を持たないという判断に基づく）。
 */
export interface TodoListFilters {
  sortOrder: TodoSortOrder;
  completedOnly: boolean;
  priority?: Priority;
}

// 一覧取得のデフォルト条件。既存の挙動（createdAt desc・全件）を維持する。
export const DEFAULT_TODO_FILTERS: TodoListFilters = {
  sortOrder: "desc",
  completedOnly: false,
};

/**
 * セマンティック検索結果の型。
 *
 * 型の定義元は schemas/index.ts のZodスキーマ（FastAPIレスポンスの検証と
 * 同一のスキーマから z.infer で導出）。型とスキーマを別々に定義すると
 * 二重管理になるため、ここでは再エクスポートのみ行う。
 * types → schemas の依存方向になるが、schemas/index.ts は types を
 * 参照しておらず、循環は発生しない。
 */
export type { SimilarTodoItem, SimilarTodosResponse } from "../schemas";