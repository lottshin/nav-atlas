import { afterEach, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import manifest from "@/app/manifest";
import { directoryDescription, displayBrand, siteAliases, siteNameFor, siteSlogan } from "@/lib/site-brand";
import { readFileSync } from "node:fs";
import { siteMeta, structuredData } from "@/lib/site-meta";
import { DEFAULT_SETTINGS } from "@/lib/utils";
import { categoryHeading, categorySummary } from "@/lib/category-copy";

const locale = vi.hoisted(() => ({ value: "zh" }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => locale }) }));
vi.mock("@/lib/guides", () => ({ getPublishedGuides: async () => [{ slug: "indie-games" }] }));
vi.mock("@/lib/repository", () => ({ getSettings: async () => DEFAULT_SETTINGS }));
vi.mock("@/lib/queries", () => ({
  getHomePageData: async () => ({
    categories: [{ slug: "design", links: Array.from({ length: 13 }, () => ({})) }, { slug: "empty", links: [] }],
    tags: [{ id: "tag", slug: "灵感" }, { id: "unused", slug: "unused" }],
    collections: [
      { id: "public", slug: "picks", published: true },
      { id: "private", slug: "draft", published: false }
    ],
    savedViews: [{ slug: "private-view", published: false }],
    catalog: [{ tags: [{ id: "tag" }], collections: [{ id: "private" }, { id: "public" }] }]
  })
}));

afterEach(() => {
  locale.value = "zh";
  vi.unstubAllEnvs();
});

it("uses the visitor language for the tab and keeps page context in share cards", async () => {
  expect((await siteMeta("/")).title).toBe("众所周知");
  locale.value = "en";
  const guide = await siteMeta("/guides/film", "Film guide");
  expect(guide.title).toBe("Film guide · As we all know");
  expect(guide.openGraph?.title).toBe("Film guide · As we all know");
});

it("uses the same recognizable name in copy, site aliases and the default search snippet", async () => {
  const brand = displayBrand(DEFAULT_SETTINGS);
  const aliases = siteAliases(brand.zh, brand, "nav.example.test");
  expect(aliases).toEqual(["众所周知导航", "As we all know", "Nav Atlas", "nav.example.test"]);
  expect(siteSlogan(false, brand.zh)).toContain(aliases[0]);
  const meta = await siteMeta("/");
  expect(meta.description).toContain("众所周知导航，按用途找小众网站");
  expect(meta.openGraph?.description).toBe(meta.description);
  expect(siteAliases(brand.en, brand)).toContain("众所周知");
  locale.value = "en";
  expect((await siteMeta("/")).description).toContain("Search by task");
});

it("respects custom labels and copy in self-hosted directories", () => {
  const brand = { zh: "图鉴", en: "Index", title: "Index", featured: "推荐" };
  expect(siteAliases("图鉴", brand)).toEqual(["Index"]);
  expect(siteSlogan(false, brand.zh)).not.toContain("众所周知");
  expect(directoryDescription("", false, "图鉴")).toMatch(/^图鉴/);
  expect(directoryDescription("自己的简介", false)).toBe("自己的简介");
});

it("publishes a fixed, square PNG icon alongside vector and legacy icons", async () => {
  const icons = (await manifest()).icons ?? [];
  const png = icons.find(icon => icon.sizes === "96x96");
  expect(png).toMatchObject({ src: "/favicon-96x96.png", type: "image/png" });
  const bytes = readFileSync("public" + png?.src);
  expect(bytes.toString("ascii", 1, 4)).toBe("PNG");
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([96, 96]);
});

it("distinguishes category pages and uses just the current page's examples", async () => {
  const category = { name: "设计灵感", description: "独立创作者的手选资源。" };
  const examples = [{ displayTitle: "中国色", titleEn: "Colors of China" }];
  const heading = categoryHeading(category.name, 2, false);
  expect((await siteMeta("/category/design?page=2", heading)).title).toBe("设计灵感与素材网站 · 第 2 页 · 众所周知");
  expect(categorySummary(category, examples, 1, false)).toContain(category.description);
  expect(categorySummary(category, examples, 2, true)).toBe("Design inspiration and assets · Page 2: Colors of China.");
  expect(categoryHeading("手选", 1, true)).toBe("手选");
});

it("keeps legacy stores consistent across the masthead, search and installed app", async () => {
  const brand = displayBrand(DEFAULT_SETTINGS);
  expect(siteNameFor("As we all know", false)).toBe("众所周知");
  expect(siteNameFor("My own directory", false)).toBe("My own directory");
  for (const [lang, label] of [["zh", brand.zh], ["en", brand.en]]) {
    locale.value = lang;
    const meta = await siteMeta("/");
    const app = await manifest();
    expect(meta.title).toBe(label);
    expect(meta.openGraph?.siteName).toBe(label);
    expect(app.name).toBe(label);
    expect(app.description).toBe(meta.description);
  }
});

it("uses the public origin behind a proxy and excludes empty and unpublished listings", async () => {
  vi.stubEnv("NAV_PUBLIC_URL", "https://nav.example.test/path/");
  vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
  const urls = (await sitemap()).map(entry => entry.url);
  expect(urls).toEqual([
    "https://nav.example.test/", "https://nav.example.test/guides", "https://nav.example.test/guides/indie-games",
    "https://nav.example.test/category/design",
    "https://nav.example.test/category/design?page=2",
    "https://nav.example.test/tag/" + encodeURIComponent("灵感"), "https://nav.example.test/collection/picks"
  ]);
  const category = await siteMeta("/category/design", "设计");
  expect(category.alternates?.canonical).toBe("https://nav.example.test/category/design");
  const results = await siteMeta("/search", "搜索", undefined, false);
  expect(results.robots).toMatchObject({ index: false });
  expect(results.alternates?.canonical).toBeUndefined();
});

it("keeps unusual editor text inside JSON-LD without changing the value", () => {
  const payload = { name: "A </script> B < C & D" };
  const markup = structuredData(payload).__html;
  expect(markup).not.toContain("<");
  expect(JSON.parse(markup)).toEqual(payload);
});
