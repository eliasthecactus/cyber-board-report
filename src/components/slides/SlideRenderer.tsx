import type { Report } from "@/types";
import { useT } from "@/lib/i18n";
import { SlidePageContext } from "./SlideFrame";
import { deckPages } from "./slideRegistry";

interface SlideRendererProps {
  report: Report;
  /** Index into the report's deck (see `deckPages`). */
  slideIndex: number;
}

export default function SlideRenderer({ report, slideIndex }: SlideRendererProps) {
  const t = useT();
  const deck = deckPages(report);
  const entry = deck[slideIndex];

  if (!entry) {
    return <div>{t("slide.notFound")}</div>;
  }

  const Slide = entry.slide.component;
  return (
    <SlidePageContext.Provider value={{ page: slideIndex + 1, total: deck.length, part: entry.page, parts: entry.pages }}>
      <Slide report={report} page={entry.page} />
    </SlidePageContext.Provider>
  );
}
