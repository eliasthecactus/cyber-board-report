import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  HardDrive,
  ImageIcon,
  Loader2,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AiProvider, AppLanguage, OpenRouterRouting, RedactionRule } from "@/types";
import { AI_PROVIDERS, AI_PROVIDER_IDS, aiConfigured, openRouterProviderPreferences } from "@/lib/aiProviders";
import { DEFAULT_PRIMARY_COLOR } from "@/lib/settingsDefaults";
import { navigateTo } from "@/lib/navigation";
import { createId } from "@/lib/reportFactory";
import { useSettings } from "@/lib/settings";
import { useT, type MessageKey } from "@/lib/i18n";
import { describeError } from "@/lib/errors";
import { contrastRatio } from "@/lib/color";
import { duplicatePlaceholders } from "@/lib/ai";
import { BackupExportDialog } from "@/components/dashboard/BackupExportDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageSpinner } from "@/components/ui/PageState";
import {
  clearLocalData,
  getProfile,
  listReports,
  renameReportAuthor,
  requestPersistentStorage,
  saveProfile,
  type LocalProfile,
} from "@/lib/storage";

const MODEL_HINTS: Record<AiProvider, MessageKey> = {
  openrouter: "settings.modelHint",
  openai: "settings.modelHint.openai",
  anthropic: "settings.modelHint.anthropic",
  azure: "settings.deploymentHint",
  custom: "settings.modelHint.custom",
};

export default function ProfilePage() {
  const t = useT();
  const { settings, update } = useSettings();
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [backupOpen, setBackupOpen] = useState(false);
  const [reportCount, setReportCount] = useState(0);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  // Read through a ref so switching the language here doesn't reload the page data.
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const [storedProfile, reports] = await Promise.all([getProfile(), listReports()]);
        setProfile(storedProfile);
        setNewName(storedProfile.displayName);
        setReportCount(reports.length);
      } catch (err) {
        setError(describeError(tRef.current, err));
      } finally {
        setLoading(false);
      }
    };

    void loadProfile();
    void navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null));
  }, []);

  const handleUpdateName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const trimmed = newName.trim();
    if (!profile) {
      return;
    }
    if (!trimmed) {
      setError(t("settings.nameEmpty"));
      return;
    }
    if (trimmed.length > 50) {
      setError(t("settings.nameTooLong"));
      return;
    }
    if (trimmed.toLowerCase() === profile.displayName.toLowerCase()) {
      setError(t("settings.nameUnchanged"));
      return;
    }

    setUpdating(true);
    try {
      const updatedProfile = await saveProfile({
        displayName: trimmed,
        updatedAt: new Date().toISOString(),
      });
      await renameReportAuthor(profile.displayName, updatedProfile.displayName);
      setProfile(updatedProfile);
      setNewName(updatedProfile.displayName);
      setSuccess(t("settings.profileUpdated"));
    } catch (err) {
      setError(describeError(t, err, "settings.profileUpdateFailed"));
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    try {
      await clearLocalData();
      setShowDeleteConfirm(false);
      navigateTo("/");
    } catch (err) {
      setError(describeError(t, err, "settings.clearDataFailed"));
      setDeleting(false);
    }
  };

  const handleLogoUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError(t("settings.logoNotImage"));
      return;
    }
    if (file.size > 1_000_000) {
      setError(t("settings.logoTooLarge"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError("");
      void update({ logo: String(reader.result) });
    };
    reader.readAsDataURL(file);
  };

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

  if (loading) {
    return <PageSpinner />;
  }

  const aiEnabled = aiConfigured(settings);
  const provider = AI_PROVIDERS[settings.aiProvider];
  const isAzure = provider.id === "azure";
  const isCustom = provider.id === "custom";
  const routing = settings.openRouterRouting;
  const updateRouting = (patch: Partial<OpenRouterRouting>) =>
    void update({ openRouterRouting: { ...routing, ...patch } });
  const primaryColor = settings.primaryColor || DEFAULT_PRIMARY_COLOR;
  const lowContrast = contrastRatio(primaryColor, "#ffffff") < 3;
  const duplicateTokens = duplicatePlaceholders(settings.redactionRules);

  return (
    <main className="app-shell min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button className="cbr-btn cbr-btn-ghost" onClick={() => navigateTo("/")}>
            <ArrowLeft size={16} aria-hidden />
            {t("common.dashboard")}
          </button>
          <button className="cbr-btn cbr-btn-outline cbr-btn-sm" onClick={() => setBackupOpen(true)}>
            <Download size={14} aria-hidden />
            {t("common.backup")}
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">{t("settings.title")}</h1>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div role="alert" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {/* Display name */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-slate-900">{t("settings.displayName")}</h2>
          <form onSubmit={handleUpdateName} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label={t("settings.displayName")}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder={t("settings.displayNamePlaceholder")}
              className="form-input flex-1"
              disabled={updating}
              maxLength={50}
            />
            <button
              type="submit"
              disabled={
                updating || newName.trim().toLowerCase() === profile?.displayName.toLowerCase()
              }
              className="cbr-btn cbr-btn-primary"
            >
              {updating ? (
                <Loader2 size={14} className="animate-spin" aria-hidden />
              ) : (
                <Pencil size={14} aria-hidden />
              )}
              {updating ? t("common.saving") : t("common.update")}
            </button>
          </form>
        </section>

        {/* Language */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 text-base font-semibold text-slate-900">{t("settings.language")}</h2>
          <p className="mb-3 text-sm text-slate-500">{t("settings.languageDesc")}</p>
          <select
            className="form-input w-full sm:max-w-xs"
            aria-label={t("settings.language")}
            value={settings.language}
            onChange={(event) => void update({ language: event.target.value as AppLanguage })}
          >
            <option value="en">{t("settings.languageEnglish")}</option>
            <option value="de">{t("settings.languageGerman")}</option>
          </select>
        </section>

        {/* Company logo */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
            <ImageIcon size={16} className="text-primary" />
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

        {/* Primary color */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Palette size={16} className="text-primary" />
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

        {/* AI assistance */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Sparkles size={16} className="text-primary" />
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
                className="mt-1 inline-block text-xs text-primary underline hover:no-underline"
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

        {/* Redaction rules */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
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

        {/* Storage persistence */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
            <HardDrive size={16} className="text-primary" aria-hidden />
            {t("settings.storage")}
          </h2>
          <p className="mb-3 text-sm text-slate-500">
            {persisted ? t("settings.storagePersistent") : t("settings.storageBestEffort")}
          </p>
          {persisted === false && (
            <button
              type="button"
              className="cbr-btn cbr-btn-outline cbr-btn-sm"
              onClick={() => void requestPersistentStorage().then(setPersisted)}
            >
              {t("settings.storageRequest")}
            </button>
          )}
        </section>

        {/* Local data */}
        <section className="rounded-xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-red-600">{t("settings.localData")}</h2>
              <p className="text-sm text-slate-500">{t("settings.localDataDesc")}</p>
            </div>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="cbr-btn cbr-btn-danger"
            >
              <Trash2 size={14} aria-hidden />
              {t("settings.clearData")}
            </button>
          </div>
        </section>
      </section>

      {showDeleteConfirm && (
        <ConfirmDialog
          title={t("settings.clearConfirmTitle")}
          body={t("settings.clearConfirmBody")}
          confirmLabel={deleting ? t("settings.clearing") : t("settings.clearData")}
          danger
          busy={deleting}
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirm={() => void handleDeleteAll()}
        />
      )}

      {backupOpen && (
        <BackupExportDialog
          reportCount={reportCount}
          displayName={profile?.displayName ?? ""}
          onClose={() => setBackupOpen(false)}
          onError={(err) => setError(describeError(t, err))}
        />
      )}
    </main>
  );
}
