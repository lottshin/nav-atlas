import { englishCategory, englishChip, englishDescription, englishTitle } from "@/lib/directory-english";
import type { FacetOption, PublicDirectoryLink, SearchDirectoryParams, SearchDirectoryResult, SearchSort } from "@/lib/types";

export function englishSearchText(link: PublicDirectoryLink) {
  return [
    link.titleEn || englishTitle(link.displayTitle),
    link.descriptionEn || englishDescription(link.displayDescription),
    englishCategory(link.categoryName),
    englishChip(link.displayChipPrimary),
    englishChip(link.displayChipSecondary)
  ]
    .join(" ").toLowerCase();
}

const documents = new WeakMap<PublicDirectoryLink, string>();

function createSearchText(link: PublicDirectoryLink) {
  const existing = documents.get(link);
  if (existing !== undefined) return existing;
  const text = [
    link.title,
    link.displayTitle,
    link.description,
    link.displayDescription,
    link.url,
    link.normalizedDomain,
    link.categoryName,
    link.displayChipPrimary,
    link.displayChipSecondary,
    englishSearchText(link),
    ...link.tags.map((tag) => tag.name),
    ...link.collections.map((collection) => collection.name),
    link.metadata?.resolvedTitle ?? "",
    link.metadata?.resolvedDescription ?? "",
    link.metadata?.siteName ?? ""
  ]
    .join(" ")
    .normalize("NFKC").toLowerCase();
  documents.set(link, text);
  return text;
}

function termsFor(value: string) {
  const keyword = value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  return { keyword, terms: [...new Set(keyword.split(" "))] };
}

function computeRelevance(link: PublicDirectoryLink, { keyword, terms }: ReturnType<typeof termsFor>) {
  if (!keyword) {
    return 0;
  }

  const searchText = createSearchText(link);
  // Allow words from different fields, but prefer the intact phrase.
  const exact = searchText.includes(keyword);
  if (!exact && (terms.length < 2 || !terms.every(term => searchText.includes(term)))) return -1;

  let score = exact ? 16 : 0;
  const name = link.displayTitle.normalize("NFKC").toLowerCase();
  if (name === keyword || link.titleEn?.toLowerCase() === keyword || link.normalizedDomain === keyword) score += 24;
  if (link.displayChipPrimary?.includes(keyword) || link.displayChipSecondary?.includes(keyword)) score += 3;

  if (link.title.toLowerCase().includes(keyword) || link.titleEn?.toLowerCase().includes(keyword)) score += 4;
  if (link.displayTitle.toLowerCase().includes(keyword)) score += 3;
  if (link.description.toLowerCase().includes(keyword) || link.descriptionEn?.toLowerCase().includes(keyword)) score += 2;
  if (link.tags.some((tag) => tag.name.toLowerCase().includes(keyword))) score += 2;
  if (link.collections.some((collection) => collection.name.toLowerCase().includes(keyword))) score += 2;
  if (link.normalizedDomain.includes(keyword)) score += 1;

  return score;
}

export function hasPublicMatch(links: PublicDirectoryLink[], term: string) {
  const keyword = termsFor(term);
  return links.some(link => computeRelevance(link, keyword) >= 0);
}

const segmenter = new Intl.Segmenter("zh", { granularity: "word" });

// Suggest a narrower search only when the current filters really return a hit.
// Names come from this catalog, never the private analytics report.
function alternatives(catalog: PublicDirectoryLink[], params: SearchDirectoryParams) {
  const scope = filterPublicLinks(catalog, { ...params, q: "" }, new Map());
  const q = params.q.trim().toLowerCase();
  const options = new Set<string>();
  for (const { segment, isWordLike } of segmenter.segment(q.slice(0, 80))) {
    if (isWordLike && segment.length >= 2 && segment !== q && !/^(the|and|免费|在线|网站|工具)$/.test(segment)) options.add(segment);
    if (options.size >= 6) break;
  }
  const matches = [...options].filter(s => hasPublicMatch(scope, s));
  const compact = (value: string) => value.toLowerCase().replace(/[\s._-]/g, "");
  const needle = compact(q);
  if (needle.length >= 3 && needle.length <= 36) {
    for (const site of scope) {
      for (const title of [site.displayTitle, site.titleEn]) {
        if (!title || title.length > 48) continue;
        const name = compact(title);
        if (name.includes(needle) || (needle.length > 4 && name.startsWith(needle.slice(0,-1)))) matches.push(title);
      }
      if (matches.length >= 3) break;
    }
  }
  return [...new Set(matches)].slice(0, 3);
}

function toFacetOptions(items: Array<{ value: string; label: string }>) {
  const counts = new Map<string, FacetOption>();

  for (const item of items) {
    if (!item.value) {
      continue;
    }

    const existing = counts.get(item.value);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(item.value, {
        value: item.value,
        label: item.label,
        count: 1
      });
    }
  }

  return [...counts.values()].sort((left, right) => right.count - left.count || left.label.localeCompare(right.label, "en"));
}

function sortPublicLinks(links: PublicDirectoryLink[], sort: SearchSort, scores: Map<string, number>) {
  return [...links].sort((left, right) => {
    if (sort === "title") {
      return left.displayTitle.localeCompare(right.displayTitle, "en");
    }

    if (sort === "recent") {
      return Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
    }

    if (sort === "featured") {
      return Number(right.featured) - Number(left.featured) || left.sortOrder - right.sortOrder;
    }

    if (!scores.size) return left.sortOrder - right.sortOrder || left.title.localeCompare(right.title, "en");
    const relevanceDelta = (scores.get(right.id) ?? 0) - (scores.get(left.id) ?? 0);
    if (relevanceDelta !== 0) {
      return relevanceDelta;
    }

    return Number(right.featured) - Number(left.featured) || left.sortOrder - right.sortOrder;
  });
}

function filterPublicLinks(links: PublicDirectoryLink[], params: SearchDirectoryParams, scores: Map<string, number>) {
  const query = termsFor(params.q);

  return links.filter((link) => {
    if (params.category && link.categorySlug !== params.category && link.categoryId !== params.category) {
      return false;
    }

    if (params.tag && !link.tags.some((tag) => tag.slug === params.tag || tag.id === params.tag)) {
      return false;
    }

    if (params.collection && !link.collections.some((collection) => collection.slug === params.collection || collection.id === params.collection)) {
      return false;
    }

    if (params.featured === "true" && !link.featured) {
      return false;
    }

    if (params.featured === "false" && link.featured) {
      return false;
    }

    if (params.status !== "all" && link.status !== params.status) {
      return false;
    }

    if (query.keyword) {
      const relevance = computeRelevance(link, query);
      if (relevance < 0) return false;
      scores.set(link.id, relevance);
    }
    return true;
  });
}

export function matchDirectory(catalog: PublicDirectoryLink[], params: SearchDirectoryParams): SearchDirectoryResult {
  const scores = new Map<string, number>();
  const filteredLinks = filterPublicLinks(catalog, params, scores);
  const results = sortPublicLinks(filteredLinks, params.sort, scores);

  return {
    params,
    total: results.length,
    results,
    ...(!results.length && params.q && { suggestions: alternatives(catalog, params) }),
    facets: {
      categories: toFacetOptions(results.map((link) => ({ value: link.categorySlug, label: link.categoryName }))),
      tags: toFacetOptions(results.flatMap((link) => link.tags.map((tag) => ({ value: tag.slug, label: tag.name })))),
      collections: toFacetOptions(results.flatMap((link) => link.collections.map((collection) => ({ value: collection.slug, label: collection.name })))),
      statuses: toFacetOptions(results.map((link) => ({ value: link.status, label: link.status })))
    }
  };
}
