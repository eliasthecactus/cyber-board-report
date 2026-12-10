import type { Level, Risk } from "@/types";
import { useT } from "@/lib/i18n";
import { matrixCell, matrixTone, palette } from "./palette";

export const LEVELS: Level[] = ["low", "medium", "high", "critical"];

/** Likelihood rows from top to bottom: the highest on top, so the worst corner is the top right. */
export const MATRIX_ROWS: Level[] = [...LEVELS].reverse();

/** The number a risk carries on its card and in the matrix. */
export function RiskNumber({ value, color = palette.text }: { value: number; color?: string }) {
  return (
    <span
      className="mt-px flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full px-1 text-[12px] font-bold tabular-nums text-white"
      style={{ backgroundColor: color }}
    >
      {value}
    </span>
  );
}

interface RiskMatrixProps {
  /** In the order of their numbers: the first risk is number 1. */
  risks: readonly Risk[];
}

/** Likelihood × impact heat map with each risk's number in its cell; the cells grow to fill the parent's height. */
export function RiskMatrix({ risks }: RiskMatrixProps) {
  const t = useT();
  const headers = [
    t("slide.risks.mLow"),
    t("slide.risks.mMed"),
    t("slide.risks.mHigh"),
    t("slide.risks.mCrit"),
  ];

  return (
    <div className="flex min-h-0 flex-1 gap-1.5">
      <div className="relative flex w-4 items-center justify-center">
        <span
          className="absolute whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-slate-400"
          style={{ transform: "rotate(-90deg)", transformOrigin: "center center" }}
        >
          {t("ed.risks.likelihood")}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 grid-cols-5 grid-rows-[auto_repeat(4,minmax(0,1fr))] gap-1 text-center">
          <div />
          {headers.map((header) => (
            <div key={header} className="text-[11px] font-bold uppercase text-slate-400">
              {header}
            </div>
          ))}
          {MATRIX_ROWS.map((likelihood) => (
            <div key={likelihood} className="contents">
              <div className="flex items-center justify-end pr-1 text-[11px] font-bold uppercase text-slate-400">
                {headers[LEVELS.indexOf(likelihood)].charAt(0).toUpperCase()}
              </div>
              {LEVELS.map((impact) => {
                const tone = matrixCell[matrixTone(likelihood, impact)];
                return (
                  <div
                    key={`${likelihood}-${impact}`}
                    className="flex min-h-0 flex-wrap content-center items-center justify-center gap-1 overflow-hidden rounded p-1"
                    style={{ backgroundColor: tone.bg }}
                  >
                    {risks.map(
                      (risk, index) =>
                        risk.likelihood === likelihood &&
                        risk.businessImpact === impact && <RiskNumber key={risk.id} value={index + 1} color={tone.fg} />,
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-5">
          <div />
          <div className="col-span-4 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {t("ed.risks.impact")}
          </div>
        </div>
      </div>
    </div>
  );
}
