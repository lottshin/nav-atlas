export const sources = ["list", "featured", "search", "guide", "mail", "palette"] as const;
export type Source = typeof sources[number];
export const channels = ["direct", "portfolio", "github", "google", "bing", "baidu", "rednote", "x", "other"] as const;
export type Channel = typeof channels[number];
export function startVisit(previous: number, now: number) {
  return !Number.isFinite(previous) || previous > now || now - previous >= 30 * 60_000;
}
export type TrafficEvent =
  | { kind: "view"; browser?: string; channel?: Channel; fresh?: boolean; tablet?: boolean }
  | { kind: "click"; id: string; source: Source }
  | { kind: "search"; term: string; empty: boolean; scoped: boolean };

// Use the same allowlist before dispatch and on receipt. Skip likely URLs,
// addresses, tokens and long numeric strings rather than storing excerpts.
export function searchLabel(raw: string) {
  const text = raw.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  if (!text || text.length > 48 || !/^[\p{L}\p{N} +#-]+$/u.test(text) ||
    !/\p{L}/u.test(text) || /\d{6}|[a-z\d]{24}|(?:password|token|api key|密钥|密码|验证码)|^sk-/i.test(text) ||
    text.replace(/\D/g, "").length > 9) return "";
  return text;
}

export function parseTraffic(value: unknown): TrafficEvent | null {
  if (!value || typeof value !== "object") return null;
  const e = value as Record<string, unknown>;
  if (e.kind === "view") {
    const view: TrafficEvent = { kind: "view" };
    if (typeof e.browser === "string" && /^[0-9a-f]{32}$/.test(e.browser)) view.browser = e.browser;
    if (view.browser && typeof e.fresh === "boolean") view.fresh = e.fresh;
    if (e.tablet === true) view.tablet = true;
    if (channels.includes(e.channel as Channel)) view.channel = e.channel as Channel;
    return view;
  }
  if (e.kind === "click" && typeof e.id === "string" && /^[\w-]{1,128}$/.test(e.id) && sources.includes(e.source as Source)) {
    return { kind: "click", id: e.id, source: e.source as Source };
  }
  if (e.kind === "search" && typeof e.term === "string" && typeof e.empty === "boolean" && typeof e.scoped === "boolean") {
    const term = searchLabel(e.term);
    if (term) return { kind: "search", term, empty: e.empty, scoped: e.scoped };
  }
  return null;
}

// Classify in the browser. No arbitrary campaign values, hostnames or URLs leave it.
export function entryChannel(referrer: string, origin: string, campaign: string | null): Channel | undefined {
  let host = "";
  if (referrer) {
    try {
      const from = new URL(referrer);
      if (from.origin === origin) return;
      host = from.hostname;
    } catch { return "direct"; }
  }
  if (campaign === "shinve" || host === "www.lshinve.top" || host === "lshinve.top") return "portfolio";
  if (!host) return "direct";
  const matches = (domain: string) => host === domain || host.endsWith("." + domain);
  if (matches("github.com")) return "github";
  if (matches("google.com") || /^(www\.)?google\.(com?\.)?[a-z]{2}$/.test(host)) return "google";
  if (matches("bing.com")) return "bing";
  if (matches("baidu.com")) return "baidu";
  if (matches("xiaohongshu.com") || matches("xhslink.com")) return "rednote";
  if (matches("x.com") || matches("twitter.com") || matches("t.co")) return "x";
  return "other";
}
