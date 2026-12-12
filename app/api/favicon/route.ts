import { NextResponse } from "next/server";

import { resolveCachedFavicon, warmCachedFavicon } from "@/lib/favicon-cache";
import { getStorageMode } from "@/lib/env";
import { getMetadataMapForLinks, refreshLinkMetadata } from "@/lib/metadata";
import { rememberPreferredFaviconSource } from "@/lib/favicon-preferences";
import { listKnownFaviconSourcesForLink, resolveKnownFaviconSource } from "@/lib/favicon-route";

export const runtime = "nodejs";
const FILE_METADATA_RETRY_WINDOW_MS = 12 * 60 * 60 * 1000;

const FAVICON_RESPONSE_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";

function buildCacheControl(stale: boolean) {
  if (stale) {
    return "public, max-age=3600, stale-while-revalidate=86400";
  }

  return "public, max-age=2592000, stale-while-revalidate=86400";
}

async function shouldRefreshFileModeMetadata(linkId: string) {
  if (getStorageMode() !== "file") {
    return false;
  }

  const metadata = (await getMetadataMapForLinks([linkId])).get(linkId) ?? null;
  const lastFetchedAt = Date.parse(metadata?.lastFetchedAt ?? "");

  return (
    !metadata ||
    metadata.fetchStatus === "idle" ||
    (metadata.fetchStatus === "error" && (!Number.isFinite(lastFetchedAt) || Date.now() - lastFetchedAt > FILE_METADATA_RETRY_WINDOW_MS))
  );
}

async function tryRefreshFileModeMetadata(linkId: string, shouldCheckPrimary: boolean, currentSource: string) {
  if (!shouldCheckPrimary || !(await shouldRefreshFileModeMetadata(linkId))) {
    return null;
  }

  try {
    await refreshLinkMetadata(linkId);
  } catch {
    return null;
  }

  const refreshedSource = await resolveKnownFaviconSource(linkId, 0);
  if (!refreshedSource || refreshedSource === currentSource) {
    return null;
  }

  return {
    source: refreshedSource,
    result: await resolveCachedFavicon(refreshedSource)
  };
}

async function resolveAllowedFaviconSource(linkId: string, candidate: number, requestedSource: string) {
  const knownSources = await listKnownFaviconSourcesForLink(linkId);
  if (!knownSources.length) {
    return { source: null, isPrimaryCandidate: false };
  }

  if (requestedSource) {
    const matchedIndex = knownSources.indexOf(requestedSource);
    if (matchedIndex === -1) {
      return { source: null, isPrimaryCandidate: false };
    }

    return {
      source: requestedSource,
      isPrimaryCandidate: matchedIndex === 0
    };
  }

  if (!Number.isInteger(candidate) || candidate < 0) {
    return { source: null, isPrimaryCandidate: false };
  }

  return {
    source: knownSources[candidate] ?? null,
    isPrimaryCandidate: candidate === 0
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const linkId = searchParams.get("linkId")?.trim() ?? "";
  const sourceParam = searchParams.get("source")?.trim() ?? "";
  const candidateParam = searchParams.get("candidate");
  const candidate = candidateParam !== null ? Number.parseInt(candidateParam, 10) : -1;
  const hasValidCandidate = Number.isInteger(candidate) && candidate >= 0;

  if (!linkId || (!sourceParam && !hasValidCandidate)) {
    return NextResponse.json(
      {
        ok: false,
        message: "Missing favicon selector."
      },
      { status: 400 }
    );
  }

  const { source, isPrimaryCandidate } = await resolveAllowedFaviconSource(linkId, candidate, sourceParam);
  if (!source) {
    return NextResponse.json(
      {
        ok: false,
        message: "Unknown favicon source."
      },
      { status: 404 }
    );
  }

  const result = await resolveCachedFavicon(source);
  const refreshed = result.kind !== "hit" ? await tryRefreshFileModeMetadata(linkId, isPrimaryCandidate, source) : null;
  const finalSource = refreshed?.source ?? source;
  const finalResult = refreshed?.result ?? result;

  if (finalResult.kind !== "hit") {
    return NextResponse.json(
      {
        ok: false,
        message: "Favicon not available."
      },
      {
        status: 404,
        headers: {
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff"
        }
      }
    );
  }

  const payload = new Uint8Array(finalResult.body.byteLength);
  payload.set(finalResult.body);
  void rememberPreferredFaviconSource(linkId, finalSource);

  return new NextResponse(payload, {
    status: 200,
    headers: {
      "Content-Type": finalResult.contentType,
      "Content-Security-Policy": FAVICON_RESPONSE_CSP,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": buildCacheControl(finalResult.stale),
      "X-Favicon-Cache": finalResult.stale ? "stale-hit" : refreshed ? "refreshed-hit" : "hit"
    }
  });
}

export async function POST(request: Request) {
  let body: { linkId?: string; candidate?: number; source?: string } | null = null;

  try {
    body = (await request.json()) as { linkId?: string; candidate?: number; source?: string };
  } catch {
    body = null;
  }

  const linkId = typeof body?.linkId === "string" ? body.linkId.trim() : "";
  const candidate = typeof body?.candidate === "number" ? Math.trunc(body.candidate) : -1;
  const requestedSource = typeof body?.source === "string" ? body.source.trim() : "";

  if (!linkId || (!requestedSource && candidate < 0)) {
    return NextResponse.json(
      {
        ok: false,
        message: "Missing favicon selector."
      },
      { status: 400 }
    );
  }

  const resolved = await resolveAllowedFaviconSource(linkId, candidate, requestedSource);
  let source = resolved.source;

  if (!source) {
    return NextResponse.json(
      {
        ok: false,
        message: "Unknown favicon source."
      },
      { status: 404 }
    );
  }

  if (resolved.isPrimaryCandidate && (await shouldRefreshFileModeMetadata(linkId))) {
    try {
      await refreshLinkMetadata(linkId);
      if (!requestedSource) {
        source = (await resolveKnownFaviconSource(linkId, 0)) ?? source;
      }
    } catch {
      // Ignore warm refresh failures and fall back to the current source.
    }
  }

  const result = await warmCachedFavicon(source);
  if (result.kind === "hit") {
    void rememberPreferredFaviconSource(linkId, source);
  }

  return NextResponse.json(
    {
      ok: result.kind === "hit",
      stale: result.kind === "hit" ? result.stale : false,
      message: result.kind === "hit" ? "Favicon warmed." : "Warm attempt skipped."
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    }
  );
}
