import { publicOrigin } from "@/lib/site-meta";
import { readGuides } from "@/lib/guides-public";
import { guidePrint } from "@/lib/guide-print";
import { guideArt } from "@/lib/guide-art";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { guides, sites } = await readGuides();
  const guide = guides.find(g => g.slug === slug);
  if (!guide) return new Response(null, { status: 404 });
  const query = new URL(request.url).searchParams;
  const en = query.get("lang") === "en";
  const portrait = query.get("format") === "poster";
  const origin = publicOrigin() ?? new URL(request.url);
  const url = new URL("/guides/" + slug + "?lang=" + (en ? "en" : "zh"), origin).href;
  const art = guideArt(guide);
  const bytes = await guidePrint({
    cover: art.cover[0], ink: art.ink[0],
    en, portrait, url, title: en && guide.titleEn || guide.title, intro: en && guide.introEn || guide.intro,
    names: guide.items.map(item => {
      const site = sites.get(item.linkId)!;
      return en && site.titleEn || site.title || new URL(site.url).hostname;
    })
  });
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": "image/png", "Cache-Control": "public, max-age=0, must-revalidate",
    "Content-Disposition": (query.has("download") ? "attachment" : "inline") + '; filename="guide-' + slug + (portrait ? "-poster" : "-card") + (en ? "-en" : "-zh") + '.png"'
  } });
}
