import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/directory/route";
import { categoryHref, defaultPageSize, listingStart, searchHref } from "@/lib/category-pages";
import type { DirectoryWindow } from "@/lib/directory-window";
import { getPublicDirectoryCatalog, normalizeSearchParams, searchDirectory } from "@/lib/search";
import { createNormalizedLink, ensureLinkMetadataRecord } from "@/lib/utils";

vi.mock("@/lib/env", () => ({ getStorageMode: () => "file" }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/search", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/search")>(),
  getPublicDirectoryCatalog: vi.fn()
}));

const catalog = Array.from({ length: 1500 }, (_, i) => {
  const id = String(i);
  const item = createNormalizedLink({
    title: "Site " + id, url: "https://site" + id + ".test",
    description: "公开网址", titleEn: i === 1499 ? "Blue garden" : null,
    categoryId: "arts", featured: i < 20, sortOrder: i, icon: "",
    displayChipPrimary: null, displayChipSecondary: null
  });
  return {
    ...item, id, displayTitle: item.title, displayDescription: item.description,
    categoryName: "设计", categorySlug: "art", tags: [], collections: [],
    preferredFaviconSource: null,
    metadata: ensureLinkMetadataRecord({ linkId: id, lastError: "private-debug-" + id })
  };
});
vi.mocked(getPublicDirectoryCatalog).mockResolvedValue(catalog);

const query = (params: string) => GET(new Request("https://nav.example/api/directory?" + params));

describe("public directory windows", () => {
  it("matches multilingual purpose labels and words across fields, still respecting scope", async () => {
    const site = { ...catalog[0], displayChipPrimary:"配色灵感" };
    for (const q of ["灵感 Ｓｉｔｅ", "palettes site", "site 设计", "color palettes"]) {
      expect((await searchDirectory(normalizeSearchParams({q}), [site])).total).toBe(1);
    }
    expect((await searchDirectory(normalizeSearchParams({q:"site 设计",category:"other"}), [site])).total).toBe(0);
  });
  it("only suggests searches with a result in the current category", async () => {
    const word = encodeURIComponent("blue garden xyz");
    const page = await (await query("q=" + word + "&category=art")).json();
    expect(page.total).toBe(0);
    expect(page.suggestions).toContain("garden");
    const other = await (await query("q=" + word + "&category=other")).json();
    expect(other.suggestions).toBeUndefined();
  });

  it("bounds payloads, respects global ordering, and does not expose internal link records", async () => {
    const response = await query("size=9&offset=27");
    const page: DirectoryWindow = await response.json();
    expect(page.total).toBe(1500);
    expect(page.rows).toHaveLength(9);
    expect(page.rows[0]).toMatchObject({ id: "27", serial: 28 });
    expect(page.rows[0]).not.toHaveProperty("metadata");
    expect(page.rows[0]).not.toHaveProperty("lastCheckedAt");
    expect(page.facets).not.toHaveProperty("statuses");
    expect(JSON.stringify(page)).not.toContain("private-debug");
    for (const invalid of ["size=10000", "offset=-1", "size=0", "offset=0.1"]) {
      expect((await query(invalid)).status).toBe(400);
    }
  });

  it("does not expose check results via public filters, counts, or command lookups", async () => {
    const result: DirectoryWindow = await (await query("q=garden&status=broken")).json();
    expect(result.rows.map(row => row.id)).toEqual(["1499"]);
    expect(result.facets).not.toHaveProperty("statuses");
    expect((await searchDirectory({ q: "garden", status: "broken" }, catalog)).total).toBe(1);
    const exact = await (await query("mode=commands&id=1499&status=broken")).json();
    expect(exact).toMatchObject([{ id: "link-1499" }]);
    expect(await (await query("mode=commands&id=missing")).json()).toEqual([]);
  });

  it("finds a bilingual record beyond the first page and exposes it in command search", async () => {
    const result: DirectoryWindow = await (await query("q=garden")).json();
    expect(result.rows.map(row => row.id)).toEqual(["1499"]);
    expect(result.rows[0].serial).toBe(1500);
    const commands = await (await query("mode=commands&lang=en&q=garden")).json();
    expect(commands).toMatchObject([{ label: "Blue garden", href: catalog.at(-1)?.url }]);
    const picks = await (await query("featured=true&size=1&offset=18")).json();
    expect(picks).toMatchObject({ total: 20, rows: [{ id: "18" }] });
  });
});

describe("shared directory pages", () => {
  it.each([6, 7])("preserves the original %i-item grouping when returning to page one", size => {
    const previous = new URL(categoryHref("设计", 1, size), "https://nav.example");
    const first = listingStart(Object.fromEntries(previous.searchParams), defaultPageSize);
    expect(first).toEqual({ page: 1, size, pinned: true });
    expect(categoryHref("设计")).toBe(previous.pathname);
    const second = new URL(categoryHref("设计", 2, first.size), previous);
    expect(listingStart(Object.fromEntries(second.searchParams), defaultPageSize)).toEqual({ page: 2, size, pinned: true });
  });

  it("includes the search term and result page in permalinks and clears an empty search", () => {
    const href = searchHref(normalizeSearchParams({ q: "艺术 & AI", status: "warning" }), 3);
    expect(Object.fromEntries(new URL(href, "https://nav.example").searchParams)).toEqual({ q: "艺术 & AI", page: "3" });
    expect(searchHref(normalizeSearchParams())).toBe("/");
  });
});
