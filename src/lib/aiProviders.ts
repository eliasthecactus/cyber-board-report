import type { AiProvider, AppSettings, OpenRouterRouting } from "@/types";

/**
 * AI providers and the transport to each of them. Every request goes straight
 * from the browser to the provider; the hosts here must match the
 * Content-Security-Policy in vite.config.ts and nginx.conf.
 */

/** Error with a stable `code` so the UI can show a translated message. */
export class AiError extends Error {
  constructor(
    public readonly code:
      | "noKey"
      | "noEndpoint"
      | "badEndpoint"
      | "network"
      | "blocked"
      | "http"
      | "empty"
      | "refused",
    public readonly detail = "",
    /** Display name of the provider the request was for. */
    public readonly provider = "",
  ) {
    super(`AI request failed: ${code}${detail ? ` (${detail})` : ""}`);
    this.name = "AiError";
  }
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

type SettingsField<T> = { [K in keyof AppSettings]: AppSettings[K] extends T ? K : never }[keyof AppSettings];

export interface ProviderInfo {
  id: AiProvider;
  /** Display name. */
  label: string;
  keyField: SettingsField<string>;
  modelField: SettingsField<string>;
  defaultModel: string;
  keyPlaceholder: string;
  /** Where to create a key, or "" when that depends on the user's own resource. */
  keyUrl: string;
  /** False when the provider can run without a key (a local LiteLLM proxy). */
  keyRequired: boolean;
}

export const AI_PROVIDERS: Record<AiProvider, ProviderInfo> = {
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    keyField: "openRouterApiKey",
    modelField: "openRouterModel",
    // A widely-available, low-cost default. Users can change it in Settings.
    defaultModel: "openai/gpt-4o-mini",
    keyPlaceholder: "sk-or-...",
    keyUrl: "https://openrouter.ai/keys",
    keyRequired: true,
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    keyField: "openAiApiKey",
    modelField: "openAiModel",
    defaultModel: "gpt-5-mini",
    keyPlaceholder: "sk-...",
    keyUrl: "https://platform.openai.com/api-keys",
    keyRequired: true,
  },
  anthropic: {
    id: "anthropic",
    label: "Claude (Anthropic)",
    keyField: "anthropicApiKey",
    modelField: "anthropicModel",
    defaultModel: "claude-opus-5-5",
    keyPlaceholder: "sk-ant-...",
    keyUrl: "https://platform.claude.com/settings/keys",
    keyRequired: true,
  },
  azure: {
    id: "azure",
    label: "Azure AI Foundry",
    keyField: "azureApiKey",
    modelField: "azureModel",
    // A deployment name is chosen by the user; there is no sensible default.
    defaultModel: "",
    keyPlaceholder: "",
    keyUrl: "",
    keyRequired: true,
  },
  custom: {
    id: "custom",
    label: "LiteLLM / OpenAI-compatible",
    keyField: "customApiKey",
    modelField: "customModel",
    defaultModel: "",
    keyPlaceholder: "sk-...",
    keyUrl: "",
    keyRequired: false,
  },
};

export const AI_PROVIDER_IDS = Object.keys(AI_PROVIDERS) as AiProvider[];

export function isAiProvider(value: unknown): value is AiProvider {
  return typeof value === "string" && value in AI_PROVIDERS;
}

export function providerInfo(settings: AppSettings): ProviderInfo {
  return AI_PROVIDERS[settings.aiProvider] ?? AI_PROVIDERS.openrouter;
}

export function providerApiKey(settings: AppSettings): string {
  return settings[providerInfo(settings).keyField].trim();
}

export function providerModel(settings: AppSettings): string {
  return settings[providerInfo(settings).modelField].trim();
}

/** True when the selected provider has everything it needs to send a request. */
export function aiConfigured(settings: AppSettings): boolean {
  const info = providerInfo(settings);
  if (info.keyRequired && !providerApiKey(settings)) {
    return false;
  }
  if (info.id === "azure") {
    return Boolean(settings.azureEndpoint.trim() && settings.azureModel.trim());
  }
  if (info.id === "custom") {
    return Boolean(settings.customBaseUrl.trim() && settings.customModel.trim());
  }
  return true;
}

export function defaultOpenRouterRouting(): OpenRouterRouting {
  return { order: "", ignore: "", allowFallbacks: true, denyDataCollection: false, zdr: false, sort: "" };
}

function slugList(value: string): string[] {
  return value
    .split(/[,\s]+/)
    .map((slug) => slug.trim())
    .filter(Boolean);
}

/**
 * The `provider` object for an OpenRouter request, or undefined when the
 * routing is left at OpenRouter's defaults.
 */
export function openRouterProviderPreferences(routing: OpenRouterRouting): Record<string, unknown> | undefined {
  const order = slugList(routing.order);
  const ignore = slugList(routing.ignore);
  const preferences: Record<string, unknown> = {
    ...(order.length ? { order } : {}),
    ...(ignore.length ? { ignore } : {}),
    ...(routing.allowFallbacks ? {} : { allow_fallbacks: false }),
    ...(routing.denyDataCollection ? { data_collection: "deny" } : {}),
    ...(routing.zdr ? { zdr: true } : {}),
    ...(routing.sort ? { sort: routing.sort } : {}),
  };
  return Object.keys(preferences).length ? preferences : undefined;
}

/**
 * Chat completions URL of an OpenAI-compatible server such as a LiteLLM
 * proxy. Accepts the server root, its ".../v1" base URL or the full
 * ".../chat/completions" URL. Plain http is allowed for local and internal
 * servers; the Content-Security-Policy decides which hosts are reachable.
 */
export function customChatUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl.trim());
  } catch {
    throw new AiError("badEndpoint", "", AI_PROVIDERS.custom.label);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new AiError("badEndpoint", "", AI_PROVIDERS.custom.label);
  }
  const path = url.pathname.replace(/\/+$/, "");
  if (path.endsWith("/chat/completions")) {
    return `${url.origin}${path}${url.search}`;
  }
  if (/\/v\d+$/.test(path)) {
    return `${url.origin}${path}/chat/completions`;
  }
  return `${url.origin}${path}/v1/chat/completions`;
}

/** Azure hosts the CSP allows. A resource endpoint must sit under one of them. */
export const AZURE_HOST_SUFFIXES = [".openai.azure.com", ".services.ai.azure.com", ".cognitiveservices.azure.com"];

/**
 * Turn what the user pasted from the Azure portal into the chat completions
 * URL. Accepts the bare resource endpoint (".../"), the v1 base URL
 * (".../openai/v1") or a full ".../chat/completions" URL.
 */
export function azureChatUrl(endpoint: string): string {
  let url: URL;
  try {
    url = new URL(endpoint.trim());
  } catch {
    throw new AiError("badEndpoint", "", AI_PROVIDERS.azure.label);
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || !AZURE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new AiError("badEndpoint", "", AI_PROVIDERS.azure.label);
  }
  const path = url.pathname.replace(/\/+$/, "");
  if (path.endsWith("/chat/completions")) {
    return `${url.origin}${path}${url.search}`;
  }
  if (path.endsWith("/openai/v1")) {
    return `${url.origin}${path}/chat/completions`;
  }
  // The resource endpoint itself: use the version-less v1 API.
  return `${url.origin}/openai/v1/chat/completions`;
}

interface ChatCompletionsRequest {
  provider: string;
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

/** OpenAI-style chat completions, spoken by OpenRouter, OpenAI and Azure. */
async function callChatCompletions({ provider, url, headers, body }: ChatCompletionsRequest): Promise<string> {
  const origin = new URL(url).origin;
  let response: Response;
  try {
    response = await whileWatchingCsp(origin, () =>
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      }),
    );
  } catch (error) {
    if (error instanceof AiError) {
      throw new AiError(error.code, error.detail, provider);
    }
    throw new AiError("network", "", provider);
  }

  if (!response.ok) {
    let detail: string;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      detail = errJson?.error?.message ?? "";
    } catch {
      detail = "";
    }
    throw new AiError("http", `${response.status}${detail ? `: ${detail}` : ""}`, provider);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string; refusal?: string | null } }[];
  };
  const message = data.choices?.[0]?.message;
  if (message?.refusal) {
    throw new AiError("refused", message.refusal, provider);
  }
  const content = message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new AiError("empty", "", provider);
  }
  return content.trim();
}

/**
 * Run a request and turn a failure caused by the Content-Security-Policy into
 * a "blocked" error naming the origin, so the user knows it is the app's
 * policy and not their network. Browsers only report this through an event.
 */
async function whileWatchingCsp<T>(origin: string, request: () => Promise<T>): Promise<T> {
  let blocked = false;
  const onViolation = (event: SecurityPolicyViolationEvent) => {
    try {
      if (new URL(event.blockedURI).origin === origin) {
        blocked = true;
      }
    } catch {
      // blockedURI can be a keyword such as "inline".
    }
  };
  document.addEventListener("securitypolicyviolation", onViolation);
  try {
    return await request();
  } catch (error) {
    // The violation event is queued as a task; give it a moment to arrive.
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (blocked) {
      throw new AiError("blocked", origin);
    }
    throw error;
  } finally {
    document.removeEventListener("securitypolicyviolation", onViolation);
  }
}

/** Claude models that accept the server-side refusal fallback. */
const FALLBACK_MODELS = new Set(["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);

async function callAnthropic(apiKey: string, model: string, messages: ChatMessage[]): Promise<string> {
  const provider = AI_PROVIDERS.anthropic.label;
  // Loaded on first use so the SDK stays out of the main bundle.
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  // The key belongs to the user and lives in their own browser, which is
  // exactly the case the browser opt-in exists for.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const system = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");
  const useFallback = FALLBACK_MODELS.has(model);

  let response: Awaited<ReturnType<typeof client.beta.messages.create>>;
  try {
    response = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      ...(system ? { system } : {}),
      messages: messages
        .filter((message) => message.role === "user")
        .map((message) => ({ role: "user" as const, content: message.content })),
      // If the model declines, the API retries on a fitting fallback model.
      ...(useFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
  } catch (error) {
    if (error instanceof Anthropic.APIConnectionError) {
      throw new AiError("network", "", provider);
    }
    if (error instanceof Anthropic.APIError) {
      throw new AiError("http", `${error.status ?? ""}${error.message ? `: ${error.message}` : ""}`, provider);
    }
    throw new AiError("network", "", provider);
  }

  if (response.stop_reason === "refusal") {
    throw new AiError("refused", response.stop_details?.explanation ?? "", provider);
  }
  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim();
  if (!text) {
    throw new AiError("empty", "", provider);
  }
  return text;
}

/** Send already-redacted messages to the selected provider and return its text. */
export async function sendChat(settings: AppSettings, messages: ChatMessage[]): Promise<string> {
  const info = providerInfo(settings);
  const apiKey = providerApiKey(settings);
  const model = providerModel(settings) || info.defaultModel;
  if (info.keyRequired && !apiKey) {
    throw new AiError("noKey", "", info.label);
  }

  switch (info.id) {
    case "openrouter":
      return callChatCompletions({
        provider: info.label,
        url: "https://openrouter.ai/api/v1/chat/completions",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": window.location.origin,
          "X-Title": "Cyber Board Reports",
        },
        body: {
          model,
          messages,
          temperature: 0.4,
          ...withProvider(openRouterProviderPreferences(settings.openRouterRouting)),
        },
      });
    case "openai":
      // No temperature: reasoning models (gpt-5, o-series) reject anything but the default.
      return callChatCompletions({
        provider: info.label,
        url: "https://api.openai.com/v1/chat/completions",
        headers: { Authorization: `Bearer ${apiKey}` },
        body: { model, messages },
      });
    case "azure": {
      if (!settings.azureEndpoint.trim() || !model) {
        throw new AiError("noEndpoint", "", info.label);
      }
      return callChatCompletions({
        provider: info.label,
        url: azureChatUrl(settings.azureEndpoint),
        headers: { "api-key": apiKey },
        body: { model, messages },
      });
    }
    case "custom": {
      if (!settings.customBaseUrl.trim() || !model) {
        throw new AiError("noEndpoint", "", info.label);
      }
      return callChatCompletions({
        provider: info.label,
        url: customChatUrl(settings.customBaseUrl),
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
        body: { model, messages },
      });
    }
    case "anthropic":
      return callAnthropic(apiKey, model, messages);
  }
}

function withProvider(preferences: Record<string, unknown> | undefined) {
  return preferences ? { provider: preferences } : {};
}
