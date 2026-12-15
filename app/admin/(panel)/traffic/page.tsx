import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { trafficReport } from "@/lib/traffic";
import { geoStatus } from "@/lib/traffic-geo";
import { getPublicDirectoryCatalog } from "@/lib/search";
import { hasPublicMatch } from "@/lib/directory-filter";
import { TrafficWorkspace } from "@/components/admin/traffic-workspace";

export default async function TrafficPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await auth())?.user) redirect("/admin/login");
  const { days: period, view } = await searchParams;
  const days = period === "90" ? 90 : period === "30" ? 30 : 7;
  const [locale, report, links] = await Promise.all([getAdminLocale(), trafficReport(days), getPublicDirectoryCatalog()]);
  const sites = new Map(links.map(link => [link.id, link]));
  const popular = report.popular.map(row => {
    const link = sites.get(row.id);
    return { ...row, title: link ? (locale === "en" && link.titleEn) || link.title || link.normalizedDomain : null };
  });
  const gaps = report.gaps.map(row => ({ ...row, found: hasPublicMatch(links, row.term) }))
    .sort((a, b) => Number(a.found) - Number(b.found));
  const section = view === "audience" || view === "engagement" ? view : "overview";
  return <TrafficWorkspace key={section} locale={locale} report={{ ...report, popular, gaps }}
    section={section} geo={section === "audience" ? await geoStatus() : undefined} />;
}
