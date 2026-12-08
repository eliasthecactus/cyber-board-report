import { describe, expect, it } from "vitest";
import { paginate, textLines } from "./pagination";

const layout = { height: 100, gap: 10, max: 10 };

describe("paginate", () => {
  it("returns one empty page when there are no items", () => {
    expect(paginate([], () => 10, layout)).toEqual([[]]);
  });

  it("breaks when the next item would not fit, counting the gaps", () => {
    // 40 + 10 + 40 = 90 fits; a third item would need 140.
    expect(paginate([1, 2, 3], () => 40, layout)).toEqual([[1, 2], [3]]);
  });

  it("gives an item taller than a page a page of its own", () => {
    expect(paginate(["a", "tall", "b"], (item) => (item === "tall" ? 500 : 20), layout)).toEqual([["a"], ["tall"], ["b"]]);
  });

  it("measures a row of a grid by its tallest item", () => {
    const heights: Record<string, number> = { a: 20, b: 60, c: 20, d: 20 };
    // Rows: [a, b] = 60, then [c, d] = 20 → 60 + 10 + 20 = 90 fits.
    expect(paginate(["a", "b", "c", "d"], (item) => heights[item], { ...layout, columns: 2 })).toEqual([["a", "b", "c", "d"]]);
    // With b at 80, the second row no longer fits.
    heights.b = 80;
    expect(paginate(["a", "b", "c", "d"], (item) => heights[item], { ...layout, columns: 2 })).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("leaves the first page without items when what sits above them fills it", () => {
    expect(paginate([1, 2], () => 40, { ...layout, firstPageHeight: 30 })).toEqual([[], [1, 2]]);
  });
});

describe("textLines", () => {
  it("counts no lines for blank text and wraps long text", () => {
    expect(textLines("  ", 14, 500)).toBe(0);
    expect(textLines("Short", 14, 500)).toBe(1);
    expect(textLines("word ".repeat(200), 14, 500)).toBeGreaterThan(5);
  });

  it("keeps line breaks only for pre-line text", () => {
    expect(textLines("a\nb\nc", 14, 500)).toBe(1);
    expect(textLines("a\nb\nc", 14, 500, { preLine: true })).toBe(3);
  });
});
