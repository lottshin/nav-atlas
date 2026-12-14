import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertSafeModelUrl, fetchModelJson, fetchSafeRemote } from "@/lib/ssrf-guard";

const mock = vi.hoisted(() => ({
  lookup: vi.fn(), send: vi.fn(), proxy: vi.fn(), close: vi.fn()
}));
vi.mock("node:dns/promises", () => ({ lookup: mock.lookup }));
vi.mock("undici", () => ({
  Agent: class {
    constructor(readonly options: unknown) {}
    close = mock.close;
  },
  ProxyAgent: class {
    constructor(proxy: string) { mock.proxy(new URL(proxy).origin); }
    close = mock.close;
  },
  fetch: mock.send
}));

const base = "https://model.test/v1";
const secondary = "https://secondary.test/v1beta";
const proxy = "http://127.0.0.1:7897";
const ip = (address: string) => ({ address, family: 4 });
const headers = { Authorization: "Bearer fixture-only" };
function request(url: string, body?: unknown) {
  return fetchModelJson(url, headers, AbortSignal.timeout(1000), body);
}

describe("model gateway with a local DNS proxy", () => {
  beforeEach(() => {
    vi.stubEnv("NAV_MODEL_PROXY", proxy);
    vi.stubEnv("NAV_MODEL_PROXY_BASES", base + "," + secondary);
    mock.lookup.mockReset().mockResolvedValue([ip("198.18.1.94"), ip("198.19.2.3")]);
    mock.send.mockReset().mockImplementation(() => Response.json({ data: [] }));
    mock.proxy.mockReset();
    mock.close.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("accepts the same base at save time without sending an authenticated request", async () => {
    expect((await assertSafeModelUrl(base)).href).toBe(base);
    expect((await assertSafeModelUrl(secondary)).href).toBe(secondary);
    await expect(assertSafeModelUrl(base + "/other")).rejects.toThrow();
    expect(mock.send).not.toHaveBeenCalled();
  });

  it.each([
    [base + "/models", "GET"],
    [base + "/models?limit=100&after_id=page-two", "GET"],
    [base + "/chat/completions", "POST"],
    [base + "/messages", "POST"],
    [base + "/responses", "POST"],
    [secondary + "/models/demo:generateContent", "POST"]
  ])("tunnels %s without replacing its TLS hostname or following redirects", async (url, method) => {
    await expect(request(url, method === "POST" ? { input: "hello" } : undefined)).resolves.toMatchObject({ ok: true });
    expect(mock.proxy).toHaveBeenCalledWith(proxy);
    const [target, init] = mock.send.mock.calls[0];
    expect(target.href).toBe(url);
    expect(init).toMatchObject({ method, redirect: "error", headers });
    expect(mock.close).toHaveBeenCalledOnce();
  });

  it("preserves address pinning for real public DNS answers, including on a listed gateway", async () => {
    mock.lookup.mockResolvedValueOnce([ip("93.184.216.34")]);
    await request(base + "/models");
    expect(mock.proxy).not.toHaveBeenCalled();
    const done = vi.fn();
    mock.send.mock.calls[0][1].dispatcher.options.connect.lookup("model.test", { all: true }, done);
    expect(done).toHaveBeenCalledWith(null, [ip("93.184.216.34")]);
  });

  it("does not authorize arbitrary paths, sites, ports, credentials or plain page requests", async () => {
    for (const endpoint of [
      "https://other.test/v1/models", "https://model.test:8443/v1/models",
      "https://model.test.extraneous.test/v1/models", "https://user@model.test/v1/models",
      "http://model.test/v1/models", base + "0/models", base + "/extra/models", base + "/other"
    ]) await expect(request(endpoint)).rejects.toThrow();
    await expect(request(base + "/chat/completions")).rejects.toThrow();
    await expect(request(base + "/models", { input: "hello" })).rejects.toThrow();
    await expect(fetchSafeRemote(base + "/models")).rejects.toThrow();
    expect(mock.proxy).not.toHaveBeenCalled();
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("rejects literal IPs and mixed or non-proxy DNS answers before sending the key", async () => {
    vi.stubEnv("NAV_MODEL_PROXY_BASES", base + ",https://198.18.1.94/v1");
    await expect(request("https://198.18.1.94/v1/models")).rejects.toThrow();
    for (const host of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "93.184.216.34"]) {
      mock.lookup.mockResolvedValueOnce([ip("198.18.1.94"), ip(host)]);
      await expect(request(base + "/models")).rejects.toThrow();
    }
    mock.lookup.mockResolvedValueOnce([]);
    await expect(request(base + "/models")).rejects.toThrow();
    expect(mock.proxy).not.toHaveBeenCalled();
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("requires both explicit settings, never treating global proxy variables as authorization", async () => {
    vi.stubEnv("HTTPS_PROXY", proxy);
    vi.stubEnv("NAV_MODEL_PROXY_BASES", "");
    await expect(request(base + "/models")).rejects.toThrow();
    vi.stubEnv("NAV_MODEL_PROXY_BASES", base);
    for (const invalid of ["", "http://other.test:7897", "http://user@127.0.0.1:7897", proxy + "/extra", "ftp://127.0.0.1"]) {
      vi.stubEnv("NAV_MODEL_PROXY", invalid);
      await expect(request(base + "/models")).rejects.toThrow();
    }
    expect(mock.proxy).not.toHaveBeenCalled();
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("never falls back to a second connection on tunnel failure", async () => {
    mock.send.mockRejectedValueOnce(new Error("simulated tunnel failure"));
    await expect(request(base + "/models")).rejects.toThrow();
    expect(mock.send).toHaveBeenCalledOnce();
    expect(mock.proxy).toHaveBeenCalledOnce();
    expect(mock.close).toHaveBeenCalledOnce();
  });

  it("distinguishes an upstream authentication error from an unreachable proxy", async () => {
    mock.send.mockResolvedValueOnce(new Response("private upstream diagnostic", { status: 401 }));
    expect(await request(base + "/models")).toEqual({ ok: false, status: 401 });
    expect(mock.send).toHaveBeenCalledOnce();
    expect(mock.close).toHaveBeenCalledOnce();
  });
});
