import type { MetadataRoute } from "next";
import { brandIcons, directoryDescription, publicTitle, siteNameFor } from "@/lib/site-brand";
import { publicEnglish, readSettings } from "@/lib/site-meta";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [english, settings] = await Promise.all([publicEnglish(), readSettings()]);
  return {
    name: siteNameFor(settings.siteName, english),
    short_name: publicTitle(english),
    lang: english ? "en" : "zh-CN",
    description: directoryDescription(settings.heroSubtitle, english, settings.siteName),
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f2f3f4",
    theme_color: "#121315",
    icons: [
      { src: brandIcons.svg, sizes: "any", type: "image/svg+xml" },
      { src: brandIcons.png, sizes: "96x96", type: "image/png" },
      { src: brandIcons.ico, sizes: "16x16 24x24 32x32 48x48 64x64 96x96 128x128 256x256", type: "image/x-icon" },
      { src: brandIcons.apple, sizes: "180x180", type: "image/png" }
    ]
  };
}
