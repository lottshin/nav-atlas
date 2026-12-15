import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { writeFileAtomic } from "./atomic-fs";
import { getAuthSecret } from "./auth-env";
import { cityInfo, cityReader, freeCity, geoPath, installCity, proxyInfo, publicAddress, resolveCity } from "./traffic-geo";
import { downloadCity, downloadFreeCity, requestCity, type License } from "./geo-download";

const day = 86400000;
type Config = (License & {provider?:"maxmind"} | {provider:"dbip"}) & { checked?: number; revision?: string; failure?: string };
const configPath = () => geoPath("maxmind.enc");
const encryptionKey = () => createHmac("sha256", getAuthSecret()).update("nav-atlas:maxmind:v1").digest();
type State = { busy?: boolean; timer?: NodeJS.Timeout; installing?: boolean; installError?: string; progress?:number };
const host = globalThis as typeof globalThis & { atlasGeoUpdates?: State };
const state = host.atlasGeoUpdates ??= {} as State;

async function readConfig(): Promise<Config | null> {
  try {
    const blob = await readFile(configPath());
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), blob.subarray(0,12));
    decipher.setAuthTag(blob.subarray(12,28));
    return JSON.parse(Buffer.concat([decipher.update(blob.subarray(28)), decipher.final()]).toString());
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error("locked");
  }
}
async function save(config: Config) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const bytes = Buffer.concat([cipher.update(JSON.stringify(config)), cipher.final()]);
  await writeFileAtomic(configPath(), Buffer.concat([iv, cipher.getAuthTag(), bytes]));
}

export async function geoDetails(headers: Headers) {
  const config = await readConfig().catch(() => undefined);
  const database = await cityInfo();
  const proxy = proxyInfo(headers);
  const address = proxy.trusted && publicAddress(headers);
  const test = database.state === "ready" ? await resolveCity(address || "81.2.69.160") : undefined;
  return { database, proxy, test, sample:!address, configured:!!config, locked:config === undefined,
    provider:config ? config.provider || "maxmind" : undefined,
    installing:!!state.installing, installError:state.installError, progress:state.installing ? state.progress : undefined,
    checked:config?.checked, failure:config?.failure, busy:!!state.busy };
}
export type GeoDetails = Awaited<ReturnType<typeof geoDetails>>;

export async function exclusive<T>(job: () => Promise<T>) {
  if (state.busy) throw new Error("busy");
  state.busy = true;
  try { return await job(); } finally { state.busy = false; }
}

export async function disconnect() {
  await exclusive(() => rm(configPath(), { force:true }));
}

export async function checkUploadProvider(bytes: Buffer) {
  const config = await readConfig();
  if (!config) return;
  const expected = config.provider==="dbip" ? freeCity : "GeoLite2-City";
  if (cityReader(bytes).metadata.databaseType!==expected) throw new Error("switchProvider");
}

export function updateGeo(license?: License | "dbip", scheduled = false) {
  return exclusive(async () => {
    const config: Config | null = license==="dbip" ? {provider:"dbip"} : license ?? await readConfig();
    if (!config) {
      if (scheduled) return;
      throw new Error("license");
    }
    if (scheduled && config.checked && Date.now() - config.checked < day) return;
    const current = await cityInfo();
    // A free subscription must never silently replace a paid edition.
    if (current.name === "GeoIP2-City") throw new Error("edition");
    if (scheduled && current.name && (current.name===freeCity)!==(config.provider==="dbip")) return;
    try {
      if (config.provider==="dbip") {
        await mkdir(geoPath("."), {recursive:true, mode:0o700});
        const bytes = await downloadFreeCity(current.name===freeCity ? current.version : undefined, new Date(),
          percent => { state.progress = percent; });
        const changed = bytes && await installCity(bytes,freeCity);
        await save({provider:"dbip",checked:Date.now()});
        return changed ? "updated" : "current";
      }
      const head = await requestCity(config,"HEAD");
      const revision = head.headers.get("last-modified") || undefined;
      let changed = false;
      if (!scheduled || current.state !== "ready" || !revision || config.revision !== revision) {
        changed = await installCity(await downloadCity(config), "GeoLite2-City");
      }
      await save({ account:config.account, key:config.key, revision, checked:Date.now() });
      return changed ? "updated" : "current";
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      const failure = ["license","quota","older","size","invalid","redirect"].includes(message) ? message :
        config.provider==="dbip" ? "freeDownload" : "download";
      // Only record a failed check against an existing subscription.
      if (!license) await save({ ...config, checked:Date.now(), failure });
      throw new Error(failure);
    }
  });
}

// Large downloads can outlive a reverse proxy's request timeout. The UI polls
// the same process that runs scheduled updates, even after closing the dialog.
export async function startFreeInstall() {
  const config = await readConfig();
  const db = await cityInfo();
  if (config && config.provider!=="dbip" || db.name && db.name!==freeCity) throw new Error("edition");
  if (state.busy || state.installing) throw new Error("busy");
  state.installing = true;
  state.progress = 0;
  state.installError = undefined;
  void updateGeo("dbip").catch(() => { state.installError = "freeDownload"; })
    .finally(() => { state.installing = false; });
}

export function startGeoUpdates() {
  if (state.timer) return;
  const tick = () => { void updateGeo(undefined,true).catch(() => {}); };
  state.timer = setInterval(tick, 30 * 60_000);
  state.timer.unref();
  setTimeout(tick, 30_000).unref();
}
