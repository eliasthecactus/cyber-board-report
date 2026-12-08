import type { EmergingRisk, Report } from "@/types";
import { Eye } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS } from "../slideConstants";
import { CONTENT_HEIGHT, CONTENT_WIDTH, paginate, textLines } from "../pagination";
import { levelColor } from "../palette";

interface OutlookSlideProps {
  report: Report;
  page: number;
}

/** Height of the "Key emerging risks" heading with its margin. */
const HEADING_HEIGHT = 19.5 + 12;

/** Estimated height of the outlook text box (or the note that there is none) in px. */
export function outlookTextHeight(report: Report): number {
  return report.outlook ? 32 + textLines(report.outlook, 18, CONTENT_WIDTH - 32, { preLine: true }) * 29.25 : 22.5;
}

/** Estimated height of an emerging risk row in px. */
export function emergingRiskHeight(risk: EmergingRisk): number {
  return 20 + Math.max(textLines(risk.description, 16, CONTENT_WIDTH - 32 - 16 - 100) * 22, 21);
}

/** The emerging risks on each of the section's slides; the first one also shows the outlook text. */
export function outlookPages(report: Report): EmergingRisk[][] {
  return paginate(
    report.emergingRisks.filter((risk) => risk.description.trim()),
    emergingRiskHeight,
    {
      firstPageHeight: CONTENT_HEIGHT - outlookTextHeight(report) - 20 - HEADING_HEIGHT,
      height: CONTENT_HEIGHT - HEADING_HEIGHT,
      gap: 8,
      max: SLIDE_LIMITS.emergingRisks,
    },
  );
}

export default function OutlookSlide({ report, page }: OutlookSlideProps) {
  const t = useT();
  const emergingRisks = outlookPages(report)[page] ?? [];

  return (
    <SlideFrame report={report} title={t("slide.outlook.title")} icon={Eye}>
      <div className="flex h-full flex-col gap-5">
        {page === 0 &&
          (report.outlook ? (
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="m-0 whitespace-pre-line text-[18px] leading-relaxed text-slate-600">
                {report.outlook}
              </p>
            </div>
          ) : (
            <p className="text-[15px] italic text-slate-400">{t("slide.outlook.none")}</p>
          ))}

        {emergingRisks.length > 0 && (
          <div>
            <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-slate-500">
              {t("slide.outlook.keyEmerging")}
            </h3>
            <div className="flex flex-col gap-2">
              {emergingRisks.map((risk, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-4 py-2.5"
                >
                  <span className="text-[16px] leading-snug text-slate-700">{risk.description}</span>
                  <span
                    className="shrink-0 rounded px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: levelColor[risk.impact] }}
                  >
                    {t(`enum.${risk.impact}`)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </SlideFrame>
  );
}
