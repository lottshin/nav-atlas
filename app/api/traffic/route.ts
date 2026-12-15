import { parseTraffic } from "@/lib/traffic-events";
import { auth } from "@/auth";
import { recordTraffic } from "@/lib/traffic";
import { clientFamily } from "@/lib/traffic-profile";
import { lookupRegion } from "@/lib/traffic-geo";
import { getStorageMode } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { getPublicDirectoryCatalog } from "@/lib/search";

let windowStart = 0;
let requests = 0;
let catalog: { until: number; ids: Promise<Set<string>> } | undefined;

async function knownSite(id: string) {
  if (getStorageMode() === "file") {
    const rows = await getPublicDirectoryCatalog();
    return rows.some(row => row.id === id);
  }
  if (!catalog || catalog.until < Date.now()) {
    const rows = prisma.link.findMany({ select: { id: true } });
    catalog = { until: Date.now() + 30000, ids: rows.then(list => new Set(list.map(row => row.id))) };
  }
  return (await catalog.ids).has(id);
}

export async function POST(request: Request) {
  const h = request.headers;
  const response = (status: number) => new Response(null, { status });
  // Custom header requires a preflight across origins; no cross-origin grants.
  if (h.get("x-atlas-event") !== "1" || h.get("content-type") !== "application/json" ||
    (h.has("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin")) return response(403);
  if (h.get("dnt") === "1" || h.get("sec-gpc") === "1") return response(204);
  const agent = h.get("user-agent");
  if (!agent || /bot\b|bot[-_/ ]|spider|crawler|headless|lighthouse|pagespeed|preview|slurp|facebookexternalhit|curl\/|wget\/|python-requests|playwright|puppeteer/i.test(agent))
    return response(204);
  const now = Date.now();
  if (now - windowStart > 10000) { windowStart = now; requests = 0; }
  if (++requests > 600) return response(429);
  if (h.has("cookie") && (await auth())?.user) return response(204);
  if (!request.body || Number(h.get("content-length")) > 1024) return response(400);
  let event;
  try {
    const reader = request.body.getReader();
    const bytes = new Uint8Array(1024);
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        return response(400);
      }
      bytes.set(value, size);
      size += value.length;
    }
    event = parseTraffic(JSON.parse(new TextDecoder().decode(bytes.subarray(0, size))));
  }
  catch { return response(400); }
  if (!event) return response(400);
  try {
    if (event.kind === "click" && !await knownSite(event.id)) return response(400);
    const done = event.kind === "view"
      ? recordTraffic({ ...event, profile: {
        ...clientFamily(agent, event.tablet), ...await lookupRegion(h),
        hour: new Date(now + 8 * 3600000).getUTCHours()
      } }, now)
      : recordTraffic(event, now);
    if (!done) return response(429);
    await done;
    return response(204);
  } catch { return response(503); }
}
