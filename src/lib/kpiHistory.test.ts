import { describe, expect, it } from "vitest";
import { normalizeReport } from "./reportFactory";
import { carryKpiHistory, knownHistory } from "./kpiHistory";

const report = (quarter: string, year: number, kpis: object[]) => normalizeReport({ quarter, year, kpis });

describe("KPI history from earlier reports", () => {
  const q1 = report("Q1", 2026, [{ name: "Patch rate", value: 80, historicalData: [{ quarter: "Q4-2025", value: 71 }] }]);
  const q2 = report("Q2", 2026, [{ name: " patch RATE ", value: 84 }, { name: "MFA", value: 60 }]);
  const q3 = report("Q3", 2026, [{ name: "Patch rate", value: 88 }, { name: "Click rate", value: 4 }]);

  it("takes each earlier report's value for its own quarter, matched by name", () => {
    expect(knownHistory(q3.kpis[0], q3, [q1, q2, q3])).toEqual([
      { quarter: "Q4-2025", value: 71 },
      { quarter: "Q1-2026", value: 80 },
      { quarter: "Q2-2026", value: 84 },
    ]);
  });

  it("ignores later reports, the current quarter and KPIs without a name", () => {
    expect(knownHistory(q1.kpis[0], q1, [q1, q2, q3])).toEqual([]);
    const unnamed = report("Q3", 2026, [{ name: "", value: 1 }]);
    expect(knownHistory(unnamed.kpis[0], unnamed, [report("Q2", 2026, [{ name: "", value: 9 }])])).toEqual([]);
  });

  it("prefers a report's own value over a point recorded elsewhere for that quarter", () => {
    const stale = report("Q2", 2026, [{ name: "Patch rate", value: 84, historicalData: [{ quarter: "Q1-2026", value: 1 }] }]);
    expect(knownHistory(q3.kpis[0], q3, [q1, stale])).toContainEqual({ quarter: "Q1-2026", value: 80 });
  });

  it("adds only missing points and keeps the ones already recorded", () => {
    const current = report("Q3", 2026, [{ name: "Patch rate", value: 88, historicalData: [{ quarter: "Q1-2026", value: 79 }] }]);
    const { kpis, added } = carryKpiHistory(current.kpis, current, [q1, q2]);
    expect(added).toBe(2);
    expect(kpis[0].historicalData).toEqual([
      { quarter: "Q4-2025", value: 71 },
      { quarter: "Q1-2026", value: 79 },
      { quarter: "Q2-2026", value: 84 },
    ]);
  });

  it("leaves KPIs untouched when there is nothing to add", () => {
    const { kpis, added } = carryKpiHistory(q3.kpis, q3, [q3]);
    expect(added).toBe(0);
    expect(kpis[1]).toBe(q3.kpis[1]);
  });
});
