import type { MetadataRoute } from "next";
import { publicPaths } from "@/lib/site-catalog";
import { publicOrigin } from "@/lib/site-meta";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicOrigin();
  if (!base) return [];
  return (await publicPaths()).map(path => ({ url: new URL(path, base).href }));
}
