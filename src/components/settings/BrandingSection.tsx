import { type ChangeEvent, useRef } from "react";
import { AlertTriangle, ImageIcon, Palette, RotateCcw } from "lucide-react";
import { DEFAULT_PRIMARY_COLOR } from "@/lib/settingsDefaults";
import { useSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";
import { contrastRatio } from "@/lib/color";

interface BrandingSectionProps {
  /** Reports a rejected logo file, or clears the message with "". */
  onError: (message: string) => void;
}

/** Settings: the company logo and the brand colour used on slides and in the app. */
export function BrandingSection({ onError }: BrandingSectionProps) {
  const t = useT();
  const { settings, update } = useSettings();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const primaryColor = settings.primaryColor || DEFAULT_PRIMARY_COLOR;
  const lowContrast = contrastRatio(primaryColor, "#ffffff") < 3;

  const handleLogoUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      onError(t("settings.logoNotImage"));
      return;
    }
    if (file.size > 1_000_000) {
      onError(t("settings.logoTooLarge"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onError("");
      void update({ logo: String(reader.result) });
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
        <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
          <ImageIcon size={16} className="text-primary-ink" />
          {t("settings.logo")}
        </h2>
        <p className="mb-4 text-sm text-slate-500">{t("settings.logoDesc")}</p>
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleLogoUpload}
          aria-label={t("settings.uploadLogo")}
        />
        <div className="flex flex-wrap items-center gap-4">
          {settings.logo ? (
            <img
              src={settings.logo}
              alt="Logo"
              className="h-16 max-w-[200px] rounded-lg border border-slate-200 bg-slate-50 object-contain p-2"
            />
          ) : (
            <div className="flex h-16 w-32 items-center justify-center rounded-lg border-2 border-dashed border-slate-200 text-slate-300">
              <ImageIcon size={24} />
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className="cbr-btn cbr-btn-outline cbr-btn-sm"
              onClick={() => logoInputRef.current?.click()}
            >
              {settings.logo ? t("settings.replaceLogo") : t("settings.uploadLogo")}
            </button>
            {settings.logo && (
              <button
                type="button"
                className="cbr-btn cbr-btn-ghost cbr-btn-sm text-red-500"
                onClick={() => void update({ logo: "" })}
              >
                {t("settings.removeLogo")}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
        <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
          <Palette size={16} className="text-primary-ink" />
          {t("settings.primaryColor")}
        </h2>
        <p className="mb-4 text-sm text-slate-500">{t("settings.primaryColorDesc")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="relative cursor-pointer">
            <span className="sr-only">{t("settings.primaryColor")}</span>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => void update({ primaryColor: e.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            <span
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 shadow-sm"
              style={{ backgroundColor: primaryColor }}
            />
          </label>
          <span className="font-mono text-sm text-slate-500">
            {primaryColor.toUpperCase()}
          </span>
          {settings.primaryColor && settings.primaryColor !== DEFAULT_PRIMARY_COLOR && (
            <button
              type="button"
              className="cbr-btn cbr-btn-ghost cbr-btn-sm"
              onClick={() => void update({ primaryColor: DEFAULT_PRIMARY_COLOR })}
            >
              <RotateCcw size={14} />
              {t("settings.resetColor")}
            </button>
          )}
        </div>
        {lowContrast && (
          <p role="note" className="mt-3 flex items-start gap-2 text-sm text-amber-800">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
            {t("settings.lowContrast")}
          </p>
        )}
      </section>
    </>
  );
}
