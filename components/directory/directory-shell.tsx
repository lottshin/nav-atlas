import { displayBrand } from "@/lib/site-brand";
import { cookies } from "next/headers";
import { Suspense } from "react";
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

export async function DirectoryShell({ data, title, categoryStart }: {
  data: ShellData;
  title?: string;
  categoryStart?: { page: number; size: number };
}) {
  const { settings, catalog, categories, commandItems, searchResult } = data;
  const brand = displayBrand(settings);
  const initial = searchResult?.params ?? normalizeSearchParams();
  const english = (await cookies()).get("nav-language")?.value === "en";
  return (
    <DirectoryDesk
      key={JSON.stringify([initial, title, categoryStart])}
      categoryStart={categoryStart}
      categories={categories.map(({ id, name, slug }) => ({ id, name, slug }))}
      brand={settings.brandMark}
      siteTitle={brand.title}
      featuredLabel={brand.featured}
      initialEnglish={english}
      defaultTheme={settings.defaultTheme}
      commandItems={commandItems}
      catalog={catalog.map((link) => ({
        ...link,
        metadata: link.metadata && { ...link.metadata, lastError: null }
      }))}
      initial={initial}
      initialIds={initial.q ? searchResult?.results.map(link => link.id) : undefined}
      title={title}
    >
      {!searchResult && <Suspense fallback={null}><Colophon settings={settings} /></Suspense>}
    </DirectoryDesk>
  );
}
