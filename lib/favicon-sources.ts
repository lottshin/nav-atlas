export type FaviconSourceInput = {
  url: string;
  icon: string;
  iconUrl?: string | null;
  faviconUrl?: string | null;
};

export function isImageLikeFavicon(value: string) {
  return isRemoteFaviconSource(value) || /^\/(?![\/\\])/.test(value) || value.startsWith("data:image/");
}

export function isRemoteFaviconSource(value: string) {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch { return false; }
}

// A saved override always wins. Among automatic candidates, try the last
// successful one first, but only while it still belongs to this site.
export function preferredFaviconSources(input: FaviconSourceInput, preferred?: string | null) {
  const sources = buildFaviconSources(input);
  if (!preferred || !sources.includes(preferred)) return sources;
  const manual = new Set([input.iconUrl, input.icon]);
  const explicit = sources.filter(source => manual.has(source));
  return [...new Set([...explicit, preferred, ...sources])];
}

export function buildFaviconSources({ url, icon, iconUrl, faviconUrl }: FaviconSourceInput) {
  const sources: string[] = [];

  if (iconUrl && isImageLikeFavicon(iconUrl)) {
    sources.push(iconUrl);
  }

  if (icon && isImageLikeFavicon(icon)) {
    sources.push(icon);
  }

  if (faviconUrl && isImageLikeFavicon(faviconUrl)) {
    sources.push(faviconUrl);
  }

  try {
    const parsed = new URL(url);
    sources.push(`${parsed.origin}/favicon.ico`);
    sources.push(`https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(parsed.origin)}&sz=64`);
  } catch {
    // Ignore malformed URLs here and let the caller fall back to the line icon.
  }

  return [...new Set(sources)];
}
