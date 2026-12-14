import "server-only";

import { stat } from "node:fs/promises";
import path from "node:path";

import { normalizeCoverUrl } from "@/lib/link-editor";

import { matchDirectory } from "@/lib/directory-filter";

import { getPreferredFaviconSourceMap } from "@/lib/favicon-preferences";
import { prisma } from "@/lib/prisma";
import { getStorageMode } from "@/lib/env";
import { getStore } from "@/lib/repository";
import { findMatchingSearchDocumentIds } from "@/lib/search-index";
import type {
  LinkMetadataRecord,
  PublicDirectoryLink,
  SearchDirectoryParams,
  SearchDirectoryResult,
  SearchFeaturedFilter,
  SearchSort,
  SearchStatusFilter
} from "@/lib/types";
import { decodeRouteParam, getDomain } from "@/lib/utils";

function normalizeMetadataFetchStatus(value: string | null | undefined): LinkMetadataRecord["fetchStatus"] {
  if (value === "queued" || value === "ok" || value === "error") {
    return value;
  }

  return "idle";
}

function normalizeSearchSort(value: string | undefined): SearchSort {
  if (value === "title" || value === "recent" || value === "featured") {
    return value;
  }

  return "relevance";
}

function normalizeFeaturedFilter(value: string | undefined): SearchFeaturedFilter {
  if (value === "true" || value === "false") {
    return value;
  }

  return "all";
}

function normalizeStatusFilter(value: string | undefined): SearchStatusFilter {
  if (value === "healthy" || value === "warning" || value === "broken" || value === "unknown") {
    return value;
  }

  return "all";
}

export function normalizeSearchParams(input?: Partial<SearchDirectoryParams>): SearchDirectoryParams {
  return {
    q: input?.q?.trim() ?? "",
    category: input?.category?.trim() ? decodeRouteParam(input.category.trim()) : "",
    tag: input?.tag?.trim() ? decodeRouteParam(input.tag.trim()) : "",
    collection: input?.collection?.trim() ? decodeRouteParam(input.collection.trim()) : "",
    featured: normalizeFeaturedFilter(input?.featured),
    status: normalizeStatusFilter(input?.status),
    sort: normalizeSearchSort(input?.sort)
  };
}

export function searchParamsFromRecord(input: Record<string, string | string[] | undefined>) {
  const readValue = (key: keyof SearchDirectoryParams) => {
    const raw = input[key];
    return Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");
  };

  return normalizeSearchParams({
    q: readValue("q"),
    category: readValue("category"),
    tag: readValue("tag"),
    collection: readValue("collection"),
    featured: readValue("featured") as SearchFeaturedFilter,
    status: readValue("status") as SearchStatusFilter,
    sort: readValue("sort") as SearchSort
  });
}

export async function getPublicDirectoryCatalog(): Promise<PublicDirectoryLink[]> {
  if (getStorageMode() === "database") {
    const links = await prisma.link.findMany({
      include: {
        category: true,
        metadata: true,
        tags: {
          include: {
            tag: true
          }
        },
        collections: {
          include: {
            collection: true
          }
        }
      },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }]
    });
    const preferredSourceMap = await getPreferredFaviconSourceMap(links.map((link) => link.id));

    return links.map((link) => {
      const metadata: LinkMetadataRecord | null =
        link.metadata == null
          ? null
          : {
              linkId: link.metadata.linkId,
              resolvedTitle: link.metadata.resolvedTitle,
              resolvedDescription: link.metadata.resolvedDescription,
              siteName: link.metadata.siteName,
              canonicalUrl: link.metadata.canonicalUrl,
              faviconUrl: link.metadata.faviconUrl,
              ogImageUrl: link.metadata.ogImageUrl,
              lastFetchedAt: link.metadata.lastFetchedAt?.toISOString() ?? null,
              fetchStatus: normalizeMetadataFetchStatus(link.metadata.fetchStatus),
              lastError: link.metadata.lastError
            };

      return {
        id: link.id,
        title: link.title,
        titleEn: link.titleEn,
        descriptionEn: link.descriptionEn,
        coverUrl: normalizeCoverUrl(link.coverUrl ?? ""),
        illustration: link.illustration,
        url: link.url,
        description: link.description,
        icon: link.icon,
        iconMode: link.iconMode === "custom" || link.iconMode === "builtin" ? link.iconMode : "auto",
        iconUrl: link.iconUrl,
        faviconUrl: link.faviconUrl,
        displayChipPrimary: link.displayChipPrimary,
        displayChipSecondary: link.displayChipSecondary,
        normalizedDomain: link.normalizedDomain || getDomain(link.url),
        status: link.status === "healthy" || link.status === "warning" || link.status === "broken" ? link.status : "unknown",
        lastCheckedAt: link.lastCheckedAt?.toISOString() ?? null,
        httpStatus: link.httpStatus,
        faviconStatus: link.faviconStatus === "ok" || link.faviconStatus === "error" ? link.faviconStatus : "idle",
        titleStatus: link.titleStatus === "ok" || link.titleStatus === "error" ? link.titleStatus : "idle",
        categoryId: link.categoryId,
        featured: link.featured,
        sortOrder: link.sortOrder,
        createdAt: link.createdAt.toISOString(),
        updatedAt: link.updatedAt.toISOString(),
        categoryName: link.category.name,
        categorySlug: link.category.slug,
        tags: link.tags
          .map((item) => item.tag)
          .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "en"))
          .map((tag) => ({
            id: tag.id,
            name: tag.name,
            slug: tag.slug
          })),
        collections: link.collections
          .map((item) => item.collection)
          .filter((collection) => collection.published)
          .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name, "en"))
          .map((collection) => ({
            id: collection.id,
            name: collection.name,
            slug: collection.slug
          })),
        metadata,
        displayTitle: link.title || metadata?.resolvedTitle || getDomain(link.url),
        displayDescription: link.description || metadata?.resolvedDescription || "",
        preferredFaviconSource: preferredSourceMap.get(link.id) ?? null
      };
    });
  }

  return (await fileSnapshot()).catalog;
}

async function loadSnapshot() {
  const store = await getStore();
  const metadataMap = new Map(store.linkMetadata.map(record => [record.linkId, record]));
  const preferred = await getPreferredFaviconSourceMap(store.links.map(link => link.id));
  const groups = new Map(store.categories.map(category => [category.id, { ...category, links: [] as typeof store.links }]));
  for (const link of store.links) groups.get(link.categoryId)?.links.push(link);
  const categories = [...groups.values()];
  const catalog: PublicDirectoryLink[] = categories.flatMap(category => category.links.map(link => {
    const metadata = metadataMap.get(link.id) ?? null;
    return {
      ...link,
      categoryName: category.name,
      categorySlug: category.slug,
      tags: [],
      collections: [],
      metadata,
      displayTitle: link.title || metadata?.resolvedTitle || getDomain(link.url),
      displayDescription: link.description || metadata?.resolvedDescription || "",
      preferredFaviconSource: preferred.get(link.id) ?? null
    };
  }));
  return { categories, settings: store.settings, catalog };
}

// File writes are atomic replacements. Key one read-only snapshot by both files,
// so a save in another Next route, process or mounted volume is visible at once.
let last: { version: string; snapshot: ReturnType<typeof loadSnapshot> } | undefined;
export async function fileSnapshot() {
  const versions = await Promise.all(["navigation-store.json", "favicon-preferences.json"].map(async name => {
    const file = path.join(process.cwd(), "data", name);
    try {
      const info = await stat(file, { bigint: true });
      return [file, info.ino, info.mtimeNs, info.ctimeNs, info.size].join(":");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return "";
    }
  }));
  if (!versions[0]) return loadSnapshot();
  const version = versions.join("|");
  if (last?.version === version) return last.snapshot;
  const snapshot = loadSnapshot();
  last = { version, snapshot };
  try {
    return await snapshot;
  } catch (error) {
    if (last?.snapshot === snapshot) last = undefined;
    throw error;
  }
}

export async function searchDirectory(
  input?: Partial<SearchDirectoryParams>,
  snapshot?: PublicDirectoryLink[]
): Promise<SearchDirectoryResult> {
  // Public directory pages, the command palette and saved views share this
  // entry point. Health observations are only available to admin queries.
  const params = normalizeSearchParams({ ...input, status: "all" });
  const catalog = snapshot ?? await getPublicDirectoryCatalog();
  let projectionScopedCatalog = catalog;

  if (getStorageMode() === "database" && params.q) {
    const matchingIds = await findMatchingSearchDocumentIds(params.q);
    const rankedIds = new Map(matchingIds.map((id, index) => [id, index]));

    // The worker rebuilds the index asynchronously. Use its rank, but never suppress a
    // new or updated site before the queued job runs. matchDirectory filters live data.
    projectionScopedCatalog = [...catalog].sort((left, right) => (rankedIds.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (rankedIds.get(right.id) ?? Number.MAX_SAFE_INTEGER));
  }

  return matchDirectory(projectionScopedCatalog, params);
}
