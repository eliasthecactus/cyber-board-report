import { describe, expect, it } from "vitest";
import { normalizeReport } from "@/lib/reportFactory";
import { deckPages, SLIDES, visibleSlides } from "./slideRegistry";
import { decisionPages } from "./slides/DecisionsSlide";

describe("visibleSlides", () => {
  it("shows every slide except optional ones by default", () => {
    const ids = visibleSlides(normalizeReport({})).map((slide) => slide.id);
    expect(ids).toHaveLength(SLIDES.length - 1);
    expect(ids).not.toContain("kpiExplanations");
  });

  it("adds the KPI explanations slide before the KPIs when enabled", () => {
    const report = normalizeReport({
      explainKpis: true,
      hideEmptySlides: true,
      kpis: [{ name: "Patch rate", value: 98, explanation: "Share of systems patched within 30 days" }],
    });
    expect(visibleSlides(report).map((slide) => slide.id)).toEqual(["title", "kpiExplanations", "kpis"]);
  });

  it("treats the KPI explanations slide as empty when no KPI is explained", () => {
    const report = normalizeReport({ explainKpis: true, hideEmptySlides: true, kpis: [{ name: "Patch rate" }] });
    expect(visibleSlides(report).map((slide) => slide.id)).toEqual(["title", "kpis"]);
  });

  it("hides empty sections but always keeps the title slide", () => {
    const report = normalizeReport({
      hideEmptySlides: true,
      executiveSummary: "All good",
      kpis: [{ name: "Patch rate", value: 98 }],
    });
    expect(visibleSlides(report).map((slide) => slide.id)).toEqual(["title", "executiveSummary", "kpis"]);
  });

  it("continues the top risks on a further slide instead of leaving some out", () => {
    const report = normalizeReport({ topRisks: Array.from({ length: 6 }, (_, i) => ({ name: `R${i}` })) });
    const risks = SLIDES.find((slide) => slide.id === "topRisks");
    expect(risks?.pageCount?.(report)).toBe(2);
    expect(risks?.pageCount?.({ ...report, showRiskMatrix: false })).toBe(1);
  });
});

describe("deckPages", () => {
  const long = "Die Angreifer nutzten eine Schwachstelle im VPN-Gateway aus und verschafften sich Zugriff auf interne Systeme. ".repeat(6);

  it("continues incidents on further slides when their text does not fit on one", () => {
    const report = normalizeReport({
      hideEmptySlides: true,
      incidents: ["A", "B", "C"].map((title) => ({ title, businessImpact: long, outcome: long, lessonsLearned: long })),
    });
    const incidents = deckPages(report).filter((entry) => entry.slide.id === "incidents");
    expect(incidents.map((entry) => entry.page)).toEqual([0, 1, 2]);
    expect(incidents.every((entry) => entry.pages === 3)).toBe(true);
  });

  it("keeps short items together and starts a new slide at the per-slide maximum", () => {
    const report = normalizeReport({
      hideEmptySlides: true,
      decisionsRequired: Array.from({ length: 5 }, (_, i) => ({ title: `D${i}`, rationale: "Short", impact: "Small" })),
    });
    expect(decisionPages(report).map((page) => page.map((decision) => decision.title))).toEqual([
      ["D0", "D1", "D2", "D3"],
      ["D4"],
    ]);
    expect(deckPages(report).map((entry) => entry.slide.id)).toEqual(["title", "decisionsRequired", "decisionsRequired"]);
  });
});
