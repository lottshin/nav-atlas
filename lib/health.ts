import "server-only";

import { failureKind, pageReceived } from "./link-evidence";
import { extractBestIconHref } from "./metadata";
import { fetchSafeRemote, readResponseTextWithLimit } from "@/lib/ssrf-guard";
import type { LinkCheckState, LinkRecord, LinkStatus } from "@/lib/types";
import { getFaviconFallback, nowIso } from "@/lib/utils";

export type HealthCheckResult = {
  checkedAt: string;
  httpStatus: number | null;
  faviconStatus: LinkCheckState;
  titleStatus: LinkCheckState;
  status: LinkStatus;
  note: string | null;
  faviconUrl: string | null;
};

export const HEALTH_CHECK_CONCURRENCY = 4;
export const HEALTH_CHECK_REQUEST_LIMIT = 8;
export const HEALTH_STALE_DAYS = 7;
export const HEALTH_STALE_WINDOW_MS = HEALTH_STALE_DAYS * 24 * 60 * 60 * 1000;

const REQUEST_TIMEOUT_MS = 8000;
const HEALTH_MAX_HTML_BYTES = 2 * 1024 * 1024;

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractTitle(html: string) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtmlEntities(match[1]).replace(/\s+/g, " ").trim() : "";
}

function resolveLinkStatus(httpStatus: number | null, faviconStatus: LinkCheckState, titleStatus: LinkCheckState): LinkStatus {
  // Access restrictions, rate limiting and temporary outages are not dead links.
  if (httpStatus === 404 || httpStatus === 410) return "broken";
  if (!pageReceived(httpStatus)) return "warning";

  if (faviconStatus === "error" || titleStatus === "error") {
    return "warning";
  }

  return "healthy";
}

async function fetchWithTimeout(url: string, signal: AbortSignal, init?: RequestInit) {
  return fetchSafeRemote(url, {
    ...init,
    signal,
    // Same bounded resolver and public-IP pinning as website intake.
    intake: true,
    cache: "no-store",
    headers: {
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      ...init?.headers
    }
  });
}

async function checkMainPage(url: string, signal: AbortSignal) {
  const { response, finalUrl } = await fetchWithTimeout(url, signal);
  const contentType = response.headers.get("content-type") ?? "";

  if (!pageReceived(response.status)) {
    await response.body?.cancel().catch(() => undefined);
    return {
      httpStatus: response.status,
      titleStatus: "idle" as const,
      note: `Main request returned HTTP ${response.status}`
    };
  }

  if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    await response.body?.cancel().catch(() => undefined);
    return {
      httpStatus: response.status,
      titleStatus: "idle" as const,
      note: null
    };
  }

  const html = await readResponseTextWithLimit(response, HEALTH_MAX_HTML_BYTES).catch(() => null);
  if (html === null) return { httpStatus: response.status, titleStatus: "error" as const, note: "Title unavailable" };
  const title = extractTitle(html);

  return {
    httpStatus: response.status,
    icon: extractBestIconHref(html, finalUrl),
    titleStatus: title ? ("ok" as const) : ("error" as const),
    note: title ? null : "Title tag missing from response"
  };
}

async function checkFavicon(url: string, preferredFaviconUrl: string | null, signal: AbortSignal) {
  const faviconUrl = preferredFaviconUrl || getFaviconFallback(url);
  if (!faviconUrl) {
    return {
      faviconUrl: null,
      faviconStatus: "error" as const,
      note: "Unable to derive favicon URL"
    };
  }

  try {
    const { response } = await fetchWithTimeout(faviconUrl, signal, {
      method: "HEAD",
      headers: {
        Accept: "image/*,*/*;q=0.8"
      }
    });
    await response.body?.cancel().catch(() => undefined);

    if (response.ok && response.headers.get("content-type")?.startsWith("image/")) {
      return {
        faviconUrl,
        faviconStatus: "ok" as const,
        note: null
      };
    }
  } catch {
    // Fall through to a GET retry.
  }

  try {
    const { response } = await fetchWithTimeout(faviconUrl, signal, {
      method: "GET",
      headers: {
        Accept: "image/*,*/*;q=0.8"
      }
    });
    await response.body?.cancel().catch(() => undefined);

    const valid = pageReceived(response.status) && /^(image\/|application\/octet-stream)/i.test(response.headers.get("content-type") ?? "");
    return {
      faviconUrl,
      faviconStatus: valid ? ("ok" as const) : ("error" as const),
      note: valid ? null : `Favicon unavailable (HTTP ${response.status})`
    };
  } catch (error) {
    return {
      faviconUrl,
      faviconStatus: "error" as const,
      note: "favicon:" + failureKind(error)
    };
  }
}

export async function runLinkHealthCheck(link: Pick<LinkRecord, "url" | "faviconUrl">): Promise<HealthCheckResult> {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  try {
    const mainResult = await checkMainPage(link.url, signal);
    const faviconResult = pageReceived(mainResult.httpStatus)
      ? await checkFavicon(link.url, mainResult.icon || link.faviconUrl, signal)
      : { faviconStatus: "idle" as const, faviconUrl: null, note: null };
    const notes = [mainResult.note, faviconResult.note].filter(Boolean);

    return {
      checkedAt: nowIso(),
      httpStatus: mainResult.httpStatus,
      faviconStatus: faviconResult.faviconStatus,
      titleStatus: mainResult.titleStatus,
      status: resolveLinkStatus(mainResult.httpStatus, faviconResult.faviconStatus, mainResult.titleStatus),
      note: notes.length ? notes.join(" | ") : null,
      faviconUrl: faviconResult.faviconStatus === "ok" ? faviconResult.faviconUrl : link.faviconUrl
    };
  } catch (error) {
    return {
      checkedAt: nowIso(),
      httpStatus: null,
      faviconStatus: "idle",
      titleStatus: "idle",
      status: "warning",
      note: "network:" + failureKind(error),
      faviconUrl: link.faviconUrl ?? getFaviconFallback(link.url)
    };
  }
}
