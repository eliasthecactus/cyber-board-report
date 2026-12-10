import { AlertTriangle, ShieldCheck, Sparkles } from "lucide-react";
import type { AiProvider, OpenRouterRouting } from "@/types";
import { AI_PROVIDERS, AI_PROVIDER_IDS, aiConfigured, openRouterProviderPreferences } from "@/lib/aiProviders";
import { useSettings } from "@/lib/settings";
import { useT, type MessageKey } from "@/lib/i18n";

const MODEL_HINTS: Record<AiProvider, MessageKey> = {
  openrouter: "settings.modelHint",
  openai: "settings.modelHint.openai",
  anthropic: "settings.modelHint.anthropic",
  azure: "settings.deploymentHint",
  custom: "settings.modelHint.custom",
};

/** Settings: the AI provider, its key, model and endpoint, and OpenRouter's provider routing. */
export function AiSection() {
  const t = useT();
  const { settings, update } = useSettings();
  const aiEnabled = aiConfigured(settings);
  const provider = AI_PROVIDERS[settings.aiProvider];
  const isAzure = provider.id === "azure";
  const isCustom = provider.id === "custom";
  const routing = settings.openRouterRouting;
  const updateRouting = (patch: Partial<OpenRouterRouting>) =>
    void update({ openRouterRouting: { ...routing, ...patch } });

  return (
    <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
      <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
        <Sparkles size={16} className="text-primary-ink" />
        {t("settings.ai")}
      </h2>
      <p className="mb-4 text-sm text-slate-500">{t("settings.aiDesc")}</p>
      <p className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-slate-500" aria-hidden />
        {t("settings.aiPrivacy")}
      </p>

      <div className="mb-4">
        <label htmlFor="ai-provider" className="mb-1.5 block text-sm font-medium text-slate-700">
          {t("settings.provider")}
        </label>
        <select
          id="ai-provider"
          className="form-input w-full sm:max-w-xs"
          value={settings.aiProvider}
          onChange={(event) => void update({ aiProvider: event.target.value as AiProvider })}
        >
          {AI_PROVIDER_IDS.map((id) => (
            <option key={id} value={id}>
              {AI_PROVIDERS[id].label}
            </option>
          ))}
        </select>
      </div>

      {isAzure && (
        <div className="mb-4">
          <label htmlFor="ai-endpoint" className="mb-1.5 block text-sm font-medium text-slate-700">
            {t("settings.endpoint")}
          </label>
          <input
            id="ai-endpoint"
            type="url"
            spellCheck={false}
            autoComplete="off"
            value={settings.azureEndpoint}
            onChange={(event) => void update({ azureEndpoint: event.target.value })}
            placeholder="https://my-resource.openai.azure.com"
            className="form-input"
          />
          <p className="mt-1 text-xs text-slate-400">{t("settings.endpointHint")}</p>
        </div>
      )}

      {isCustom && (
        <div className="mb-4">
          <label htmlFor="ai-custom-url" className="mb-1.5 block text-sm font-medium text-slate-700">
            {t("settings.customUrl")}
          </label>
          <input
            id="ai-custom-url"
            type="url"
            spellCheck={false}
            autoComplete="off"
            value={settings.customBaseUrl}
            onChange={(event) => void update({ customBaseUrl: event.target.value })}
            placeholder="https://litellm.example.com"
            className="form-input"
          />
          <p className="mt-1 text-xs text-slate-400">{t("settings.customUrlHint")}</p>
          <p role="note" className="mt-2 flex items-start gap-2 text-xs text-amber-800">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
            {t("settings.customCsp")}
          </p>
        </div>
      )}

      <div className="mb-4">
        <label htmlFor="api-key" className="mb-1.5 block text-sm font-medium text-slate-700">
          {t("settings.apiKey", { provider: provider.label })}
        </label>
        <input
          id="api-key"
          type="password"
          spellCheck={false}
          autoComplete="off"
          value={settings[provider.keyField]}
          onChange={(event) => void update({ [provider.keyField]: event.target.value })}
          placeholder={provider.keyPlaceholder}
          className="form-input"
        />
        {provider.keyUrl ? (
          <a
            href={provider.keyUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block text-xs text-primary-ink underline hover:no-underline"
          >
            {t("settings.getKey")}
          </a>
        ) : (
          <p className="mt-1 text-xs text-slate-400">
            {isCustom ? t("settings.customKeyHint") : t("settings.azureKeyHint")}
          </p>
        )}
      </div>

      <div className="mb-3">
        <label htmlFor="ai-model" className="mb-1.5 block text-sm font-medium text-slate-700">
          {isAzure ? t("settings.deployment") : t("settings.model")}
        </label>
        <input
          id="ai-model"
          type="text"
          spellCheck={false}
          value={settings[provider.modelField]}
          onChange={(event) => void update({ [provider.modelField]: event.target.value })}
          placeholder={provider.defaultModel || "gpt-5-mini"}
          className="form-input"
        />
        <p className="mt-1 text-xs text-slate-400">
          {t(MODEL_HINTS[provider.id])}
        </p>
      </div>

      {provider.id === "openrouter" && (
        <details className="mb-3 rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">
            {t("settings.routing")}
            {openRouterProviderPreferences(routing) && (
              <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-normal text-emerald-700">
                {t("settings.routingActive")}
              </span>
            )}
          </summary>
          <p className="mt-2 mb-3 text-xs text-slate-500">{t("settings.routingDesc")}</p>
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="routing-order" className="mb-1.5 block text-sm text-slate-700">
                {t("settings.routingOrder")}
              </label>
              <input
                id="routing-order"
                type="text"
                spellCheck={false}
                value={routing.order}
                onChange={(event) => updateRouting({ order: event.target.value })}
                placeholder="deepinfra, together"
                className="form-input"
              />
            </div>
            <div>
              <label htmlFor="routing-ignore" className="mb-1.5 block text-sm text-slate-700">
                {t("settings.routingIgnore")}
              </label>
              <input
                id="routing-ignore"
                type="text"
                spellCheck={false}
                value={routing.ignore}
                onChange={(event) => updateRouting({ ignore: event.target.value })}
                className="form-input"
              />
            </div>
          </div>
          <div className="mb-3 flex flex-col gap-2 text-sm text-slate-700">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={routing.allowFallbacks}
                onChange={(event) => updateRouting({ allowFallbacks: event.target.checked })}
              />
              <span>
                {t("settings.routingFallbacks")}
                {!routing.allowFallbacks && (
                  <span className="block text-xs text-slate-500">{t("settings.routingFallbacksOff")}</span>
                )}
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={routing.denyDataCollection}
                onChange={(event) => updateRouting({ denyDataCollection: event.target.checked })}
              />
              {t("settings.routingNoTraining")}
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={routing.zdr}
                onChange={(event) => updateRouting({ zdr: event.target.checked })}
              />
              {t("settings.routingZdr")}
            </label>
          </div>
          <label htmlFor="routing-sort" className="mb-1.5 block text-sm text-slate-700">
            {t("settings.routingSort")}
          </label>
          <select
            id="routing-sort"
            className="form-input w-full sm:max-w-xs"
            value={routing.sort}
            onChange={(event) => updateRouting({ sort: event.target.value as OpenRouterRouting["sort"] })}
          >
            <option value="">{t("settings.routingSortDefault")}</option>
            <option value="price">{t("settings.routingSortPrice")}</option>
            <option value="throughput">{t("settings.routingSortThroughput")}</option>
            <option value="latency">{t("settings.routingSortLatency")}</option>
          </select>
        </details>
      )}

      <div
        className={`mt-2 rounded-lg border p-3 text-sm ${
          aiEnabled
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-blue-200 bg-blue-50 text-blue-700"
        }`}
        role="status"
      >
        {aiEnabled ? t("settings.aiEnabled") : t("settings.aiDisabled")}
      </div>
    </section>
  );
}
