import { toSafeHttpUrl } from "@/lib/url-safety";

// Browser-local marks contain public site IDs only. A saved URL might contain
// query tokens or become stale, so the post office always re-reads the link.
export const shelfKey = "nav-air-mail.saved.v1";
const dayKey = "nav-air-mail.opened";
let lastOpen = "";

export function readShelf(): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(shelfKey) || "[]");
    if (Array.isArray(data)) return [...new Set(data.filter(id =>
      typeof id === "string" && id.length > 0 && id.length <= 255))];
  } catch { /* Empty, malformed or blocked storage. */ }
  return [];
}

export function toggleSaved(id: string): string[] | null {
  const before = readShelf();
  const after = before.includes(id) ? before.filter(value => value !== id) : [id, ...before];
  try {
    localStorage.setItem(shelfKey, JSON.stringify(after));
    return after;
  } catch { return null; }
}

export function localDay(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export function openedToday(date: Date) {
  try { return localStorage.getItem(dayKey) === localDay(date) || lastOpen === localDay(date); }
  catch { return lastOpen === localDay(date); }
}

export function markOpened(date: Date) {
  lastOpen = localDay(date);
  try { localStorage.setItem(dayKey, lastOpen); }
  catch { /* A blocked store still allows this tab to remember today's pick. */ }
}

export function holiday(date: Date) {
  const day = date.getDate();
  const month = date.getMonth() + 1;
  if (month === 12 && day >= 23 && day <= 26) return "winter";
  if (month === 10 && day >= 29) return "pumpkin";
  if (month === 1 && day === 1) return "new-year";
  return null;
}

export type Holiday = ReturnType<typeof holiday>;
export type Edition = "daily" | "rare" | "regular";

// A shared daily pick for the same ordered collection, using the local day.
// Subsequent picks draw without replacement, even if the patrol picked first.
export function drawIndex(count: number, used: number[], date: Date, daily: boolean) {
  if (daily) return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) % count;
  let index = Math.floor(Math.random() * (count - used.length));
  for (const previous of used) {
    if (previous > index) break;
    index++;
  }
  return index;
}

export async function resolveMail(id: string, english: boolean, signal: AbortSignal) {
  const params = new URLSearchParams({ mode: "commands", id, lang: english ? "en" : "zh" });
  const response = await fetch("/api/directory?" + params, { signal });
  if (!response.ok) throw new Error("Directory unavailable");
  const [site] = await response.json();
  if (!site || site.id !== "link-" + id || typeof site.label !== "string" ||
      typeof site.href !== "string" || !toSafeHttpUrl(site.href)) return null;
  const url = new URL(site.href);
  if (url.username || url.password) return null;
  return { title: site.label, href: url.href, host: url.host };
}
