// Data type definitions for the Cyber Board Report system

/** Shared four-step scale used for likelihood, impact and severity. */
export type Level = "low" | "medium" | "high" | "critical";
export type Likelihood = Level;
export type Impact = Level;
export type Trend = "improving" | "stable" | "worsening";
export type TrendDirection = "up" | "down" | "stable";
export type InitiativeStatus = "on-track" | "at-risk" | "delayed" | "not-started";

/** Direction indicator for threat / domain items: increasing, steady, or decreasing. */
export type DomainTrend = "more" | "stable" | "less";

export interface Risk {
  id: string;
  name: string;
  likelihood: Likelihood;
  businessImpact: Impact;
  trend: Trend;
  description?: string;
  /** What is being done about the risk. Shown in the board brief. */
  mitigation?: string;
  /** Person or role responsible. Shown in the board brief. */
  owner?: string;
}

export interface KPI {
  id: string;
  name: string;
  unit: string;
  value: number;
  trend: TrendDirection;
  targetValue?: number;
  direction?: "higher" | "lower"; // "higher" = better (training %), "lower" = better (MTTD, incidents)
  /** What the KPI measures, shown on the explanation slide when `Report.explainKpis` is on. */
  explanation?: string;
  historicalData: HistoricalKPI[];
}

export interface HistoricalKPI {
  /** Period label in the form "Q1-2026". */
  quarter: string;
  value: number;
}

export interface Incident {
  id: string;
  title: string;
  severity?: Level;
  businessImpact: string;
  outcome: string;
  lessonsLearned: string;
  quarter: string;
}

export interface Initiative {
  id: string;
  name: string;
  status: InitiativeStatus;
  progress: number; // 0-100
  statusNote?: string; // free-text status update
  blockers?: string;
}

/** A single threat-landscape insight with a direction indicator. */
export interface ThreatItem {
  id: string;
  text: string; // short name / headline
  detail?: string; // optional supporting text
  trend: DomainTrend;
}

/**
 * An ongoing item in one of the three program domains (process / human /
 * technology) — e.g. a new process, a training rollout, a new technology.
 */
export interface DomainItem {
  id: string;
  text: string; // short name / headline
  detail?: string; // optional supporting text
  trend: DomainTrend;
}

export interface Decision {
  id: string;
  title: string;
  rationale: string;
  impact: string;
}

export interface EmergingRisk {
  description: string;
  impact: Level;
}

// Board brief ----------------------------------------------------------------
// A short, freely laid out document per report. It stores layout and block
// configuration only: blocks read their data from the report when rendered.

/** Computed figures available to stat tiles. */
export type BriefMetric =
  | "criticalRisks"
  | "worseningRisks"
  | "improvingRisks"
  | "totalRisks"
  | "incidents"
  | "seriousIncidents"
  | "initiativesAtRisk"
  | "kpisOffTarget"
  | "openDecisions";

/** The look of the brief: dark for screens, light for paper. */
export type BriefTheme = "midnight" | "daylight";

export type BriefItemSource = "threatLandscape" | "processItems" | "humanItems" | "technologyItems";

/** The options of each block type. An empty id list means "pick automatically". */
export interface BriefBlockOptions {
  text: { text: string };
  headline: { source: "highlight" | "summary" };
  stat: { metric: BriefMetric };
  riskMatrix: Record<string, never>;
  riskTable: {
    count: number;
    riskIds: string[];
    showRatings: boolean;
    showDescription: boolean;
    showMitigation: boolean;
    showOwner: boolean;
  };
  riskMovement: { showNew: boolean; showRemoved: boolean; showWorsened: boolean; showImproved: boolean };
  riskTrend: Record<string, never>;
  kpis: { count: number; kpiIds: string[]; showChart: boolean; showTarget: boolean };
  incidents: { count: number; minSeverity: Level; showOutcome: boolean };
  initiatives: { count: number; filter: "all" | "needsAttention" };
  items: { source: BriefItemSource; count: number; showDetail: boolean };
  emergingRisks: { count: number };
  outlook: Record<string, never>;
  decisions: { count: number; showRationale: boolean };
}

export type BriefBlockType = keyof BriefBlockOptions;

/** Position and size in grid cells. */
export interface BriefRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BriefBlockOf<T extends BriefBlockType> extends BriefRect {
  id: string;
  type: T;
  /** Heading shown on the block. Empty = the translated default. */
  title: string;
  options: BriefBlockOptions[T];
}

export type BriefBlock = { [T in BriefBlockType]: BriefBlockOf<T> }[BriefBlockType];

export interface BriefSlide {
  id: string;
  title: string;
  blocks: BriefBlock[];
}

export interface Brief {
  /** Shown in the footer. Empty = the translated default. */
  title: string;
  /** Who the brief is addressed to, shown above each slide title. */
  audience: string;
  /** Classification or similar, shown in the footer. */
  footerNote: string;
  theme: BriefTheme;
  slides: BriefSlide[];
}

export interface Report {
  /** Version of the report data shape; see docs/data-model.md. */
  schemaVersion: number;
  id: string;
  quarter: string;
  year: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  /** Report title shown on the title slide and in the footer. Empty = default. */
  title: string;
  /** Person presenting the report. Empty = falls back to createdBy. */
  presenter: string;
  /** Other people involved, shown on the title slide. */
  participants: string[];
  /** When false, the Top Risks slide hides the risk matrix and shows text only. */
  showRiskMatrix: boolean;
  /** When true, slides for sections without content are left out of preview and exports. */
  hideEmptySlides: boolean;
  /** When true, a slide explaining each KPI is shown before the KPI slide. */
  explainKpis: boolean;
  executiveSummary: string;
  executiveSummaryHighlight?: string; // Key callout/headline
  topRisks: Risk[];
  threatLandscape: ThreatItem[];
  kpis: KPI[];
  incidents: Incident[];
  processItems: DomainItem[];
  humanItems: DomainItem[];
  technologyItems: DomainItem[];
  initiatives: Initiative[];
  outlook: string;
  emergingRisks: EmergingRisk[]; // Key risks for outlook
  decisionsRequired: Decision[];
  /** The short board brief, or null while none has been created. */
  brief: Brief | null;
}

// Application settings (language, AI assist, redaction) ---------------------

export type AppLanguage = "en" | "de";
export type AppAppearance = "system" | "light" | "dark";

/** Where AI requests go. Each provider keeps its own key and model. */
export type AiProvider = "openrouter" | "openai" | "anthropic" | "azure" | "custom";

/**
 * OpenRouter provider routing (https://openrouter.ai/docs/features/provider-routing).
 * Lists are comma separated provider slugs as typed by the user.
 */
export interface OpenRouterRouting {
  /** Providers to try first, in this order (e.g. "deepinfra, together"). */
  order: string;
  /** Providers never to use. */
  ignore: string;
  /** When false, only the providers in `order` are used. */
  allowFallbacks: boolean;
  /** Only use providers that don't store or train on prompts. */
  denyDataCollection: boolean;
  /** Only use zero data retention endpoints. */
  zdr: boolean;
  /** Prefer the cheapest, fastest or lowest-latency provider; "" keeps OpenRouter's default. */
  sort: "" | "price" | "throughput" | "latency";
}

/**
 * A keyword that is swapped for a neutral placeholder before any text is sent
 * to the AI, and swapped back to the original value in the AI's response.
 * Lets users keep sensitive terms (company names, products, people) off the
 * wire while still benefiting from AI assistance.
 */
export interface RedactionRule {
  id: string;
  keyword: string; // original, sensitive value (e.g. "Acme Corp")
  placeholder: string; // neutral token sent to the AI (e.g. "[COMPANY]")
}

export interface AppSettings {
  language: AppLanguage;
  /** Light or dark look of the app; "system" follows the device. Slides and exports are always light. */
  appearance: AppAppearance;
  /** The provider AI actions use. */
  aiProvider: AiProvider;
  openRouterApiKey: string;
  openRouterModel: string;
  openRouterRouting: OpenRouterRouting;
  openAiApiKey: string;
  openAiModel: string;
  anthropicApiKey: string;
  anthropicModel: string;
  azureApiKey: string;
  /** Azure AI Foundry / Azure OpenAI resource endpoint, e.g. https://name.openai.azure.com */
  azureEndpoint: string;
  /** Azure deployment name (sent as the model). */
  azureModel: string;
  /** OpenAI-compatible endpoint such as a LiteLLM proxy, e.g. https://litellm.example.com */
  customBaseUrl: string;
  /** Optional: LiteLLM and local servers often run without a key. */
  customApiKey: string;
  customModel: string;
  redactionRules: RedactionRule[];
  /** Optional company logo (data URL) shown on every presentation slide. */
  logo: string;
  /** Primary brand color used across the app and slides (hex). */
  primaryColor: string;
  /** When the last JSON backup was downloaded (ISO), or "" if never. */
  lastBackupAt: string;
  updatedAt: string;
}

export type ReportSection =
  | "executiveSummary"
  | "topRisks"
  | "threatLandscape"
  | "kpis"
  | "incidents"
  | "processItems"
  | "humanItems"
  | "technologyItems"
  | "initiatives"
  | "outlook"
  | "decisionsRequired";
