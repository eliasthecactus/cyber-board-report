import type { AiProvider, AppSettings } from "@/types";

/**
 * AI providers and the transport to each of them. Every request goes straight
 * from the browser to the provider; the hosts here must match the
 * Content-Security-Policy in vite.config.ts and nginx.conf.
 */

/** Error with a stable `code` so the UI can show a translated message. */
export class AiError extends Error {
  constructor(
    public readonly code: "noKey" | "noEndpoint" | "badEndpoint" | "network" | "http" | "empty" | "refused",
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
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    keyField: "openAiApiKey",
    modelField: "openAiModel",
    defaultModel: "gpt-5-mini",
    keyPlaceholder: "sk-...",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  anthropic: {
    id: "anthropic",
    label: "Claude (Anthropic)",
    keyField: "anthropicApiKey",
    modelField: "anthropicModel",
    defaultModel: "claude-opus-5-5",
    keyPlaceholder: "sk-ant-...",
    keyUrl: "https://platform.claude.com/settings/keys",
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
  if (!providerApiKey(settings)) {
    return false;
  }
  if (settings.aiProvider === "azure") {
    return Boolean(settings.azureEndpoint.trim() && settings.azureModel.trim());
  }
  return true;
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
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
  } catch {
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
  if (!apiKey) {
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
        body: { model, messages, temperature: 0.4 },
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
    case "anthropic":
      return callAnthropic(apiKey, model, messages);
  }
}
