import { describe, expect, it } from "vitest";
import { parseConnectSrc } from "./connectSrc";

describe("parseConnectSrc", () => {
  it("accepts origins separated by spaces or commas", () => {
    expect(parseConnectSrc(" https://litellm.example.com, http://localhost:4000 https://*.corp.local ")).toEqual([
      "https://litellm.example.com",
      "http://localhost:4000",
      "https://*.corp.local",
    ]);
    expect(parseConnectSrc(undefined)).toEqual([]);
    expect(parseConnectSrc("")).toEqual([]);
  });

  it("rejects anything that could change the policy", () => {
    for (const bad of ["https://a.com; script-src *", "'unsafe-inline'", "*", "https:", "javascript:alert(1)", "https://a.com/path"]) {
      expect(() => parseConnectSrc(bad), bad).toThrow(/AI_CONNECT_SRC/);
    }
  });
});
