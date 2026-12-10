import type PptxGenJS from "pptxgenjs";
import type { AppLanguage, AppSettings, DomainItem, DomainTrend, Level, Report } from "@/types";
import { formatDate, type TFunction } from "@/lib/i18n";
import { accentFor, SLIDE_HEIGHT, SLIDE_WIDTH, type Accent } from "@/components/slides/slideConstants";
import { deckPages, type SlideId } from "@/components/slides/slideRegistry";
import { levelColor, matrixCell, matrixTone, palette, riskStatColor, riskTrendColor, statusColor } from "@/components/slides/palette";
import { rowsOf, textLines } from "@/components/slides/pagination";
import { KPI_CHART_HEIGHT, kpiDomain, kpiPages, kpiSeries, kpiValueLabel, trendColors } from "@/components/slides/slides/KPISlide";
import { kpiExplanationHeight, kpiExplanationPages } from "@/components/slides/slides/KPIExplanationsSlide";
import { LEVELS, MATRIX_ROWS } from "@/components/slides/RiskMatrix";
import { rankedRisks, riskLayout, riskPages, riskRows, riskStats } from "@/components/slides/slides/TopRisksSlide";
import { incidentHeight, incidentPages } from "@/components/slides/slides/IncidentsSlide";
import { decisionHeight, decisionPages } from "@/components/slides/slides/DecisionsSlide";
import { initiativeHeight, initiativePages } from "@/components/slides/slides/InitiativesSlide";
import { domainItemHeight, domainPages } from "@/components/slides/slides/DomainSlide";
import { CARD_BODY, CARD_META, CARD_TITLE } from "@/components/slides/cardType";
import { emergingRiskHeight, outlookPages, outlookTextHeight } from "@/components/slides/slides/OutlookSlide";

/*
 * Native, editable PowerPoint export. Slides are laid out in the same pixel
 * coordinates as the HTML slides (1280 × 720 px = 13.333 × 7.5 in at 96 dpi),
 * so both outputs look alike while every text box stays editable.
 */

type Slide = PptxGenJS.Slide;
type TextOpts = PptxGenJS.TextPropsOptions;

const FONT = "Arial";
const PAD_X = 72;
const CONTENT_W = SLIDE_WIDTH - PAD_X * 2;
const CONTENT_TOP = 132;
const CONTENT_BOTTOM = 636;

/** px → inches */
const u = (px: number) => px / 96;
/** CSS px font size → points */
const pt = (px: number) => px * 0.75;
/** "#rrggbb" → "rrggbb" */
const c = (hex: string) => hex.replace("#", "");

interface Ctx {
  pptx: PptxGenJS;
  report: Report;
  t: TFunction;
  lang: AppLanguage;
  accent: Accent;
  logo: { data: string; w: number; h: number } | null;
  page: number;
  total: number;
  /** Which of its section's slides is being built, when the section takes `parts` > 1 slides. */
  part: number;
  parts: number;
}

function text(slide: Slide, value: string | PptxGenJS.TextProps[], x: number, y: number, w: number, h: number, opts: TextOpts = {}) {
  slide.addText(value, {
    x: u(x),
    y: u(y),
    w: u(w),
    h: u(h),
    fontFace: FONT,
    fontSize: pt(14),
    color: c(palette.body),
    margin: 0,
    valign: "top",
    fit: "shrink",
    ...opts,
  });
}

function box(ctx: Ctx, slide: Slide, x: number, y: number, w: number, h: number, fill: string = palette.surface) {
  slide.addShape(ctx.pptx.ShapeType.roundRect, {
    x: u(x),
    y: u(y),
    w: u(w),
    h: u(h),
    fill: { color: c(fill) },
    line: { color: c(fill), width: 0 },
    rectRadius: 0.08,
  });
}

function badge(ctx: Ctx, slide: Slide, label: string, rightX: number, y: number, color: string) {
  const w = Math.max(60, label.length * 8 + 20);
  slide.addText(label.toUpperCase(), {
    shape: ctx.pptx.ShapeType.roundRect,
    x: u(rightX - w),
    y: u(y),
    w: u(w),
    h: u(22),
    rectRadius: 0.05,
    fill: { color: c(color) },
    color: "FFFFFF",
    bold: true,
    fontFace: FONT,
    fontSize: pt(11),
    align: "center",
    valign: "middle",
    margin: 0,
  });
}

function footer(ctx: Ctx, slide: Slide) {
  const { report, t } = ctx;
  slide.addShape(ctx.pptx.ShapeType.rect, {
    x: u(PAD_X),
    y: u(SLIDE_HEIGHT - 58),
    w: u(32),
    h: u(3),
    fill: { color: c(ctx.accent.fill), transparency: 60 },
    line: { color: c(ctx.accent.fill), width: 0, transparency: 60 },
  });
  text(slide, `${report.quarter} ${report.year} · ${report.title.trim() || t("report.defaultTitle")}`, PAD_X + 44, SLIDE_HEIGHT - 66, 800, 20, {
    fontSize: pt(13),
    color: c(palette.faint),
  });
  text(slide, `${ctx.page} / ${ctx.total}`, SLIDE_WIDTH - PAD_X - 100, SLIDE_HEIGHT - 66, 100, 20, {
    fontSize: pt(13),
    color: c(palette.faint),
    align: "right",
  });
}

function logo(ctx: Ctx, slide: Slide, y: number) {
  if (!ctx.logo) return;
  const scale = Math.min(180 / ctx.logo.w, 44 / ctx.logo.h, 1);
  const w = ctx.logo.w * scale;
  const h = ctx.logo.h * scale;
  slide.addImage({ data: ctx.logo.data, x: u(SLIDE_WIDTH - PAD_X - w), y: u(y), w: u(w), h: u(h) });
}

/** Standard content slide: title, logo, divider and footer. */
function frame(ctx: Ctx, title: string): Slide {
  const slide = ctx.pptx.addSlide();
  slide.background = { color: "FFFFFF" };
  // Accent bar in place of the section icon, which has no PowerPoint equivalent.
  slide.addShape(ctx.pptx.ShapeType.roundRect, {
    x: u(PAD_X),
    y: u(54),
    w: u(6),
    h: u(32),
    fill: { color: c(ctx.accent.fill) },
    line: { color: c(ctx.accent.fill), width: 0 },
    rectRadius: 0.5,
  });
  const heading: PptxGenJS.TextProps[] = [{ text: title }];
  if (ctx.parts > 1) {
    heading.push({ text: `  ${ctx.part + 1}/${ctx.parts}`, options: { color: c(palette.faint) } });
  }
  text(slide, heading, PAD_X + 20, 48, 900, 44, {
    fontSize: pt(30),
    bold: true,
    color: c(palette.text),
    valign: "middle",
  });
  logo(ctx, slide, 48);
  slide.addShape(ctx.pptx.ShapeType.line, {
    x: u(PAD_X),
    y: u(112),
    w: u(CONTENT_W),
    h: 0,
    line: { color: c("#f1f5f9"), width: 1 },
  });
  footer(ctx, slide);
  return slide;
}

function emptyNote(slide: Slide, value: string) {
  text(slide, value, PAD_X, CONTENT_TOP, CONTENT_W, 30, { italic: true, fontSize: pt(15), color: c(palette.faint) });
}

interface Cell<T> {
  item: T;
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Positions cards in rows of `columns` with the HTML slides' 12 px gap, each
 * row as tall as its tallest card, from the top of the content area like the
 * HTML slides.
 */
function grid<T>(items: readonly T[], columns: number, height: (item: T) => number): Cell<T>[] {
  const gap = 12;
  const w = (CONTENT_W - gap * (columns - 1)) / columns;
  const rows = rowsOf(items, columns);
  const rowHeights = rows.map((row) => Math.max(...row.map(height)));
  let y = CONTENT_TOP;
  return rows.flatMap((row, r) => {
    const top = y;
    y += rowHeights[r] + gap;
    return row.map((item, col) => ({ item, index: r * columns + col, x: PAD_X + col * (w + gap), y: top, w, h: rowHeights[r] }));
  });
}

// ── Slides ────────────────────────────────────────────────────────────────

function titleSlide(ctx: Ctx) {
  const { report, t, accent } = ctx;
  const slide = ctx.pptx.addSlide();
  slide.background = { color: "FFFFFF" };
  slide.addShape(ctx.pptx.ShapeType.rect, {
    x: u(PAD_X),
    y: u(56),
    w: u(64),
    h: u(3),
    fill: { color: c(accent.fill) },
    line: { color: c(accent.fill), width: 0 },
  });
  logo(ctx, slide, 56);
  const title = report.title.trim() || t("report.defaultTitle");
  const presenter = report.presenter.trim() || report.createdBy;
  text(slide, title.toUpperCase(), 0, 200, SLIDE_WIDTH, 30, {
    align: "center",
    bold: true,
    fontSize: pt(16),
    color: c(accent.text),
    charSpacing: 4,
  });
  slide.addText(
    [
      { text: `${report.quarter} `, options: { color: c(palette.text), bold: true } },
      { text: String(report.year), options: { color: c(palette.faint) } },
    ],
    { x: 0, y: u(240), w: u(SLIDE_WIDTH), h: u(120), align: "center", fontFace: FONT, fontSize: pt(108), margin: 0 },
  );
  slide.addShape(ctx.pptx.ShapeType.rect, {
    x: u(SLIDE_WIDTH / 2 - 40),
    y: u(368),
    w: u(80),
    h: u(3),
    fill: { color: c(accent.fill) },
    line: { color: c(accent.fill), width: 0 },
  });
  text(slide, t("slide.title.preparedBy", { name: presenter }), 0, 410, SLIDE_WIDTH, 28, {
    align: "center",
    fontSize: pt(18),
    color: c(palette.muted),
  });
  text(slide, formatDate(report.createdAt, ctx.lang), 0, 440, SLIDE_WIDTH, 24, {
    align: "center",
    fontSize: pt(15),
    color: c(palette.faint),
  });
  const participants = report.participants.map((p) => p.trim()).filter(Boolean);
  if (participants.length) {
    text(slide, t("slide.title.involved").toUpperCase(), 0, 500, SLIDE_WIDTH, 20, {
      align: "center",
      bold: true,
      fontSize: pt(12),
      color: c(palette.faint),
      charSpacing: 3,
    });
    text(slide, participants.join("   ·   "), 260, 526, SLIDE_WIDTH - 520, 60, {
      align: "center",
      fontSize: pt(14),
      color: c(palette.body),
    });
  }
  footer(ctx, slide);
}

function executiveSummarySlide(ctx: Ctx) {
  const { report, t } = ctx;
  const slide = frame(ctx, t("section.executiveSummary"));
  let y = CONTENT_TOP;
  if (report.executiveSummaryHighlight) {
    box(ctx, slide, PAD_X, y, CONTENT_W, 110);
    text(slide, t("slide.exec.keyTakeaway").toUpperCase(), PAD_X + 20, y + 18, CONTENT_W - 40, 18, {
      bold: true,
      fontSize: pt(13),
      color: c(ctx.accent.text),
    });
    text(slide, report.executiveSummaryHighlight, PAD_X + 20, y + 40, CONTENT_W - 40, 56, {
      fontSize: pt(18),
      color: c("#334155"),
    });
    y += 130;
  }
  text(slide, report.executiveSummary || t("slide.exec.noSummary"), PAD_X, y, CONTENT_W, CONTENT_BOTTOM - y, {
    fontSize: pt(19),
    lineSpacingMultiple: 1.3,
  });
}

function topRisksSlide(ctx: Ctx) {
  const { report, t } = ctx;
  const slide = frame(ctx, t("section.topRisks"));
  if (report.topRisks.length === 0) {
    emptyNote(slide, t("slide.risks.none"));
    return;
  }

  const counts = riskStats(report);
  const stats = [
    [t("slide.risks.critical"), counts.critical, riskStatColor.critical],
    [t("slide.risks.worsening"), counts.worsening, riskStatColor.worsening],
    [t("slide.risks.improving"), counts.improving, riskStatColor.improving],
  ] as const;
  const statW = (CONTENT_W - 24) / 3;
  stats.forEach(([label, value, color], i) => {
    const x = PAD_X + i * (statW + 12);
    box(ctx, slide, x, CONTENT_TOP, statW, 72);
    text(slide, label.toUpperCase(), x + 16, CONTENT_TOP + 10, statW - 32, 16, { bold: true, fontSize: pt(12), color: c(palette.faint) });
    text(slide, String(value), x + 16, CONTENT_TOP + 28, statW - 32, 36, { bold: true, fontSize: pt(28), color: c(color) });
  });

  const top = CONTENT_TOP + 92;
  const listTop = top + 26;
  const listW = report.showRiskMatrix ? CONTENT_W * 0.56 : CONTENT_W;
  const { columns } = riskLayout(report);
  const ranked = rankedRisks(report);
  const shownRisks = riskPages(report)[ctx.part];
  const rows = riskRows(report, shownRisks.length);
  const gap = 12;
  // Like the HTML slide, the cards share the full height down to the footer.
  const cardW = (listW - (columns - 1) * gap) / columns;
  const cardH = (CONTENT_BOTTOM - listTop - (rows - 1) * gap) / rows;
  text(slide, t("slide.risks.highPriority").toUpperCase(), PAD_X, top, listW, 18, { bold: true, fontSize: pt(13), color: c(palette.faint) });
  shownRisks.forEach((risk, i) => {
    const x = PAD_X + (i % columns) * (cardW + gap);
    const y = listTop + Math.floor(i / columns) * (cardH + gap);
    box(ctx, slide, x, y, cardW, cardH);
    const arrow = risk.trend === "worsening" ? "↑" : risk.trend === "improving" ? "↓" : "–";
    text(slide, String(ranked.indexOf(risk) + 1), x + 16, y + 12, 22, 22, {
      shape: ctx.pptx.ShapeType.ellipse,
      fill: { color: c(palette.text) },
      color: c(palette.white),
      bold: true,
      fontSize: pt(12),
      align: "center",
      valign: "middle",
    });
    text(slide, risk.name, x + 46, y + 12, cardW - 82, 22, { bold: true, fontSize: pt(16), color: c(palette.text) });
    text(slide, arrow, x + cardW - 32, y + 10, 16, 22, { bold: true, fontSize: pt(18), color: c(riskTrendColor[risk.trend]) });
    let descriptionTop = 42;
    // Like the HTML slide: likelihood and impact only while the cards have room for the description.
    if (rows <= 2) {
      const level = (label: string, value: Level): PptxGenJS.TextProps[] => [
        { text: `${label} `.toUpperCase() },
        { text: `${t(`enum.${value}`)}    `.toUpperCase(), options: { color: c(levelColor[value]) } },
      ];
      text(slide, [...level(t("ed.risks.likelihood"), risk.likelihood), ...level(t("ed.risks.impact"), risk.businessImpact)], x + 16, y + 36, cardW - 32, 16, {
        bold: true,
        fontSize: pt(11),
        color: c(palette.faint),
      });
      descriptionTop = 60;
    }
    const descriptionH = cardH - descriptionTop - 12;
    if (risk.description && descriptionH >= 21) {
      text(slide, risk.description, x + 16, y + descriptionTop, cardW - 32, descriptionH, { fontSize: pt(14), color: c(palette.body), lineSpacing: pt(21) });
    }
  });

  if (report.showRiskMatrix) {
    const mx = PAD_X + listW + 20;
    const mw = CONTENT_W - listW - 20;
    const headerH = 24;
    const axisH = 26;
    const cellH = (CONTENT_BOTTOM - listTop - headerH - axisH) / 4;
    text(slide, t("slide.risks.distribution").toUpperCase(), mx, top, mw, 18, { bold: true, fontSize: pt(13), color: c(palette.faint) });
    const headers = [t("slide.risks.mLow"), t("slide.risks.mMed"), t("slide.risks.mHigh"), t("slide.risks.mCrit")];
    const headerCell = (value: string): PptxGenJS.TableCell => ({
      text: value.toUpperCase(),
      options: { bold: true, color: c(palette.faint), fontSize: pt(11), align: "center", valign: "middle" },
    });
    const tableRows: PptxGenJS.TableRow[] = [
      [headerCell(""), ...headers.map(headerCell)],
      ...MATRIX_ROWS.map((likelihood) => [
        headerCell(headers[LEVELS.indexOf(likelihood)].charAt(0)),
        ...LEVELS.map((impact): PptxGenJS.TableCell => {
          // Each risk's number, as on its card.
          const numbers = ranked.flatMap((r, i) => (r.likelihood === likelihood && r.businessImpact === impact ? [i + 1] : []));
          const tone = matrixCell[matrixTone(likelihood, impact)];
          return {
            text: numbers.join("  "),
            options: { fill: { color: c(tone.bg) }, color: c(tone.fg), bold: true, fontSize: pt(numbers.length > 3 ? 12 : 16), align: "center", valign: "middle" },
          };
        }),
      ]),
    ];
    slide.addTable(tableRows, {
      x: u(mx),
      y: u(listTop),
      w: u(mw),
      colW: [u(mw * 0.12), ...Array(4).fill(u(mw * 0.22))],
      rowH: [u(headerH), ...Array(4).fill(u(cellH))],
      fontFace: FONT,
      border: { type: "solid", color: "FFFFFF", pt: 2 },
      margin: 0,
    });
    text(slide, `${t("ed.risks.likelihood")} ↑   ·   ${t("ed.risks.impact")} →`.toUpperCase(), mx, CONTENT_BOTTOM - 18, mw, 18, {
      bold: true,
      fontSize: pt(11),
      color: c(palette.faint),
      align: "center",
    });
  }
}

const TREND_ARROW: Record<DomainTrend, string> = { more: "↗", stable: "–", less: "↘" };

function listSlide(ctx: Ctx, title: string, items: DomainItem[], emptyKey: "slide.threat.none" | "slide.domain.none", showTrend: boolean) {
  const { t } = ctx;
  const slide = frame(ctx, title);
  const shown = domainPages(items, showTrend)[ctx.part];
  if (shown.length === 0) {
    emptyNote(slide, t(emptyKey));
    return;
  }
  for (const { item, x, y, w, h } of grid(shown, 2, (item) => domainItemHeight(item, showTrend))) {
    const textW = w - 68;
    box(ctx, slide, x, y, w, h);
    text(slide, TREND_ARROW[item.trend], x + 16, y + 14, 24, 24, { bold: true, fontSize: pt(16), color: c(palette.muted), align: "center" });
    const textH = textLines(item.text, CARD_TITLE.size, textW, { bold: true }) * CARD_TITLE.line;
    text(slide, item.text, x + 52, y + 16, textW, textH, { bold: true, fontSize: pt(CARD_TITLE.size), color: c(palette.text) });
    let nextY = y + 16 + textH;
    if (item.detail) {
      const detailH = textLines(item.detail, CARD_BODY.size, textW) * CARD_BODY.line;
      text(slide, item.detail, x + 52, nextY + 2, textW, detailH, { fontSize: pt(CARD_BODY.size), color: c(palette.body) });
      nextY += 2 + detailH;
    }
    if (showTrend) {
      text(slide, t(`trend.${item.trend}`).toUpperCase(), x + 52, nextY + 4, textW, CARD_META.line, { bold: true, fontSize: pt(CARD_META.size), color: c(palette.muted) });
    }
  }
}

function kpiExplanationsSlide(ctx: Ctx) {
  const { t } = ctx;
  const slide = frame(ctx, t("slide.kpiExplanations.title"));
  const kpis = kpiExplanationPages(ctx.report)[ctx.part];
  if (kpis.length === 0) {
    emptyNote(slide, t("slide.kpiExplanations.none"));
    return;
  }
  for (const { item: kpi, x, y, w, h } of grid(kpis, 2, kpiExplanationHeight)) {
    const nameH = textLines(kpi.name, CARD_TITLE.size, w - 32, { bold: true }) * CARD_TITLE.line;
    box(ctx, slide, x, y, w, h);
    text(slide, kpi.name, x + 16, y + 16, w - 32, nameH, { bold: true, fontSize: pt(CARD_TITLE.size), color: c(palette.text) });
    text(slide, kpi.explanation ?? "", x + 16, y + 16 + nameH + 2, w - 32, h - nameH - 34, { fontSize: pt(CARD_BODY.size), color: c(palette.body) });
  }
}

function kpiSlide(ctx: Ctx) {
  const { report, t, pptx } = ctx;
  const slide = frame(ctx, t("ed.kpi.title"));
  if (report.kpis.length === 0) {
    emptyNote(slide, t("slide.kpi.none"));
    return;
  }
  const cardW = (CONTENT_W - 24) / 3;
  const cardH = (CONTENT_BOTTOM - CONTENT_TOP - 12) / 2;
  kpiPages(report)[ctx.part].forEach((kpi, i) => {
    const x = PAD_X + (i % 3) * (cardW + 12);
    const y = CONTENT_TOP + Math.floor(i / 3) * (cardH + 12);
    const colors = trendColors(kpi);
    box(ctx, slide, x, y, cardW, cardH);
    text(slide, kpi.name.toUpperCase(), x + 14, y + 14, cardW - 60, 32, { bold: true, fontSize: pt(12), color: c(palette.muted) });
    const arrow = kpi.trend === "up" ? "↗" : kpi.trend === "down" ? "↘" : "–";
    text(slide, arrow, x + cardW - 42, y + 12, 28, 28, {
      shape: pptx.ShapeType.roundRect,
      fill: { color: c(colors.bg) },
      color: c(colors.fg),
      bold: true,
      fontSize: pt(16),
      align: "center",
      valign: "middle",
    });
    slide.addText(
      [
        { text: String(kpi.value), options: { bold: true, fontSize: pt(30), color: c(palette.text) } },
        { text: kpi.unit ? ` ${kpi.unit}` : "", options: { fontSize: pt(14), color: c(palette.muted) } },
      ],
      { x: u(x + 14), y: u(y + 48), w: u(cardW - 28), h: u(40), fontFace: FONT, margin: 0, valign: "bottom" },
    );
    if (kpi.targetValue !== undefined) {
      text(slide, t("slide.kpi.target", { value: kpiValueLabel(kpi.targetValue, kpi.unit) }), x + 14, y + 92, cardW - 28, 18, { fontSize: pt(12), color: c(palette.muted) });
    }
    const series = kpiSeries(kpi, report);
    if (series.length >= 2) {
      const labels = series.map((p) => p.quarter);
      const values = series.map((p) => p.value);
      const [min, max] = kpiDomain(values, kpi.targetValue);
      const target = kpi.targetValue;
      slide.addChart(
        pptx.ChartType.line,
        [
          { name: kpi.name || "KPI", labels, values },
          // The target as a second, paler series: the chart has no reference lines.
          ...(target === undefined ? [] : [{ name: t("ed.kpi.target"), labels, values: values.map(() => target) }]),
        ],
        {
          x: u(x + 8),
          y: u(y + cardH - KPI_CHART_HEIGHT - 10),
          w: u(cardW - 16),
          h: u(KPI_CHART_HEIGHT),
          chartColors: [c(ctx.accent.text), c(palette.faint)],
          lineSize: 2,
          lineDataSymbolSize: 5,
          showLegend: false,
          valAxisHidden: true,
          // Like the HTML slide: not from zero, or most KPIs become a flat line.
          valAxisMinVal: min,
          valAxisMaxVal: max,
          catAxisLabelFontSize: 8,
          catAxisLabelColor: c(palette.faint),
          catAxisLineShow: false,
          valGridLine: { style: "none" },
          catGridLine: { style: "none" },
        },
      );
    }
  });
}

function incidentsSlide(ctx: Ctx) {
  const { report, t } = ctx;
  const slide = frame(ctx, t("ed.inc.title"));
  if (report.incidents.length === 0) {
    emptyNote(slide, t("slide.incidents.none"));
    return;
  }
  for (const { item: incident, x, y, w, h } of grid(incidentPages(report)[ctx.part], 1, incidentHeight)) {
    const severity = incident.severity || "medium";
    const titleH = textLines(incident.title, CARD_TITLE.size, w - 142, { bold: true }) * CARD_TITLE.line;
    box(ctx, slide, x, y, w, h);
    text(slide, incident.title, x + 16, y + 16, w - 180, titleH, { bold: true, fontSize: pt(CARD_TITLE.size), color: c(palette.text) });
    badge(ctx, slide, t(`enum.${severity}`), x + w - 16, y + 16, levelColor[severity]);
    const lines = [
      [t("slide.incidents.businessImpact"), incident.businessImpact],
      [t("slide.incidents.outcome"), incident.outcome],
      ...(incident.lessonsLearned ? [[t("slide.incidents.lesson"), incident.lessonsLearned]] : []),
    ];
    const runs: PptxGenJS.TextProps[] = lines.flatMap(([label, value]) => [
      { text: `${label} `, options: { bold: true, color: c("#334155") } },
      { text: value, options: { breakLine: true } },
    ]);
    const bodyY = 16 + titleH + 8;
    slide.addText(runs, {
      x: u(x + 16),
      y: u(y + bodyY),
      w: u(w - 32),
      h: u(h - bodyY - 12),
      fontFace: FONT,
      fontSize: pt(14),
      color: c(palette.body),
      margin: 0,
      valign: "top",
      fit: "shrink",
    });
  }
}

function initiativesSlide(ctx: Ctx) {
  const { report, t, pptx } = ctx;
  const slide = frame(ctx, t("slide.initiatives.title"));
  if (report.initiatives.length === 0) {
    emptyNote(slide, t("slide.initiatives.none"));
    return;
  }
  for (const { item: initiative, x, y, w, h } of grid(initiativePages(report)[ctx.part], 2, initiativeHeight)) {
    const color = statusColor[initiative.status];
    const nameH = textLines(initiative.name, CARD_TITLE.size, w - 174, { bold: true }) * CARD_TITLE.line;
    box(ctx, slide, x, y, w, h);
    text(slide, initiative.name, x + 16, y + 16, w - 174, nameH, { bold: true, fontSize: pt(CARD_TITLE.size), color: c(palette.text) });
    badge(ctx, slide, t(`slide.status.${initiative.status}`), x + w - 16, y + 16, color);
    const barY = y + 16 + nameH + 8 + 7;
    const barW = w - 32 - 52;
    slide.addShape(pptx.ShapeType.roundRect, { x: u(x + 16), y: u(barY), w: u(barW), h: u(6), fill: { color: c(palette.border) }, line: { color: c(palette.border), width: 0 }, rectRadius: 0.5 });
    if (initiative.progress > 0) {
      slide.addShape(pptx.ShapeType.roundRect, { x: u(x + 16), y: u(barY), w: u((barW * initiative.progress) / 100), h: u(6), fill: { color: c(color) }, line: { color: c(color), width: 0 }, rectRadius: 0.5 });
    }
    text(slide, `${initiative.progress}%`, x + w - 62, barY - 6, 46, 18, { bold: true, fontSize: pt(13), color: c(palette.body), align: "right" });
    let noteY = barY - 7 + 19.5 + 8;
    if (initiative.statusNote) {
      const note = t("slide.initiatives.status", { text: initiative.statusNote });
      const noteH = textLines(note, CARD_BODY.size, w - 32) * CARD_BODY.line;
      text(slide, note, x + 16, noteY, w - 32, noteH, { fontSize: pt(CARD_BODY.size) });
      noteY += noteH + 2;
    }
    if (initiative.blockers) {
      text(slide, t("slide.initiatives.blockers", { text: initiative.blockers }), x + 16, noteY, w - 32, y + h - noteY - 8, { fontSize: pt(CARD_BODY.size), color: c(palette.blocker) });
    }
  }
}

function outlookSlide(ctx: Ctx) {
  const { report, t } = ctx;
  const slide = frame(ctx, t("slide.outlook.title"));
  const risks = outlookPages(report)[ctx.part];
  let y = CONTENT_TOP;
  if (ctx.part === 0) {
    if (report.outlook) {
      const boxH = risks.length ? outlookTextHeight(report) : CONTENT_BOTTOM - CONTENT_TOP;
      box(ctx, slide, PAD_X, y, CONTENT_W, boxH);
      text(slide, report.outlook, PAD_X + 16, y + 16, CONTENT_W - 32, boxH - 32, { fontSize: pt(18), lineSpacingMultiple: 1.3 });
      y += boxH + 20;
    } else {
      emptyNote(slide, t("slide.outlook.none"));
      y += 22.5 + 20;
    }
  }
  if (risks.length) {
    text(slide, t("slide.outlook.keyEmerging").toUpperCase(), PAD_X, y, CONTENT_W, 18, { bold: true, fontSize: pt(13), color: c(palette.muted) });
    y += 31.5;
    for (const risk of risks) {
      const h = emergingRiskHeight(risk);
      box(ctx, slide, PAD_X, y, CONTENT_W, h);
      text(slide, risk.description, PAD_X + 16, y + 10, CONTENT_W - 160, h - 20, { fontSize: pt(16), color: c("#334155"), valign: "middle" });
      badge(ctx, slide, t(`enum.${risk.impact}`), PAD_X + CONTENT_W - 16, y + (h - 22) / 2, levelColor[risk.impact]);
      y += h + 8;
    }
  }
}

function decisionsSlide(ctx: Ctx) {
  const { report, t, pptx } = ctx;
  const slide = frame(ctx, t("section.decisionsRequired"));
  if (report.decisionsRequired.length === 0) {
    emptyNote(slide, t("slide.decisions.none"));
    return;
  }
  const pages = decisionPages(report);
  // Numbering continues across the section's slides.
  const first = pages.slice(0, ctx.part).reduce((sum, page) => sum + page.length, 0);
  for (const { item: decision, index, x, y, w, h } of grid(pages[ctx.part], 1, decisionHeight)) {
    const titleH = Math.max(textLines(decision.title, CARD_TITLE.size, w - 72, { bold: true }) * CARD_TITLE.line, 28);
    box(ctx, slide, x, y, w, h);
    text(slide, String(first + index + 1), x + 16, y + 16, 28, 28, {
      shape: pptx.ShapeType.roundRect,
      fill: { color: c(ctx.accent.fill) },
      color: c(ctx.accent.onFill),
      bold: true,
      fontSize: pt(13),
      align: "center",
      valign: "middle",
    });
    text(slide, decision.title, x + 56, y + 16, w - 72, titleH, { bold: true, fontSize: pt(CARD_TITLE.size), color: c(palette.text), valign: "middle" });
    const bodyY = 16 + titleH + 6;
    slide.addText(
      [
        { text: `${t("slide.decisions.rationale")} `, options: { bold: true, color: c("#334155") } },
        { text: decision.rationale, options: { breakLine: true } },
        { text: `${t("slide.decisions.impact")} `, options: { bold: true, color: c("#334155") } },
        { text: decision.impact },
      ],
      { x: u(x + 56), y: u(y + bodyY), w: u(w - 72), h: u(h - bodyY - 12), fontFace: FONT, fontSize: pt(CARD_BODY.size), color: c(palette.body), margin: 0, valign: "top", fit: "shrink" },
    );
  }
}

const BUILDERS: Record<SlideId, (ctx: Ctx) => void> = {
  title: titleSlide,
  executiveSummary: executiveSummarySlide,
  topRisks: topRisksSlide,
  threatLandscape: (ctx) => listSlide(ctx, ctx.t("slide.threat.title"), ctx.report.threatLandscape, "slide.threat.none", true),
  kpiExplanations: kpiExplanationsSlide,
  kpis: kpiSlide,
  incidents: incidentsSlide,
  processItems: (ctx) => listSlide(ctx, ctx.t("slide.process.title"), ctx.report.processItems, "slide.domain.none", false),
  humanItems: (ctx) => listSlide(ctx, ctx.t("slide.human.title"), ctx.report.humanItems, "slide.domain.none", false),
  technologyItems: (ctx) => listSlide(ctx, ctx.t("slide.technology.title"), ctx.report.technologyItems, "slide.domain.none", false),
  initiatives: initiativesSlide,
  outlook: outlookSlide,
  decisionsRequired: decisionsSlide,
};

function imageSize(dataUrl: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function buildPptx(
  report: Report,
  settings: Pick<AppSettings, "logo" | "primaryColor">,
  t: TFunction,
  lang: AppLanguage,
): Promise<Blob> {
  const { default: PptxGenJSClass } = await import("pptxgenjs");
  const pptx = new PptxGenJSClass();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = `${report.quarter} ${report.year} – ${report.title.trim() || t("report.defaultTitle")}`;
  pptx.author = report.presenter.trim() || report.createdBy;
  pptx.company = "";

  const size = settings.logo ? await imageSize(settings.logo) : null;
  const deck = deckPages(report);
  const ctx: Ctx = {
    pptx,
    report,
    t,
    lang,
    accent: accentFor(settings.primaryColor),
    logo: settings.logo && size ? { data: settings.logo, ...size } : null,
    page: 0,
    total: deck.length,
    part: 0,
    parts: 1,
  };

  for (const [index, { slide, page, pages }] of deck.entries()) {
    ctx.page = index + 1;
    ctx.part = page;
    ctx.parts = pages;
    BUILDERS[slide.id](ctx);
  }

  return (await pptx.write({ outputType: "blob", compression: true })) as Blob;
}
