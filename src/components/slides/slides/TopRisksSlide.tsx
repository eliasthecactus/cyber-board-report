import { useLayoutEffect, useRef, useState } from "react";
import type { Level, Report, Risk } from "@/types";
import { AlertTriangle, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS } from "../slideConstants";
import { levelColor, riskStatColor, riskTrendColor } from "../palette";
import { RiskMatrix } from "../RiskMatrix";

/** Fixed line height of a risk description, so the lines that fit can be counted exactly. */
const DESCRIPTION_LINE_PX = 21;

/** A description clamped to as many whole lines as the rest of its card has room for. */
function FittedDescription({ text }: { text: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState(2);

  useLayoutEffect(() => {
    const box = boxRef.current!;
    const fit = () => setLines(Math.floor(box.clientHeight / DESCRIPTION_LINE_PX));
    fit();
    // The box grows or shrinks with the card grid and with the logo once it has loaded.
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="mt-2 min-h-0 flex-1 overflow-hidden">
      {lines > 0 && (
        <p
          className="m-0 line-clamp-2 text-[14px] text-slate-600"
          style={{ lineHeight: `${DESCRIPTION_LINE_PX}px`, WebkitLineClamp: lines }}
        >
          {text}
        </p>
      )}
    </div>
  );
}

interface TopRisksSlideProps {
  report: Report;
}

const severityRank: Record<Level, number> = { low: 1, medium: 2, high: 3, critical: 4 };

export function riskScore(risk: Risk): number {
  return severityRank[risk.likelihood] + severityRank[risk.businessImpact];
}

/** Highest-severity risks first, always filled up to the slide's capacity. */
export function risksForSlide(report: Report): Risk[] {
  const max = report.showRiskMatrix ? SLIDE_LIMITS.risksWithMatrix : SLIDE_LIMITS.risksWithoutMatrix;
  return [...report.topRisks].sort((a, b) => riskScore(b) - riskScore(a)).slice(0, max);
}

/** The counts shown in the stats bar. */
export function riskStats(report: Report): { critical: number; worsening: number; improving: number } {
  return {
    critical: report.topRisks.filter((r) => r.likelihood === "critical" || r.businessImpact === "critical").length,
    worsening: report.topRisks.filter((r) => r.trend === "worsening").length,
    improving: report.topRisks.filter((r) => r.trend === "improving").length,
  };
}

export default function TopRisksSlide({ report }: TopRisksSlideProps) {
  const t = useT();
  const shownRisks = risksForSlide(report);
  const columns = report.showRiskMatrix ? 1 : 2;
  const rows = Math.ceil(shownRisks.length / columns);
  // Likelihood and impact only when the cards are tall enough to keep room for the description.
  const showLevels = rows <= 2;

  const counts = riskStats(report);
  const stats = [
    { label: t("slide.risks.critical"), value: counts.critical, color: riskStatColor.critical },
    { label: t("slide.risks.worsening"), value: counts.worsening, color: riskStatColor.worsening },
    { label: t("slide.risks.improving"), value: counts.improving, color: riskStatColor.improving },
  ];

  return (
    <SlideFrame report={report} title={t("section.topRisks")} icon={AlertTriangle}>
      {report.topRisks.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t("slide.risks.none")}</p>
      ) : (
        <div className="flex h-full flex-col gap-4">
          {/* Stats bar */}
          <div className="grid grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg bg-slate-50 px-4 py-2.5">
                <div className="text-[12px] font-semibold uppercase tracking-wide text-slate-400">{s.label}</div>
                <div className="text-[28px] font-bold tabular-nums" style={{ color: s.color }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div
            className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-5 ${
              report.showRiskMatrix ? "grid-cols-[1.4fr_1fr]" : "grid-cols-1"
            }`}
          >
            {/* Risk list: the cards share the full height, the descriptions use what is left of it. */}
            <div className="flex min-h-0 flex-col gap-2">
              <h3 className="m-0 text-[13px] font-bold uppercase tracking-wider text-slate-400">
                {t("slide.risks.highPriority")}
              </h3>
              <div
                className="grid min-h-0 flex-1 gap-3"
                style={{
                  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                }}
              >
                {shownRisks.map((risk) => {
                  const TrendIcon = risk.trend === "worsening" ? ArrowUp : risk.trend === "stable" ? Minus : ArrowDown;
                  return (
                    <div key={risk.id} className="flex min-h-0 flex-col rounded-lg bg-slate-50 px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="m-0 min-w-0 truncate text-[16px] font-semibold text-slate-900">{risk.name}</h4>
                        <TrendIcon size={18} className="mt-0.5 shrink-0" style={{ color: riskTrendColor[risk.trend] }} aria-hidden />
                      </div>
                      {showLevels && (
                        <div className="mt-1 flex flex-wrap gap-x-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          <span>
                            {t("ed.risks.likelihood")}{" "}
                            <span style={{ color: levelColor[risk.likelihood] }}>{t(`enum.${risk.likelihood}`)}</span>
                          </span>
                          <span>
                            {t("ed.risks.impact")}{" "}
                            <span style={{ color: levelColor[risk.businessImpact] }}>{t(`enum.${risk.businessImpact}`)}</span>
                          </span>
                        </div>
                      )}
                      {risk.description && <FittedDescription text={risk.description} />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Risk matrix */}
            {report.showRiskMatrix && (
              <div className="flex min-h-0 min-w-0 flex-col gap-2">
                <h3 className="m-0 text-[13px] font-bold uppercase tracking-wider text-slate-400">
                  {t("slide.risks.distribution")}
                </h3>
                <RiskMatrix risks={report.topRisks} />
              </div>
            )}
          </div>
        </div>
      )}
    </SlideFrame>
  );
}
