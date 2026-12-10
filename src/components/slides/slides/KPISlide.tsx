import type { KPI, Report } from "@/types";
import { TrendingUp, TrendingDown, Minus, BarChart3 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ReferenceLine } from "recharts";
import { useT } from "@/lib/i18n";
import { periodLabel } from "@/lib/reportFactory";
import { periodRank } from "@/lib/kpiHistory";
import { SlideFrame } from "../SlideFrame";
import { FixedChart } from "../FixedChart";
import { SLIDE_LIMITS, useAccent } from "../slideConstants";
import { CONTENT_HEIGHT, paginate } from "../pagination";
import { palette } from "../palette";

interface KPISlideProps {
  report: Report;
  page: number;
}

/** The KPIs on each of the section's slides: a fixed grid of tiles, so only their number counts. */
export function kpiPages(report: Report): KPI[][] {
  return paginate(report.kpis, () => 0, { height: CONTENT_HEIGHT, gap: 0, max: SLIDE_LIMITS.kpis });
}

export function isTrendGood(kpi: KPI): boolean {
  const direction = kpi.direction || "higher";
  return (
    (direction === "higher" && kpi.trend === "up") ||
    (direction === "lower" && kpi.trend === "down")
  );
}

export function trendColors(kpi: KPI): { fg: string; bg: string } {
  if (kpi.trend === "stable") {
    return { fg: palette.neutral, bg: palette.neutralBg };
  }
  return isTrendGood(kpi) ? { fg: palette.good, bg: palette.goodBg } : { fg: palette.bad, bg: palette.badBg };
}

/** History sorted by period, plus the current value when it isn't recorded yet. */
export function kpiSeries(kpi: KPI, report: Report): { quarter: string; value: number }[] {
  const history = [...kpi.historicalData].sort((a, b) => periodRank(a.quarter) - periodRank(b.quarter));
  const currentLabel = periodLabel(report.quarter, report.year);
  return history.some((h) => h.quarter === currentLabel)
    ? history
    : [...history, { quarter: currentLabel, value: kpi.value }];
}

/** A value with its unit: "5%", "4 h". */
export function kpiValueLabel(value: number, unit: string): string {
  const u = unit.trim();
  return !u ? String(value) : u === "%" ? `${value}%` : `${value} ${u}`;
}

/**
 * The value range the trend line is drawn in: the series and the target with
 * some air around them. Starting at zero instead would flatten most KPIs into
 * a straight line.
 */
export function kpiDomain(values: readonly number[], target?: number): [number, number] {
  const all = target === undefined ? values : [...values, target];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const pad = max > min ? (max - min) * 0.15 : Math.abs(max) * 0.1 || 1;
  return [min - pad, max + pad];
}

/** Height of the trend line in a KPI tile. */
export const KPI_CHART_HEIGHT = 112;

interface KpiTileProps {
  kpi: KPI;
  report: Report;
  showChart?: boolean;
  showTarget?: boolean;
}

export function KpiTile({ kpi, report, showChart = true, showTarget = true }: KpiTileProps) {
  const t = useT();
  const accent = useAccent();
  const plotData = kpiSeries(kpi, report);
  const colors = trendColors(kpi);
  const Icon = kpi.trend === "up" ? TrendingUp : kpi.trend === "down" ? TrendingDown : Minus;
  return (
    <div className="flex min-w-0 flex-col rounded-lg bg-slate-50 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="m-0 text-[12px] font-semibold uppercase tracking-wider text-slate-500">
          {kpi.name}
        </p>
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
          style={{ backgroundColor: colors.bg, color: colors.fg }}
        >
          <Icon size={16} aria-hidden />
        </span>
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-[30px] font-bold text-slate-900">{kpi.value}</span>
        <span className="text-[14px] text-slate-500">{kpi.unit}</span>
        {showTarget && kpi.targetValue !== undefined && (
          <span className="ml-auto self-center text-[12px] text-slate-500">
            {t("slide.kpi.target", { value: kpiValueLabel(kpi.targetValue, kpi.unit) })}
          </span>
        )}
      </div>
      {showChart && plotData.length >= 2 && (
        <div className="mt-auto">
          <FixedChart height={KPI_CHART_HEIGHT}>
            {(width) => (
              <LineChart
                width={width}
                height={KPI_CHART_HEIGHT}
                data={plotData}
                margin={{ top: 6, right: 2, left: 2, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={palette.border} vertical={false} />
                <XAxis
                  dataKey="quarter"
                  tick={{ fontSize: 9, fill: palette.faint }}
                  interval="preserveStartEnd"
                  // Room for half a label at both ends: the image PDF cuts off what leaves the chart.
                  padding={{ left: 20, right: 20 }}
                />
                <YAxis hide domain={kpiDomain(plotData.map((p) => p.value), kpi.targetValue)} />
                {kpi.targetValue !== undefined && (
                  <ReferenceLine
                    y={kpi.targetValue}
                    stroke={palette.faint}
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={accent.text}
                  strokeWidth={2}
                  dot={{ fill: accent.text, r: 2.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            )}
          </FixedChart>
        </div>
      )}
    </div>
  );
}

export default function KPISlide({ report, page }: KPISlideProps) {
  const t = useT();
  const kpis = kpiPages(report)[page] ?? [];

  return (
    <SlideFrame report={report} title={t("ed.kpi.title")} icon={BarChart3}>
      {report.kpis.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t("slide.kpi.none")}</p>
      ) : (
        <div className="grid h-full grid-cols-3 grid-rows-2 gap-3">
          {kpis.map((kpi) => (
            <KpiTile key={kpi.id} kpi={kpi} report={report} />
          ))}
        </div>
      )}
    </SlideFrame>
  );
}
