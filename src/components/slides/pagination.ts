import { SLIDE_WIDTH } from "./slideConstants";
import { METRIC_CHARS, METRIC_WIDTHS } from "./fontMetrics";

/*
 * Sections whose items do not fit on one slide continue on further slides.
 * Where the breaks go is calculated from the text and the slide font's
 * character widths (fontMetrics.ts), without the DOM, so the preview, the PDF
 * and the PowerPoint export all split a section the same way. The result errs
 * slightly on the wide side: a too early break costs some whitespace, a too
 * late one would cut text off.
 */

/** Width of a content slide's body: the slide minus SlideFrame's side padding. */
export const CONTENT_WIDTH = SLIDE_WIDTH - 2 * 72;
/** Height of a content slide's body between the header (with a logo) and the footer of SlideFrame. */
export const CONTENT_HEIGHT = 482;
/** Stands in for a bold field label ("Geschäftsauswirkung:", the longest) when estimating how labelled text wraps. */
export const LABEL_ALLOWANCE = "Geschäftsauswirkung:";

/**
 * Margin on the measured widths. The preview and the PDF use the slide font,
 * but PowerPoint sets the same text in Arial, and browsers round glyph
 * positions, so the estimate must not be exact to the pixel.
 */
const SAFETY = 1.04;
/** Width in em of a character the table does not cover (other scripts, emoji): as wide as the widest Latin letters. */
const FALLBACK_WIDTH = 0.9;

type Weight = keyof typeof METRIC_WIDTHS;
const tables: Partial<Record<Weight, Map<string, number>>> = {};

/** Advance widths of the slide font in em, per character. */
function widthTable(weight: Weight): Map<string, number> {
  return (tables[weight] ??= new Map([...METRIC_CHARS].map((ch, i) => [ch, METRIC_WIDTHS[weight][i] / 1000])));
}

interface TextOptions {
  bold?: boolean;
  /** Keep line breaks, like `white-space: pre-line`. */
  preLine?: boolean;
}

/** Width in px of `text` on one line at `size` px, from the slide font's real character widths. */
export function textWidth(text: string, size: number, bold = false): number {
  const table = widthTable(bold ? "bold" : "regular");
  let em = 0;
  for (const ch of text) em += table.get(ch) ?? FALLBACK_WIDTH;
  return em * size * SAFETY;
}

/** Lines `text` wraps to in a box `width` px wide at `size` px. */
export function textLines(text: string, size: number, width: number, { bold = false, preLine = false }: TextOptions = {}): number {
  if (!text.trim()) return 0;
  const space = textWidth(" ", size, bold);
  let lines = 0;
  for (const paragraph of preLine ? text.split("\n") : [text]) {
    let used = 0;
    lines += 1;
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      // Like the browser, a line may also break after a hyphen inside a word ("VPN-Gateway").
      word.split(/(?<=-)(?=.)/).forEach((part, index) => {
        const w = textWidth(part, size, bold);
        const gap = index === 0 && used > 0 ? space : 0;
        if (used > 0 && used + gap + w <= width) {
          used += gap + w;
          return;
        }
        if (used > 0) lines += 1;
        // A part wider than the box takes as many lines as it needs.
        lines += Math.ceil(w / width) - 1;
        used = w % width || width;
      });
    }
  }
  return lines;
}

interface PageLayout {
  /** Height available for the items on a page. */
  height: number;
  /** Height available on the first page, when something else sits above the items there. */
  firstPageHeight?: number;
  /** Gap between rows. */
  gap: number;
  /** Items per row; a row is as tall as its tallest item. */
  columns?: number;
  /** At most this many items on one page, even when more would fit. */
  max: number;
}

/**
 * Splits items into slide pages, in order, each holding as many items as fit
 * its height and `max`. An item too tall for a page gets a page of its own,
 * except on a first page with a `firstPageHeight`, which then keeps no items.
 * Always returns at least one page, which is empty when there are no items.
 */
export function paginate<T>(items: readonly T[], itemHeight: (item: T) => number, layout: PageLayout): T[][] {
  const columns = layout.columns ?? 1;
  const pages: T[][] = [];
  let page: T[] = [];
  let used = 0;
  let rowHeight = 0;
  for (const item of items) {
    const h = itemHeight(item);
    const startsRow = page.length % columns === 0;
    const nextRowHeight = startsRow ? h : Math.max(rowHeight, h);
    const nextUsed = startsRow ? used + (page.length ? layout.gap : 0) + h : used - rowHeight + nextRowHeight;
    const available = pages.length === 0 ? (layout.firstPageHeight ?? layout.height) : layout.height;
    const fits = nextUsed <= available && page.length < layout.max;
    if (!fits && (page.length > 0 || (pages.length === 0 && layout.firstPageHeight !== undefined))) {
      pages.push(page);
      page = [item];
      used = h;
      rowHeight = h;
    } else {
      page.push(item);
      used = nextUsed;
      rowHeight = nextRowHeight;
    }
  }
  if (page.length > 0 || pages.length === 0) pages.push(page);
  return pages;
}

/** Splits a page's items into rows of `columns`. */
export function rowsOf<T>(items: readonly T[], columns: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return rows;
}
