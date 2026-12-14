import "server-only";

import type { CategoryRecord, LinkRecord } from "./types";
import type { RecoveryData } from "./recovery-files";
import { revisionOf } from "./recovery-files";
import { normalizeWebsiteUrl } from "./link-editor";

type Live = { categories: CategoryRecord[]; links: Pick<LinkRecord, "id" | "url">[] };

export function recoveryPlan(data: RecoveryData, live: Live, singleSite: boolean) {
  const ids = new Set(live.links.map(r => r.id));
  const urls = new Set(live.links.map(r => normalizeWebsiteUrl(r.url)));
  const existing = new Map(live.categories.map(c => [c.id, c.name]));
  const names = new Set(live.categories.map(c => c.name.trim().toLowerCase()));
  const slugs = new Set(live.categories.map(c => c.slug));
  const conflicts: string[] = [];
  let skipped = 0;
  const missing = data.categories.filter(c => {
    if (existing.has(c.id)) return false;
    if (names.has(c.name.trim().toLowerCase()) || slugs.has(c.slug)) {
      conflicts.push(c.name);
      return false;
    }
    names.add(c.name.trim().toLowerCase());
    slugs.add(c.slug);
    existing.set(c.id, c.name);
    return true;
  });
  const links = data.links.filter(link => {
    if (ids.has(link.id)) { skipped++; return false; }
    const url = normalizeWebsiteUrl(link.url);
    if (!url || urls.has(url) || !existing.has(link.categoryId)) {
      conflicts.push(link.title || link.url);
      return false;
    }
    urls.add(url);
    ids.add(link.id);
    return true;
  });
  const categories = singleSite && !links.length ? [] : missing;
  const preview = {
    categories: categories.map(c => c.name),
    sites: links.map(s => ({ title: s.title || s.url, category: existing.get(s.categoryId)!, featured: s.featured })),
    skipped, conflicts
  };
  return { categories, links, preview: { ...preview, revision: revisionOf([preview, links.map(l => l.id), categories.map(c => c.id)]) } };
}

export type RecoveryPreview = ReturnType<typeof recoveryPlan>["preview"];
