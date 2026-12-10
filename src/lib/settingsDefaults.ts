import type { AppSettings, OpenRouterRouting, RedactionRule } from "@/types";
import { isAppearance } from "@/lib/appearance";
import { AI_PROVIDERS, defaultOpenRouterRouting, isAiProvider } from "@/lib/aiProviders";

export const DEFAULT_OPENROUTER_MODEL = AI_PROVIDERS.openrouter.defaultModel;
export const DEFAULT_PRIMARY_COLOR = "#1e3a5f";

export function defaultSettings(): AppSettings {
  return {
    language: "en",
    appearance: "system",
    aiProvider: "openrouter",
    openRouterApiKey: "",
    openRouterModel: DEFAULT_OPENROUTER_MODEL,
    openRouterRouting: defaultOpenRouterRouting(),
    openAiApiKey: "",
    openAiModel: AI_PROVIDERS.openai.defaultModel,
    anthropicApiKey: "",
    anthropicModel: AI_PROVIDERS.anthropic.defaultModel,
    azureApiKey: "",
    azureEndpoint: "",
    azureModel: "",
    customBaseUrl: "",
    customApiKey: "",
    customModel: "",
    redactionRules: [],
    logo: "",
    primaryColor: DEFAULT_PRIMARY_COLOR,
    lastBackupAt: "",
    updatedAt: new Date().toISOString(),
  };
}

function normalizeRule(rule: unknown, index: number): RedactionRule | null {
  if (!rule || typeof rule !== "object") {
    return null;
  }
  const record = rule as Partial<RedactionRule>;
  if (typeof record.keyword !== "string") {
    return null;
  }
  return {
    id: typeof record.id === "string" && record.id ? record.id : `redact_${index}`,
    keyword: record.keyword,
    placeholder: typeof record.placeholder === "string" ? record.placeholder : "",
  };
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/** A model name, or the default when it is missing or blank. */
function modelOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

const ROUTING_SORTS = new Set<OpenRouterRouting["sort"]>(["", "price", "throughput", "latency"]);

export function normalizeRouting(input: unknown): OpenRouterRouting {
  const base = defaultOpenRouterRouting();
  if (!input || typeof input !== "object") {
    return base;
  }
  const record = input as Partial<Record<keyof OpenRouterRouting, unknown>>;
  return {
    order: stringOr(record.order, base.order),
    ignore: stringOr(record.ignore, base.ignore),
    allowFallbacks: typeof record.allowFallbacks === "boolean" ? record.allowFallbacks : base.allowFallbacks,
    denyDataCollection:
      typeof record.denyDataCollection === "boolean" ? record.denyDataCollection : base.denyDataCollection,
    zdr: typeof record.zdr === "boolean" ? record.zdr : base.zdr,
    sort: ROUTING_SORTS.has(record.sort as OpenRouterRouting["sort"]) ? (record.sort as OpenRouterRouting["sort"]) : base.sort,
  };
}

/** Merge stored (possibly partial) settings onto fresh defaults. */
export function normalizeSettings(input: Partial<AppSettings> | null | undefined): AppSettings {
  const base = defaultSettings();
  if (!input) {
    return base;
  }
  return {
    language: input.language === "de" ? "de" : "en",
    appearance: isAppearance(input.appearance) ? input.appearance : base.appearance,
    // Settings saved before providers existed used OpenRouter.
    aiProvider: isAiProvider(input.aiProvider) ? input.aiProvider : base.aiProvider,
    openRouterApiKey: stringOr(input.openRouterApiKey, base.openRouterApiKey),
    openRouterModel: modelOr(input.openRouterModel, base.openRouterModel),
    openRouterRouting: normalizeRouting(input.openRouterRouting),
    openAiApiKey: stringOr(input.openAiApiKey, base.openAiApiKey),
    openAiModel: modelOr(input.openAiModel, base.openAiModel),
    anthropicApiKey: stringOr(input.anthropicApiKey, base.anthropicApiKey),
    anthropicModel: modelOr(input.anthropicModel, base.anthropicModel),
    azureApiKey: stringOr(input.azureApiKey, base.azureApiKey),
    azureEndpoint: stringOr(input.azureEndpoint, base.azureEndpoint),
    azureModel: stringOr(input.azureModel, base.azureModel),
    customBaseUrl: stringOr(input.customBaseUrl, base.customBaseUrl),
    customApiKey: stringOr(input.customApiKey, base.customApiKey),
    customModel: stringOr(input.customModel, base.customModel),
    redactionRules: Array.isArray(input.redactionRules)
      ? input.redactionRules
          .map(normalizeRule)
          .filter((rule): rule is RedactionRule => rule !== null)
      : [],
    // Only image data URLs: anything else could point the <img> at a remote URL.
    logo: typeof input.logo === "string" && input.logo.startsWith("data:image/") ? input.logo : "",
    primaryColor:
      typeof input.primaryColor === "string" && /^#[0-9a-fA-F]{6}$/.test(input.primaryColor)
        ? input.primaryColor
        : base.primaryColor,
    lastBackupAt: typeof input.lastBackupAt === "string" ? input.lastBackupAt : "",
    updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : base.updatedAt,
  };
}
