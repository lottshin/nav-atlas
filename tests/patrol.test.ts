import { afterEach, expect, it, vi } from "vitest";
import { fetchSafeRemote } from "@/lib/ssrf-guard";
import { configurePatrol, patrolBatch, patrolQueue, runPatrol, startPatrol } from "@/lib/patrol";
import { getLinkRecords, storeLinkChecks } from "@/lib/repository";
import { runLinkHealthCheck } from "@/lib/health";
import type { LinkRecord } from "@/lib/types";

const fake = vi.hoisted(() => ({ config: '{"enabled":false}' }));
vi.mock("@/lib/repository", () => ({ getLinkRecords: vi.fn(), storeLinkChecks: vi.fn() }));
vi.mock("@/lib/atomic-fs", () => ({ writeFileAtomic: async (_path: string, data:string) => { fake.config = data; } }));
vi.mock("node:fs", () => ({ promises: { readFile: async () => fake.config } }));
vi.mock("@/lib/ssrf-guard", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/ssrf-guard")>(),
  fetchSafeRemote: vi.fn(async () => ({ response: new Response(null, { status: 404 }) }))
}));

const now = Date.parse("2026-12-13T00:00:00Z");
function site(id: string, days?: number, status = "healthy") {
  return { id, url: "https://example.org/" + id, faviconUrl: null, status,
    lastCheckedAt: days === undefined ? null : new Date(now - days * 86400000).toISOString()
  } as LinkRecord;
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("prioritizes unchecked and oldest records without retrying recent warnings", () => {
  const rows = [site("recent",.1,"broken"), site("rest",5), site("old",7), site("new"), site("retry",1,"warning")];
  expect(patrolQueue(rows, "due", now).map(row => row.id)).toEqual(["new", "old", "retry"]);
  expect(patrolQueue(rows, "review", now).map(row => row.id)).toEqual(["retry", "recent"]);
});

it("does not mark restricted or temporary responses as missing pages", async () => {
  for (const status of [202, 204, 403, 429, 503, 404, 410]) {
    vi.mocked(fetchSafeRemote).mockImplementation(async () => ({
      response: new Response(null, { status }), finalUrl: "https://example.org/"
    }));
    const result = await runLinkHealthCheck(site("x"));
    expect(result.status).toBe(status === 404 || status === 410 ? "broken" : "warning");
  }
});

it("uses the guarded resolver for the page and declared icon, without treating an HTML fallback as an image", async () => {
  const fetch = vi.mocked(fetchSafeRemote);
  fetch.mockImplementation(async (url, options) => {
    expect(options?.intake).toBe(true);
    return { response: new Response('<title>Test</title><link rel="icon" href="/actual.png">', {
      headers: { "content-type": "text/html" }
    }), finalUrl: String(url) };
  });
  const result = await runLinkHealthCheck(site("x"));
  expect(fetch.mock.calls.map(call => call[0])).toEqual(["https://example.org/x", "https://example.org/actual.png", "https://example.org/actual.png"]);
  expect(result).toMatchObject({ httpStatus: 200, status: "warning", titleStatus: "ok", faviconStatus: "error" });
});

it("runs the details group and reports only results accepted by the repository", async () => {
  const links = ["one","two","three"].map(id => ({...site(id, 3, "warning"), httpStatus:200}));
  vi.mocked(getLinkRecords).mockResolvedValue(links);
  vi.mocked(fetchSafeRemote).mockResolvedValue({ response: new Response(null,{status:202}), finalUrl:"https://example.org/" });
  vi.mocked(storeLinkChecks).mockImplementationOnce(async (items, accepted) => {
    expect(items.map(r => r.id)).toEqual(["one","three"]);
    accepted?.add("three");
    return 1;
  });
  const report = await patrolBatch("details", ["one","three"]);
  expect(report?.results.map(r => r.id)).toEqual(["three"]);
});

it("checks only after opt-in, one batch per tick even if registered twice, then stops", async () => {
  vi.useFakeTimers();
  vi.mocked(getLinkRecords).mockResolvedValue(Array.from({length:11},(_,i)=>site(String(i))));
  vi.mocked(storeLinkChecks).mockImplementation(async checks => checks.length);
  startPatrol();
  startPatrol();
  await vi.advanceTimersByTimeAsync(300000);
  expect(getLinkRecords).not.toHaveBeenCalled();
  await configurePatrol(true);
  await vi.advanceTimersByTimeAsync(300000);
  expect(storeLinkChecks).toHaveBeenCalledTimes(1);
  expect(vi.mocked(storeLinkChecks).mock.calls[0][0]).toHaveLength(8);
  await configurePatrol(false);
  await vi.advanceTimersByTimeAsync(300000);
  expect(storeLinkChecks).toHaveBeenCalledTimes(1);
  const first = runPatrol("single", "3");
  expect(await runPatrol("all")).toBeNull();
  expect(await first).toBe(1);
  vi.clearAllTimers();
  delete (globalThis as { atlasPatrolTimer?: unknown }).atlasPatrolTimer;
});
