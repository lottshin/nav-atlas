import "server-only";

import { randomUUID } from "node:crypto";
import { getGuideArchive, guideFile, withGuideWrite } from "./guide-archive";

import { writeFileAtomic } from "./atomic-fs";
import { getLinkRecords } from "./repository";
import type { LinkRecord } from "./types";
import { toSafeHttpUrl } from "./url-safety";
import { covers, inks, type GuideArt } from "./guide-art";

export type GuideItem = { linkId: string; reason: string; reasonEn: string };
export type Guide = GuideArt & {
  id: string;
  slug: string;
  title: string;
  titleEn: string;
  intro: string;
  introEn: string;
  items: GuideItem[];
  published: boolean;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
};
export type GuideEntry = { draft: Guide; live: Guide | null };
export type GuideSite = Pick<LinkRecord, "id" | "title" | "titleEn" | "url" | "categoryId" | "coverUrl" | "illustration" | "description">;
export type GuideIntent = "draft" | "publish" | "withdraw";

export { getGuideArchive };

export async function getGuides() {
  return (await getGuideArchive()).map(entry => entry.draft);
}

export async function getPublishedGuides(links?: readonly { id: string }[]): Promise<Guide[]> {
  const published = (await getGuideArchive()).flatMap(entry => entry.live?.published ? [entry.live] : []);
  if (!published.length) return [];
  const validIds = new Set((links ?? await getLinkRecords()).map(link => link.id));
  return published.map(guide => ({
    ...guide, items: guide.items.filter(item => validIds.has(item.linkId))
  })).filter(guide => guide.items.length).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function pickGuideSite(link: LinkRecord): GuideSite {
  const { id, title, titleEn, url, categoryId, coverUrl, illustration, description } = link;
  return { id, title, titleEn, url, categoryId, coverUrl, illustration, description };
}

export function guideSitePage(links: LinkRecord[], query: string, exclude: string[], page = 1) {
  const used = new Set(exclude);
  const term = query.toLowerCase().trim();
  const hits = links.filter(site => !used.has(site.id) && (!term ||
    [site.title, site.url, site.titleEn, site.description, site.descriptionEn].some(field => field?.toLowerCase().includes(term))));
  const size = 25;
  const pages = Math.max(1, Math.ceil(hits.length / size));
  const current = Math.min(pages, page);
  return { page: current, pages, total: hits.length, rows: hits.slice((current - 1) * size, current * size).map(pickGuideSite) };
}

export class GuideError extends Error {}

function text(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > max) throw new GuideError("invalid");
  return value.trim();
}

export async function saveGuide(input: Guide, intent: GuideIntent): Promise<GuideEntry> {
  return withGuideWrite(async () => {
    const entries = await getGuideArchive();
    const previous = entries.find(entry => entry.draft.id === input.id);
    if ((input.id && !previous) || previous && previous.draft.updatedAt !== input.updatedAt) {
      throw new GuideError("stale");
    }
    if (!["publish", "draft", "withdraw"].includes(intent)) throw new GuideError("invalid");
    if (intent === "withdraw" && !previous?.live) throw new GuideError("stale");

    const title = text(input.title, 100);
    const titleEn = text(input.titleEn, 160);
    const intro = text(input.intro, 1200);
    const introEn = text(input.introEn, 1800);
    if (input.cover !== undefined && !covers.some(([key]) => key === input.cover)) throw new GuideError("invalid");
    if (input.ink !== undefined && !inks.some(([key]) => key === input.ink)) throw new GuideError("invalid");
    if (!title) throw new GuideError("title");
    const id = previous?.draft.id ?? randomUUID();
    const slug = text(input.slug, 80).toLowerCase() || previous?.draft.slug ||
      (titleEn || title).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-+|-+$/g, "") ||
      "guide-" + id.slice(0, 8);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new GuideError("slug");
    if (previous?.live && previous.live.slug !== slug) throw new GuideError("locked");
    if (entries.some(entry => entry.draft.id !== id && entry.draft.slug === slug)) throw new GuideError("duplicate");
    if (!Array.isArray(input.items) || input.items.length > 60) throw new GuideError("invalid");
    const urls = new Map((await getLinkRecords()).map(link => [link.id, link.url]));
    const used = new Set<string>();
    const items = input.items.map(item => {
      const linkId = text(item?.linkId, 255);
      // A stale reference must not prevent the owner from withdrawing a live guide.
      const retainMissing = intent === "withdraw" && previous?.draft.items.some(saved => saved.linkId === linkId);
      if (used.has(linkId) || (!retainMissing && !toSafeHttpUrl(urls.get(linkId) || ""))) throw new GuideError("missing");
      used.add(linkId);
      return { linkId, reason: text(item.reason, 500), reasonEn: text(item.reasonEn, 800) };
    });
    if (intent === "publish" && (!intro || !items.length || items.some(item => !item.reason))) {
      throw new GuideError("incomplete");
    }
    const now = new Date(Math.max(Date.now(), previous ? Date.parse(previous.draft.updatedAt) + 1 : 0)).toISOString();
    const draft: Guide = {
      cover: input.cover, ink: input.ink,
      id, title, titleEn, intro, introEn, slug, items, featured: input.featured === true, createdAt: previous?.draft.createdAt ?? now,
      updatedAt: now, published: intent === "publish" || intent === "draft" && !!previous?.live
    };
    const live = intent === "publish" ? draft : intent === "withdraw" ? null : previous?.live ?? null;
    const entry = { draft, live };
    const changes = [entry, ...entries.filter(other => other.draft.id !== id)];
    await writeFileAtomic(guideFile, JSON.stringify(changes, null, 2), "utf8");
    return entry;
  });
}

export async function discardGuideDraft(id: string, updatedAt: string) {
  return withGuideWrite(async () => {
    const entries = await getGuideArchive();
    const existing = entries.find(entry => entry.draft.id === id);
    if (!existing || existing.live || existing.draft.updatedAt !== updatedAt) throw new GuideError("stale");
    await writeFileAtomic(guideFile, JSON.stringify(entries.filter(entry => entry !== existing), null, 2), "utf8");
  });
}
