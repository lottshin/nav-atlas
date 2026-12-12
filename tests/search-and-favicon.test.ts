import { describe, expect, it } from "vitest";

import { buildFaviconSources } from "@/lib/favicon-sources";
import { normalizeSearchParams, searchParamsFromRecord } from "@/lib/search";

describe("search parameter normalization", () => {
  it("normalizes and decodes query parameters safely", () => {
    const params = searchParamsFromRecord({
      q: "  ai tools  ",
      category: encodeURIComponent("ai-tools"),
      tag: ["first-tag", "second-tag"],
      featured: "true",
      status: "healthy",
      sort: "recent"
    });

    expect(params).toEqual({
      q: "ai tools",
      category: "ai-tools",
      tag: "first-tag",
      collection: "",
      featured: "true",
      status: "healthy",
      sort: "recent"
    });
  });

  it("falls back to safe defaults for invalid enum values", () => {
    expect(
      normalizeSearchParams({
        featured: "invalid" as never,
        status: "unknown-status" as never,
        sort: "random" as never
      })
    ).toEqual({
      q: "",
      category: "",
      tag: "",
      collection: "",
      featured: "all",
      status: "all",
      sort: "relevance"
    });
  });
});

describe("favicon source ordering", () => {
  it("deduplicates explicit and fallback favicon sources in priority order", () => {
    const sources = buildFaviconSources({
      url: "https://example.com/docs",
      icon: "https://cdn.example.com/logo.png",
      iconUrl: "https://cdn.example.com/logo.png",
      faviconUrl: "https://example.com/favicon.ico"
    });

    expect(sources).toEqual([
      "https://cdn.example.com/logo.png",
      "https://example.com/favicon.ico",
      "https://www.google.com/s2/favicons?domain_url=https%3A%2F%2Fexample.com&sz=64"
    ]);
  });
});
