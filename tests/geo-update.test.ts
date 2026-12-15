import { afterEach, expect, it, vi } from "vitest";
import { gzipSync } from "node:zlib";
import { Readable } from "node:stream";
import { pack } from "tar-stream";
import { downloadFreeCity, requestCity, unpackCity } from "@/lib/geo-download";
import { proxyInfo, regionCodes } from "@/lib/traffic-geo";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const license = { account:"123", key:"unit-test-only" };

it("uses an anonymous monthly download, waiting for the next edition when the current one is missing", async () => {
  const date = new Date("2026-01-01T00:10:00Z");
  const stub = vi.fn().mockResolvedValue(new Response(null,{status:404}));
  vi.stubGlobal("fetch",stub);
  await downloadFreeCity(date.getTime(),date);
  expect(stub).not.toHaveBeenCalled();
  await downloadFreeCity(Date.parse("2025-12-01"),date);
  expect(stub).toHaveBeenCalledTimes(1);
  expect(stub.mock.calls[0][0]).toBe("https://download.db-ip.com/free/dbip-city-lite-2026-01.mmdb.gz");
  expect(stub.mock.calls[0][1].headers).toBeUndefined();
  await expect(downloadFreeCity(undefined,date)).rejects.toThrow("freeDownload");
  expect(stub.mock.calls[2][0]).toContain("2025-12.mmdb.gz");
});

it("maps name-only subdivisions without guessing for unknown locations", () => {
  expect(regionCodes("CN",undefined,"Jilin")).toEqual({country:"CN",province:"JL"});
  expect(regionCodes("CN",undefined,"Inner Mongolia")).toEqual({country:"CN",province:"NM"});
  expect(regionCodes("CN",undefined,"Unknown")).toEqual({country:"CN"});
  expect(regionCodes("US",undefined,"Jilin")).toEqual({country:"US"});
});

it("keeps authorization at MaxMind and only follows the expected HTTPS redirect", async () => {
  const storage = "https://mm-prod-geoip-databases.a2649acb697e2c09b632799562c076f2.r2.cloudflarestorage.com";
  const stub = vi.fn()
    .mockResolvedValueOnce(Response.redirect(storage+"/signed",302))
    .mockResolvedValueOnce(new Response(null,{status:200}))
    .mockResolvedValueOnce(Response.redirect("https://example.org/download",302));
  vi.stubGlobal("fetch",stub);
  await requestCity(license,"HEAD");
  expect(stub.mock.calls[0][1].headers.authorization).toMatch(/^Basic /);
  expect(stub.mock.calls[1][1].headers).toBeUndefined();
  expect(stub.mock.calls[1][1].method).toBe("HEAD");
  await expect(requestCity(license,"GET")).rejects.toThrow("redirect");
  expect(stub).toHaveBeenCalledTimes(3);
});

async function archive(...names: string[]) {
  const stream = pack();
  for (const name of names) stream.entry({name},Buffer.from("sample"));
  stream.finalize();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    if (!Buffer.isBuffer(chunk)) throw new Error("Expected a binary tar stream");
    chunks.push(chunk);
  }
  return Readable.from([gzipSync(Buffer.concat(chunks))]);
}

it("extracts a single regular City file and refuses ambiguous archives", async () => {
  const name = "GeoLite2-City_20260312/GeoLite2-City.mmdb";
  expect(await unpackCity(await archive("LICENSE.txt",name))).toEqual(Buffer.from("sample"));
  await expect(unpackCity(await archive("GeoLite2-Country.mmdb"))).rejects.toThrow();
  await expect(unpackCity(await archive(name,name))).rejects.toThrow();
  await expect(unpackCity(Readable.from(["broken"]))).rejects.toThrow();
});

it("reports proxy trust separately from header presence and never returns an address", () => {
  vi.stubEnv("NAV_TRUST_PROXY","false");
  const headers = new Headers({"x-real-ip":"81.2.69.160"});
  expect(proxyInfo(headers)).toEqual({trusted:false,address:"public"});
  vi.stubEnv("NAV_TRUST_PROXY","true");
  expect(proxyInfo(new Headers({"x-forwarded-for":"81.2.69.160"}))).toEqual({trusted:true,address:"missing"});
  expect(proxyInfo(new Headers({"x-real-ip":"127.0.0.1"}))).toEqual({trusted:true,address:"invalid"});
});
