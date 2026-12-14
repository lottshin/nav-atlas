import type { LinkRecord, LinkStatus } from "./types";

type Site = Pick<LinkRecord, "httpStatus" | "status">;
export function pageReceived(http: number | null) {
  return http !== null && http >= 200 && http < 300 && ![202, 204, 205].includes(http);
}
export function reviewStatus(site: Site): LinkStatus {
  if (site.httpStatus === 404 || site.httpStatus === 410) return "broken";
  return site.status === "broken" ? "warning" : site.status;
}

export function detailsOnly(site: Site) {
  return reviewStatus(site) === "warning" && pageReceived(site.httpStatus);
}

export function needsLinkReview(site: Site) {
  return (site.status === "warning" || site.status === "broken") && !detailsOnly(site);
}

export type Network = "direct" | "other";
export type Verdict = "works" | "fails" | "missing";
export type Observation = { result: Verdict; at: string };
export type Observations = Partial<Record<Network, Observation>>;

export function recent(at: string | null | undefined, now: number) {
  if (!at) return false;
  const age = now - Date.parse(at);
  return age >= 0 && age <= 86_400_000;
}

// A failed connection is not evidence that the target page has been removed.
// Compare only observations from the same 24-hour window, on the same URL.
export function compareChecks(site: Pick<LinkRecord,"lastCheckedAt"|"httpStatus">, notes: Observations, now: number) {
  const manual = [notes.direct, notes.other].filter((check): check is Observation =>
    !!check && recent(check.at, now));
  const serverRecent = recent(site.lastCheckedAt, now);
  const serverOk = serverRecent && pageReceived(site.httpStatus);
  if (manual.some(item => item.result === "works")) {
    if (manual.length === 2 && manual.some(item => item.result !== "works")) return "different";
    if (serverRecent && !serverOk) return "browserOnly";
    return "verified";
  }
  if (serverOk && manual.length) return "serverOnly";
  if (manual.length === 2 && manual.every(item => item.result === "missing")) return "missing";
  if (manual.length === 2) return "inconclusive";
  if (manual.length) return "second";
  if (notes.direct || notes.other) return "expired";
  return "unchecked";
}

export type FailureKind = "dns" | "timeout" | "tls" | "refused" | "redirect" | "policy" | "nonpublic" | "unreachable";

export function recordedFailure(note?: string | null): FailureKind {
  if (!note?.startsWith("network:")) return failureKind(note);
  const value = note.slice(8);
  switch (value) {
    case "dns": case "timeout": case "tls": case "refused": case "redirect": case "policy": case "nonpublic":
      return value;
    default: return "unreachable";
  }
}

export function failureKind(error: unknown): FailureKind {
  const source = error as { name?: string; message?: string; code?: string; cause?: { code?: string } } | null;
  const text = [source?.name, source?.message, source?.code, source?.cause?.code].join(" ");
  if (/ENOTFOUND|EAI_AGAIN|resolve remote hostname|name resolution failed|no addresses/i.test(text)) return "dns";
  if (/TIMEOUT|TIMEDOUT|timed out|AbortError/i.test(text)) return "timeout";
  if (/CERT_|SSL_|TLS_|UNABLE_TO_VERIFY|certificate/i.test(text)) return "tls";
  if (/ECONNREFUSED|ECONNRESET|UND_ERR_SOCKET/i.test(text)) return "refused";
  if (/too many redirects/i.test(text)) return "redirect";
  if (/private or reserved|blocked internal/i.test(text)) return "nonpublic";
  if (/UnsafeRemoteUrl/i.test(text)) return "policy";
  return "unreachable";
}
