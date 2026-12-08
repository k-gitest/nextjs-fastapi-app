import { describe, it, expect } from "vitest";
import {
  searchQuerySchema,
  similarTodosResponseSchema,
} from "@/features/todos/schemas";

describe("searchQuerySchema (top_k)", () => {
  it("未指定（null）の場合は既定値5になること", () => {
    expect(searchQuerySchema.parse({ top_k: null }).top_k).toBe(5);
  });

  it("キー自体が無い（undefined）場合も既定値5になること", () => {
    expect(searchQuerySchema.parse({}).top_k).toBe(5);
  });

  it.each([
    ["1", 1],
    ["5", 5],
    ["20", 20],
    ["05", 5], // 半角数字のみの整数文字列のため許可（先頭の0は数値化で消える）
    ["0005", 5],
  ])("%s は %i として受け付けること", (input, expected) => {
    expect(searchQuerySchema.parse({ top_k: input }).top_k).toBe(expected);
  });

  it.each([
    ["空文字", ""],
    ["0", "0"],
    ["21", "21"],
    ["負数", "-1"],
    ["小数", "1.5"],
    ["数字以外", "abc"],
    ["前後に空白", " 5 "],
    ["末尾に改行", "5\n"], // JavaScriptの$は末尾の改行にマッチしないことの固定
    ["数字と文字の混在", "5a"],
    ["全角数字", "５"],
  ])("%s（%j）は検証失敗になること", (_label, input) => {
    expect(searchQuerySchema.safeParse({ top_k: input }).success).toBe(false);
  });

  it("範囲外のエラーメッセージに1〜20が含まれること", () => {
    const result = searchQuerySchema.safeParse({ top_k: "21" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("1〜20");
    }
  });
});

describe("similarTodosResponseSchema", () => {
  const validItem = {
    id: "clx1234",
    score: 0.9,
    title: "タスク",
    priority: "HIGH",
    progress: 50,
  };

  const wrap = (results: unknown[], count = results.length) => ({
    results,
    count,
    query: "会議",
  });

  it("正常なレスポンスを受け付けること", () => {
    expect(similarTodosResponseSchema.safeParse(wrap([validItem])).success).toBe(true);
  });

  it("scoreが小数でも受け付けること", () => {
    const result = similarTodosResponseSchema.safeParse(
      wrap([{ ...validItem, score: 0.5234 }]),
    );
    expect(result.success).toBe(true);
  });

  it("priority/progressがnullでも受け付けること（metadataに値が無い古いベクトル）", () => {
    const result = similarTodosResponseSchema.safeParse(
      wrap([{ ...validItem, priority: null, progress: null }]),
    );
    expect(result.success).toBe(true);
  });

  it("priority/progressが省略されても受け付けること", () => {
    const withoutOptional = {
      id: validItem.id,
      score: validItem.score,
      title: validItem.title,
    };
    expect(similarTodosResponseSchema.safeParse(wrap([withoutOptional])).success).toBe(true);
  });

  it("idが無い要素を含む場合は検証失敗になること", () => {
    const withoutId = {
      score: validItem.score,
      title: validItem.title,
      priority: validItem.priority,
      progress: validItem.progress,
    };
    expect(similarTodosResponseSchema.safeParse(wrap([withoutId])).success).toBe(false);
  });

  it("progressが小数の場合は検証失敗になること", () => {
    const result = similarTodosResponseSchema.safeParse(
      wrap([{ ...validItem, progress: 50.5 }]),
    );
    expect(result.success).toBe(false);
  });

  it.each([
    ["負数", -1],
    ["小数", 1.5],
  ])("countが%sの場合は検証失敗になること", (_label, count) => {
    expect(similarTodosResponseSchema.safeParse(wrap([validItem], count)).success).toBe(false);
  });

  it("resultsが配列でない場合は検証失敗になること", () => {
    const result = similarTodosResponseSchema.safeParse({
      results: "invalid",
      count: 0,
      query: "会議",
    });
    expect(result.success).toBe(false);
  });

  it("未知のキー（例: userId）は取り除かれること", () => {
    const result = similarTodosResponseSchema.parse(
      wrap([{ ...validItem, userId: "secret" }]),
    );
    expect(result.results[0]).not.toHaveProperty("userId");
  });
});