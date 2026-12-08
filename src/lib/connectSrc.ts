/**
 * Extra hosts the app may send AI requests to, on top of the built-in
 * providers. Set through AI_CONNECT_SRC (see README). Each entry must be a
 * plain origin so the value can't smuggle other CSP directives in.
 * Keep the pattern in sync with docker/15-check-ai-connect-src.sh.
 */
const SOURCE = /^(https?|wss?):\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*(:(\d{1,5}|\*))?$/i;

/** Split and check AI_CONNECT_SRC. Throws on anything that isn't an origin. */
export function parseConnectSrc(value: string | undefined): string[] {
  const sources = (value ?? "").split(/[\s,]+/).filter(Boolean);
  for (const source of sources) {
    if (!SOURCE.test(source)) {
      throw new Error(
        `AI_CONNECT_SRC: "${source}" is not an origin such as https://litellm.example.com or http://localhost:4000`,
      );
    }
  }
  return sources;
}
