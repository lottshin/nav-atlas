import "server-only";
import { readFile, stat } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { Reader, type CityResponse } from "mmdb-lib";
import { isPrivateOrReservedIp } from "./ssrf-guard";
import { writeFileAtomic } from "./atomic-fs";
import { localNames } from "./provinces";

export const freeCity = "DBIP-City-Lite";
const provinceNames = new Map(Object.entries(localNames).map(([code,names])=>[names[1].toLowerCase(),code]));
provinceNames.set("tibet","XZ");
provinceNames.set("nei mongol","NM");
provinceNames.set("inner mongol","NM");
provinceNames.set("shaanxi sheng","SN");

// Older city databases may still use the numeric subdivision codes.
const provinces: Record<string,string> = {
  11:"BJ",12:"TJ",13:"HE",14:"SX",15:"NM",21:"LN",22:"JL",23:"HL",31:"SH",32:"JS",
  33:"ZJ",34:"AH",35:"FJ",36:"JX",37:"SD",41:"HA",42:"HB",43:"HN",44:"GD",45:"GX",
  46:"HI",50:"CQ",51:"SC",52:"GZ",53:"YN",54:"XZ",61:"SN",62:"GS",63:"QH",64:"NX",
  65:"XJ",71:"TW",81:"HK",82:"MO"
};
const codes = new Set(Object.values(provinces));
export function regionCodes(country?: string, subdivision = "", name = "") {
  if (!country || !/^[A-Z]{2}$/.test(country)) return {};
  if (["HK","MO","TW"].includes(country)) return { country, province: country };
  const code = subdivision.replace(/^CN-/, "");
  const province = /^\d{2}$/.test(code) ? provinces[code] : code || provinceNames.get(name.toLowerCase()) || "";
  return country === "CN" && codes.has(province) ? { country, province } : { country };
}

type Database = { state: "ready"; reader: Reader<CityResponse>; installed: number } | { state: "missing" | "invalid" };
// Next bundles the public route, admin and scheduler separately in the same process.
const runtime = globalThis as typeof globalThis & { atlasGeo?: Promise<Database> };
export const geoPath = (file: string) => path.join(process.cwd(), "data", "geoip", file);
const database = () => runtime.atlasGeo ??= loadDatabase();
export const maxCityBytes = 160 * 1024 * 1024;
export function cityReader(bytes: Buffer) {
  if (!bytes.length || bytes.length > maxCityBytes) throw new Error("invalid");
  const reader = new Reader<CityResponse>(bytes);
  const m = reader.metadata;
  if (!["GeoLite2-City","GeoIP2-City",freeCity].includes(m.databaseType) || m.binaryFormatMajorVersion !== 2 ||
      ![4,6].includes(m.ipVersion) || !Number.isSafeInteger(m.nodeCount) || m.nodeCount < 1 ||
      m.searchTreeSize + 16 >= bytes.length || !(m.buildEpoch.getTime() > 0) ||
      m.buildEpoch.getTime() > Date.now() + 86400000) throw new Error("invalid");
  // Exercise both address families before replacing a working reader.
  reader.get("1.1.1.1");
  if (m.ipVersion === 6) reader.get("2001:218::");
  return reader;
}
async function loadDatabase(): Promise<Database> {
  try {
    const file = geoPath("City.mmdb");
    const info = await stat(file);
    if (info.size > maxCityBytes) return { state:"invalid" };
    return { state: "ready", reader: cityReader(await readFile(file)), installed: info.mtimeMs };
  } catch (e) {
    return { state: (e as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "invalid" };
  }
}

export async function cityInfo() {
  const db = await database();
  if (db.state !== "ready") return { state:db.state };
  const { databaseType, buildEpoch } = db.reader.metadata;
  return { state:db.state, name:databaseType, version:buildEpoch.getTime(), installed:db.installed };
}

export async function installCity(bytes: Buffer, expected?: string) {
  const reader = cityReader(bytes);
  const current = await cityInfo();
  const build = reader.metadata.buildEpoch.getTime();
  if (expected && reader.metadata.databaseType !== expected) throw new Error("invalid");
  if (current.name === reader.metadata.databaseType && current.version && build < current.version) throw new Error("older");
  if (expected && current.version === build && current.name === reader.metadata.databaseType) return false;
  await writeFileAtomic(geoPath("City.mmdb"), bytes);
  runtime.atlasGeo = Promise.resolve({ state:"ready", reader, installed:Date.now() });
  return true;
}

export async function geoStatus() {
  if (process.env.NAV_TRUST_PROXY !== "true") return "proxy";
  return (await database()).state;
}

export function publicAddress(headers: Headers) {
  const ip = headers.get("x-real-ip")?.trim();
  return ip && isIP(ip) && !isPrivateOrReservedIp(ip) ? ip : undefined;
}
export function proxyInfo(headers: Headers) {
  return { trusted:process.env.NAV_TRUST_PROXY === "true",
    address:publicAddress(headers) ? "public" : headers.has("x-real-ip") ? "invalid" : "missing" };
}
export async function lookupRegion(headers: Headers) {
  const ip = process.env.NAV_TRUST_PROXY === "true" && publicAddress(headers);
  return ip ? resolveCity(ip) : {};
}
export async function resolveCity(ip: string) {
  const db = await database();
  if (db.state !== "ready") return {};
  try {
    const hit = db.reader.get(ip);
    const sub = hit?.subdivisions?.[0];
    const codes = regionCodes(hit?.country?.iso_code, sub?.iso_code, sub?.names?.en);
    return db.reader.metadata.databaseType === freeCity ? { ...codes, dbip:true } : codes;
  } catch {
    return {};
  }
}
