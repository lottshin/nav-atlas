import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { getSettings } from "./repository";
import { directoryDescription, publicTitle, siteNameFor } from "./site-brand";
import { DEFAULT_SETTINGS } from "./utils";

export const readSettings = cache(() => getSettings().catch(() => DEFAULT_SETTINGS));

export const publicEnglish = cache(async () => (await cookies()).get("nav-language")?.value === "en");

export function publicOrigin(): URL | undefined {
  for (const value of [process.env.NAV_PUBLIC_URL, process.env.NEXTAUTH_URL]) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return new URL(url.origin);
    } catch { continue; }
  }
  return undefined;
}

export function absolute(path: string) {
  const base = publicOrigin();
  return base ? new URL(path, base).href : undefined;
}

export async function siteMeta(path: string, name?: string, summary?: string, index = true): Promise<Metadata> {
  const settings = await readSettings();
  const english = await publicEnglish();
  const siteName = siteNameFor(settings.siteName, english);
  const title = publicTitle(english);
  const shareTitle = name ? name + " · " + title : title;
  const description = summary?.trim() || directoryDescription(settings.heroSubtitle, english);
  const canonical = absolute(path);
  const image = absolute("/opengraph-image.png?v=pilot1");
  return {
    title,
    description,
    ...(index && canonical ? { alternates: { canonical } } : {}),
    robots: { index, follow: true },
    openGraph: {
      type: "website", siteName, title: shareTitle, description, locale: english ? "en_US" : "zh_CN",
      ...(canonical ? { url: canonical } : {}),
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: siteName }] } : {})
    },
    twitter: { card: "summary_large_image", title: shareTitle, description, ...(image ? { images: [image] } : {}) }
  };
}

export function structuredData(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
