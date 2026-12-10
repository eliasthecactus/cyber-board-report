import type { Incident, Report } from "@/types";
import { AlertCircle } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS } from "../slideConstants";
import { CONTENT_HEIGHT, CONTENT_WIDTH, LABEL_ALLOWANCE, paginate, textLines } from "../pagination";
import { levelColor } from "../palette";
import { CARD_BODY, CARD_PAD, CARD_TITLE } from "../cardType";

interface IncidentsSlideProps {
  report: Report;
  page: number;
}

/** Estimated height of an incident card in px. */
export function incidentHeight(incident: Incident): number {
  const paragraphs = [incident.businessImpact, incident.outcome, ...(incident.lessonsLearned ? [incident.lessonsLearned] : [])];
  const width = CONTENT_WIDTH - CARD_PAD * 2;
  const title = textLines(incident.title, CARD_TITLE.size, width - 110, { bold: true }) * CARD_TITLE.line;
  const body = paragraphs.reduce((sum, value) => sum + textLines(`${LABEL_ALLOWANCE} ${value}`, CARD_BODY.size, width) * CARD_BODY.line, 0);
  return CARD_PAD * 2 + title + 8 + body + 4 * (paragraphs.length - 1);
}

/** The incidents on each of the section's slides. */
export function incidentPages(report: Report): Incident[][] {
  return paginate(report.incidents, incidentHeight, { height: CONTENT_HEIGHT, gap: 12, max: SLIDE_LIMITS.incidents });
}

export default function IncidentsSlide({ report, page }: IncidentsSlideProps) {
  const t = useT();
  const incidents = incidentPages(report)[page] ?? [];

  return (
    <SlideFrame report={report} title={t("ed.inc.title")} icon={AlertCircle}>
      {report.incidents.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t("slide.incidents.none")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {incidents.map((incident) => {
            const severity = incident.severity || "medium";
            return (
              <div key={incident.id} className="rounded-lg bg-slate-50 p-4">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h3 className={CARD_TITLE.className}>{incident.title}</h3>
                  <span
                    className="shrink-0 rounded px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: levelColor[severity] }}
                  >
                    {t(`enum.${severity}`)}
                  </span>
                </div>
                <div className={`flex flex-col gap-1 ${CARD_BODY.className}`}>
                  <p className="m-0">
                    <span className="font-semibold text-slate-700">
                      {t("slide.incidents.businessImpact")}
                    </span>{" "}
                    {incident.businessImpact}
                  </p>
                  <p className="m-0">
                    <span className="font-semibold text-slate-700">
                      {t("slide.incidents.outcome")}
                    </span>{" "}
                    {incident.outcome}
                  </p>
                  {incident.lessonsLearned && (
                    <p className="m-0">
                      <span className="font-semibold text-slate-700">
                        {t("slide.incidents.lesson")}
                      </span>{" "}
                      {incident.lessonsLearned}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SlideFrame>
  );
}
