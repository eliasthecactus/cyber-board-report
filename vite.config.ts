/// <reference types="vitest/config" />
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { parseConnectSrc } from "./src/lib/connectSrc";

/**
 * Content-Security-Policy for the built app. The only network destinations are
 * the AI providers (see src/lib/aiProviders.ts); everything else is
 * same-origin. Azure resources have their own subdomain, hence the wildcards.
 * AI_CONNECT_SRC adds hosts such as a LiteLLM proxy (see README). Inline styles are
 * needed by Recharts and the PDF renderer. Delivered as a <meta> tag so it
 * also protects static hosts that can't set headers (GitHub Pages); nginx
 * sends the same policy as a header plus frame-ancestors.
 * Keep in sync with nginx.conf.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  [
    "connect-src 'self' https://openrouter.ai https://api.openai.com https://api.anthropic.com https://*.openai.azure.com https://*.services.ai.azure.com https://*.cognitiveservices.azure.com",
    ...parseConnectSrc(process.env.AI_CONNECT_SRC),
  ].join(" "),
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

/** "dev" for the /dev/ preview deployment (see .github/workflows/release.yml). */
const channel = process.env.VITE_APP_CHANNEL === "dev" ? "dev" : "prod";
const appName = channel === "dev" ? "Cyber Board Reports (Dev)" : "Cyber Board Reports";

/** package.json is the single source of the app version (see README, "Versioning"). */
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

/** Mark the dev build in the tab title. */
function channelTitle(): Plugin {
  return {
    name: "channel-title",
    transformIndexHtml: (html) =>
      channel === "dev" ? html.replace("<title>Cyber Board Reports</title>", `<title>${appName}</title>`) : html,
  };
}

/**
 * The Docker image builds with CSP_META=off: nginx sends the policy as a
 * header there, filled in at container start, and a baked-in <meta> policy
 * would block the hosts added at runtime (both policies apply).
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: "content-security-policy",
    apply: (_config, { command }) => command === "build" && process.env.CSP_META !== "off",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
        injectTo: "head-prepend",
      },
    ],
  };
}

export default defineConfig({
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    react(),
    contentSecurityPolicy(),
    channelTitle(),
    // Precache the static build so the app keeps working offline, matching
    // its local-first promise. Reports never leave the browser either way.
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "script-defer",
      manifest: {
        name: appName,
        short_name: channel === "dev" ? "Board Reports Dev" : "Board Reports",
        description: "Local-first cyber security board report editor",
        theme_color: channel === "dev" ? "#b45309" : "#1e3a5f",
        background_color: "#f8fafc",
        display: "standalone",
        start_url: "./",
        icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,ttf,woff2}"],
        // The bundled display font is ~1.6 MB per style.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: "index.html",
        // The dev build lives in /dev/ inside production's service-worker
        // scope. Never answer its navigations with the production app.
        navigateFallbackDenylist: channel === "prod" ? [/\/dev(\/|$)/] : [],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    // The first browsers with light-dark(), which the light and dark looks are built on
    // (globals.css). An older target would compile it to a fallback that cannot be
    // switched back to light for the slides inside a dark app.
    cssTarget: ["chrome123", "edge123", "firefox120", "safari17.5"],
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test/setup.ts"],
  },
});
