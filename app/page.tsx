import { DirectoryShell } from "@/components/directory/directory-shell";
import { getHomePageData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getHomePageData();

  return <DirectoryShell data={data} />;
}
