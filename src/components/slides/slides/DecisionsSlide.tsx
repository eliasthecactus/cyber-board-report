import type { Decision, Report } from "@/types";
import { Gavel } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS, useAccent } from "../slideConstants";
import { CONTENT_HEIGHT, CONTENT_WIDTH, LABEL_ALLOWANCE, paginate, textLines } from "../pagination";

interface DecisionsSlideProps {
  report: Report;
  page: number;
}

/** Estimated height of a decision card in px. Its vertical padding is 14 px so that four short decisions fit on a slide. */
export function decisionHeight(decision: Decision): number {
  const width = CONTENT_WIDTH - 32 - 40;
  const title = Math.max(textLines(decision.title, 18, width, { bold: true }) * 27, 28);
  const body = [decision.rationale, decision.impact].reduce((sum, value) => sum + textLines(`${LABEL_ALLOWANCE} ${value}`, 15, width) * 22.5, 0);
  return 28 + title + 6 + body + 4;
}

/** The decisions on each of the section's slides. */
export function decisionPages(report: Report): Decision[][] {
  return paginate(report.decisionsRequired, decisionHeight, { height: CONTENT_HEIGHT, gap: 12, max: SLIDE_LIMITS.decisions });
}

export default function DecisionsSlide({ report, page }: DecisionsSlideProps) {
  const t = useT();
  const accent = useAccent();
  const pages = decisionPages(report);
  const decisions = pages[page] ?? [];
  // Numbering continues across the section's slides.
  const first = pages.slice(0, page).reduce((sum, earlier) => sum + earlier.length, 0);

  return (
    <SlideFrame report={report} title={t("section.decisionsRequired")} icon={Gavel}>
      {report.decisionsRequired.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t("slide.decisions.none")}</p>
      ) : (
        <div className="flex h-full flex-col justify-center gap-3">
          {decisions.map((decision, idx) => (
            <div key={decision.id} className="rounded-lg bg-slate-50 px-4 py-3.5">
              <div className="mb-1.5 flex items-center gap-3">
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[13px] font-bold"
                  style={{ backgroundColor: accent.fill, color: accent.onFill }}
                >
                  {first + idx + 1}
                </span>
                <h3 className="m-0 text-[18px] font-bold text-slate-900">{decision.title}</h3>
              </div>
              <div className="ml-10 flex flex-col gap-1 text-[15px] text-slate-600">
                <p className="m-0">
                  <span className="font-semibold text-slate-700">
                    {t("slide.decisions.rationale")}
                  </span>{" "}
                  {decision.rationale}
                </p>
                <p className="m-0">
                  <span className="font-semibold text-slate-700">
                    {t("slide.decisions.impact")}
                  </span>{" "}
                  {decision.impact}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </SlideFrame>
  );
}
