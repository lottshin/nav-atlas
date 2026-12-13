import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/directory/route";
import type { DirectoryWindow } from "@/lib/directory-window";
import { getPublicDirectoryCatalog } from "@/lib/search";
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
  it("bounds payloads, respects global ordering, and does not expose internal link records", async () => {
    const response = await query("size=9&offset=27");
    const page: DirectoryWindow = await response.json();
    expect(page.total).toBe(1500);
    expect(page.rows).toHaveLength(9);
    expect(page.rows[0]).toMatchObject({ id: "27", serial: 28 });
    expect(page.rows[0]).not.toHaveProperty("metadata");
    expect(page.rows[0]).not.toHaveProperty("lastCheckedAt");
    expect(JSON.stringify(page)).not.toContain("private-debug");
    for (const invalid of ["size=10000", "offset=-1", "size=0", "offset=0.1"]) {
      expect((await query(invalid)).status).toBe(400);
    }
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
