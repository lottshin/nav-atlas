import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchModelJson, fetchSafeRemote } from "@/lib/ssrf-guard";

const mock = vi.hoisted(() => ({ lookup: vi.fn(), send: vi.fn(), close: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: mock.lookup }));
vi.mock("undici", () => ({
  Agent: class {
    constructor(readonly options: unknown) {}
    close = mock.close;
  },
  ProxyAgent: class {
    constructor(readonly proxy: string) {}
    close = mock.close;
  },
  fetch: mock.send
}));

const proxy = "http://127.0.0.1:7897";
const site = "https://example.org/gallery";
const external = "93.184.216.34";
const ip = (address: string) => ({ address, family: 4 });
const records = (...addresses: string[]) => Response.json({
  Status: 0, Answer: addresses.map(data => ({ type: 1, data }))
}, { headers: { "content-type": "application/dns-json" } });

describe("intake-only DNS fallback", () => {
  beforeEach(() => {
    vi.stubEnv("NAV_INTAKE_DNS_PROXY", proxy);
    vi.stubEnv("NAV_MODEL_PROXY", "");
    vi.stubEnv("NAV_MODEL_PROXY_BASES", "");
    mock.lookup.mockReset().mockResolvedValue([ip("198.18.0.8"), ip("198.19.0.20")]);
    mock.close.mockReset().mockResolvedValue(undefined);
    mock.send.mockReset();
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("sends only the hostname to the fixed resolver, then pins the validated IP under the original TLS name", async () => {
    mock.send.mockResolvedValueOnce(records(external)).mockResolvedValueOnce(new Response("ok"));
    const { response, finalUrl } = await fetchSafeRemote(site, { intake: true, headers: { "X-Site-Only": "example" } });
    expect(finalUrl).toBe(site);
    expect(await response.text()).toBe("ok");
    expect(mock.send).toHaveBeenCalledTimes(2);
    const [[lookup, dns], [target, page]] = mock.send.mock.calls;
    const resolver = new URL(lookup);
    expect(resolver.origin + resolver.pathname).toBe("https://cloudflare-dns.com/dns-query");
    expect(Object.fromEntries(resolver.searchParams)).toEqual({ name: "example.org", type: "A" });
    expect(new URL(dns.dispatcher.proxy).origin).toBe(proxy);
    expect(dns.redirect).toBe("error");
    const headers = new Headers(dns.headers);
    for (const key of ["authorization", "x-api-key", "cookie", "x-site-only"]) expect(headers.has(key)).toBe(false);
    expect(target.href).toBe(site);
    expect(page.redirect).toBe("manual");
    const done = vi.fn();
    page.dispatcher.options.connect.lookup(target.hostname, { all: true }, done);
    expect(done).toHaveBeenCalledWith(null, [ip(external)]);
    expect(mock.close).toHaveBeenCalledTimes(2);
  });

  it("does not affect ordinary page requests, model requests or already public DNS answers", async () => {
    await expect(fetchSafeRemote(site)).rejects.toThrow();
    await expect(fetchModelJson(site, {}, AbortSignal.timeout(1000))).rejects.toThrow();
    mock.lookup.mockResolvedValueOnce([ip(external)]);
    mock.send.mockResolvedValueOnce(new Response("ok"));
    await fetchSafeRemote(site, { intake: true });
    expect(mock.send).toHaveBeenCalledTimes(1);
    expect(mock.send.mock.calls[0][0].href).toBe(site);
  });

  it("never sends a DNS query for a blocked target, mixed DNS or an untrusted proxy setting", async () => {
    for (const url of [
      "https://127.0.0.1/", "https://198.18.0.5/", "https://server.local/", "https://metadata/",
      "https://host.test/", "https://host.lan/", "https://intranet/", "http://example.org/",
      "https://example.org:8443/", "https://user@example.org/"
    ]) await expect(fetchSafeRemote(url, { intake: true })).rejects.toThrow();
    for (const answer of [[], [ip("10.0.0.7")], [ip("198.18.0.3"), ip(external)]]) {
      mock.lookup.mockResolvedValueOnce(answer);
      await expect(fetchSafeRemote(site, { intake: true })).rejects.toThrow();
    }
    for (const setting of ["", "http://proxy.example:7897", "http://user@127.0.0.1:7897"]) {
      vi.stubEnv("NAV_INTAKE_DNS_PROXY", setting);
      await expect(fetchSafeRemote(site, { intake: true })).rejects.toThrow();
    }
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("rejects incomplete, oversized or unsafe resolver answers instead of falling back to the synthetic address", async () => {
    for (const reply of [
      records(), records("not-an-ip"), records("198.19.1.5"), records(external, "10.0.0.8"),
      Response.json({ Status: 3, Answer: [{ type: 1, data: external }] }),
      Response.redirect("https://elsewhere.example/"),
      Response.json({ Status: 0, Answer: [{ type: 1, data: external }], padding: "x".repeat(32768) }),
      Response.json({ Status: 0, Answer: [{ type: 5, data: "example.net" }] })
    ]) {
      mock.send.mockClear().mockResolvedValueOnce(reply);
      await expect(fetchSafeRemote(site, { intake: true })).rejects.toThrow();
      expect(mock.send).toHaveBeenCalledTimes(1);
    }
  });

  it("does not start a fallback request after the intake deadline", async () => {
    const controller = new AbortController();
    let answer!: (addresses: ReturnType<typeof ip>[]) => void;
    mock.lookup.mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
    const pending = fetchSafeRemote(site, { intake: true, signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    answer([ip("198.18.0.8")]);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("validates a redirected site independently and blocks a nonpublic second answer", async () => {
    mock.send.mockResolvedValueOnce(records(external))
      .mockResolvedValueOnce(Response.redirect("https://next.example.org/"))
      .mockResolvedValueOnce(records("169.254.169.254"));
    await expect(fetchSafeRemote(site, { intake: true })).rejects.toThrow();
    expect(mock.send).toHaveBeenCalledTimes(3);
    expect(new URL(mock.send.mock.calls[2][0]).searchParams.get("name")).toBe("next.example.org");
  });
});
