import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { getSettings } from "./repository";
import { displayBrand, homeTitle } from "./site-brand";
import { DEFAULT_SETTINGS } from "./utils";

export const readSettings = cache(() => getSettings().catch(() => DEFAULT_SETTINGS));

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
  const brand = displayBrand(settings);
  const title = name ? homeTitle(brand.title, brand.zh, name) : homeTitle(settings.siteName, brand.title, brand.zh);
  const description = summary?.trim() || settings.heroSubtitle?.trim() || DEFAULT_SETTINGS.heroSubtitle;
  const canonical = absolute(path);
  const image = absolute("/opengraph-image.png");
  return {
    title,
    description,
    ...(index && canonical ? { alternates: { canonical } } : {}),
    robots: { index, follow: true },
    openGraph: {
      type: "website", siteName: settings.siteName, title, description, locale: "zh_CN",
      ...(canonical ? { url: canonical } : {}),
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: brand.title }] } : {})
    },
    twitter: { card: "summary_large_image", title, description, ...(image ? { images: [image] } : {}) }
  };
}

export function structuredData(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
