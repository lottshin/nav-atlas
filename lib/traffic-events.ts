export const sources = ["list", "featured", "search", "guide", "mail", "palette"] as const;
export type Source = typeof sources[number];
export type TrafficEvent =
  | { kind: "view" }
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
  if (e.kind === "view") return { kind: "view" };
  if (e.kind === "click" && typeof e.id === "string" && /^[\w-]{1,128}$/.test(e.id) && sources.includes(e.source as Source)) {
    return { kind: "click", id: e.id, source: e.source as Source };
  }
  if (e.kind === "search" && typeof e.term === "string" && typeof e.empty === "boolean" && typeof e.scoped === "boolean") {
    const term = searchLabel(e.term);
    if (term) return { kind: "search", term, empty: e.empty, scoped: e.scoped };
  }
  return null;
}
