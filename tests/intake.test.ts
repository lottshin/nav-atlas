import { beforeEach, describe, expect, it, vi } from "vitest";
import { prepareWebsite } from "@/lib/intake-action";
import { suggestIntake } from "@/lib/intake";
import { fetchSafeRemote } from "@/lib/ssrf-guard";

const fixture = vi.hoisted(() => ({
  signedIn: true,
  categories: [
    { id: "c1", slug: "design-inspiration", name: "设计灵感" },
    { id: "c2", slug: "video-entertainment", name: "影视娱乐" }
  ]
}));

vi.mock("@/auth", () => ({ auth: async () => fixture.signedIn ? { user: { name: "Editor" } } : null }));
vi.mock("@/lib/env", () => ({ getStorageMode: () => "file" }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/repository", () => ({
  getStore: async () => ({
    links: [{ id: "s", title: "Saved", url: "https://saved.test" }],
    categories: fixture.categories
  })
}));
vi.mock("@/lib/ssrf-guard", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/ssrf-guard")>(),
  fetchSafeRemote: vi.fn()
}));

beforeEach(() => {
  fixture.signedIn = true;
  vi.mocked(fetchSafeRemote).mockReset();
});

describe("Website intake", () => {
  it("checks authorization, URL and duplicates before any request", async () => {
    fixture.signedIn = false;
    expect(await prepareWebsite("saved.test")).toEqual({ status: "unauthorized" });
    fixture.signedIn = true;
    expect(await prepareWebsite("javascript:bad")).toEqual({ status: "invalid" });
    expect(await prepareWebsite("saved.test")).toEqual({ status: "duplicate", title: "Saved" });
    expect(fetchSafeRemote).not.toHaveBeenCalled();
  });

  it("reads social metadata without forwarding query strings and suggests paired copy", async () => {
    const html = '<title>Color &amp; Light</title><meta property="og:description" content="Browse color palettes."><link rel="icon" href="/mark.svg">';
    vi.mocked(fetchSafeRemote).mockResolvedValueOnce({
      response: new Response(html, { headers: { "Content-Type": "text/html" } }),
      finalUrl: "https://colors.test/"
    });
    const response = await prepareWebsite("colors.test?private=abc#bookmark");
    expect(fetchSafeRemote).toHaveBeenCalledWith("https://colors.test/", expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(response).toMatchObject({
      status: "ready",
      draft: {
        title: "Color & Light", descriptionEn: "Browse color palettes.", description: "配色方案与色板",
        categoryId: "c1", icon: "https://colors.test/mark.svg"
      }
    });
  });

  it("uses only verifiable address hints after a timeout, with no remote error in the draft", async () => {
    vi.mocked(fetchSafeRemote).mockRejectedValueOnce(new Error("unavailable"));
    expect(await prepareWebsite("saved.test/films")).toEqual({
      status: "partial",
      draft: { title: "saved.test", titleEn: "saved.test", description: "电影与影视",
        descriptionEn: "Film and TV", categoryId: "c2", icon: "" }
    });
    expect(suggestIntake("https://unknown.test/", null, fixture.categories)).toMatchObject({
      description: "", descriptionEn: "", categoryId: ""
    });
  });

  it("uses built-in translations for known text and does not adopt a third-party icon", () => {
    expect(suggestIntake("https://movie.test/", {
      title: "豆瓣电影", siteName: null, description: "影片评分、清单和观影记录社区。",
      faviconUrl: "https://other.test/icon.svg"
    }, fixture.categories)).toMatchObject({
      titleEn: "Douban Movies", descriptionEn: "Keep a film diary, rate movies and share watchlists.", icon: ""
    });
  });
});
