import { CalendarDays, Copy, Download, Edit2, FileText, LayoutDashboard, Loader2, Play, Trash2 } from "lucide-react";
import type { Report } from "@/types";
import { formatDateTime, useLanguage, useT } from "@/lib/i18n";
import { navigateTo } from "@/lib/navigation";
import { ActionMenu } from "@/components/ui/ActionMenu";

interface ReportCardProps {
  report: Report;
  busy: boolean;
  exporting: boolean;
  onDuplicate: () => void;
  onChangeQuarter: () => void;
  onExport: () => void;
  onDownloadJson: () => void;
  onDelete: () => void;
}

export function ReportCard({
  report,
  busy,
  exporting,
  onDuplicate,
  onChangeQuarter,
  onExport,
  onDownloadJson,
  onDelete,
}: ReportCardProps) {
  const t = useT();
  const lang = useLanguage();
  const label = `${report.quarter} ${report.year}`;

  return (
    <article
      className="rounded-xl border border-slate-200 bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
      aria-labelledby={`report-${report.id}`}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 id={`report-${report.id}`} className="text-lg font-bold text-slate-900">
            {label}
          </h2>
          <p className="text-xs text-slate-500">
            {t("dashboard.updated", { date: formatDateTime(report.updatedAt, lang) })}
          </p>
        </div>
        <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
          {report.createdBy}
        </span>
      </div>

      <dl className="mb-5 grid grid-cols-3 gap-2 text-sm">
        {[
          [t("dashboard.risks"), report.topRisks.length],
          [t("dashboard.kpis"), report.kpis.length],
          [t("dashboard.decisions"), report.decisionsRequired.length],
        ].map(([name, count]) => (
          <div key={name} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
            <dt className="text-xs text-slate-500">{name}</dt>
            <dd className="text-lg font-semibold text-slate-800">{count}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          className="cbr-btn cbr-btn-outline cbr-btn-sm"
          onClick={() => navigateTo(`/editor/${encodeURIComponent(report.id)}`)}
          aria-label={`${t("dashboard.edit")}: ${label}`}
        >
          <Edit2 size={14} aria-hidden />
          {t("dashboard.edit")}
        </button>
        <button
          className="cbr-btn cbr-btn-primary cbr-btn-sm"
          onClick={() => navigateTo(`/slides/${encodeURIComponent(report.id)}`)}
          aria-label={`${t("dashboard.view")}: ${label}`}
        >
          <Play size={14} aria-hidden />
          {t("dashboard.view")}
        </button>
        <button
          className="cbr-btn cbr-btn-outline cbr-btn-sm"
          onClick={() => navigateTo(`/brief/${encodeURIComponent(report.id)}`)}
          aria-label={`${t("brief.name")}: ${label}`}
        >
          <LayoutDashboard size={14} aria-hidden />
          {t("brief.name")}
        </button>
        <ActionMenu
          className="ml-auto"
          label={t("common.more")}
          ariaLabel={`${t("dashboard.moreActions")}: ${label}`}
          items={[
            { label: t("dashboard.duplicate"), icon: <Copy size={15} aria-hidden />, onSelect: onDuplicate, disabled: busy },
            {
              label: t("dashboard.changeQuarter"),
              icon: <CalendarDays size={15} aria-hidden />,
              onSelect: onChangeQuarter,
              disabled: busy,
            },
            {
              label: t("dashboard.exportSlides"),
              icon: exporting ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <FileText size={15} aria-hidden />,
              onSelect: onExport,
              disabled: exporting,
            },
            { label: t("dashboard.exportReport"), icon: <Download size={15} aria-hidden />, onSelect: onDownloadJson },
            {
              label: t("common.delete"),
              icon: busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Trash2 size={15} aria-hidden />,
              onSelect: onDelete,
              disabled: busy,
              danger: true,
            },
          ]}
        />
      </div>
    </article>
  );
}
