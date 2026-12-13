import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getPublishedGuides, pickGuideSite } from "./guides";
import { getLinkRecords } from "./repository";
import { toSafeHttpUrl } from "./url-safety";

export const readGuides = cache(async () => {
  const en = (await cookies()).get("nav-language")?.value === "en";
  const sites = (await getLinkRecords()).filter(site => toSafeHttpUrl(site.url)).map(pickGuideSite);
  const guides = await getPublishedGuides(sites);
  return { guides, sites: new Map(sites.map(site => [site.id, site])), en };
});
