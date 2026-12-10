import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import type { Brief, Report } from "@/types";
import { BriefSlideView } from "@/components/brief/BriefSlideView";
import { SlideStage } from "@/components/slides/SlideStage";
import { MAX_BRIEF_SLIDES } from "@/lib/briefGrid";
import { useT } from "@/lib/i18n";

interface SlideStripProps {
  report: Report;
  earlier: Report[];
  brief: Brief;
  slideIndex: number;
  onSelect: (index: number) => void;
  /** Move the selected slide one place earlier (-1) or later (1). */
  onMove: (direction: -1 | 1) => void;
  /** Delete the selected slide. */
  onDelete: () => void;
  onAdd: () => void;
  onOverflow: (id: string, isOverflowing: boolean) => void;
}

/** Thumbnails of the brief's slides, with the controls to reorder, delete and add slides. */
export function SlideStrip({ report, earlier, brief, slideIndex, onSelect, onMove, onDelete, onAdd, onOverflow }: SlideStripProps) {
  const t = useT();
  return (
    <nav aria-label={t("brief.slides")} className="flex flex-wrap items-start gap-3">
      {brief.slides.map((item, index) => (
        <div key={item.id} className="w-48">
          <button
            type="button"
            onClick={() => onSelect(index)}
            aria-current={index === slideIndex ? "true" : undefined}
            aria-label={t("brief.goToSlide", { number: index + 1 })}
            className={`block w-full overflow-hidden rounded-lg outline-offset-2 transition focus-visible:outline-2 focus-visible:outline-white ${
              index === slideIndex ? "ring-2 ring-white" : "opacity-70 ring-1 ring-white/10 hover:opacity-100"
            }`}
          >
            <span aria-hidden className="pointer-events-none block">
              <SlideStage mode="width">
                <BriefSlideView
                  report={report}
                  earlier={earlier}
                  brief={brief}
                  slideIndex={index}
                  onOverflow={onOverflow}
                />
              </SlideStage>
            </span>
          </button>
          <p className="m-0 mt-1.5 truncate text-xs text-white/60">
            <span className="mr-1.5 tabular-nums text-white/35">{index + 1}</span>
            {item.title}
          </p>
          {index === slideIndex && (
            <div className="mt-0.5 flex gap-0.5">
              <button
                className="cbr-btn cbr-btn-ghost cbr-btn-xs cbr-btn-icon"
                onClick={() => onMove(-1)}
                disabled={index === 0}
                aria-label={t("brief.moveSlideEarlier")}
                title={t("brief.moveSlideEarlier")}
              >
                <ChevronLeft size={14} aria-hidden />
              </button>
              <button
                className="cbr-btn cbr-btn-ghost cbr-btn-xs cbr-btn-icon"
                onClick={() => onMove(1)}
                disabled={index === brief.slides.length - 1}
                aria-label={t("brief.moveSlideLater")}
                title={t("brief.moveSlideLater")}
              >
                <ChevronRight size={14} aria-hidden />
              </button>
              <button
                className="cbr-btn cbr-btn-ghost cbr-btn-xs cbr-btn-icon"
                onClick={onDelete}
                disabled={brief.slides.length === 1}
                aria-label={t("brief.deleteSlide")}
                title={t("brief.deleteSlide")}
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </div>
          )}
        </div>
      ))}
      {brief.slides.length < MAX_BRIEF_SLIDES && (
        <button className="cbr-btn cbr-btn-outline cbr-btn-sm mt-10" onClick={onAdd}>
          <Plus size={14} aria-hidden />
          {t("brief.addSlide")}
        </button>
      )}
    </nav>
  );
}
