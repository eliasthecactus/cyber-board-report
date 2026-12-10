/*
 * One type scale for the item cards on all slides (risks, threats, KPI
 * explanations, incidents, domain items, initiatives, decisions), so a card
 * looks the same wherever it appears. The heights are the line heights in px
 * that the page-break estimates and the PowerPoint export calculate with.
 */

/** Card title: 16 px semibold. */
export const CARD_TITLE = { size: 16, line: 22, className: "m-0 text-[16px] font-semibold leading-[22px] text-slate-900" } as const;

/** Card body text: 14 px. */
export const CARD_BODY = { size: 14, line: 19.25, className: "text-[14px] leading-snug text-slate-600" } as const;

/** Small note below the body, such as a trend: 11 px capitals. */
export const CARD_META = { size: 11, line: 16.5, className: "m-0 text-[11px] font-bold uppercase tracking-wider" } as const;

/** Padding on every side of a card in px (Tailwind `p-4`). */
export const CARD_PAD = 16;
