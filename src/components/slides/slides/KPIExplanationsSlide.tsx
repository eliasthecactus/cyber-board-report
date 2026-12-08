import type { KPI, Report } from "@/types";
import { BookOpen } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS } from "../slideConstants";
import { CONTENT_HEIGHT, CONTENT_WIDTH, paginate, textLines } from "../pagination";

interface KPIExplanationsSlideProps {
  report: Report;
  page: number;
}

/** Lines of an explanation shown at most; longer ones are cut off with an ellipsis. */
export const EXPLANATION_MAX_LINES = 5;

/** The KPIs that have an explanation, in the order of the KPI slides. */
export function kpisToExplain(report: Report): KPI[] {
  return report.kpis.filter((kpi) => kpi.explanation?.trim());
}

/** Estimated height of an explanation card in px, two to a row. */
export function kpiExplanationHeight(kpi: KPI): number {
  const width = (CONTENT_WIDTH - 12) / 2 - 32;
  const name = textLines(kpi.name.toUpperCase(), 12, width, { bold: true }) * 18;
  const explanation = Math.min(textLines(kpi.explanation ?? "", 15, width, { preLine: true }), EXPLANATION_MAX_LINES) * 20.625;
  return 32 + name + 6 + explanation;
}

/** The explained KPIs on each of the section's explanation slides. */
export function kpiExplanationPages(report: Report): KPI[][] {
  return paginate(kpisToExplain(report), kpiExplanationHeight, {
    height: CONTENT_HEIGHT,
    gap: 12,
    columns: 2,
    max: SLIDE_LIMITS.kpis,
  });
}

/** Shown before the KPI slide when "Explain KPIs" is on. */
export default function KPIExplanationsSlide({ report, page }: KPIExplanationsSlideProps) {
  const t = useT();
  const kpis = kpiExplanationPages(report)[page] ?? [];

  return (
    <SlideFrame report={report} title={t("slide.kpiExplanations.title")} icon={BookOpen}>
      {kpis.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t("slide.kpiExplanations.none")}</p>
      ) : (
        <div className="flex h-full flex-col justify-center">
          <div className="grid grid-cols-2 gap-3">
            {kpis.map((kpi) => (
              <div key={kpi.id} className="min-w-0 rounded-lg bg-slate-50 p-4">
                <p className="m-0 text-[12px] font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.name}
                </p>
                <p
                  className="m-0 mt-1.5 line-clamp-5 whitespace-pre-line text-[15px] leading-snug text-slate-700"
                  style={{ WebkitLineClamp: EXPLANATION_MAX_LINES }}
                >
                  {kpi.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </SlideFrame>
  );
}
