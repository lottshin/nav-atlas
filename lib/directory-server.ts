import "server-only";

import { directoryWindow, maxPageSize } from "./directory-window";
import { matchDirectory } from "./directory-filter";
import { normalizeSearchParams, searchDirectory } from "./search";
import type { PublicDirectoryLink, SearchDirectoryParams } from "./types";

const summaries = new WeakMap<PublicDirectoryLink[], ReturnType<typeof summarize>>();

function summarize(catalog: PublicDirectoryLink[]) {
  const all = matchDirectory(catalog, normalizeSearchParams());
  const serials = new Map(all.results.map((site, i) => [site.id, i + 1]));
  const picks = all.results.filter(site => site.featured);
  const featured = { ...all, results: picks, total: picks.length };
  return { all, serials, featured };
}

export function directorySummary(catalog: PublicDirectoryLink[]) {
  let summary = summaries.get(catalog);
  if (!summary) {
    summary = summarize(catalog);
    summaries.set(catalog, summary);
  }
  return summary;
}

export async function queryWindow(catalog: PublicDirectoryLink[], params: SearchDirectoryParams, offset: number, size = maxPageSize) {
  const { all, serials, featured } = directorySummary(catalog);
  const standard = !params.q && !params.category && !params.tag && !params.collection &&
    params.status === "all" && params.sort === "relevance";
  const result = standard && params.featured === "all" ? all :
    standard && params.featured === "true" ? featured : await searchDirectory(params, catalog);
  return directoryWindow(result, serials, offset, size);
}
