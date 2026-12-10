import type { Initiative, Report } from "@/types";
import { Target } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS } from "../slideConstants";
import { CONTENT_HEIGHT, CONTENT_WIDTH, paginate, textLines } from "../pagination";
import { palette, statusColor } from "../palette";
import { CARD_BODY, CARD_PAD, CARD_TITLE } from "../cardType";

interface InitiativesSlideProps {
  report: Report;
  page: number;
}

/** Width of a card in the two-column grid. */
const CARD_WIDTH = (CONTENT_WIDTH - 12) / 2;

/** Estimated height of an initiative card in px. */
export function initiativeHeight(initiative: Initiative): number {
  const width = CARD_WIDTH - CARD_PAD * 2;
  const name = textLines(initiative.name, CARD_TITLE.size, width - 142, { bold: true }) * CARD_TITLE.line;
  const note = textLines(initiative.statusNote ? `Status: ${initiative.statusNote}` : "", CARD_BODY.size, width) * CARD_BODY.line;
  const blockers = initiative.blockers ? 2 + textLines(`Blockers: ${initiative.blockers}`, CARD_BODY.size, width) * CARD_BODY.line : 0;
  return CARD_PAD * 2 + name + 8 + 19.5 + 8 + note + blockers;
}

/** The initiatives on each of the section's slides. */
export function initiativePages(report: Report): Initiative[][] {
  return paginate(report.initiatives, initiativeHeight, {
    height: CONTENT_HEIGHT,
    gap: 12,
    columns: 2,
    max: SLIDE_LIMITS.initiatives,
  });
}

export default function InitiativesSlide({ report, page }: InitiativesSlideProps) {
  const t = useT();
  const initiatives = initiativePages(report)[page] ?? [];

  return (
    <SlideFrame report={report} title={t("slide.initiatives.title")} icon={Target}>
      {report.initiatives.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t("slide.initiatives.none")}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
            {initiatives.map((init) => {
              const color = statusColor[init.status];
              return (
                <div key={init.id} className="rounded-lg bg-slate-50 p-4">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <h3 className={`min-w-0 ${CARD_TITLE.className}`}>{init.name}</h3>
                    <span
                      className="shrink-0 rounded px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: color }}
                    >
                      {t(`slide.status.${init.status}`)}
                    </span>
                  </div>
                  <div className="mb-2 flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${init.progress}%`, backgroundColor: color }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right text-[13px] font-bold text-slate-600 tabular-nums">
                      {init.progress}%
                    </span>
                  </div>
                  {init.statusNote && (
                    <p className={`m-0 ${CARD_BODY.className}`}>
                      {t("slide.initiatives.status", { text: init.statusNote })}
                    </p>
                  )}
                  {init.blockers && (
                    <p className="m-0 mt-0.5 text-[14px] leading-snug" style={{ color: palette.blocker }}>
                      {t("slide.initiatives.blockers", { text: init.blockers })}
                    </p>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </SlideFrame>
  );
}
