import { rm } from "node:fs/promises";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { bulkDeleteLinksAction, saveCategoryFeedbackAction, saveLinkAction, saveSettingsAction } from "@/app/admin/actions";
import { getPublishedGuides, saveGuide } from "@/lib/guides";
import { parseJsonImportText } from "@/lib/import-utils";
import { normalizeCoverUrl, normalizeWebsiteUrl } from "@/lib/link-editor";
import { storeLinkChecks, bulkUpdateLinkCategory, createCategory, deleteCategory, getStore, importLinksBatch, upsertLocalLinkMetadataRecord } from "@/lib/repository";
import { searchDirectory } from "@/lib/search";
import { ensureLinkMetadataRecord } from "@/lib/utils";

const sandbox = vi.hoisted(() => ({ folder: "", signedIn: true }));

vi.mock("@/auth", () => ({ auth: async () => sandbox.signedIn ? { user: { name: "Editor" } } : null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Server actions register background work with Next after committing a write.
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/env", () => ({ getStorageMode: () => "file" }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

// Exercise real atomic file writes, never the workspace's own navigation data.
vi.mock("node:path", async importOriginal => {
  const path = await importOriginal<typeof import("node:path")>();
  const { mkdtemp } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  sandbox.folder = await mkdtemp(path.join(tmpdir(), "nav-atlas-edit-"));
  return {
    ...path,
    default: {
      ...path,
      join: (...parts: string[]) => parts[1] === "data"
        ? path.join(sandbox.folder, ...parts.slice(1))
        : path.join(...parts)
    }
  };
});

beforeEach(async () => {
  if (!sandbox.folder) throw new Error("Missing test directory");
  sandbox.signedIn = true;
  await rm(sandbox.folder + "/data", { recursive: true, force: true });
});
afterAll(async () => {
  if (sandbox.folder) await rm(sandbox.folder, { force: true, recursive: true });
});

function form(fields: Record<string, string>) {
  const payload = new FormData();
  for (const [key, value] of Object.entries(fields)) payload.set(key, value);
  return payload;
}

function save(fields: Record<string, string>) {
  return saveLinkAction(
    { status: "idle", message: "", requestId: null, editorSessionKey: null },
    form({ locale: "zh", ...fields })
  );
}

const category = { name: "工具", description: "", icon: "grid", sortOrder: 1 };

describe("directory editor", () => {
  it("reviews single and bulk removals against the published guide, never the unpublished draft", async () => {
    const { id: categoryId } = await createCategory(category);
    await save({ categoryId, url: "first.test" });
    await save({ categoryId, url: "second.test" });
    const links = (await getStore()).links;
    const [first, second] = links.map(link => link.id);
    const remove = (ids: string[], revision = "") => bulkDeleteLinksAction(form({ ids: JSON.stringify(ids), revision }));
    const oldReview = await remove([first]);
    const guide = await saveGuide({
      id: "", title: "设计", slug: "design", titleEn: "", intro: "封面", introEn: "",
      createdAt: "", updatedAt: "", published: false,
      items: links.map(link => ({ linkId: link.id, reason: "示例", reasonEn: "" }))
    }, "publish");
    const draft = await saveGuide({ ...guide.draft, items: guide.draft.items.slice(0, 1) }, "draft");
    const stale = await remove([first], oldReview!.revision);
    expect(stale?.affected).toMatchObject([{ id: guide.live?.id, remaining: 1 }]);
    const all = await remove([first, second]);
    expect((await remove([first, second], all!.revision))?.affected[0].remaining).toBe(0);
    expect((await getStore()).links).toHaveLength(2);
    expect(await remove([second], (await remove([second]))!.revision)).toBeNull();
    const last = await remove([first]);
    expect((await remove([first], last!.revision))?.affected[0].remaining).toBe(0);
    expect((await getPublishedGuides())[0].items[0].linkId).toBe(first);
    await saveGuide(draft.draft, "withdraw");
    expect(await remove([first], (await remove([first]))!.revision)).toBeNull();
    expect((await getStore()).links).toHaveLength(0);
    sandbox.signedIn = false;
    await expect(remove([first])).rejects.toThrow("Unauthorized");
  });

  it("saves a bare domain, finds both languages, preserves omitted fields and clears explicit blanks", async () => {
    const { id: categoryId } = await createCategory(category);
    const fields = { categoryId, url: "Example.com", description: "记录影片" };
    const saved = await save({ ...fields, titleEn: "Movie review", descriptionEn: "Log your films", coverUrl: "/gallery/one.webp" });
    expect(saved.status).toBe("success");
    const [link] = (await getStore()).links;
    expect(link).toMatchObject({ title: "example.com", url: "https://example.com/", coverUrl: "/gallery/one.webp" });
    for (const q of ["记录影片", "movie review", "LOG YOUR FILMS"]) {
      expect((await searchDirectory({ q })).results.map(site => site.id)).toEqual([link.id]);
    }
    await save({ ...fields, id: link.id, title: "电影" });
    expect((await getStore()).links[0].titleEn).toBe("Movie review");
    await save({ ...fields, id: link.id, titleEn: "", descriptionEn: "", coverUrl: "" });
    expect((await getStore()).links[0]).toMatchObject({ titleEn: null, descriptionEn: null, coverUrl: null });
    expect((await searchDirectory({ q: "Movie review" })).total).toBe(0);
  });

  it("rejects unauthenticated saves, invalid images and missing categories before mutating the directory", async () => {
    const { id: categoryId } = await createCategory(category);
    const fields = { categoryId, url: "example.com" };
    sandbox.signedIn = false;
    expect((await save(fields)).status).toBe("error");
    sandbox.signedIn = true;
    expect((await save({ ...fields, coverUrl: "http://example.com/x.png" })).status).toBe("error");
    expect((await save({ ...fields, categoryId: "deleted" })).status).toBe("error");
    expect((await getStore()).links).toEqual([]);
  });

  it("deduplicates concurrent submissions and keeps links when deleting a nonempty category", async () => {
    const { id: categoryId } = await createCategory(category);
    const results = await Promise.all([
      save({ categoryId, url: "example.com" }),
      save({ categoryId, url: "https://EXAMPLE.com:443/" }),
      save({ categoryId, url: "example.com/tool" })
    ]);
    expect(results.filter(result => result.status === "success")).toHaveLength(2);
    expect(results.find(result => result.status === "error")?.message).toContain("已经收录");
    await expect(deleteCategory(categoryId)).rejects.toThrow("Category is not empty");
    const store = await getStore();
    expect(store.links).toHaveLength(2);
    await expect(bulkUpdateLinkCategory([store.links[0].id], "deleted")).rejects.toThrow("Missing category");
  });

  it("retains bilingual fields on import and ignores stale metadata from the previous URL", async () => {
    const { id: categoryId } = await createCategory(category);
    const fields = { categoryId, url: "example.com", titleEn: "Docs", featured: "on", coverUrl: "/docs.svg", illustration: "carton" };
    await save(fields);
    const items = parseJsonImportText(JSON.stringify(await getStore()));
    expect(items[0]).toMatchObject({ titleEn: "Docs", coverUrl: "/docs.svg", featured: true, illustration: "carton" });
    const skipped = await importLinksBatch({
      items: parseJsonImportText('[{"url":"https://example.com","category":"Unused"}]'),
      mappings: {}, sourceType: "json", filename: null, conflictMode: "skip"
    });
    expect(skipped.batch.skippedCount).toBe(1);
    expect((await getStore()).categories).toHaveLength(1);
    const result = await importLinksBatch({
      items: parseJsonImportText('[{"url":"https://example.com","category":"工具","title":"文档"}]'),
      mappings: {}, sourceType: "json", filename: null, conflictMode: "overwrite"
    });
    const [link] = (await getStore()).links;
    expect(result.importedLinkIds).toEqual([link.id]);
    expect(link).toMatchObject({ title: "文档", titleEn: "Docs", coverUrl: "/docs.svg", featured: true, illustration: "carton" });
    expect((await save({ ...fields, id: link.id, illustration: "not-in-library" })).status).toBe("error");
    await save({ ...fields, id: link.id, illustration: "" });
    expect((await getStore()).links[0].illustration).toBeNull();
    await save({ categoryId, id: link.id, url: "new.example.com" });
    await upsertLocalLinkMetadataRecord(ensureLinkMetadataRecord({ linkId: link.id, resolvedTitle: "Stale" }), link.url);
    expect((await getStore()).linkMetadata).toHaveLength(0);
  });

  it("adds a category with a name only and preserves its address on rename", async () => {
    const idle = { status: "idle" as const, message: "" };
    const saved = await saveCategoryFeedbackAction(idle, form({ name: "Design" }));
    expect(saved).toMatchObject({ status: "success", id: expect.any(String) });
    await saveCategoryFeedbackAction(idle, form({ id: saved.id!, name: "Design tools", slug: "" }));
    expect((await getStore()).categories[0]).toMatchObject({ name: "Design tools", slug: "design" });
    expect((await saveCategoryFeedbackAction(idle, form({ name: "Design tools" }))).status).toBe("error");
    expect((await saveCategoryFeedbackAction(idle, form({ name: "Other", slug: "design" }))).status).toBe("error");
  });

  it("keeps older settings when the simplified form clears the English brand", async () => {
    await saveSettingsAction(form({ brandZh: "图鉴", brandEn: "Atlas", brandSub: "手选" }));
    await saveSettingsAction(form({ brandZh: "导航", brandEn: "" }));
    expect((await getStore()).settings).toMatchObject({ brandMark: "导航", brandSub: "手选" });
  });

  it("rejects unsafe cover schemes, internal paths and URL credentials", () => {
    for (const value of ["//site.test/x.svg", "/..//site.test/x.png", "/api/x.jpg", "/%2e%2e/a.webp", "https://127.0.0.1/cover.svg", "data:image/png,abc", "https://host.test/file.html"]) {
      expect(normalizeCoverUrl(value)).toBeNull();
    }
    expect(normalizeCoverUrl("https://cdn.example.com/art.webp?size=2")).toBe("https://cdn.example.com/art.webp?size=2");
    expect(normalizeWebsiteUrl("https://user:pass@site.test")).toBe("");
    expect(normalizeWebsiteUrl("javascript:alert(1)")).toBe("");
  });
});

it("retains the last successful page details after a failed refresh, but not after a URL change", async () => {
  const { id: categoryId } = await createCategory(category);
  await save({ categoryId, title: "Atlas", url: "atlas.test" });
  const [site] = (await getStore()).links;
  const snapshot = { linkId: site.id, resolvedTitle: "Map editor", resolvedDescription: "Draw a city.",
    faviconUrl: "https://atlas.test/icon.png", canonicalUrl: site.url };
  await upsertLocalLinkMetadataRecord(ensureLinkMetadataRecord({ ...snapshot, fetchStatus: "ok" }), site.url);
  await upsertLocalLinkMetadataRecord(ensureLinkMetadataRecord({
    linkId: site.id, fetchStatus: "error", lastError: "Timeout"
  }), site.url);
  expect((await getStore()).linkMetadata[0]).toMatchObject({ ...snapshot, fetchStatus: "error", lastError: "Timeout" });
  await save({ categoryId, id: site.id, url: "another.test" });
  expect((await getStore()).linkMetadata).toHaveLength(0);
});

it("ignores late link checks and does not change the editorial timestamp", async () => {
  const { id: categoryId } = await createCategory(category);
  await save({ categoryId, title: "One", url: "example.com" });
  const [site] = (await getStore()).links;
  const result = {
    status: "healthy" as const, checkedAt: "2026-12-13T12:00:00Z", httpStatus: 200,
    titleStatus: "ok" as const, faviconStatus: "ok" as const, note: null, faviconUrl: null
  };
  const check = { id: site.id, url: site.url, result };
  expect(await storeLinkChecks([check])).toBe(1);
  expect(await storeLinkChecks([{ ...check, result: { ...result, checkedAt: "2025-01-01T00:00:00Z" } }])).toBe(0);
  const store = await getStore();
  expect(store.links[0].updatedAt).toBe(site.updatedAt);
  expect(store.linkChecks).toHaveLength(1);
  await save({ id: site.id, categoryId, url: "replacement.example" });
  expect(await storeLinkChecks([check])).toBe(0);
  expect((await getStore()).links[0].lastCheckedAt).toBeNull();
});
