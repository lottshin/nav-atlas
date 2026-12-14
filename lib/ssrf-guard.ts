import "server-only";

import type { LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import net from "node:net";
import { Agent, ProxyAgent, fetch as remoteFetch } from "undici";

const DEFAULT_MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const BLOCKED_HOSTNAMES = new Set(["localhost", "localhost.localdomain", "metadata.google.internal", "metadata"]);
const BLOCKED_HOSTNAME_SUFFIXES = [".localhost", ".local", ".internal"];

export class UnsafeRemoteUrlError extends Error {
  constructor(message: string, readonly reason: "dns" | "blocked" | "proxy-required" = "blocked") {
    super(message);
    this.name = "UnsafeRemoteUrlError";
  }
}

export class PayloadTooLargeError extends Error {
  constructor(message = "Remote response exceeds size limit") {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

function isPrivateIpv4Octets(a: number, b: number, c: number, d: number): boolean {
  if ([a, b, c, d].some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return true;
  }

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast

  return false;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }

  const nums = parts.map((part) => Number(part));
  if (nums.some((num) => !Number.isInteger(num) || num < 0 || num > 255)) {
    return null;
  }

  return [nums[0], nums[1], nums[2], nums[3]];
}

function expandIpv6Groups(rawIp: string): number[] | null {
  const withoutZone = rawIp.split("%")[0]?.toLowerCase() ?? "";
  if (!withoutZone) {
    return null;
  }

  const doubleColonParts = withoutZone.split("::");
  if (doubleColonParts.length > 2) {
    return null;
  }

  const parseSegmentList = (part: string): number[] | null => {
    if (!part) {
      return [];
    }

    const segments = part.split(":");
    const groups: number[] = [];

    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index];
      if (segment.includes(".")) {
        if (index !== segments.length - 1) {
          return null;
        }
        const octets = parseIpv4Octets(segment);
        if (!octets) {
          return null;
        }
        groups.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(segment)) {
          return null;
        }
        groups.push(Number.parseInt(segment, 16));
      }
    }

    return groups;
  };

  const head = parseSegmentList(doubleColonParts[0] ?? "");
  const tail = doubleColonParts.length === 2 ? parseSegmentList(doubleColonParts[1] ?? "") : [];
  if (!head || !tail) {
    return null;
  }

  if (doubleColonParts.length === 1) {
    return head.length === 8 ? head : null;
  }

  const missing = 8 - (head.length + tail.length);
  if (missing < 1) {
    return null;
  }

  return [...head, ...Array<number>(missing).fill(0), ...tail];
}

function isPrivateIpv6(ip: string): boolean {
  const groups = expandIpv6Groups(ip);
  if (!groups) {
    return true;
  }

  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;

  // ::/96 (unspecified ::, loopback ::1, deprecated IPv4-compatible)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return true;
  }

  // ::ffff:0:0/96 (IPv4-mapped)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return isPrivateIpv4Octets(g6 >> 8, g6 & 0xff, g7 >> 8, g7 & 0xff);
  }

  // ::ffff:0:0:0/96 (IPv4-translated)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0xffff && g5 === 0) {
    return isPrivateIpv4Octets(g6 >> 8, g6 & 0xff, g7 >> 8, g7 & 0xff);
  }

  // 64:ff9b::/96 (NAT64 well-known prefix)
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return isPrivateIpv4Octets(g6 >> 8, g6 & 0xff, g7 >> 8, g7 & 0xff);
  }

  // 64:ff9b:1::/48 (NAT64 local-use)
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0x0001) {
    return true;
  }

  // 100::/64 (discard-only)
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
    return true;
  }

  // 2001::/32 (Teredo) and 2001:db8::/32 (documentation)
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0x0db8)) {
    return true;
  }

  // 2002::/16 (6to4 embeds IPv4 in g1, g2)
  if (g0 === 0x2002) {
    return isPrivateIpv4Octets(g1 >> 8, g1 & 0xff, g2 >> 8, g2 & 0xff);
  }

  // fc00::/7 (unique local)
  if ((g0 & 0xfe00) === 0xfc00) {
    return true;
  }

  // fe80::/10 (link-local) and fec0::/10 (deprecated site-local)
  if ((g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0) {
    return true;
  }

  // ff00::/8 (multicast)
  if ((g0 & 0xff00) === 0xff00) {
    return true;
  }

  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.trim().replace(/^\[|\]$/g, "").split("%")[0] ?? "";
  const version = net.isIP(cleanIp);

  if (version === 4) {
    const octets = parseIpv4Octets(cleanIp);
    return !octets || isPrivateIpv4Octets(octets[0], octets[1], octets[2], octets[3]);
  }

  if (version === 6) {
    return isPrivateIpv6(cleanIp);
  }

  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  if (!normalized) {
    return true;
  }

  if (BLOCKED_HOSTNAMES.has(normalized)) {
    return true;
  }

  return BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

type ModelOperation = "base" | "list" | "completion";
type Target = { url: URL; addresses: LookupAddress[]; proxy?: string };

// A local DNS proxy may synthesize 198.18/15 addresses instead of returning
// a routable IP. Never connect to those addresses or proxy untrusted site URLs.
function loopbackProxy(raw?: string) {
  if (!raw) return;
  let proxy: URL;
  try { proxy = new URL(raw); } catch { return; }
  if (!["http:", "https:"].includes(proxy.protocol) || !["127.0.0.1", "[::1]"].includes(proxy.hostname) ||
      proxy.username || proxy.password || proxy.search || proxy.hash || proxy.pathname !== "/") return;
  return proxy;
}

function modelTunnel(url: URL, operation: ModelOperation) {
  const proxy = loopbackProxy(process.env.NAV_MODEL_PROXY);
  const bases = process.env.NAV_MODEL_PROXY_BASES?.split(",") ?? [];
  if (!proxy || !bases.length || url.protocol !== "https:" || url.hash || !url.hostname.includes(".")) return;
  for (const rawBase of bases) {
    let base: URL;
    try { base = new URL(rawBase.trim()); } catch { continue; }
    if (base.origin !== url.origin || base.username || base.password || base.search || base.hash) continue;
    const prefix = base.pathname.replace(/\/+$/, "");
    const path = url.pathname;
    if (operation === "base" && path.replace(/\/+$/, "") === prefix && !url.search) return proxy.origin;
    if (operation === "list" && path === prefix + "/models" &&
        [...url.searchParams.keys()].every(key => ["limit", "after_id", "pageSize", "pageToken"].includes(key))) {
      return proxy.origin;
    }
    if (operation === "completion" && !url.search && path.startsWith(prefix)) {
      const route = path.slice(prefix.length);
      if (["/chat/completions", "/responses", "/messages"].includes(route) ||
          /^\/models\/[\w.:%@+-]+:generateContent$/.test(route)) return proxy.origin;
    }
  }
}

// Only the fixed resolver sees the hostname. The destination is never handed
// to the proxy; pin the checked public IP below and keep the original TLS name.
async function intakeAddresses(host: string, proxy: URL, signal: AbortSignal): Promise<LookupAddress[]> {
  signal.throwIfAborted();
  const endpoint = new URL("https://cloudflare-dns.com/dns-query");
  endpoint.searchParams.set("name", host);
  endpoint.searchParams.set("type", "A");
  const dispatcher = new ProxyAgent(proxy.origin);
  try {
    const response = await remoteFetch(endpoint, {
      dispatcher, method: "GET", signal, credentials: "omit", redirect: "error",
      headers: { Accept: "application/dns-json" }
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error("DNS lookup failed");
    }
    const result = JSON.parse(await readResponseTextWithLimit(response, 32768));
    if (result?.Status !== 0 || !Array.isArray(result.Answer)) throw new Error("DNS has no answer");
    const found = result.Answer.filter((row: { type?: number }) => row?.type === 1);
    if (!found.length || found.some((row: { data?: unknown }) => typeof row.data !== "string" || !net.isIPv4(row.data))) {
      throw new Error("Invalid DNS answer");
    }
    return found.map((row: { data: string }) => ({ address: row.data, family: 4 }));
  } catch {
    signal.throwIfAborted();
    throw new UnsafeRemoteUrlError("Public name resolution failed", "dns");
  } finally {
    void dispatcher.close().catch(() => undefined);
  }
}

async function resolveTarget(rawUrl: string, model?: ModelOperation, intakeSignal?: AbortSignal): Promise<Target> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new UnsafeRemoteUrlError("Invalid remote URL");
  }

  if (model && parsed.protocol !== "https:") throw new UnsafeRemoteUrlError("Model API requires HTTPS");
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new UnsafeRemoteUrlError("Only HTTP(S) URLs are allowed");
  }

  if (parsed.username || parsed.password) {
    throw new UnsafeRemoteUrlError("Credentials in remote URLs are not allowed");
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!host) {
    throw new UnsafeRemoteUrlError("Missing hostname");
  }

  const family = net.isIP(host);
  if (family !== 0) {
    if (isPrivateOrReservedIp(host)) {
      throw new UnsafeRemoteUrlError("Private or reserved IP addresses are blocked");
    }
    return { url: parsed, addresses: [{ address: host, family }] };
  }

  if (isBlockedHostname(host)) {
    throw new UnsafeRemoteUrlError("Blocked internal hostname");
  }

  let addresses: LookupAddress[];
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new UnsafeRemoteUrlError("Failed to resolve remote hostname", "dns");
  }

  if (!addresses.length) {
    throw new UnsafeRemoteUrlError("Remote hostname resolved to no addresses", "dns");
  }

  const synthetic = addresses.every(({ address }) => net.isIPv4(address) && /^198\.(18|19)\./.test(address));
  if (model && synthetic) {
    const proxy = modelTunnel(parsed, model);
    if (!proxy) throw new UnsafeRemoteUrlError("Model hostname resolved to a synthetic address", "proxy-required");
    return { url: parsed, proxy, addresses: [] };
  }

  if (intakeSignal && synthetic && parsed.protocol === "https:" && !parsed.port &&
      /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(host) && !/\.(?:lan|home|test|invalid|onion|arpa)$/i.test(host)) {
    const proxy = loopbackProxy(process.env.NAV_INTAKE_DNS_PROXY);
    if (proxy) addresses = await intakeAddresses(host, proxy, intakeSignal);
  }

  for (const entry of addresses) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new UnsafeRemoteUrlError("Remote hostname resolved to a private or reserved address");
    }
  }

  return { url: parsed, addresses };
}

export async function assertSafeRemoteUrl(rawUrl: string): Promise<URL> {
  return (await resolveTarget(rawUrl)).url;
}

type FetchSafeRemoteOptions = Pick<RequestInit, "method" | "signal" | "cache"> & {
  headers?: HeadersInit | ((url: URL) => HeadersInit);
  maxRedirects?: number;
  intake?: boolean;
};

type RemoteResponse = Response | Awaited<ReturnType<typeof remoteFetch>>;

// Use only the validated addresses for this hop, keeping the URL hostname for TLS.
function pinnedAgent(url: URL, addresses: LookupAddress[]) {
  const lookup: net.LookupFunction = (hostname, options, done) => {
    if (hostname !== url.hostname) {
      done(new UnsafeRemoteUrlError("Unexpected remote hostname"), "");
      return;
    }
    if (options.all) done(null, addresses);
    else done(null, addresses[0].address, addresses[0].family);
  };
  return new Agent({ connect: { lookup }, autoSelectFamily: true });
}

export async function fetchSafeRemote(
  rawUrl: string,
  options: FetchSafeRemoteOptions = {}
): Promise<{ response: RemoteResponse; finalUrl: string }> {
  const { headers, maxRedirects = DEFAULT_MAX_REDIRECTS } = options;
  const signal = options.signal ?? AbortSignal.timeout(8000);
  let currentUrl = rawUrl;
  const method = options.method?.toUpperCase() ?? "GET";
  if (method !== "GET" && method !== "HEAD") throw new UnsafeRemoteUrlError("Only read requests are allowed");

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    signal.throwIfAborted();
    const { url: parsedUrl, addresses } = options.intake
      ? await resolveBeforeDeadline(currentUrl, signal)
      : await resolveTarget(currentUrl);
    signal.throwIfAborted();
    const resolvedHeaders = typeof headers === "function" ? headers(parsedUrl) : headers;
    const dispatcher = pinnedAgent(parsedUrl, addresses);
    let response: RemoteResponse;
    try {
      response = await remoteFetch(parsedUrl, {
        dispatcher, method, signal, credentials: "omit", redirect: "manual",
        headers: Array.from(new Headers(resolvedHeaders).entries())
      });
    } finally {
      // Graceful close allows the caller to consume the bounded response stream.
      void dispatcher.close().catch(() => undefined);
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) {
        return { response, finalUrl: parsedUrl.toString() };
      }

      if (hop === maxRedirects) {
        await response.body?.cancel().catch(() => undefined);
        throw new UnsafeRemoteUrlError("Too many redirects");
      }

      await response.body?.cancel().catch(() => undefined);
      currentUrl = new URL(location, parsedUrl).toString();

      continue;
    }

    return { response, finalUrl: parsedUrl.toString() };
  }

  throw new UnsafeRemoteUrlError("Too many redirects");
}

// DNS lookup has no signal option. Do not wait beyond the shared request budget
// or start an authenticated connection after an expired lookup eventually settles.
async function resolveBeforeDeadline(endpoint: string, signal: AbortSignal, operation?: ModelOperation) {
  signal.throwIfAborted();
  return new Promise<Awaited<ReturnType<typeof resolveTarget>>>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    resolveTarget(endpoint, operation, operation ? undefined : signal)
      .then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

export async function assertSafeModelUrl(baseUrl: string): Promise<URL> {
  return (await resolveBeforeDeadline(baseUrl, AbortSignal.timeout(8000), "base")).url;
}

export class ModelConnectionError extends Error {
  constructor(readonly reason: "proxy-unavailable" | "tls" | "network") {
    super(reason);
  }
}

// Keep authenticated model traffic separate from the GET/HEAD-only URL fetcher.
// No redirects, even for discovery: the first request already carries the key.
export async function fetchModelJson(endpoint: string, headers: Record<string, string>, signal: AbortSignal, payload?: unknown) {
  const listing = payload === undefined;
  const { url, addresses, proxy } = await resolveBeforeDeadline(endpoint, signal, listing ? "list" : "completion");
  signal.throwIfAborted();
  const dispatcher = proxy ? new ProxyAgent(proxy) : pinnedAgent(url, addresses);
  try {
    let response: RemoteResponse;
    try {
      response = await remoteFetch(url, {
        dispatcher, signal, method: listing ? "GET" : "POST", credentials: "omit", redirect: "error",
        headers: listing ? headers : { ...headers, "Content-Type": "application/json" },
        body: listing ? undefined : JSON.stringify(payload)
      });
    } catch (error) {
      if (signal.aborted || (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))) throw error;
      const cause = error instanceof Error && error.cause ? error.cause : error;
      const code = (cause as NodeJS.ErrnoException | undefined)?.code ?? "";
      const tls = /CERT|TLS|SSL|UNABLE_TO_VERIFY|SELF_SIGNED/.test(code);
      throw new ModelConnectionError(tls ? "tls" : proxy ? "proxy-unavailable" : "network");
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return { ok: false as const, status: response.status };
    }
    // Some catalogs include metadata for hundreds of models.
    const body = await readResponseTextWithLimit(response, listing ? 2 * 1024 * 1024 : 65536);
    return { ok: true as const, data: JSON.parse(body) as unknown };
  } finally {
    void dispatcher.close().catch(() => undefined);
  }
}

export async function readResponseBytesWithLimit(response: RemoteResponse, maxBytes: number): Promise<Buffer> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      await response.body?.cancel().catch(() => undefined);
      throw new PayloadTooLargeError();
    }
  }

  if (!response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new PayloadTooLargeError();
    }
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      if (!value) {
        continue;
      }

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new PayloadTooLargeError();
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}

export async function readResponseTextWithLimit(response: RemoteResponse, maxBytes: number): Promise<string> {
  const buffer = await readResponseBytesWithLimit(response, maxBytes);
  return buffer.toString("utf8");
}
