// Shared between the editor preview, server actions and import validation.
// Deliberately pure: never resolve or fetch a URL while typing or saving it.
const MAX_URL_LENGTH = 4096;
const imagePath = /\.(?:avif|gif|jpe?g|png|svg|webp|ico)$/i;

function hasUnsafeCharacters(value: string) {
  return /[\s\\]/.test(value) || [...value].some(char => char.charCodeAt(0) < 32);
}

export function normalizeWebsiteUrl(value: string): string {
  const raw = value.trim();
  if (!raw || raw.length > MAX_URL_LENGTH || hasUnsafeCharacters(raw) || raw.startsWith("/")) return "";
  const explicit = /^https?:\/\//i.test(raw);
  if (!explicit && /^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^/:]+\.\w+:\d+(?:[/?#]|$)/.test(raw)) return "";
  try {
    const url = new URL(explicit ? raw : "https://" + raw);
    if (url.username || url.password || !url.hostname) return "";
    if (!explicit && !url.hostname.includes(".")) return "";
    if (url.hostname.split(".").some(part => !part) || url.href.length > MAX_URL_LENGTH) return "";
    return url.href;
  } catch {
    return "";
  }
}

export function normalizeCoverUrl(value: string): string | null {
  const raw = value.trim();
  if (!raw || raw.length > MAX_URL_LENGTH || hasUnsafeCharacters(raw)) return null;
  const local = raw.startsWith("/") && !raw.startsWith("//");
  if (!local && !/^https:\/\/[^/]/i.test(raw)) return null;
  try {
    const url = new URL(raw, "https://atlas.invalid");
    if (url.username || url.password || !imagePath.test(url.pathname)) return null;
    if (local) {
      const path = raw.split(/[?#]/)[0];
      // Do not let a path normalize into a protocol-relative or non-asset URL.
      if (/%(?:25|2e|2f|5c)|\/\.{1,2}\//i.test(path) || url.pathname.startsWith("//")) return null;
      if (/^\/(?:api|admin|_next)(?:\/|$)/i.test(decodeURIComponent(url.pathname))) return null;
      return url.pathname + url.search + url.hash;
    }
    const host = url.hostname.replace(/\.$/, "");
    if (!host.includes(".") || /(^|\.)(?:localhost|local|internal)$/.test(host) || /^[\d.]+$/.test(host)) return null;
    return url.href.length <= MAX_URL_LENGTH ? url.href : null;
  } catch {
    return null;
  }
}
