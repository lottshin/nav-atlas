import { after, NextResponse } from "next/server";
import { findLocalIcon, prepareFavicon } from "@/lib/favicon-delivery";
import { listKnownFaviconSourcesForLink } from "@/lib/favicon-route";
import { isRemoteFaviconSource } from "@/lib/favicon-sources";

export const runtime = "nodejs";

const FAVICON_RESPONSE_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";
const noStore = { "Cache-Control": "no-store" };

function missing(status: number) {
  return NextResponse.json({ ok: false, message: "Favicon not available." }, { status, headers: noStore });
}

// Old clients supply a source or candidate index. Never fetch a URL supplied
// by the request itself: only a current, known link can select a source.
async function select(linkId: string, source: string, index: number, auto: boolean) {
  if (!linkId || linkId.length > 255 || (!auto && !source && !(index >= 0))) return null;
  const sources = await listKnownFaviconSourcesForLink(linkId);
  if (auto && !source && index < 0) return sources.filter(isRemoteFaviconSource);
  const selected = sources[source ? sources.indexOf(source) : index];
  return selected && isRemoteFaviconSource(selected) ? [selected] : [];
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const linkId = params.get("linkId")?.trim() ?? "";
  const candidate = params.get("candidate");
  const index = candidate === null ? -1 : /^\d+$/.test(candidate) ? Number(candidate) : NaN;
  const sources = await select(linkId, params.get("source")?.trim() ?? "", index, params.get("auto") === "1");
  if (!sources?.length) return missing(sources ? 404 : 400);

  let found = await findLocalIcon(sources);
  const local = !!found;
  if (found) {
    if (found.icon.stale || found.source !== sources[0]) {
      after(() => prepareFavicon(linkId, sources));
    }
  } else {
    // A quick first fetch can still serve this request. A slow origin cannot
    // block the browser for the icon and page-metadata timeouts combined.
    const work = prepareFavicon(linkId, sources);
    after(work);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      found = await Promise.race([work, new Promise<null>(resolve => {
        timer = setTimeout(() => resolve(null), 250);
      })]);
    } finally {
      clearTimeout(timer);
    }
    if (!found) return new NextResponse(null, { status: 204, headers: noStore });
  }

  const { icon, source } = found;
  const refreshSoon = icon.stale || source !== sources[0];
  return new NextResponse(new Uint8Array(icon.body), {
    headers: {
      "Content-Type": icon.contentType,
      "Content-Security-Policy": FAVICON_RESPONSE_CSP,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": refreshSoon ? "public, max-age=300" : "public, max-age=86400, stale-while-revalidate=86400",
      "X-Favicon-Cache": icon.stale ? "stale-hit" : local ? "hit" : "filled"
    }
  });
}

// Compatibility for clients that still post a warm request after direct load.
// Public requests respect the same cooldown and concurrency limit as GET.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = typeof body?.linkId === "string" ? body.linkId.trim() : "";
  const source = typeof body?.source === "string" ? body.source.trim() : "";
  const index = Number.isSafeInteger(body?.candidate) ? body.candidate : -1;
  const sources = await select(id, source, index, false);
  if (!sources?.length) return missing(sources ? 404 : 400);
  after(() => prepareFavicon(id, sources));
  return NextResponse.json({ ok: true }, { status: 202, headers: noStore });
}
