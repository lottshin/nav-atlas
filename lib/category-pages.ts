import type { SearchDirectoryParams } from "./types";
import { maxPageSize } from "./directory-window";

export const defaultPageSize = 7;
export const compactPageSize = 6;

// A fresh visit adapts to the viewport. A paged link keeps its original
// size, even when the previous page is page one on a different device.
export function categoryHref(slug: string, page = 1, size?: number) {
  const path = "/category/" + encodeURIComponent(slug);
  if (page === 1) return size ? path + "?size=" + size : path;
  return path + "?page=" + page + (size === compactPageSize ? "&size=" + compactPageSize : "");
}

export type ListingStart = { page: number; size: number; pinned: boolean };

export function listingStart(query: { page?: unknown; size?: unknown }, standardSize: number): ListingStart {
  const value = typeof query.page === "string" && /^[1-9]\d*$/.test(query.page) ? Number(query.page) : 1;
  const page = Number.isSafeInteger(value * standardSize) ? value : 1;
  const compact = query.size === String(compactPageSize);
  return { page, size: compact ? compactPageSize : standardSize, pinned: page > 1 || compact || query.size === String(standardSize) };
}

export function searchHref(params: SearchDirectoryParams, page = 1, size?: number) {
  const values = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (!value || key === "status" || (key === "featured" && value === "all") || (key === "sort" && value === "relevance")) continue;
    values.set(key, value);
  }
  const path = values.size ? "/search" : "/";
  if (page > 1) values.set("page", String(page));
  if (path === "/" && size && (page === 1 || size !== maxPageSize)) values.set("size", String(size));
  return path + (values.size ? "?" + values : "");
}
