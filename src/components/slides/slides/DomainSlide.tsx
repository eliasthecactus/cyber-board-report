import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { DomainItem, DomainTrend, Report } from "@/types";
import { useT, type MessageKey } from "@/lib/i18n";
import { SlideFrame } from "../SlideFrame";
import { SLIDE_LIMITS } from "../slideConstants";
import { CONTENT_HEIGHT, CONTENT_WIDTH, paginate, textLines } from "../pagination";
import { palette } from "../palette";
import { CARD_BODY, CARD_META, CARD_PAD, CARD_TITLE } from "../cardType";

interface DomainSlideProps {
  report: Report;
  page: number;
  items: DomainItem[];
  title: string;
  icon: LucideIcon;
  emptyKey: MessageKey;
  /** Show the trend label under each item (threat landscape). */
  showTrendLabel?: boolean;
}

export const trendIcon: Record<DomainTrend, LucideIcon> = {
  more: ArrowUpRight,
  stable: Minus,
  less: ArrowDownRight,
};

/** Estimated height of an item card in px: two columns, the text beside the trend icon. */
export function domainItemHeight(item: DomainItem, showTrendLabel: boolean): number {
  const width = (CONTENT_WIDTH - 12) / 2 - CARD_PAD * 2 - 28 - 12;
  const text =
    textLines(item.text, CARD_TITLE.size, width, { bold: true }) * CARD_TITLE.line +
    (item.detail ? 2 + textLines(item.detail, CARD_BODY.size, width) * CARD_BODY.line : 0) +
    (showTrendLabel ? 4 + CARD_META.line : 0);
  return CARD_PAD * 2 + Math.max(30, text);
}

/** The filled-in items on each of the section's slides. */
export function domainPages(items: DomainItem[], showTrendLabel: boolean): DomainItem[][] {
  return paginate(
    items.filter((item) => item.text.trim()),
    (item) => domainItemHeight(item, showTrendLabel),
    { height: CONTENT_HEIGHT, gap: 12, columns: 2, max: SLIDE_LIMITS.domainItems },
  );
}

/**
 * Two-column grid of short items with a direction arrow. Shared by the threat
 * landscape and the process / human / technology slides. The arrow colour is
 * neutral: it shows direction, not good vs. bad.
 */
export default function DomainSlide({
  report,
  page,
  items,
  title,
  icon,
  emptyKey,
  showTrendLabel = false,
}: DomainSlideProps) {
  const t = useT();
  const shown = domainPages(items, showTrendLabel)[page] ?? [];

  return (
    <SlideFrame report={report} title={title} icon={icon}>
      {shown.length === 0 ? (
        <p className="text-[15px] italic text-slate-400">{t(emptyKey)}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
            {shown.map((item) => {
              const TrendIcon = trendIcon[item.trend];
              return (
                <div key={item.id} className="flex items-start gap-3 rounded-lg bg-slate-50 p-4">
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card"
                    style={{ color: palette.muted }}
                  >
                    <TrendIcon size={16} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className={CARD_TITLE.className}>{item.text}</p>
                    {item.detail && (
                      <p className={`m-0 mt-0.5 ${CARD_BODY.className}`}>{item.detail}</p>
                    )}
                    {showTrendLabel && (
                      <p
                        className={`mt-1 ${CARD_META.className}`}
                        style={{ color: palette.muted }}
                      >
                        {t(`trend.${item.trend}`)}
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
