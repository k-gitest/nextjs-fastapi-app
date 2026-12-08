import * as z from 'zod';

/**
 * Todoのドメイン入力ルール。
 *
 * React Hook Form（クライアント側フォームバリデーション）、
 * todoService.createTodo（サーバー側最終防衛線）
 * が共通で参照する単一のスキーマ。
 *
 * Route Handler層でのZod検証は行わず（imagesフィールドを除く）、
 * このスキーマによるバリデーションはService層で実行される。
 * Route HandlerはPrisma Default（priority/progress）に委ねず、
 * Service層に渡す前に明示的なデフォルト値を埋めた上でこのスキーマの
 * 検証対象とする（DB Defaultはインフラの都合、ドメインルールはService層が持つ）。
 */
export const todoSchema = z.object({
  todo_title: z.string().min(1, 'タイトルを入力してください').max(255),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  progress: z.number().min(0).max(100),
});

export type TodoFormValues = z.infer<typeof todoSchema>;

// Service層でのUpdate検証用。全フィールドoptionalだが、値が渡された場合は
// todoSchema と同一のルール（文字数・enum・範囲）を適用する。
// フィールドが未指定(undefined)の場合はPrismaのupdate dataに含めず「変更しない」
// 扱いになる（Createのデフォルト埋めとは異なり、Update側でデフォルト値を
// 補完してはいけない。補完すると「変更なし」のつもりが意図せず上書きされる）。
export const updateTodoSchema = todoSchema.partial();
export type UpdateTodoSchemaValues = z.infer<typeof updateTodoSchema>;

/**
 * 一覧取得条件（クエリパラメータ）の検証スキーマ。
 *
 * Route Handler（GET /api/todos）がURLSearchParamsから取得した値
 * （キー不在時はnull）をこのスキーマで検証・正規化し、todoService.getTodosへ
 * 渡すTodoListFilters（types/index.ts）を組み立てる。
 *
 * searchParams.get()はキー不在時にnull（undefinedではない）を返すため、
 * z.enum().default()がそのままでは素通しできない。z.preprocessでnullを
 * undefinedへ変換した上で検証する。
 */
const nullToUndefined = (v: unknown) => (v === null ? undefined : v);

export const todoListFiltersSchema = z.object({
  sortOrder: z.preprocess(nullToUndefined, z.enum(['asc', 'desc']).default('desc')),
  completedOnly: z
    .preprocess(nullToUndefined, z.enum(['true', 'false']).default('false'))
    .transform((v) => v === 'true'),
  priority: z.preprocess(nullToUndefined, z.enum(['LOW', 'MEDIUM', 'HIGH']).optional()),
});

export type TodoListFiltersQuery = z.infer<typeof todoListFiltersSchema>;

/**
 * セマンティック検索のクエリパラメータ（top_k）の検証スキーマ。
 *
 * Route Handler（GET /api/todos/search）がsearchParams.get("top_k")で取得した値
 * （キー不在時はnull）を検証する。FastAPI側のSimilarTodosRequest（1〜20の整数）と
 * 同じ範囲に揃え、検索レスポンスの件数検証（results.length <= top_k）の前提となる
 * 値を信頼できる状態にする。
 *
 * 受け付けるのは半角数字のみの整数文字列。z.coerce.number()は空文字を0へ、
 * 前後の空白付き文字列を数値へ変換してしまうため使わず、文字列としての形式を
 * 検証してから数値化する。未指定（null/undefined）は既定値5になる。
 *
 * 正規表現の$について: JavaScriptの$は、mフラグなしでは入力の末尾にのみ
 * マッチし、末尾の改行の直前にはマッチしない（PythonやPCREとは異なる）。
 * そのため"5\n"はこの正規表現で拒否され、追加のtrim比較は不要。
 * この挙動はテストで固定している。
 */
const TOP_K_MIN = 1;
const TOP_K_MAX = 20;
const TOP_K_DEFAULT = 5;

export const searchQuerySchema = z.object({
  top_k: z.preprocess(
    nullToUndefined,
    z
      .string()
      .regex(/^[0-9]+$/, 'top_kは半角数字の整数で指定してください')
      .transform(Number)
      .pipe(
        z
          .number()
          .min(TOP_K_MIN, `top_kは${TOP_K_MIN}〜${TOP_K_MAX}で指定してください`)
          .max(TOP_K_MAX, `top_kは${TOP_K_MIN}〜${TOP_K_MAX}で指定してください`),
      )
      .default(TOP_K_DEFAULT),
  ),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

/**
 * FastAPI（POST /search/similar-todos）のレスポンス検証スキーマ。
 *
 * Route Handlerはfastapiのレスポンス（json()の結果）をunknownとして受け、
 * このスキーマで検証してから利用する。FastAPI側のSimilarTodosResponse
 * （apps/api/schemas/search.py）に合わせている。
 *
 * - priority/progressはFastAPI側でOptionalのため、metadataに値が無いベクトル
 *   （古いデータ等）ではnullで返る。nullishとする
 * - progress（Optional[int]）とcount（int）は整数、scoreは小数
 * - 未知のキーはZodの既定動作で取り除かれ、UIに必要なフィールドだけが残る
 */
export const similarTodoItemSchema = z.object({
  id: z.string(),
  score: z.number(),
  title: z.string(),
  priority: z.string().nullish(),
  progress: z.number().int().nullish(),
});

export const similarTodosResponseSchema = z.object({
  results: z.array(similarTodoItemSchema),
  count: z.number().int().nonnegative(),
  query: z.string(),
});

export type SimilarTodoItem = z.infer<typeof similarTodoItemSchema>;
export type SimilarTodosResponse = z.infer<typeof similarTodosResponseSchema>;