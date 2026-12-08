import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultSettings, normalizeSettings } from "./settingsDefaults";
import {
  AiError,
  aiConfigured,
  azureChatUrl,
  customChatUrl,
  defaultOpenRouterRouting,
  openRouterProviderPreferences,
  sendChat,
  type ChatMessage,
} from "./aiProviders";
import type { AppSettings } from "@/types";

const anthropicCreate = vi.fn();

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    constructor(
      public status: number | undefined,
      message: string,
    ) {
      super(message);
    }
  }
  class APIConnectionError extends APIError {}
  class Anthropic {
    static APIError = APIError;
    static APIConnectionError = APIConnectionError;
    constructor(public options: Record<string, unknown>) {}
    beta = { messages: { create: anthropicCreate } };
  }
  return { default: Anthropic };
});

const messages: ChatMessage[] = [
  { role: "system", content: "Be brief." },
  { role: "user", content: "Hello" },
];

function settings(patch: Partial<AppSettings>): AppSettings {
  return { ...defaultSettings(), ...patch };
}

function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function lastRequest(fetchMock: ReturnType<typeof mockFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  return { url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  anthropicCreate.mockReset();
});

describe("azureChatUrl", () => {
  it("builds the v1 URL from the resource endpoint", () => {
    expect(azureChatUrl("https://res.openai.azure.com/")).toBe("https://res.openai.azure.com/openai/v1/chat/completions");
    expect(azureChatUrl("https://res.services.ai.azure.com/api/projects/p")).toBe(
      "https://res.services.ai.azure.com/openai/v1/chat/completions",
    );
    expect(azureChatUrl("https://res.openai.azure.com/openai/v1/")).toBe(
      "https://res.openai.azure.com/openai/v1/chat/completions",
    );
  });

  it("keeps a full chat completions URL with its query", () => {
    const url = "https://res.openai.azure.com/openai/deployments/d/chat/completions?api-version=2024-10-21";
    expect(azureChatUrl(url)).toBe(url);
  });

  it("rejects hosts outside Azure and plain http", () => {
    expect(() => azureChatUrl("https://evil.example.com")).toThrow(AiError);
    expect(() => azureChatUrl("https://openai.azure.com.evil.com")).toThrow(AiError);
    expect(() => azureChatUrl("http://res.openai.azure.com")).toThrow(AiError);
    expect(() => azureChatUrl("not a url")).toThrow(AiError);
  });
});

describe("customChatUrl", () => {
  it("finds the chat completions URL of an OpenAI-compatible server", () => {
    expect(customChatUrl("https://litellm.example.com")).toBe("https://litellm.example.com/v1/chat/completions");
    expect(customChatUrl("http://localhost:4000/")).toBe("http://localhost:4000/v1/chat/completions");
    expect(customChatUrl("https://gw.example.com/litellm/v1/")).toBe("https://gw.example.com/litellm/v1/chat/completions");
    expect(customChatUrl("https://gw.example.com/chat/completions")).toBe("https://gw.example.com/chat/completions");
  });

  it("rejects other schemes", () => {
    expect(() => customChatUrl("ftp://x.example.com")).toThrow(AiError);
    expect(() => customChatUrl("litellm")).toThrow(AiError);
  });
});

describe("openRouterProviderPreferences", () => {
  it("leaves the default routing out of the request", () => {
    expect(openRouterProviderPreferences(defaultOpenRouterRouting())).toBeUndefined();
  });

  it("pins a model to chosen providers", () => {
    expect(
      openRouterProviderPreferences({
        ...defaultOpenRouterRouting(),
        order: "deepinfra, Together ,",
        ignore: "novita",
        allowFallbacks: false,
        denyDataCollection: true,
        zdr: true,
        sort: "price",
      }),
    ).toEqual({
      order: ["deepinfra", "Together"],
      ignore: ["novita"],
      allow_fallbacks: false,
      data_collection: "deny",
      zdr: true,
      sort: "price",
    });
  });
});

describe("normalizeSettings", () => {
  it("defaults older settings to OpenRouter and keeps their key", () => {
    const result = normalizeSettings({ openRouterApiKey: "sk-or-1", openRouterModel: "a/b" });
    expect(result.aiProvider).toBe("openrouter");
    expect(result.openRouterApiKey).toBe("sk-or-1");
    expect(result.anthropicModel).toBe("claude-opus-5-5");
    expect(result.openRouterRouting).toEqual(defaultOpenRouterRouting());
  });

  it("cleans up stored routing", () => {
    const result = normalizeSettings({
      openRouterRouting: { order: "deepinfra", sort: "fastest", allowFallbacks: "no" } as never,
    });
    expect(result.openRouterRouting).toMatchObject({ order: "deepinfra", sort: "", allowFallbacks: true });
  });

  it("drops an unknown provider", () => {
    expect(normalizeSettings({ aiProvider: "bogus" as never }).aiProvider).toBe("openrouter");
  });
});

describe("aiConfigured", () => {
  it("needs endpoint and deployment for Azure", () => {
    expect(aiConfigured(settings({ aiProvider: "azure", azureApiKey: "k" }))).toBe(false);
    expect(
      aiConfigured(
        settings({ aiProvider: "azure", azureApiKey: "k", azureEndpoint: "https://r.openai.azure.com", azureModel: "d" }),
      ),
    ).toBe(true);
    expect(aiConfigured(settings({ aiProvider: "openai", openRouterApiKey: "k" }))).toBe(false);
  });

  it("needs no key for a custom endpoint", () => {
    expect(aiConfigured(settings({ aiProvider: "custom", customBaseUrl: "http://localhost:4000" }))).toBe(false);
    expect(
      aiConfigured(settings({ aiProvider: "custom", customBaseUrl: "http://localhost:4000", customModel: "gpt-local" })),
    ).toBe(true);
  });
});

describe("sendChat", () => {
  const reply = { choices: [{ message: { content: " Hi there " } }] };

  it("sends OpenRouter requests with a bearer key", async () => {
    const fetchMock = mockFetch(reply);
    await expect(sendChat(settings({ openRouterApiKey: "sk-or" }), messages)).resolves.toBe("Hi there");
    const request = lastRequest(fetchMock);
    expect(request.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(request.headers.Authorization).toBe("Bearer sk-or");
    expect(request.body.model).toBe("openai/gpt-4o-mini");
  });

  it("adds OpenRouter routing when it is set", async () => {
    const fetchMock = mockFetch(reply);
    await sendChat(
      settings({
        openRouterApiKey: "sk-or",
        openRouterModel: "deepseek/some-model",
        openRouterRouting: { ...defaultOpenRouterRouting(), order: "deepinfra", allowFallbacks: false },
      }),
      messages,
    );
    expect(lastRequest(fetchMock).body.provider).toEqual({ order: ["deepinfra"], allow_fallbacks: false });
  });

  it("sends custom endpoint requests with an optional key", async () => {
    const fetchMock = mockFetch(reply);
    await sendChat(
      settings({ aiProvider: "custom", customBaseUrl: "https://litellm.example.com", customModel: "board-writer" }),
      messages,
    );
    let request = lastRequest(fetchMock);
    expect(request.url).toBe("https://litellm.example.com/v1/chat/completions");
    expect(request.headers.Authorization).toBeUndefined();
    expect(request.body).toEqual({ model: "board-writer", messages });

    fetchMock.mockClear();
    await sendChat(
      settings({
        aiProvider: "custom",
        customBaseUrl: "https://litellm.example.com",
        customModel: "board-writer",
        customApiKey: "sk-litellm",
      }),
      messages,
    );
    request = lastRequest(fetchMock);
    expect(request.headers.Authorization).toBe("Bearer sk-litellm");
  });

  it("names the origin when the security policy blocks a request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const event = new Event("securitypolicyviolation") as Event & { blockedURI: string };
        event.blockedURI = "https://litellm.example.com/v1/chat/completions";
        document.dispatchEvent(event);
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(
      sendChat(
        settings({ aiProvider: "custom", customBaseUrl: "https://litellm.example.com", customModel: "m" }),
        messages,
      ),
    ).rejects.toMatchObject({ code: "blocked", detail: "https://litellm.example.com", provider: "LiteLLM / OpenAI-compatible" });
  });

  it("sends OpenAI requests without a temperature", async () => {
    const fetchMock = mockFetch(reply);
    await sendChat(settings({ aiProvider: "openai", openAiApiKey: "sk-oa", openAiModel: "gpt-5" }), messages);
    const request = lastRequest(fetchMock);
    expect(request.url).toBe("https://api.openai.com/v1/chat/completions");
    expect(request.headers.Authorization).toBe("Bearer sk-oa");
    expect(request.body).toEqual({ model: "gpt-5", messages });
  });

  it("sends Azure requests with the api-key header and the deployment as model", async () => {
    const fetchMock = mockFetch(reply);
    await sendChat(
      settings({
        aiProvider: "azure",
        azureApiKey: "az",
        azureEndpoint: "https://res.openai.azure.com",
        azureModel: "my-deployment",
      }),
      messages,
    );
    const request = lastRequest(fetchMock);
    expect(request.url).toBe("https://res.openai.azure.com/openai/v1/chat/completions");
    expect(request.headers["api-key"]).toBe("az");
    expect(request.headers.Authorization).toBeUndefined();
    expect(request.body.model).toBe("my-deployment");
  });

  it("reports a missing key or Azure endpoint without sending anything", async () => {
    const fetchMock = mockFetch(reply);
    await expect(sendChat(settings({ aiProvider: "anthropic" }), messages)).rejects.toMatchObject({
      code: "noKey",
      provider: "Claude (Anthropic)",
    });
    await expect(sendChat(settings({ aiProvider: "azure", azureApiKey: "az" }), messages)).rejects.toMatchObject({
      code: "noEndpoint",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the provider's error message on", async () => {
    mockFetch({ error: { message: "Invalid key" } }, 401);
    await expect(sendChat(settings({ aiProvider: "openai", openAiApiKey: "bad" }), messages)).rejects.toMatchObject({
      code: "http",
      detail: "401: Invalid key",
      provider: "OpenAI",
    });
  });

  it("sends Claude requests with the system prompt apart and a refusal fallback", async () => {
    anthropicCreate.mockResolvedValue({
      stop_reason: "end_turn",
      content: [
        { type: "thinking", thinking: "" },
        { type: "text", text: "Hello " },
        { type: "text", text: "board" },
      ],
    });
    await expect(sendChat(settings({ aiProvider: "anthropic", anthropicApiKey: "sk-ant" }), messages)).resolves.toBe(
      "Hello board",
    );
    expect(anthropicCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-opus-5-5",
        system: "Be brief.",
        messages: [{ role: "user", content: "Hello" }],
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      }),
    );
  });

  it("leaves the fallback out for models without one", async () => {
    anthropicCreate.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "ok" }] });
    await sendChat(
      settings({ aiProvider: "anthropic", anthropicApiKey: "sk-ant", anthropicModel: "claude-haiku-5-5" }),
      messages,
    );
    const params = anthropicCreate.mock.calls[0][0] as Record<string, unknown>;
    expect(params.fallbacks).toBeUndefined();
    expect(params.betas).toBeUndefined();
  });

  it("turns a Claude refusal into an error", async () => {
    anthropicCreate.mockResolvedValue({
      stop_reason: "refusal",
      stop_details: { explanation: "Not allowed." },
      content: [],
    });
    await expect(
      sendChat(settings({ aiProvider: "anthropic", anthropicApiKey: "sk-ant" }), messages),
    ).rejects.toMatchObject({ code: "refused", detail: "Not allowed." });
  });
});
