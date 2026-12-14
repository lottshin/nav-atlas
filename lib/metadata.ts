import "server-only";

import { isIP } from "node:net";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { getStorageMode } from "@/lib/env";
import { getLinkMetadataRecords, getLinkRecords, upsertLocalLinkMetadataRecord } from "@/lib/repository";
import type { LinkMetadataRecord, MetadataFetchStatus } from "@/lib/types";
import { getFaviconFallback } from "@/lib/utils";
import { requireAdvancedDirectory } from "@/lib/feature-guard";
import { fetchSafeRemote, isPrivateOrReservedIp, readResponseTextWithLimit } from "@/lib/ssrf-guard";
import { enqueueJob, enqueueSearchReindex } from "@/lib/tasks";

type MetadataPayload = {
  title: string | null;
  description: string | null;
  siteName: string | null;
  canonicalUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
};

const METADATA_REQUEST_TIMEOUT_MS = 12_000;
const METADATA_MAX_HTML_BYTES = 2 * 1024 * 1024;
const BROWSERISH_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36";

function buildMetadataRequestHeaders() {
  return {
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Upgrade-Insecure-Requests": "1",
    "User-Agent": BROWSERISH_USER_AGENT
  };
}

function createAbortSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
    }
  };
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractTagAttributes(tag: string) {
  const attributes = new Map<string, string>();
  const attributePattern = /([^\s"'=<>`/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;

  while ((match = attributePattern.exec(tag))) {
    const [, rawName, doubleQuoted, singleQuoted, bareValue] = match;
    const value = doubleQuoted ?? singleQuoted ?? bareValue ?? "";
    attributes.set(rawName.toLowerCase(), decodeHtmlEntities(value).trim());
  }

  return attributes;
}

function extractMetaContentByNameOrProperty(html: string, key: string) {
  const metaTagPattern = /<meta\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  const target = key.toLowerCase();

  while ((match = metaTagPattern.exec(html))) {
    const attributes = extractTagAttributes(match[0]);
    const candidate = (attributes.get("property") || attributes.get("name") || "").toLowerCase();
    if (candidate !== target) {
      continue;
    }

    const content = attributes.get("content");
    if (content) {
      return content;
    }
  }

  return null;
}

function extractLinkHrefByRelToken(html: string, token: string) {
  const linkTagPattern = /<link\b[^>]*>/gi;
  const target = token.toLowerCase();
  let match: RegExpExecArray | null;

  while ((match = linkTagPattern.exec(html))) {
    const attributes = extractTagAttributes(match[0]);
    const rel = (attributes.get("rel") || "").toLowerCase();
    if (!rel || !rel.split(/\s+/).includes(target)) {
      continue;
    }

    const href = attributes.get("href");
    if (href) {
      return href;
    }
  }

  return null;
}

// Avoid a DNS lookup for each HTML candidate. The guarded fetch still verifies
// the selected host's addresses and every redirect when downloading the image.
function resolveIconUrl(value: string | null, baseUrl: string) {
  if (!value || value.length > 4096 || /[\\\s]|^#|^https?:(?!\/\/)/i.test(value)) return null;
  try {
    const url = new URL(value, baseUrl);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.href.length > 4096) return null;
    const host = url.hostname.replace(/^\[|\]$|\.$/g, "");
    if (isIP(host)) {
      if (isPrivateOrReservedIp(host)) return null;
    } else if (!host.includes(".") || /\.(?:localhost|local|internal)$/.test(host)) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function extractBestIconHref(html: string, baseUrl: string) {
  const linkTagPattern = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  let best: { score: number; href: string } | undefined;

  while ((match = linkTagPattern.exec(html))) {
    const attributes = extractTagAttributes(match[0]);
    const rel = (attributes.get("rel") || "").toLowerCase();
    const href = attributes.get("href");
    if (!rel || !href) {
      continue;
    }

    const tokens = rel.split(/\s+/).filter(Boolean);
    const regular = tokens.includes("icon");
    const touch = tokens.includes("apple-touch-icon") || tokens.includes("apple-touch-icon-precomposed");
    if ((!regular && !touch) || tokens.includes("mask-icon")) continue;

    const sizes = attributes.get("sizes") || "";
    const type = (attributes.get("type") || "").toLowerCase();

    let score = regular ? (tokens.includes("shortcut") ? 95 : 100) : 70;

    if (type.includes("svg")) score += 6;
    else if (type.includes("png")) score += 5;
    else if (type.includes("icon")) score += 4;

    const sizeMatch = sizes.match(/(\d+)x(\d+)/i);
    if (sizeMatch) {
      const side = Number(sizeMatch[1]);
      if (Number.isFinite(side)) {
        score += Math.min(side, 512) / 64;
      }
    }

    if (best && best.score >= score) continue;
    const url = resolveIconUrl(href, baseUrl);
    if (url) best = { score, href: url };
  }

  return best?.href ?? null;
}

function extractMetadataFromHtml(html: string, baseUrl: string): MetadataPayload {
  return {
    title: (() => {
      const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      return match ? decodeHtmlEntities(match[1]).replace(/\s+/g, " ").trim() : null;
    })(),
    description: extractMetaContentByNameOrProperty(html, "description"),
    siteName: extractMetaContentByNameOrProperty(html, "og:site_name"),
    canonicalUrl: extractLinkHrefByRelToken(html, "canonical"),
    faviconUrl: extractBestIconHref(html, baseUrl),
    ogImageUrl: extractMetaContentByNameOrProperty(html, "og:image")
  };
}

function resolveMetadataUrl(value: string | null, baseUrl: string) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return null;
  }
}

async function fetchMetadataDocument(targetUrl: string, intake = false) {
  const { signal, cleanup } = createAbortSignal(METADATA_REQUEST_TIMEOUT_MS);
  try {
    const { response, finalUrl } = await fetchSafeRemote(targetUrl, {
      cache: "no-store",
      signal,
      headers: buildMetadataRequestHeaders(),
      intake
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error(`Metadata request returned HTTP ${response.status}`);
    }

    const html = await readResponseTextWithLimit(response, METADATA_MAX_HTML_BYTES);
    return {
      finalUrl,
      html
    };
  } finally {
    cleanup();
  }
}

// Some small sites have no social tags. Read a short visible heading and
// introductory paragraph only; never pass a document or its scripts to a model.
function introFromPage(html: string) {
  const body = html.slice(0, 128 * 1024)
    .replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
    .replace(/<(script|style|svg|noscript|template|nav|footer)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, " ");
  function snippet(tag: "h1" | "p") {
    const match = tag === "h1" ? /<h1\b[^>]*>([\s\S]{1,3000}?)<\/h1>/i.exec(body)
      : /<p\b[^>]*>([\s\S]{1,3000}?)<\/p>/i.exec(body);
    if (!match) return null;
    const text = decodeHtmlEntities(match[1].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
    if (/cookie|captcha|enable javascript|just a moment|安全验证|验证码/i.test(text)) return null;
    return text.slice(0, tag === "p" ? 320 : 120) || null;
  }
  return { heading: snippet("h1"), paragraph: snippet("p") };
}

// The intake flow reads a draft only. It never writes records or enqueues work.
export async function previewWebsiteMetadata(url: string) {
  const target = new URL(url);
  target.hash = "";
  target.search = "";
  const { finalUrl, html } = await fetchMetadataDocument(target.href, true);
  const meta = extractMetadataFromHtml(html, finalUrl);
  const title = meta.title || extractMetaContentByNameOrProperty(html, "og:title") || extractMetaContentByNameOrProperty(html, "twitter:title");
  const description = meta.description || extractMetaContentByNameOrProperty(html, "og:description")
    || extractMetaContentByNameOrProperty(html, "twitter:description");
  const intro = title && description ? null : introFromPage(html);
  return {
    siteName: meta.siteName,
    title: title || intro?.heading || null,
    description: description || intro?.paragraph || (intro?.heading !== title && intro?.heading) || null,
    faviconUrl: meta.faviconUrl
  };
}

function resolveFetchStatus(value: string): MetadataFetchStatus {
  if (value === "queued" || value === "ok" || value === "error") {
    return value;
  }

  return "idle";
}

function serializeMetadata(input: {
  linkId: string;
  resolvedTitle: string | null;
  resolvedDescription: string | null;
  siteName: string | null;
  canonicalUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  lastFetchedAt: Date | null;
  fetchStatus: string;
  lastError: string | null;
}): LinkMetadataRecord {
  return {
    linkId: input.linkId,
    resolvedTitle: input.resolvedTitle,
    resolvedDescription: input.resolvedDescription,
    siteName: input.siteName,
    canonicalUrl: input.canonicalUrl,
    faviconUrl: input.faviconUrl,
    ogImageUrl: input.ogImageUrl,
    lastFetchedAt: input.lastFetchedAt?.toISOString() ?? null,
    fetchStatus: resolveFetchStatus(input.fetchStatus),
    lastError: input.lastError
  };
}

export async function getMetadataMapForLinks(linkIds: string[]) {
  if (!linkIds.length) {
    return new Map<string, LinkMetadataRecord>();
  }

  if (getStorageMode() !== "database") {
    const wanted = new Set(linkIds);
    const rows = await getLinkMetadataRecords();
    return new Map(rows.filter((row) => wanted.has(row.linkId)).map((row) => [row.linkId, row]));
  }

  const rows = await prisma.linkMetadata.findMany({
    where: { linkId: { in: [...new Set(linkIds)] } }
  });

  return new Map(rows.map((row) => [row.linkId, serializeMetadata(row)]));
}

export async function queueMetadataRefresh(linkIds: string[]) {
  requireAdvancedDirectory("Metadata refresh");

  const uniqueIds = [...new Set(linkIds.filter(Boolean))];
  if (!uniqueIds.length) {
    return [];
  }

  await Promise.all(
    uniqueIds.map((linkId) =>
      prisma.linkMetadata.upsert({
        where: { linkId },
        create: {
          linkId,
          fetchStatus: "queued"
        },
        update: {
          fetchStatus: "queued",
          lastError: null
        }
      })
    )
  );

  return Promise.all(uniqueIds.map((linkId) => enqueueJob("METADATA_REFRESH", { payload: { linkId }, priority: 3 })));
}

export async function getMetadataRetryCandidateIds(limit = 12) {
  requireAdvancedDirectory("Metadata refresh");

  const rows = await prisma.linkMetadata.findMany({
    where: {
      fetchStatus: "error"
    },
    orderBy: [{ lastFetchedAt: "asc" }],
    take: limit,
    select: {
      linkId: true
    }
  });

  return rows.map((row) => row.linkId);
}

async function saveCurrentMetadata(link: { id: string; url: string }, data: Prisma.LinkMetadataUpsertArgs) {
  return prisma.$transaction(async tx => {
    const [current] = await tx.$queryRaw<Array<{ url: string }>>`SELECT url FROM "Link" WHERE id = ${link.id} FOR UPDATE`;
    if (current?.url !== link.url) throw new Error("The website changed during refresh");
    return tx.linkMetadata.upsert(data);
  });
}

export async function refreshLinkMetadata(linkId: string) {
  const storageMode = getStorageMode();

  const link =
    storageMode === "database"
      ? await prisma.link.findUnique({
          where: { id: linkId },
          select: {
            id: true,
            url: true,
            faviconUrl: true
          }
        })
      : (await getLinkRecords())
          .filter((item) => item.id === linkId)
          .map((item) => ({
            id: item.id,
            url: item.url,
            faviconUrl: item.faviconUrl
          }))[0] ?? null;

  if (!link) {
    throw new Error(`Link not found: ${linkId}`);
  }

  const fallbackFavicon = resolveIconUrl(link.faviconUrl, link.url) ?? resolveIconUrl(getFaviconFallback(link.url), link.url);

  try {
    let finalUrl: string;
    let html: string;

    try {
      ({ finalUrl, html } = await fetchMetadataDocument(link.url));
    } catch (error) {
      const origin = (() => {
        try {
          return new URL(link.url).origin;
        } catch {
          return "";
        }
      })();

      if (!origin || origin === link.url) {
        throw error;
      }

      ({ finalUrl, html } = await fetchMetadataDocument(origin));
    }

    const resolvedBaseUrl = finalUrl || link.url;
    const extracted = extractMetadataFromHtml(html, resolvedBaseUrl);
    const canonicalUrl = resolveMetadataUrl(extracted.canonicalUrl, resolvedBaseUrl);
    const faviconUrl = extracted.faviconUrl ?? fallbackFavicon;
    const ogImageUrl = resolveMetadataUrl(extracted.ogImageUrl, resolvedBaseUrl);

    if (storageMode === "database") {
      const record = await saveCurrentMetadata(link, {
        where: { linkId: link.id },
        create: {
          linkId: link.id,
          resolvedTitle: extracted.title,
          resolvedDescription: extracted.description,
          siteName: extracted.siteName,
          canonicalUrl,
          faviconUrl,
          ogImageUrl,
          lastFetchedAt: new Date(),
          fetchStatus: "ok",
          lastError: null
        },
        update: {
          resolvedTitle: extracted.title,
          resolvedDescription: extracted.description,
          siteName: extracted.siteName,
          canonicalUrl,
          faviconUrl,
          ogImageUrl,
          lastFetchedAt: new Date(),
          fetchStatus: "ok",
          lastError: null
        }
      });

      await enqueueSearchReindex({ scope: "links", linkIds: [link.id] }, 2);
      return serializeMetadata(record);
    }

    const record = serializeMetadata({
      linkId: link.id,
      resolvedTitle: extracted.title,
      resolvedDescription: extracted.description,
      siteName: extracted.siteName,
      canonicalUrl,
      faviconUrl,
      ogImageUrl,
      lastFetchedAt: new Date(),
      fetchStatus: "ok",
      lastError: null
    });

    await upsertLocalLinkMetadataRecord(record, link.url, faviconUrl);
    return record;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Metadata refresh failed";

    if (storageMode === "database") {
      const record = await saveCurrentMetadata(link, {
        where: { linkId: link.id },
        create: {
          linkId: link.id,
          faviconUrl: fallbackFavicon,
          fetchStatus: "error",
          lastError: message,
          lastFetchedAt: new Date()
        },
        update: {
          fetchStatus: "error",
          lastError: message,
          lastFetchedAt: new Date()
        }
      });

      return serializeMetadata(record);
    }

    const record = serializeMetadata({
      linkId: link.id,
      resolvedTitle: null,
      resolvedDescription: null,
      siteName: null,
      canonicalUrl: null,
      faviconUrl: fallbackFavicon,
      ogImageUrl: null,
      lastFetchedAt: new Date(),
      fetchStatus: "error",
      lastError: message
    });

    await upsertLocalLinkMetadataRecord(record, link.url);
    return record;
  }
}
