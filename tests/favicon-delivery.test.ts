import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/favicon/route";
import { readLocalFavicon, resolveCachedFavicon } from "@/lib/favicon-cache";
import { listKnownFaviconSourcesForLink } from "@/lib/favicon-route";
import { preferredFaviconSources } from "@/lib/favicon-sources";

const work = vi.hoisted(() => [] as (() => Promise<unknown>)[]);
vi.mock("next/server", async original => ({
  ...await original<typeof import("next/server")>(),
  after: (task: Promise<unknown> | (() => Promise<unknown>)) => {
    work.push(typeof task === "function" ? task : () => task);
  }
}));
vi.mock("@/lib/env", () => ({ getStorageMode: () => "database" }));
vi.mock("@/lib/search", () => ({ fileSnapshot: vi.fn() }));
vi.mock("@/lib/metadata", () => ({ refreshLinkMetadata: vi.fn() }));
vi.mock("@/lib/favicon-route", () => ({ listKnownFaviconSourcesForLink: vi.fn() }));
vi.mock("@/lib/favicon-preferences", () => ({ rememberPreferredFaviconSource: vi.fn() }));
vi.mock("@/lib/favicon-cache", () => ({
  readLocalFavicon: vi.fn(), resolveCachedFavicon: vi.fn(), warmCachedFavicon: vi.fn()
}));

const first = "https://directory.test/custom.png";
const backup = "https://directory.test/favicon.ico";
const image = { kind: "hit" as const, stale: false, body: Buffer.from("icon"), contentType: "image/png", fetchedAt: "" };
const request = () => GET(new Request("https://app.test/api/favicon?linkId=id&auto=1"));

beforeEach(() => {
  vi.mocked(listKnownFaviconSourcesForLink).mockResolvedValue([first, backup]);
  vi.mocked(readLocalFavicon).mockResolvedValue(null);
  vi.mocked(resolveCachedFavicon).mockResolvedValue(image);
});
afterEach(async () => {
  await Promise.all(work.splice(0).map(task => task()));
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("serves the cached alternative immediately while checking the preferred icon after the response", async () => {
  vi.mocked(readLocalFavicon).mockImplementation(async url => url === backup ? image : null);
  const result = await request();
  expect(await result.text()).toBe("icon");
  expect(result.headers.get("x-favicon-cache")).toBe("hit");
  expect(resolveCachedFavicon).not.toHaveBeenCalled();
  expect(work).toHaveLength(1);
});

it("serves a stale file before starting revalidation and retains the image sandbox", async () => {
  vi.mocked(readLocalFavicon).mockResolvedValue({ ...image, stale: true });
  const result = await request();
  expect(result.headers.get("x-favicon-cache")).toBe("stale-hit");
  expect(result.headers.get("content-security-policy")).toContain("sandbox");
  expect(resolveCachedFavicon).not.toHaveBeenCalled();
  expect(work).toHaveLength(1);
});

it("bounds the cold wait and coalesces concurrent requests without caching the temporary miss", async () => {
  vi.useFakeTimers();
  let finish!: (value: typeof image) => void;
  const remote = new Promise<typeof image>(resolve => { finish = resolve; });
  vi.mocked(resolveCachedFavicon).mockReturnValue(remote);
  const responses = Promise.all([request(), request()]);
  await vi.advanceTimersByTimeAsync(251);
  try {
    for (const response of await responses) {
      expect(response.status).toBe(204);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(resolveCachedFavicon).toHaveBeenCalledTimes(1);
  } finally { finish(image); }
});

it("does not treat an unknown source as an automatic request", async () => {
  const result = await GET(new Request("https://app.test/api/favicon?linkId=id&auto=1&source=https://unknown.test/"));
  expect(result.status).toBe(404);
  expect(resolveCachedFavicon).not.toHaveBeenCalled();
});

it("respects a manual icon and never revives an old preference after the site changes", () => {
  const site = { url: "https://directory.test", icon: "/icons/own.png", faviconUrl: first };
  expect(preferredFaviconSources(site, backup).slice(0,2)).toEqual([site.icon, backup]);
  expect(preferredFaviconSources(site, "https://old.test/a.png")).not.toContain("https://old.test/a.png");
});
