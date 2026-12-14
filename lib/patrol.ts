import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { writeFileAtomic } from "./atomic-fs";
import { HEALTH_CHECK_CONCURRENCY, HEALTH_CHECK_REQUEST_LIMIT, HEALTH_STALE_WINDOW_MS, runLinkHealthCheck } from "./health";
import { detailsOnly, needsLinkReview } from "./link-evidence";
import { getLinkRecords, storeLinkChecks } from "./repository";
import type { LinkRecord } from "./types";

const preference = path.join(process.cwd(), "data", "link-patrol.json");
const day = 24 * 60 * 60 * 1000;
const runtime = globalThis as typeof globalThis & {
  atlasPatrolRunning?: boolean;
  atlasPatrolTimer?: ReturnType<typeof setInterval>;
};

export async function patrolEnabled() {
  try {
    return JSON.parse(await fs.readFile(preference, "utf8")).enabled === true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export async function configurePatrol(enabled: boolean) {
  await writeFileAtomic(preference, JSON.stringify({ enabled }));
}

function lastCheck(site: LinkRecord) {
  return (site.lastCheckedAt && Date.parse(site.lastCheckedAt)) || 0;
}

export function isDue(site: LinkRecord, now = Date.now()) {
  const last = lastCheck(site);
  return !last || now - last >= (site.status === "healthy" || detailsOnly(site) ? HEALTH_STALE_WINDOW_MS : day);
}

export function patrolQueue(sites: LinkRecord[], scope: "due" | "all" | "review" | "details", now = Date.now()) {
  return sites.filter(site => {
    if (scope === "all") return true;
    if (scope === "review") return needsLinkReview(site);
    if (scope === "details") return detailsOnly(site);
    return isDue(site, now);
  }).sort((a,b) => lastCheck(a) - lastCheck(b) || a.id.localeCompare(b.id));
}

export type PatrolScope = "due" | "all" | "review" | "details" | "single";

export async function runPatrol(scope: PatrolScope, id?: string) {
  return (await patrolBatch(scope, id ? [id] : undefined))?.count ?? null;
}

export async function patrolBatch(scope: PatrolScope, ids?: string[]) {
  if (runtime.atlasPatrolRunning) return null;
  runtime.atlasPatrolRunning = true;
  try {
    const links = await getLinkRecords();
    const targets = new Set(ids);
    const candidates = ids ? links.filter(site => targets.has(site.id)) : links;
    const queue = scope === "single" ? candidates.slice(0, 1) : patrolQueue(candidates, scope);
    const batch = queue.slice(0, HEALTH_CHECK_REQUEST_LIMIT);
    const checks = [];
    for (let i = 0; i < batch.length; i += HEALTH_CHECK_CONCURRENCY) {
      const slice = batch.slice(i, i + HEALTH_CHECK_CONCURRENCY);
      checks.push(...await Promise.all(slice.map(async site => ({
        id: site.id, url: site.url, result: await runLinkHealthCheck(site)
      }))));
    }
    const accepted = new Set<string>();
    const count = await storeLinkChecks(checks, accepted);
    const names = new Map(batch.map(site => [site.id, site.title]));
    const results = checks.filter(check => accepted.has(check.id)).map(({ id, result }) => ({
      id, title: names.get(id)!, http: result.httpStatus, status: result.status,
      failure: result.note?.startsWith("network:") ? result.note.slice(8) : null
    }));
    return { count, results };
  } finally {
    runtime.atlasPatrolRunning = false;
  }
}

// Single Node worker: preference is read at each tick so restarts and UI changes work.
export function startPatrol() {
  if (runtime.atlasPatrolTimer) return;
  const tick = async () => {
    try {
      if (await patrolEnabled()) await runPatrol("due");
    } catch {
      console.error("Nav Atlas could not complete the scheduled link check.");
    }
  };
  runtime.atlasPatrolTimer = setInterval(tick, 5 * 60 * 1000);
  runtime.atlasPatrolTimer.unref();
}
