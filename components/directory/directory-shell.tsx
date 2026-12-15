import { displayBrand } from "@/lib/site-brand";
import { publicEnglish } from "@/lib/site-meta";
import { Suspense } from "react";
import { directorySummary } from "@/lib/directory-server";
import { directoryWindow, maxPageSize } from "@/lib/directory-window";
import type { ListingStart } from "@/lib/category-pages";
import { getPublishedGuides } from "@/lib/guides";
import { normalizeSearchParams } from "@/lib/search";
import { resolveSecondaryEntryQuote } from "@/lib/secondary-entry-note";
import type { CategoryRecord, CommandItemRecord, PublicDirectoryLink, SearchDirectoryResult, SiteSettingsRecord } from "@/lib/types";
import { DirectoryDesk } from "./directory-desk";
import styles from "./desk.module.css";

type ShellData = {
  settings: SiteSettingsRecord;
  categories: CategoryRecord[];
  commandItems: CommandItemRecord[];
  catalog: PublicDirectoryLink[];
  searchResult?: SearchDirectoryResult | null;
};

async function Colophon({ settings }: { settings: SiteSettingsRecord }) {
  const quote = await resolveSecondaryEntryQuote(settings);
  return (
    <footer className={styles.colophon}>
      <span>{quote.text}</span>
      {quote.attribution && <span>—— {quote.attribution}</span>}
    </footer>
  );
}

export async function DirectoryShell({ data, title, start }: {
  data: ShellData;
  title?: string;
  start?: ListingStart;
}) {
  const { settings, catalog, categories, commandItems, searchResult } = data;
  const brand = displayBrand(settings);
  const initial = searchResult?.params ?? normalizeSearchParams();
  const english = await publicEnglish();
  const { all, serials, featured } = directorySummary(catalog);
  const size = start?.size ?? maxPageSize;
  const offset = ((start?.page ?? 1) - 1) * size;
  const seed = directoryWindow(searchResult ?? all, serials, offset, size);
  // Only the home screen and unscoped /search can display the carousel.
  const picks = initial.category || initial.tag || initial.collection || title
    ? [] : directoryWindow(featured, serials, 0, maxPageSize).rows;
  const published = await getPublishedGuides(catalog);
  const categoryLinks = new Set(searchResult?.results.map(site => site.id));
  const related = initial.category ? published.filter(guide => guide.items.some(item => categoryLinks.has(item.linkId)))
    .slice(0, 3).map(({ slug, title, titleEn }) => ({ slug, title, titleEn })) : [];
  const featuredGuides = initial.category || initial.tag || initial.collection || title
    ? [] : published.filter(guide => guide.featured);
  const artById = featuredGuides.length ? new Map(catalog.map(site => [site.id, site])) : null;
  // Only send the visible excerpt and the first illustration, never the draft or the full article.
  const guides = featuredGuides.map(guide => {
    const first = artById?.get(guide.items[0]?.linkId);
    return {
      slug: guide.slug, title: guide.title, titleEn: guide.titleEn, count: guide.items.length,
      intro: Array.from(guide.intro).slice(0, 160).join(""), introEn: Array.from(guide.introEn).slice(0, 240).join(""),
      art: first && { title: first.displayTitle, url: first.url, category: first.categoryName,
        description: first.displayDescription, illustration: first.illustration }
    };
  });
  return (
    <DirectoryDesk
      key={JSON.stringify([initial, title, start])}
      start={start}
      categories={categories.map(({ id, name, slug }) => ({ id, name, slug }))}
      brand={[brand.zh, brand.en].join("/")}
      siteTitle={brand.title}
      featuredLabel={brand.featured}
      initialEnglish={english}
      defaultTheme={settings.defaultTheme}
      commandItems={commandItems}
      initial={initial}
      seed={seed}
      siteCount={all.total}
      picks={picks}
      pickCount={featured.total}
      hasGuides={published.length > 0}
      related={related}
      guides={guides}
      title={title}
    >
      {!searchResult && <Suspense fallback={null}><Colophon settings={settings} /></Suspense>}
    </DirectoryDesk>
  );
}
