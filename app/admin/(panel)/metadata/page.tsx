import { MetadataManagementWorkspace } from "@/components/admin/metadata-management-workspace";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminMetadataPageData } from "@/lib/queries";

type Params = Record<string, string | string[] | undefined>;

export default async function AdminMetadataPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const [locale, { advancedEnabled, filters, rows, summary }] = await Promise.all([
    getAdminLocale(), getAdminMetadataPageData(params)
  ]);
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const requested = Number(params.page);
  const page = Number.isSafeInteger(requested) ? Math.min(pages, Math.max(1, requested)) : 1;
  return <MetadataManagementWorkspace locale={locale} advancedEnabled={advancedEnabled} summary={summary}
    filters={filters} page={page} pages={pages} total={rows.length} rows={rows.slice((page - 1) * 10, page * 10)} />;
}
