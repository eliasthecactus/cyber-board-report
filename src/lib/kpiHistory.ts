import type { HistoricalKPI, KPI, Report } from "@/types";
import { periodLabel, quarterNumber } from "@/lib/reportFactory";

/** KPIs are matched across reports by name: ids don't survive copying between quarters. */
function sameKpi(a: KPI, b: KPI): boolean {
  const name = a.name.trim().toLowerCase();
  return name !== "" && name === b.name.trim().toLowerCase();
}

/** Sortable rank of a period label such as "Q3-2026"; 0 when it isn't one. */
export function periodRank(label: string): number {
  const match = label.match(/Q(\d)-?(\d{4})/);
  return match ? Number(match[2]) * 10 + Number(match[1]) : 0;
}

function reportRank(report: Pick<Report, "quarter" | "year">): number {
  return report.year * 10 + quarterNumber(report.quarter);
}

/**
 * What earlier reports know about a KPI's past: the value each of them
 * reported for its own quarter, plus the history points they recorded.
 * A report's own value wins over a point another report recorded for that
 * quarter, and nothing from the current quarter or later is returned.
 */
export function knownHistory(kpi: KPI, current: Pick<Report, "quarter" | "year">, reports: readonly Report[]): HistoricalKPI[] {
  const limit = reportRank(current);
  const points = new Map<string, number>();
  const earlier = reports.filter((r) => reportRank(r) < limit).sort((a, b) => reportRank(a) - reportRank(b));
  for (const report of earlier) {
    for (const point of report.kpis.find((other) => sameKpi(other, kpi))?.historicalData ?? []) {
      const rank = periodRank(point.quarter);
      if (rank > 0 && rank < limit && !points.has(point.quarter)) points.set(point.quarter, point.value);
    }
  }
  for (const report of earlier) {
    const match = report.kpis.find((other) => sameKpi(other, kpi));
    if (match) points.set(periodLabel(report.quarter, report.year), match.value);
  }
  return [...points].map(([quarter, value]) => ({ quarter, value })).sort((a, b) => periodRank(a.quarter) - periodRank(b.quarter));
}

/**
 * Fills each KPI's history with the points earlier reports know and it lacks.
 * Points already recorded are never changed. `added` is how many were new.
 */
export function carryKpiHistory(
  kpis: readonly KPI[],
  current: Pick<Report, "quarter" | "year">,
  reports: readonly Report[],
): { kpis: KPI[]; added: number } {
  let added = 0;
  const next = kpis.map((kpi) => {
    const have = new Set(kpi.historicalData.map((point) => point.quarter));
    const missing = knownHistory(kpi, current, reports).filter((point) => !have.has(point.quarter));
    if (missing.length === 0) return kpi;
    added += missing.length;
    return {
      ...kpi,
      historicalData: [...kpi.historicalData, ...missing].sort((a, b) => periodRank(a.quarter) - periodRank(b.quarter)),
    };
  });
  return { kpis: next, added };
}
