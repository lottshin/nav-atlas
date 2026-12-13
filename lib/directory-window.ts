import type { PublicDirectoryLink, SearchDirectoryParams, SearchDirectoryResult, SearchFacetCounts } from "./types";

// Keep storage metadata, link checks, and indexing fields on the server.
export type SiteCard = Pick<PublicDirectoryLink,
  "id" | "displayTitle" | "displayDescription" | "url" | "normalizedDomain" | "icon" | "iconUrl" |
  "faviconUrl" | "preferredFaviconSource" | "displayChipPrimary" | "displayChipSecondary" |
  "categoryName" | "titleEn" | "descriptionEn" | "coverUrl" | "featured"
> & { serial: number };

export type DirectoryWindow = {
  offset: number;
  total: number;
  rows: SiteCard[];
  facets: Omit<SearchFacetCounts, "categories">;
};

export const maxPageSize = 9;

export function pageQuery(params: SearchDirectoryParams, offset: number, size: number) {
  return new URLSearchParams({ ...params, offset: String(offset), size: String(size) }).toString();
}

export function directoryWindow(
  result: SearchDirectoryResult,
  serials: ReadonlyMap<string, number>,
  start: number,
  requested: number
): DirectoryWindow {
  const size = Math.min(maxPageSize, Math.max(1, requested));
  const offset = Math.min(Math.max(0, start), Math.max(0, Math.floor((result.total - 1) / size) * size));
  const { tags, collections, statuses } = result.facets;
  return {
    offset,
    total: result.total,
    rows: result.results.slice(offset, offset + size).map(site => ({
      id: site.id,
      serial: serials.get(site.id) ?? 1,
      displayTitle: site.displayTitle,
      displayDescription: site.displayDescription,
      titleEn: site.titleEn,
      descriptionEn: site.descriptionEn,
      coverUrl: site.coverUrl,
      categoryName: site.categoryName,
      url: site.url,
      normalizedDomain: site.normalizedDomain,
      icon: site.icon,
      iconUrl: site.iconUrl,
      faviconUrl: site.metadata?.faviconUrl ?? site.faviconUrl,
      preferredFaviconSource: site.preferredFaviconSource,
      displayChipPrimary: site.displayChipPrimary,
      displayChipSecondary: site.displayChipSecondary,
      featured: site.featured
    })),
    facets: {
      tags: tags.slice(0, 20),
      collections: collections.slice(0, 20),
      statuses
    }
  };
}
