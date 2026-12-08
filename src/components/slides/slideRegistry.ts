import type { ComponentType } from "react";
import type { Report, ReportSection } from "@/types";
import TitleSlide from "./slides/TitleSlide";
import ExecutiveSummarySlide from "./slides/ExecutiveSummarySlide";
import TopRisksSlide from "./slides/TopRisksSlide";
import ThreatLandscapeSlide from "./slides/ThreatLandscapeSlide";
import KPISlide, { kpiPages } from "./slides/KPISlide";
import KPIExplanationsSlide, { kpiExplanationPages, kpisToExplain } from "./slides/KPIExplanationsSlide";
import IncidentsSlide, { incidentPages } from "./slides/IncidentsSlide";
import ProcessSlide from "./slides/ProcessSlide";
import HumanSlide from "./slides/HumanSlide";
import TechnologySlide from "./slides/TechnologySlide";
import InitiativesSlide, { initiativePages } from "./slides/InitiativesSlide";
import OutlookSlide, { outlookPages } from "./slides/OutlookSlide";
import DecisionsSlide, { decisionPages } from "./slides/DecisionsSlide";
import { domainPages } from "./slides/DomainSlide";
import { SLIDE_LIMITS } from "./slideConstants";

export type SlideId =
  | "title"
  | "executiveSummary"
  | "topRisks"
  | "threatLandscape"
  | "kpiExplanations"
  | "kpis"
  | "incidents"
  | "processItems"
  | "humanItems"
  | "technologyItems"
  | "initiatives"
  | "outlook"
  | "decisionsRequired";

export interface SlideProps {
  report: Report;
  /** Which of the section's slides this is, for sections that continue on further slides. */
  page: number;
}

export interface SlideDefinition {
  id: SlideId;
  /** The editor section whose content this slide shows ("details" for the title slide). */
  section: ReportSection | "details";
  component: ComponentType<SlideProps>;
  /** Optional slides are only part of the deck while this returns true. */
  isEnabled?: (report: Report) => boolean;
  /** True when the section has nothing to show; such slides can be hidden. */
  isEmpty: (report: Report) => boolean;
  /** How many slides the section takes when its items do not fit on one; 1 when omitted. */
  pageCount?: (report: Report) => number;
  /** Items in the section vs. how many fit, when the slide shows a subset. */
  capacity?: (report: Report) => { total: number; max: number };
}

const filled = (items: { text: string }[]) => items.filter((item) => item.text.trim());

export const SLIDES: readonly SlideDefinition[] = [
  { id: "title", section: "details", component: TitleSlide, isEmpty: () => false },
  {
    id: "executiveSummary",
    section: "executiveSummary",
    component: ExecutiveSummarySlide,
    isEmpty: (r) => !r.executiveSummary.trim() && !r.executiveSummaryHighlight?.trim(),
  },
  {
    id: "topRisks",
    section: "topRisks",
    component: TopRisksSlide,
    isEmpty: (r) => r.topRisks.length === 0,
    capacity: (r) => ({
      total: r.topRisks.length,
      max: r.showRiskMatrix ? SLIDE_LIMITS.risksWithMatrix : SLIDE_LIMITS.risksWithoutMatrix,
    }),
  },
  {
    id: "threatLandscape",
    section: "threatLandscape",
    component: ThreatLandscapeSlide,
    isEmpty: (r) => filled(r.threatLandscape).length === 0,
    pageCount: (r) => domainPages(r.threatLandscape, true).length,
  },
  {
    id: "kpiExplanations",
    section: "kpis",
    component: KPIExplanationsSlide,
    isEnabled: (r) => r.explainKpis,
    isEmpty: (r) => kpisToExplain(r).length === 0,
    pageCount: (r) => kpiExplanationPages(r).length,
  },
  {
    id: "kpis",
    section: "kpis",
    component: KPISlide,
    isEmpty: (r) => r.kpis.length === 0,
    pageCount: (r) => kpiPages(r).length,
  },
  {
    id: "incidents",
    section: "incidents",
    component: IncidentsSlide,
    isEmpty: (r) => r.incidents.length === 0,
    pageCount: (r) => incidentPages(r).length,
  },
  {
    id: "processItems",
    section: "processItems",
    component: ProcessSlide,
    isEmpty: (r) => filled(r.processItems).length === 0,
    pageCount: (r) => domainPages(r.processItems, false).length,
  },
  {
    id: "humanItems",
    section: "humanItems",
    component: HumanSlide,
    isEmpty: (r) => filled(r.humanItems).length === 0,
    pageCount: (r) => domainPages(r.humanItems, false).length,
  },
  {
    id: "technologyItems",
    section: "technologyItems",
    component: TechnologySlide,
    isEmpty: (r) => filled(r.technologyItems).length === 0,
    pageCount: (r) => domainPages(r.technologyItems, false).length,
  },
  {
    id: "initiatives",
    section: "initiatives",
    component: InitiativesSlide,
    isEmpty: (r) => r.initiatives.length === 0,
    pageCount: (r) => initiativePages(r).length,
  },
  {
    id: "outlook",
    section: "outlook",
    component: OutlookSlide,
    isEmpty: (r) => !r.outlook.trim() && r.emergingRisks.length === 0,
    pageCount: (r) => outlookPages(r).length,
  },
  {
    id: "decisionsRequired",
    section: "decisionsRequired",
    component: DecisionsSlide,
    isEmpty: (r) => r.decisionsRequired.length === 0,
    pageCount: (r) => decisionPages(r).length,
  },
];

/** The slides that make up this report's deck, honouring optional slides and "hide empty slides". */
export function visibleSlides(report: Report): SlideDefinition[] {
  return SLIDES.filter(
    (slide) => (slide.isEnabled?.(report) ?? true) && !(report.hideEmptySlides && slide.isEmpty(report)),
  );
}

/** One slide of the deck: page `page` of the `pages` slides its section takes. */
export interface DeckPage {
  slide: SlideDefinition;
  page: number;
  pages: number;
}

/** Every slide of the deck in order, with sections that do not fit on one slide continued on the next. */
export function deckPages(report: Report): DeckPage[] {
  return visibleSlides(report).flatMap((slide) => {
    const pages = slide.pageCount?.(report) ?? 1;
    return Array.from({ length: pages }, (_, page) => ({ slide, page, pages }));
  });
}

/** The main slide of a section, skipping optional extras such as the KPI explanations. */
export function slideForSection(section: ReportSection | "details"): SlideDefinition | undefined {
  return SLIDES.find((slide) => slide.section === section && !slide.isEnabled);
}
