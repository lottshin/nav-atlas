import "server-only";
import { createReadStream } from "node:fs";
import { appendFile, mkdir, readFile, rm } from "node:fs/promises";
import { geoPath, installCity, maxCityBytes } from "./traffic-geo";
import { unpackCity, unzipCity } from "./geo-download";
import { exclusive, checkUploadProvider } from "./geo-update";

type Upload = { id: string; offset: number; size: number; archive: boolean; gzip: boolean; timer?: NodeJS.Timeout };
const host = globalThis as typeof globalThis & { atlasCityUpload?: Upload };
const temp = () => geoPath(".upload");
async function discard() {
  clearTimeout(host.atlasCityUpload?.timer);
  delete host.atlasCityUpload;
  await rm(temp(), {force:true});
}

// One staging file per installation, never derived from user-provided filenames.
export async function uploadPart(headers: Headers, chunk: Buffer) {
  const id = headers.get("x-upload-id") || "";
  const offset = Number(headers.get("x-upload-offset"));
  const size = Number(headers.get("x-upload-size"));
  if (!/^[a-f0-9]{32}$/.test(id) || !Number.isSafeInteger(offset) || offset < 0 ||
    !Number.isSafeInteger(size) || size < 1 || size > maxCityBytes || !chunk.length || offset + chunk.length > size)
    throw new Error("size");
  return exclusive(async () => {
    if (offset === 0) {
      await mkdir(geoPath("."), { recursive:true, mode:0o700 });
      await discard();
      host.atlasCityUpload = { id, offset, size, archive:chunk[0]===31 && chunk[1]===139, gzip:headers.get("x-upload-format")==="mmdb.gz" };
    }
    const file = host.atlasCityUpload;
    if (!file || file.id !== id || file.offset !== offset || file.size !== size) throw new Error("interrupted");
    clearTimeout(file.timer);
    file.timer = undefined;
    try {
      await appendFile(temp(), chunk, {mode:0o600});
      file.offset += chunk.length;
      if (file.offset < size) {
        file.timer = setTimeout(() => {
          if (host.atlasCityUpload === file) void discard().catch(() => {});
        }, 120000);
        file.timer.unref();
        return false;
      }
      const unpack = file.gzip ? unzipCity : unpackCity;
      const bytes = file.archive ? await unpack(createReadStream(temp())) : await readFile(temp());
      await checkUploadProvider(bytes);
      await installCity(bytes);
      return true;
    } finally {
      if (!file.timer) await discard();
    }
  });
}
