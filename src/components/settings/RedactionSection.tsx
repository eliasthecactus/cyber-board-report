import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import type { RedactionRule } from "@/types";
import { createId } from "@/lib/reportFactory";
import { useSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";
import { duplicatePlaceholders } from "@/lib/ai";

/** Settings: words that are replaced by placeholders before text is sent to the AI provider. */
export function RedactionSection() {
  const t = useT();
  const { settings, update } = useSettings();
  const duplicateTokens = duplicatePlaceholders(settings.redactionRules);

  const updateRule = (id: string, patch: Partial<RedactionRule>) => {
    void update({
      redactionRules: settings.redactionRules.map((rule) =>
        rule.id === id ? { ...rule, ...patch } : rule,
      ),
    });
  };

  const addRule = () => {
    void update({
      redactionRules: [
        ...settings.redactionRules,
        { id: createId("redact"), keyword: "", placeholder: "" },
      ],
    });
  };

  const removeRule = (id: string) => {
    void update({
      redactionRules: settings.redactionRules.filter((rule) => rule.id !== id),
    });
  };

  return (
    <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
      <h2 className="mb-1 text-base font-semibold text-slate-900">{t("redaction.title")}</h2>
      <p className="mb-4 text-sm text-slate-500">{t("redaction.desc")}</p>

      {settings.redactionRules.length === 0 ? (
        <p className="mb-4 text-sm text-slate-400">{t("redaction.empty")}</p>
      ) : (
        <div className="mb-4 flex flex-col gap-2">
          {settings.redactionRules.map((rule) => (
            <div key={rule.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={rule.keyword}
                onChange={(event) => updateRule(rule.id, { keyword: event.target.value })}
                placeholder={t("redaction.keywordPlaceholder")}
                aria-label={t("redaction.keyword")}
                className="form-input flex-1"
              />
              <span className="hidden text-slate-300 sm:inline">&rarr;</span>
              <input
                type="text"
                value={rule.placeholder}
                onChange={(event) => updateRule(rule.id, { placeholder: event.target.value })}
                placeholder={t("redaction.placeholderPlaceholder")}
                aria-label={t("redaction.placeholder")}
                className="form-input flex-1"
              />
              <button
                type="button"
                className="cbr-btn cbr-btn-ghost cbr-btn-sm cbr-btn-icon text-red-500"
                onClick={() => removeRule(rule.id)}
                title={t("common.remove")}
                aria-label={t("redaction.remove", { keyword: rule.keyword || "—" })}
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="mb-3 text-xs text-slate-500">{t("redaction.matching")}</p>
      {duplicateTokens.length > 0 && (
        <p role="alert" className="mb-3 flex items-start gap-2 text-sm text-amber-800">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
          {t("redaction.duplicate", { tokens: duplicateTokens.join(", ") })}
        </p>
      )}

      <button type="button" className="cbr-btn cbr-btn-outline cbr-btn-sm" onClick={addRule}>
        <Plus size={14} aria-hidden />
        {t("redaction.add")}
      </button>
    </section>
  );
}
