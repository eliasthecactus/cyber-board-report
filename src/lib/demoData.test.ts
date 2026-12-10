import { describe, expect, it } from "vitest";
import { deckPages } from "@/components/slides/slideRegistry";
import { createDemoReports, demoPeriods } from "./demoData";
import { normalizeReport } from "./reportFactory";

describe("demo data", () => {
  const date = new Date(2026, 1, 10); // Q1 2026

  it("covers the four quarters up to the current one, across the year boundary", () => {
    expect(demoPeriods(date).map((p) => `${p.quarter} ${p.year}`)).toEqual(["Q2 2025", "Q3 2025", "Q4 2025", "Q1 2026"]);
  });

  it.each(["en", "de"] as const)("builds valid reports in %s", (lang) => {
    const reports = createDemoReports(lang, "Demo", date);
    expect(reports).toHaveLength(4);
    for (const report of reports) {
      // Already in the stored shape: validating again changes nothing.
      expect(normalizeReport(report)).toEqual(report);
      expect(deckPages(report).length).toBeGreaterThan(8);
    }
  });

  it("continues the KPI history from quarter to quarter", () => {
    const latest = createDemoReports("en", "Demo", date)[3];
    expect(latest.kpis[0].historicalData.map((p) => p.quarter)).toEqual(["Q2-2025", "Q3-2025", "Q4-2025"]);
  });

  it("has enough risks in the latest quarter to continue on a second slide", () => {
    const latest = createDemoReports("de", "Demo", date)[3];
    expect(deckPages(latest).filter((page) => page.slide.id === "topRisks")).toHaveLength(2);
  });
});
