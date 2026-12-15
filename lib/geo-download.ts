import "server-only";
import { createGunzip } from "node:zlib";
import { Readable, Transform } from "node:stream";
import { createWriteStream } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { extract } from "tar-stream";
import { geoPath, maxCityBytes } from "./traffic-geo";

export type License = { account: string; key: string };
const permalink = "https://download.maxmind.com/geoip/databases/GeoLite2-City/download?suffix=tar.gz";
const storage = "mm-prod-geoip-databases.a2649acb697e2c09b632799562c076f2.r2.cloudflarestorage.com";

// Keep Basic auth on the fixed MaxMind origin. The storage URL is signed separately.
export async function requestCity(license: License, method: "GET" | "HEAD") {
  const signal = AbortSignal.timeout(method === "HEAD" ? 15000 : 120000);
  const options = { method, signal, redirect:"manual", cache:"no-store" } as const;
  const auth = Buffer.from(license.account + ":" + license.key).toString("base64");
  let response = await fetch(permalink, { ...options, headers:{ authorization:"Basic " + auth } });
  if ([301,302,303,307,308].includes(response.status)) {
    const target = new URL(response.headers.get("location") || "/", permalink);
    await response.body?.cancel();
    if (target.origin !== "https://" + storage || target.username || target.password) throw new Error("redirect");
    response = await fetch(target, options);
  }
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error([401,403].includes(response.status) ? "license" : response.status === 429 ? "quota" : "download");
  }
  return response;
}

function limit(max: number, progress?: (bytes:number)=>void) {
  let total = 0;
  return new Transform({ transform(chunk, _, next) {
    total += chunk.length;
    progress?.(total);
    if (total > max) next(new Error("size"));
    else next(null, chunk);
  }});
}

// Only collect one regular MMDB entry. Archive paths are never written to disk.
export async function unpackCity(stream: Readable) {
  const tar = extract();
  let data: Buffer | undefined, offset = 0;
  tar.on("entry", (header, file, next) => {
    file.on("error", next);
    if (header.type !== "file" || !/^(?:[^/]+\/)?(?:GeoLite2|GeoIP2)-City\.mmdb$/.test(header.name)) {
      file.on("end", next);
      file.resume();
      return;
    }
    if (data || !header.size || header.size > maxCityBytes) return next(new Error("invalid"));
    const buffer = data = Buffer.alloc(header.size);
    file.on("data", chunk => {
      if (!Buffer.isBuffer(chunk)) return next(new Error("invalid"));
      offset += chunk.copy(buffer, offset);
    });
    file.on("end", next);
  });
  await pipeline(stream, limit(maxCityBytes), createGunzip(), limit(maxCityBytes + 1024 * 1024), tar);
  if (!data || offset !== data.length) throw new Error("invalid");
  return data;
}

export async function downloadCity(license: License) {
  const response = await requestCity(license, "GET");
  if (!response.body) throw new Error("download");
  if (Number(response.headers.get("content-length")) > maxCityBytes) {
    await response.body.cancel();
    throw new Error("size");
  }
  return unpackCity(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream));
}

export function cityMonth(date = new Date(), offset = 0) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)).toISOString().slice(0,7);
}

// Bound the decompression and avoid buffering compressed and decompressed copies together.
export async function unzipCity(stream: Readable, progress?: (bytes:number)=>void) {
  const target = geoPath(".city-unpacked");
  try {
    await pipeline(stream, limit(maxCityBytes,progress), createGunzip(), limit(maxCityBytes),
      createWriteStream(target, { mode:0o600 }));
    return await readFile(target);
  } finally {
    await rm(target, {force:true});
  }
}

export async function downloadFreeCity(installed?: number, now = new Date(), progress?: (percent:number)=>void) {
  const active = installed ? new Date(installed).toISOString().slice(0,7) : "";
  for (const month of [cityMonth(now), cityMonth(now,-1)]) {
    if (month <= active) return;
    const url = "https://download.db-ip.com/free/dbip-city-lite-" + month + ".mmdb.gz";
    for (let attempt=0;attempt<2;attempt++) {
      const signal = AbortSignal.timeout(600000);
      progress?.(0);
      try {
        const response = await fetch(url, {signal, redirect:"error", cache:"no-store"});
        if (response.status===404) { await response.body?.cancel(); break; }
        if (response.status!==200 || !response.body) {
          await response.body?.cancel();
          throw new Error(response.status>=500 ? "retry" : "freeDownload");
        }
        const length = Number(response.headers.get("content-length"));
        return await unzipCity(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream),
          count => { if (length>0) progress?.(Math.min(99,Math.floor(100*count/length))); });
      } catch (error) {
        if (attempt || !(error instanceof TypeError || (error instanceof Error &&
            ["retry","terminated","Premature close"].includes(error.message)))) throw error;
      }
    }
  }
  throw new Error("freeDownload");
}
