import type { PublicDirectoryLink, SearchDirectoryParams, SearchDirectoryResult, SearchFacetCounts } from "./types";

// Keep storage metadata, link checks, and indexing fields on the server.
export type SiteCard = Pick<PublicDirectoryLink,
  "id" | "displayTitle" | "displayDescription" | "url" | "normalizedDomain" | "icon" | "iconUrl" |
  "faviconUrl" | "preferredFaviconSource" | "displayChipPrimary" | "displayChipSecondary" |
  "categoryName" | "titleEn" | "descriptionEn" | "coverUrl" | "illustration" | "featured"
> & {
  serial: number;
  artSource?: { title: string; category: string; description: string };
};

export function artworkFor(site: SiteCard) {
  return {
    ...site.artSource ?? { title: site.displayTitle, category: site.categoryName, description: site.displayDescription },
    url: site.url,
    illustration: site.illustration
  };
}

export type DirectoryWindow = {
  suggestions?: string[];
  offset: number;
  total: number;
  rows: SiteCard[];
  facets: Pick<SearchFacetCounts, "tags" | "collections">;
};

export const maxPageSize = 9;

export function pageQuery(params: SearchDirectoryParams, offset: number, size: number) {
  const query = new URLSearchParams({ ...params, offset: String(offset), size: String(size) });
  query.delete("status");
  return query.toString();
}

export function directoryWindow(
  result: SearchDirectoryResult,
  serials: ReadonlyMap<string, number>,
  start: number,
  requested: number
): DirectoryWindow {
  const size = Math.min(maxPageSize, Math.max(1, requested));
  const offset = Math.min(Math.max(0, start), Math.max(0, Math.floor((result.total - 1) / size) * size));
  const { tags, collections } = result.facets;
  return {
    offset,
    ...(result.suggestions?.length && { suggestions: result.suggestions }),
    total: result.total,
    rows: result.results.slice(offset, offset + size).map(site => ({
      id: site.id,
      serial: serials.get(site.id) ?? 1,
      displayTitle: site.displayTitle,
      displayDescription: site.displayDescription,
      titleEn: site.titleEn,
      descriptionEn: site.descriptionEn,
      coverUrl: site.coverUrl,
      illustration: site.illustration,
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
      collections: collections.slice(0, 20)
    }
  };
}
