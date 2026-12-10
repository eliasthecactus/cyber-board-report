import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import type { AppLanguage, Report } from "@/types";
import { deckPages } from "@/components/slides/slideRegistry";
import { createDemoReports } from "./demoData";
import { buildPptx } from "./exportPptx";
import { translate, type TFunction } from "./i18n";
import { normalizeReport } from "./reportFactory";

/*
 * The PowerPoint export draws every slide a second time, next to the React
 * slides. These tests open the generated file and check that the two have
 * not drifted apart: same slides, same content, nothing outside the slide.
 */

const SETTINGS = { logo: "", primaryColor: "#1e3a5f" };
/** A 16:9 slide in EMU (914400 per inch). */
const SLIDE_W = 12192000;
const SLIDE_H = 6858000;

interface Deck {
  /** The text runs of each slide, in order. */
  slides: string[][];
  xml: string[];
  charts: string[];
}

async function exportDeck(report: Report, lang: AppLanguage = "en"): Promise<Deck> {
  const t: TFunction = (key, vars) => translate(lang, key, vars);
  const blob = await buildPptx(report, SETTINGS, t, lang);
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const numbered = (pattern: RegExp) =>
    Object.keys(zip.files)
      .filter((name) => pattern.test(name))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  const read = (names: string[]) => Promise.all(names.map((name) => zip.file(name)!.async("string")));
  const xml = await read(numbered(/^ppt\/slides\/slide\d+\.xml$/));
  const unescape = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  return {
    xml,
    slides: xml.map((slide) => [...slide.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((match) => unescape(match[1]))),
    charts: await read(numbered(/^ppt\/charts\/chart\d+\.xml$/)),
  };
}

const latest = createDemoReports("en", "Demo", new Date(2026, 10, 10))[3];
const contains = (slide: string[], text: string) => slide.some((run) => run.includes(text));

describe("PowerPoint export", () => {
  it.each(["en", "de"] as const)("has one slide per slide of the deck (%s)", async (lang) => {
    for (const report of createDemoReports(lang, "Demo", new Date(2026, 10, 10))) {
      const { slides } = await exportDeck(report, lang);
      expect(slides).toHaveLength(deckPages(report).length);
    }
  });

  it("exports an empty report, with and without its empty slides", async () => {
    const empty = normalizeReport({ quarter: "Q1", year: 2026 });
    expect((await exportDeck(empty)).slides).toHaveLength(deckPages(empty).length);
    expect((await exportDeck({ ...empty, hideEmptySlides: true })).slides).toHaveLength(1);
  });

  it("carries every item of the report onto a slide", async () => {
    const { slides } = await exportDeck(latest);
    const all = slides.flat();
    const expected = [
      latest.executiveSummary,
      latest.executiveSummaryHighlight,
      ...latest.topRisks.flatMap((risk) => [risk.name, risk.description ?? ""]),
      ...latest.threatLandscape.flatMap((item) => [item.text, item.detail ?? ""]),
      ...latest.kpis.map((kpi) => kpi.name.toUpperCase()),
      ...latest.kpis.map((kpi) => kpi.explanation ?? ""),
      ...latest.incidents.flatMap((incident) => [incident.title, incident.businessImpact, incident.outcome, incident.lessonsLearned]),
      ...[...latest.processItems, ...latest.humanItems, ...latest.technologyItems].map((item) => item.text),
      ...latest.initiatives.map((initiative) => initiative.name),
      latest.outlook,
      ...latest.emergingRisks.map((risk) => risk.description),
      ...latest.decisionsRequired.flatMap((decision) => [decision.title, decision.rationale, decision.impact]),
    ].filter((text): text is string => Boolean(text));
    const missing = expected.filter((text) => !contains(all, text));
    expect(missing).toEqual([]);
  });

  it("puts the same items on the same slide as the preview", async () => {
    const { slides } = await exportDeck(latest);
    const deck = deckPages(latest);
    const riskSlides = deck.flatMap((page, index) => (page.slide.id === "topRisks" ? [slides[index]] : []));
    // Six risks, four per slide next to the matrix: sorted by severity, the last two continue.
    expect(riskSlides).toHaveLength(2);
    expect(contains(riskSlides[0], "Ransomware on production systems")).toBe(true);
    expect(contains(riskSlides[0], "Data leakage by insiders")).toBe(false);
    expect(contains(riskSlides[1], "Data leakage by insiders")).toBe(true);
    expect(contains(riskSlides[1], "Cloud misconfiguration")).toBe(true);
    expect(contains(riskSlides[1], "2/2")).toBe(true);
  });

  it("draws the risk matrix with the highest likelihood on top and each risk's number in its cell", async () => {
    const report = normalizeReport({
      topRisks: [
        { name: "Unlikely", likelihood: "low", businessImpact: "low" },
        { name: "Certain", likelihood: "critical", businessImpact: "critical" },
      ],
    });
    const { slides } = await exportDeck(report);
    const slide = slides[deckPages(report).findIndex((page) => page.slide.id === "topRisks")];
    const rows = slide.filter((run) => ["C", "H", "M", "L"].includes(run));
    expect(rows).toEqual(["C", "H", "M", "L"]);
    // "Certain" ranks first: its number comes before the row labels below it, "Unlikely" after the last one.
    expect(slide.indexOf("1", slide.indexOf("C"))).toBeLessThan(slide.indexOf("H"));
    expect(slide.lastIndexOf("2")).toBeGreaterThan(slide.indexOf("L"));
  });

  it("shows KPI targets with their unit and scales trend lines to the data, not from zero", async () => {
    const { slides, charts } = await exportDeck(latest);
    expect(contains(slides.flat(), "Target: 95%")).toBe(true);
    expect(contains(slides.flat(), "Target: 4 h")).toBe(true);
    expect(charts).toHaveLength(latest.kpis.length);
    for (const chart of charts) {
      const min = Number(chart.match(/<c:valAx>[\s\S]*?<c:min val="([^"]+)"/)?.[1]);
      const max = Number(chart.match(/<c:valAx>[\s\S]*?<c:max val="([^"]+)"/)?.[1]);
      expect(min).toBeGreaterThan(0);
      expect(max).toBeGreaterThan(min);
    }
  });

  it("keeps every shape inside the slide", async () => {
    for (const report of [latest, { ...latest, showRiskMatrix: false }]) {
      const { xml } = await exportDeck(report);
      xml.forEach((slide, index) => {
        for (const match of slide.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)) {
          const [x, y, w, h] = match.slice(1).map(Number);
          const inside = x >= 0 && y >= 0 && x + w <= SLIDE_W + 1 && y + h <= SLIDE_H + 1;
          expect(inside, `slide ${index + 1}: shape at ${x},${y} size ${w}×${h}`).toBe(true);
        }
      });
    }
  });
});
