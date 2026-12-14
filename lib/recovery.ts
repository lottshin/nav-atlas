import "server-only";
import { getStore, captureBackup } from "./repository";
import { day, listArchives, readArchive, trashIdentity, trimArchives } from "./recovery-files";

const state = globalThis as typeof globalThis & {
  navRecoveryTimer?: ReturnType<typeof setInterval>;
  navRecoveryWork?: Promise<void>;
};

export async function recoveryIndex() {
  const [entries, store] = await Promise.all([listArchives(), getStore()]);
  const active = new Set([...store.links.map(s => "site:" + s.id), ...store.categories.map(c => "category:" + c.id)]);
  const trash = [];
  let unreadable = 0;
  for (const entry of entries) {
    if (!entry.expires || entry.expires <= Date.now()) continue;
    try {
      const data = await readArchive(entry.key);
      const ref = trashIdentity(data);
      // Ignore an interrupted deletion or the leftover file of a completed restore.
      if (active.has(ref)) continue;
      active.add(ref);
      const link = data.links[0];
      const category = data.categories[0];
      trash.push({ ...entry, title: link ? link.title || link.url : category.name,
        detail: link ? [category?.name, link.normalizedDomain].filter(Boolean).join(" · ") : category.slug });
    } catch { unreadable++; }
  }
  return { trash, backups: entries.filter(e => !e.expires), unreadable };
}

export type RecoveryIndex = Awaited<ReturnType<typeof recoveryIndex>>;

// On restart, catch up once, then check hourly without keeping Node alive.
export function maintainBackups() {
  return state.navRecoveryWork ??= (async () => {
    const last = (await listArchives()).find(a => a.kind === "daily");
    if (!last || Date.now() - last.created >= day) await captureBackup("daily");
    await trimArchives();
  })().finally(() => { state.navRecoveryWork = undefined; });
}

export function startBackups() {
  if (state.navRecoveryTimer) return;
  function tick() {
    void maintainBackups().catch(() => console.error("Nav Atlas: could not create or rotate directory backups."));
  }
  tick();
  state.navRecoveryTimer = setInterval(tick, 3600000);
  state.navRecoveryTimer.unref();
}
