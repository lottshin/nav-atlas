import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { writeFileAtomic } from "./atomic-fs";
import { getStorageMode } from "./env";
import { sources, type TrafficEvent } from "./traffic-events";

const dayMs = 86400000;
const directory = () => path.join(process.cwd(), "data", "traffic", getStorageMode());
export function trafficDay(now: number) {
  return new Date(now + 8 * 3600000).toISOString().slice(0, 10);
}

type SearchCounts = { total: number; empty: number; scopedEmpty: number };
type Day = {
  date: string; views: number; clicks: number; searches: number; empty: number;
  sites: Record<string, number>; origins: Record<string, number>; terms: Record<string, SearchCounts>;
};
function blank(date: string): Day {
  return { date, views: 0, clicks: 0, searches: 0, empty: 0, sites: {}, origins: {}, terms: {} };
}

async function read(date: string): Promise<Day> {
  try {
    const data = JSON.parse(await fs.readFile(path.join(directory(), date + ".json"), "utf8"));
    if (data.date !== date || !data.terms || !data.sites || !data.origins) throw new Error("Invalid analytics file");
    return data;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return blank(date);
    throw e;
  }
}

export function aggregate(date: string, events: TrafficEvent[], daily = blank(date)) {
  let termCount = Object.keys(daily.terms).length;
  for (const event of events) {
    if (event.kind === "view") daily.views++;
    if (event.kind === "click") {
      const id = "$" + event.id;
      daily.clicks++;
      daily.sites[id] = (daily.sites[id] || 0) + 1;
      daily.origins[event.source] = (daily.origins[event.source] || 0) + 1;
    }
    if (event.kind === "search") {
      daily.searches++;
      if (event.empty) daily.empty++;
      const key = "$" + event.term;
      if (!daily.terms[key]) {
        if (termCount >= 1000) continue;
        daily.terms[key] = { total: 0, empty: 0, scopedEmpty: 0 };
        termCount++;
      }
      const stats = daily.terms[key];
      stats.total++;
      if (event.empty) stats[event.scoped ? "scopedEmpty" : "empty"]++;
    }
  }
  return daily;
}

type Batch = { date: string; events: TrafficEvent[]; work: Promise<void> };
type Runtime = { batch?: Batch; pending?: Promise<void>; cleaned?: string; count: number };
const host = globalThis as typeof globalThis & { navTraffic?: Runtime };
const state = host.navTraffic ??= { count: 0 } as Runtime;

async function persist(batch: Batch) {
  const date = batch.date;
  const daily = aggregate(date, batch.events, await read(date));
  await writeFileAtomic(path.join(directory(), date + ".json"), JSON.stringify(daily), "utf8");
  if (state.cleaned === date) return;
  const cutoff = trafficDay(Date.now() - 89 * dayMs);
  for (const file of await fs.readdir(directory())) {
    if (/^\d{4}-\d{2}-\d{2}\.json$/.test(file) && file.slice(0,10) < cutoff)
      await fs.rm(path.join(directory(), file), { force: true });
  }
  state.cleaned = date;
}

// Coalesce bursts. One writer serializes atomic replacements across Next
// bundles, and requests resolve only after their own batch is on disk.
export function recordTraffic(event: TrafficEvent) {
  const date = trafficDay(Date.now());
  if (state.count >= 512) return null;
  if (!state.batch || state.batch.date !== date) {
    const batch: Batch = { date, events: [], work: Promise.resolve() };
    const previous = state.pending;
    batch.work = new Promise<void>(resolve => setTimeout(resolve, 120)).then(async () => {
      if (state.batch === batch) state.batch = undefined;
      await previous;
      try { await persist(batch); } finally { state.count -= batch.events.length; }
    });
    state.batch = batch;
    state.pending = batch.work.catch(() => undefined);
  }
  state.batch.events.push(event);
  state.count++;
  return state.batch.work;
}

export function summarizeTraffic(days: Day[]) {
  const sites = new Map<string, number>();
  const terms = new Map<string, SearchCounts>();
  const totals = { views: 0, clicks: 0, searches: 0, empty: 0 };
  const trend = days.map(({ date, views, clicks, searches, empty, sites: rows, terms: words }) => {
    totals.views += views;
    totals.clicks += clicks;
    totals.searches += searches;
    totals.empty += empty;
    for (const [key, n] of Object.entries(rows)) sites.set(key, (sites.get(key) || 0) + n);
    for (const [key, counts] of Object.entries(words)) {
      const sum = terms.get(key) ?? { total: 0, empty: 0, scopedEmpty: 0 };
      sum.total += counts.total;
      sum.empty += counts.empty;
      sum.scopedEmpty += counts.scopedEmpty;
      terms.set(key, sum);
    }
    return { date, views, clicks, searches, empty };
  });
  const queries = Array.from(terms, ([key, counts]) => ({ term: key.slice(1), ...counts }));
  return {
    totals, trend,
    origins: sources.map(source => ({ source, count: days.reduce((n,d) => n + (d.origins[source] || 0), 0) })).sort((a,b) => b.count - a.count),
    popular: Array.from(sites, ([key, count]) => ({ id: key.slice(1), count })).sort((a,b) => b.count - a.count).slice(0, 10),
    searches: queries.sort((a,b) => b.total - a.total).slice(0, 10),
    gaps: queries.filter(q => q.empty || q.scopedEmpty).sort((a,b) => b.empty - a.empty || b.scopedEmpty - a.scopedEmpty).slice(0, 10)
  };
}

export async function trafficReport(range: 7 | 30 | 90) {
  const now = Date.now();
  const days: Day[] = [];
  for (let i = 0; i < range; i += 10) {
    days.push(...await Promise.all(Array.from({ length: Math.min(10, range - i) }, (_, j) =>
      read(trafficDay(now - (range - 1 - i - j) * dayMs)))));
  }
  return summarizeTraffic(days);
}
