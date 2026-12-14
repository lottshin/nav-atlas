import type { LookupFunction } from "node:net";
import { expect, it, vi } from "vitest";
import { fetchModelJson, fetchSafeRemote, UnsafeRemoteUrlError } from "@/lib/ssrf-guard";

const mock = vi.hoisted(() => ({ lookup: vi.fn(), sent: [] as string[], closed: 0 }));
vi.mock("node:dns/promises", () => ({ lookup: mock.lookup }));
vi.mock("undici", () => ({
  Agent: class {
    constructor(readonly options: { connect: { lookup: LookupFunction } }) {}
    async close() { mock.closed++; }
  },
  fetch: async (url: URL, init: { dispatcher: { options: { connect: { lookup: LookupFunction } } } }) => {
    await new Promise<void>((resolve, reject) => {
      init.dispatcher.options.connect.lookup(url.hostname, { all: true }, (err, addresses) => {
        if (err) return reject(err);
        if (!Array.isArray(addresses)) return reject(new Error("Expected an address list"));
        mock.sent.push(...addresses.map(entry => entry.address));
        resolve();
      });
    });
    return Response.redirect("https://next.test/");
  }
}));

it("connects only to the checked addresses and reviews a redirect before any further request", async () => {
  mock.lookup.mockResolvedValueOnce([{ address: "93.184.216.34", family: 4 }])
    .mockResolvedValueOnce([{ address: "127.0.0.1", family: 4 }]);
  await expect(fetchSafeRemote("https://first.test/")).rejects.toBeInstanceOf(UnsafeRemoteUrlError);
  expect(mock.lookup.mock.calls.map(call => call[0])).toEqual(["first.test", "next.test"]);
  expect(mock.sent).toEqual(["93.184.216.34"]);
  expect(mock.closed).toBe(1);
});

it("applies the discovery deadline to DNS as well as the connection", async () => {
  const controller = new AbortController();
  mock.lookup.mockImplementationOnce(() => new Promise(() => {}));
  const listing = fetchModelJson("https://catalog.example/models", {}, controller.signal);
  controller.abort();
  await expect(listing).rejects.toMatchObject({ name: "AbortError" });
});
