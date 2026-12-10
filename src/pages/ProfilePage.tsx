import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  HardDrive,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import type { AppAppearance, AppLanguage } from "@/types";
import { APPEARANCES } from "@/lib/appearance";
import { navigateTo } from "@/lib/navigation";
import { useSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";
import { describeError } from "@/lib/errors";
import { AiSection } from "@/components/settings/AiSection";
import { BrandingSection } from "@/components/settings/BrandingSection";
import { RedactionSection } from "@/components/settings/RedactionSection";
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

  if (loading) {
    return <PageSpinner />;
  }

  return (
    <main className="app-shell min-h-screen">
      <header className="border-b border-slate-200 bg-card">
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
        <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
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
        <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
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

        {/* Appearance */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
          <h2 className="mb-1 text-base font-semibold text-slate-900">{t("settings.appearance")}</h2>
          <p className="mb-3 text-sm text-slate-500">{t("settings.appearanceDesc")}</p>
          <select
            className="form-input w-full sm:max-w-xs"
            aria-label={t("settings.appearance")}
            value={settings.appearance}
            onChange={(event) => void update({ appearance: event.target.value as AppAppearance })}
          >
            {APPEARANCES.map((value) => (
              <option key={value} value={value}>
                {t(`settings.appearance.${value}`)}
              </option>
            ))}
          </select>
        </section>

        <BrandingSection onError={setError} />
        <AiSection />
        <RedactionSection />

        {/* Storage persistence */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold text-slate-900">
            <HardDrive size={16} className="text-primary-ink" aria-hidden />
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
        <section className="rounded-xl border border-red-200 bg-card p-5 shadow-sm">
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
