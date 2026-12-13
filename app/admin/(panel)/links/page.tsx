import { LinkManagementWorkspace } from "@/components/admin/link-management-workspace";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminLinksPageData } from "@/lib/queries";

type AdminLinksPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const pageSize = 25;

export default async function AdminLinksPage({ searchParams }: AdminLinksPageProps) {
  const query = await searchParams ?? {};
  const locale = await getAdminLocale();
  const { advancedEnabled, categories, collections, filters, links, tags, totalLinkCount } = await getAdminLinksPageData(query);
  const requested = typeof query.page === "string" ? Number(query.page) : 1;
  const pages = Math.max(1, Math.ceil(links.length / pageSize));
  const page = Number.isSafeInteger(requested) ? Math.max(1, Math.min(requested, pages)) : 1;
  const offset = (page - 1) * pageSize;
  const editId = Array.isArray(query.edit) ? query.edit[0] : query.edit;
  // An overview shortcut can point outside both the current page and the current filter.
  let editing;
  if (editId) {
    for (const category of categories) {
      editing = category.links.find(link => link.id === editId);
      if (editing) break;
    }
  }

  return (
    <LinkManagementWorkspace
      advancedEnabled={advancedEnabled}
      categories={categories.map(({ id, name }) => ({ id, name }))}
      tags={tags.map(({ id, name }) => ({ id, name }))}
      collections={collections.map(({ id, name }) => ({ id, name }))}
      links={links.slice(offset, offset + pageSize).map(({ metadata, ...site }) => ({
        ...site, metadataTitle: null, metadataDescription: null, metadata: metadata && {
          faviconUrl: metadata.faviconUrl, fetchStatus: metadata.fetchStatus, lastFetchedAt: metadata.lastFetchedAt
        }
      }))}
      editing={editing}
      locale={locale}
      totalLinkCount={totalLinkCount}
      resultCount={links.length}
      page={page}
      pages={pages}
      filters={filters}
    />
  );
}
