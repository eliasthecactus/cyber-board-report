import { Copy, RotateCcw } from "lucide-react";
import type { Brief, BriefSlide, BriefTheme } from "@/types";
import { BRIEF_THEMES } from "@/lib/briefGrid";
import { useT } from "@/lib/i18n";
import { fieldLabelClass, sectionLabelClass } from "./studioStyles";

/** Colours of the theme previews: page, tile, ink. */
const THEME_PREVIEW: Record<BriefTheme, [string, string, string]> = {
  midnight: ["#0a0e15", "#1a2330", "#f4f6f9"],
  daylight: ["#eef1f5", "#ffffff", "#0e1420"],
};

interface BriefSettingsProps {
  brief: Brief;
  /** The slide being edited. */
  slide: BriefSlide;
  /** The period of the previous brief ("Q2 2026") when it can be copied, else null. */
  copyFrom: string | null;
  onSlideChange: (patch: Partial<BriefSlide>) => void;
  onBriefChange: (patch: Partial<Brief>) => void;
  onCopy: () => void;
  onReset: () => void;
}

/** The properties shown while no block is selected: the slide's title and the settings of the whole brief. */
export function BriefSettings({ brief, slide, copyFrom, onSlideChange, onBriefChange, onCopy, onReset }: BriefSettingsProps) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <h2 className={sectionLabelClass}>
        {t("brief.settings.slide")}
      </h2>
      <label className="flex flex-col gap-1">
        <span className={fieldLabelClass}>{t("brief.settings.slideTitle")}</span>
        <input
          type="text"
          className="form-input form-input-sm"
          value={slide.title}
          onChange={(event) => onSlideChange({ title: event.target.value })}
        />
      </label>

      <h2 className={`${sectionLabelClass} mt-3`}>{t("brief.settings.brief")}</h2>
      <fieldset className="m-0 border-0 p-0">
        <legend className={`mb-1 p-0 ${fieldLabelClass}`}>{t("brief.settings.theme")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {BRIEF_THEMES.map((theme) => {
            const [page, tile, ink] = THEME_PREVIEW[theme];
            return (
              <label
                key={theme}
                className={`cursor-pointer rounded-xl border p-1.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white ${
                  brief.theme === theme ? "border-white" : "border-white/10 hover:border-white/30"
                }`}
              >
                <input
                  type="radio"
                  name="brief-theme"
                  className="sr-only"
                  checked={brief.theme === theme}
                  onChange={() => onBriefChange({ theme })}
                />
                <span
                  aria-hidden
                  className="mb-1.5 flex h-11 items-end gap-1 rounded-lg p-1.5"
                  style={{ backgroundColor: page }}
                >
                  <span className="h-full flex-1 rounded" style={{ backgroundColor: tile }} />
                  <span className="h-3/5 flex-1 rounded" style={{ backgroundColor: ink }} />
                </span>
                <span className="block px-0.5 text-xs font-medium text-white">{t(`brief.theme.${theme}`)}</span>
                <span className="block px-0.5 text-[11px] text-white/50">{t(`brief.theme.${theme}Hint`)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className={fieldLabelClass}>{t("brief.settings.audience")}</span>
        <input
          type="text"
          className="form-input form-input-sm"
          value={brief.audience}
          onChange={(event) => onBriefChange({ audience: event.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={fieldLabelClass}>{t("brief.settings.title")}</span>
        <input
          type="text"
          className="form-input form-input-sm"
          placeholder={t("brief.defaultTitle")}
          value={brief.title}
          onChange={(event) => onBriefChange({ title: event.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={fieldLabelClass}>{t("brief.settings.footerNote")}</span>
        <input
          type="text"
          className="form-input form-input-sm"
          value={brief.footerNote}
          onChange={(event) => onBriefChange({ footerNote: event.target.value })}
        />
      </label>

      <div className="mt-3 flex flex-col items-start gap-1">
        {copyFrom && (
          <button className="cbr-btn cbr-btn-ghost cbr-btn-sm" onClick={onCopy}>
            <Copy size={14} aria-hidden />
            {t("brief.settings.copy", { period: copyFrom })}
          </button>
        )}
        <button className="cbr-btn cbr-btn-ghost cbr-btn-sm" onClick={onReset}>
          <RotateCcw size={14} aria-hidden />
          {t("brief.settings.reset")}
        </button>
      </div>
    </div>
  );
}
