import "server-only";
import { createHash } from "node:crypto";

// HyperLogLog: combine days by register maxima, never by adding their UVs.
// Persist only the sketch, not browser tokens or a list of their hashes.
const size = 16384;
export function registers(encoded?: string) {
  const buffer = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(size);
  if (buffer.length !== size) throw new Error("Invalid traffic sketch");
  return buffer;
}

export function addBrowser(sketch: Buffer, browser: string) {
  const hash = createHash("sha256").update(browser).digest();
  const slot = hash.readUInt16BE(0) % size;
  sketch[slot] = Math.max(sketch[slot], 1 + Math.clz32(hash.readUInt32BE(2)));
}

export function countBrowsers(sketch: Buffer, mergeInto?: Buffer) {
  let zeros = 0, sum = 0;
  for (let i = 0; i < size; i++) {
    const rank = sketch[i];
    if (mergeInto && rank > mergeInto[i]) mergeInto[i] = rank;
    if (!rank) zeros++;
    sum += 2 ** -rank;
  }
  const estimate = (0.7213 / (1 + 1.079 / size)) * size * size / sum;
  return Math.round(zeros && estimate <= 2.5 * size ? size * Math.log(size / zeros) : estimate);
}
