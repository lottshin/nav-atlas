import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { editGuide, findSites, removeDraft } from "@/app/admin/(panel)/guides/actions";
import { getGuideArchive, getPublishedGuides, saveGuide, type Guide } from "@/lib/guides";

const sandbox = vi.hoisted(() => ({
  signedIn: true,
  ids: ["first", "second"],
  folder: ""
}));
vi.mock("@/auth", () => ({ auth: async () => sandbox.signedIn ? { user: { name: "Editor" } } : null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/repository", () => ({
  getLinkRecords: async () => sandbox.ids.map(id => ({ id, title: id, url: "https://example.org/" + id }))
}));

// Give this suite its own real atomic file without reading the checked-out data.
vi.mock("node:path", async importOriginal => {
  const path = await importOriginal<typeof import("node:path")>();
  const { mkdtemp } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  sandbox.folder = await mkdtemp(path.join(tmpdir(), "atlas-guides-"));
  return {
    ...path,
    default: {
      ...path,
      join: (...parts: string[]) => parts[1] === "data" && parts[2] === "guides.json"
        ? path.join(sandbox.folder, "guides.json")
        : path.join(...parts)
    }
  };
});

beforeEach(async () => {
  if (!sandbox.folder) throw new Error("Missing isolated guide folder");
  const { rm } = await import("node:fs/promises");
  await rm(sandbox.folder + "/guides.json", { force: true });
  sandbox.signedIn = true;
  sandbox.ids = ["first", "second"];
});

afterAll(async () => {
  const { rm } = await import("node:fs/promises");
  if (sandbox.folder) await rm(sandbox.folder, { recursive: true, force: true });
});

const draft: Guide = {
  id: "", title: "音乐", slug: "music", titleEn: "Music", intro: "如何选择音乐", introEn: "",
  createdAt: "", updatedAt: "", published: false,
  items: ["second", "first"].map(linkId => ({ linkId, reason: "推荐理由", reasonEn: "" }))
};

it("keeps cover choices separate until publication and rejects unknown artwork", async () => {
  const { draft: first } = await saveGuide({ ...draft, cover:"vinyl", ink:"blue" }, "publish");
  const { draft: second } = await saveGuide({ ...first, cover:"flight", ink:"pine" }, "draft");
  expect((await getPublishedGuides())[0]).toMatchObject({cover:"vinyl", ink:"blue"});
  await expect(saveGuide({...second, cover:"../bad" as Guide["cover"]}, "publish")).rejects.toThrow("invalid");
  await expect(saveGuide({...second, ink:"invalid" as Guide["ink"]}, "draft")).rejects.toThrow("invalid");
  await saveGuide(second, "publish");
  expect((await getPublishedGuides())[0]).toMatchObject({cover:"flight", ink:"pine"});
});

it("keeps draft edits private, preserves reading order and withdraws the public copy", async () => {
  const initial = await saveGuide(draft, "draft");
  expect(await getPublishedGuides()).toEqual([]);
  const published = await saveGuide(initial.draft, "publish");
  const next = await saveGuide({ ...published.draft, title: "未公开的标题" }, "draft");
  const [page] = await getPublishedGuides();
  expect(page.title).toBe("音乐");
  expect(page.items.map(item => item.linkId)).toEqual(["second", "first"]);
  await expect(saveGuide(published.draft, "withdraw")).rejects.toThrow("stale");
  await saveGuide(next.draft, "withdraw");
  expect(await getPublishedGuides()).toEqual([]);
  expect((await getGuideArchive())[0].draft.title).toBe("未公开的标题");
});

it("omits removed sites and hides a guide once no references survive", async () => {
  const live = await saveGuide(draft, "publish");
  sandbox.ids = ["first"];
  expect((await getPublishedGuides())[0].items.map(item => item.linkId)).toEqual(["first"]);
  sandbox.ids = [];
  expect(await getPublishedGuides()).toEqual([]);
  expect((await saveGuide(live.draft, "withdraw")).live).toBeNull();
});

it("rejects duplicate slugs under concurrent writes, empty recommendations and unauthorized edits", async () => {
  sandbox.signedIn = false;
  expect((await editGuide(draft, "publish")).error).toBe("unauthorized");
  expect(await findSites("first")).toBeNull();
  expect(await getGuideArchive()).toEqual([]);
  sandbox.signedIn = true;
  expect((await editGuide({ ...draft, items: [] }, "publish")).error).toBe("incomplete");
  const results = await Promise.all([editGuide(draft, "publish"), editGuide(draft, "draft")]);
  expect(results.filter(result => result.error === "duplicate")).toHaveLength(1);
  expect(await getGuideArchive()).toHaveLength(1);
});

it("can select the whole directory without guessing hidden site names", async () => {
  sandbox.ids = Array.from({ length: 30 }, (_, i) => "site-" + i);
  const first = await findSites("");
  expect(first).toMatchObject({ total: 30, pages: 2 });
  const rest = await findSites("site", [], 2);
  const selected = first!.rows.map(site => site.id);
  expect([...selected, ...rest!.rows.map(site => site.id)]).toEqual(sandbox.ids);
  const remaining = await findSites("", selected, 2);
  expect(remaining).toMatchObject({ page: 1, total: 5, rows: rest!.rows });
});

it("only allows the current owner session to remove an unchanged unpublished draft", async () => {
  const { draft: first } = await saveGuide(draft, "draft");
  sandbox.signedIn = false;
  expect(await removeDraft(first.id, first.updatedAt)).toBe(false);
  sandbox.signedIn = true;
  const { draft: live } = await saveGuide(first, "publish");
  expect(await removeDraft(live.id, live.updatedAt)).toBe(false);
  const { draft: current } = await saveGuide(live, "withdraw");
  expect(await removeDraft(first.id, first.updatedAt)).toBe(false);
  expect(await removeDraft(current.id, current.updatedAt)).toBe(true);
  expect(await getGuideArchive()).toEqual([]);
});

it("does not promote drafts or expose an unpublished change to the featured flag", async () => {
  const saved = await saveGuide({ ...draft, featured: true }, "draft");
  expect(await getPublishedGuides()).toHaveLength(0);
  const first = await saveGuide(saved.draft, "publish");
  expect((await getPublishedGuides())[0].featured).toBe(true);
  const next = await saveGuide({ ...first.draft, featured: false }, "draft");
  expect((await getPublishedGuides())[0].featured).toBe(true);
  const updated = await saveGuide(next.draft, "publish");
  expect((await getPublishedGuides())[0].featured).toBe(false);
  await saveGuide(updated.draft, "withdraw");
  expect(await getPublishedGuides()).toHaveLength(0);
});
