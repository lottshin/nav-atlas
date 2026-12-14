import "server-only";

import { getStorageMode } from "@/lib/env";
import { fileSnapshot } from "@/lib/search";
import { refreshLinkMetadata } from "@/lib/metadata";
import { readLocalFavicon, resolveCachedFavicon, warmCachedFavicon, type FaviconCacheHit } from "./favicon-cache";
import { rememberPreferredFaviconSource } from "./favicon-preferences";
import { listKnownFaviconSourcesForLink } from "./favicon-route";
import { isRemoteFaviconSource } from "./favicon-sources";

type Found = { source: string; icon: FaviconCacheHit };
type Result = Found | null;

// A cache miss must not turn a full directory into dozens of concurrent
// outbound requests. Share the queue between route and server action bundles.
const runtime = globalThis as typeof globalThis & {
  navIconQueue?: { pending: Map<string, Promise<Result>>; waiting: (() => void)[]; active: number }
};
const queue = runtime.navIconQueue ??= {
  pending: new Map<string, Promise<Result>>(), waiting: [] as (() => void)[], active: 0
};

export async function findLocalIcon(sources: string[]): Promise<Result> {
  for (const source of sources) {
    const icon = await readLocalFavicon(source);
    if (icon) return { source, icon };
  }
  return null;
}

async function discoverIcon(id: string) {
  if (getStorageMode() !== "file") return null; // Database mode uses its metadata queue.
  const site = (await fileSnapshot()).catalog.find(link => link.id === id);
  if (!site) return null;
  const meta = site.metadata;
  if (meta && meta.fetchStatus !== "idle") {
    const retryAfter = meta.fetchStatus === "error" ? 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
    if (meta.lastFetchedAt && Date.now() - Date.parse(meta.lastFetchedAt) < retryAfter) return null;
  }
  await refreshLinkMetadata(id);
  const updated = (await fileSnapshot()).catalog.find(link => link.id === id);
  return updated?.metadata?.faviconUrl;
}

async function refill(id: string, sources: string[], force: boolean): Promise<Result> {
  async function load(source: string) {
    const icon = force ? await warmCachedFavicon(source) : await resolveCachedFavicon(source);
    if (icon.kind !== "hit") return null;
    await rememberPreferredFaviconSource(id, source);
    return { source, icon };
  }

  const remote = sources.filter(isRemoteFaviconSource);
  for (const source of remote) {
    const found = await load(source);
    if (found) return found;
  }
  if (remote.length) {
    const discovered = await discoverIcon(id).catch(() => null);
    if (discovered && !remote.includes(discovered) && isRemoteFaviconSource(discovered)) {
      return load(discovered);
    }
  }
  return null;
}

export function prepareFavicon(id: string, known?: string[], force = false): Promise<Result> {
  const pending = queue.pending.get(id);
  if (pending) return pending;
  if (queue.pending.size >= 96) return Promise.resolve(null);

  const task = (async () => {
    if (queue.active >= 4) await new Promise<void>(resolve => queue.waiting.push(resolve));
    else queue.active++;
    try {
      const sources = known ?? await listKnownFaviconSourcesForLink(id);
      if (!sources[0] || !isRemoteFaviconSource(sources[0])) return null;
      return await refill(id, sources, force);
    } finally {
      const next = queue.waiting.shift();
      if (next) next();
      else queue.active--;
    }
  })().catch(() => null).finally(() => queue.pending.delete(id));
  queue.pending.set(id, task);
  return task;
}
