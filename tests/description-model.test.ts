import { createCipheriv, createHmac, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  configureDescriptionAction, descriptionModelEnabledAction, generateDescriptionAction, listModelsAction, testConnectionAction
} from "@/app/admin/description-actions";
import { generateDescription, getDescriptionModel, saveDescriptionModel } from "@/lib/description-model";

const mock = vi.hoisted(() => ({
  auth: vi.fn(), secret: vi.fn(), lookup: vi.fn(), send: vi.fn(), revalidate: vi.fn(), metadata: vi.fn()
}));
vi.mock("@/auth", () => ({ auth: mock.auth }));
vi.mock("@/lib/metadata", () => ({ previewWebsiteMetadata: mock.metadata }));
vi.mock("@/lib/auth-env", () => ({ getAuthSecret: mock.secret }));
vi.mock("next/cache", () => ({ revalidatePath: mock.revalidate }));
vi.mock("node:dns/promises", () => ({ lookup: mock.lookup }));
vi.mock("undici", () => ({ Agent: class { async close() {} }, fetch: mock.send }));

const provider = { apiKey: "private-test-only", baseUrl: "https://model.example/v1", model: "sample-model" };
const publicSettings = { enabled: true, unreadable: false, model: provider.model, baseUrl: provider.baseUrl, protocol: "chat" };
const site = { title: "Compass", url: "https://atlas.example/view?token=sensitive", description: "Maps" };
const categories = [{ id: "internal-1", name: "地图" }];
const copy = { description: "浏览城市地图。", descriptionEn: "Browse city maps." };
function completion(message: unknown) {
  return Response.json({ choices: [{ message: { content: JSON.stringify(message) } }] });
}

describe("optional description provider", () => {
  let root: string;
  beforeEach(async () => {
    vi.resetAllMocks();
    root = await mkdtemp(path.join(os.tmpdir(), "nav-atlas-description-"));
    vi.spyOn(process, "cwd").mockReturnValue(root);
    mock.secret.mockReturnValue("test-only-key");
    mock.auth.mockResolvedValue({ user: {} });
    mock.lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });

  it("uses no provider by default, and rejects unauthenticated reads, writes and inference", async () => {
    expect(await generateDescription(site)).toEqual({ ok: false, reason: "disabled" });
    expect((await saveDescriptionModel(provider)).ok).toBe(true);
    mock.auth.mockResolvedValue(null);
    expect(await descriptionModelEnabledAction()).toBe(false);
    expect((await configureDescriptionAction(null)).ok).toBe(false);
    expect((await getDescriptionModel()).enabled).toBe(true);
    expect((await generateDescriptionAction(site)).ok).toBe(false);
    expect(await listModelsAction(provider)).toEqual({ ok: false, reason: "disabled" });
    expect(await testConnectionAction(provider)).toMatchObject({ ok: false, reason: "disabled" });
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("keeps the credential encrypted, scoped to its endpoint, recoverable after rotation and removable", async () => {
    const saved = await configureDescriptionAction({ ...provider, baseUrl: provider.baseUrl + "/chat/completions/" });
    expect(saved).toEqual({ ok: true, settings: publicSettings });
    const encrypted = await readFile(path.join(root, "data", "description-model.enc"));
    expect(encrypted.includes(provider.apiKey)).toBe(false);
    expect((await saveDescriptionModel({ ...provider, apiKey: "", model: "new" })).ok).toBe(true);
    expect((await saveDescriptionModel({ ...provider, apiKey: "", baseUrl: "https://other.example" })).ok).toBe(false);
    mock.secret.mockReturnValue("rotated-secret");
    expect(await getDescriptionModel()).toMatchObject({ unreadable: true, enabled: false });
    expect((await generateDescription(site)).ok).toBe(false);
    expect(mock.send).not.toHaveBeenCalled();
    expect((await saveDescriptionModel(provider)).ok).toBe(true);
    expect((await configureDescriptionAction(null)).ok).toBe(true);
    expect((await getDescriptionModel()).enabled).toBe(false);
  });

  it("loads a pre-protocol encrypted configuration as Chat Completions without rewriting it", async () => {
    // Model settings written by the old client had no protocol or public metadata.
    const key = createHmac("sha256", "test-only-key").update("nav-atlas:description-model:v1").digest();
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    const body = Buffer.concat([cipher.update(JSON.stringify(provider)), cipher.final()]);
    const original = Buffer.concat([nonce, cipher.getAuthTag(), body]);
    const file = path.join(root, "data", "description-model.enc");
    await mkdir(path.dirname(file));
    await writeFile(file, original);

    expect(await getDescriptionModel()).toEqual(publicSettings);
    mock.send.mockResolvedValueOnce(completion(copy));
    expect(await generateDescriptionAction(site)).toEqual({ ok: true, ...copy });
    expect(mock.send.mock.calls[0][0].href).toBe(provider.baseUrl + "/chat/completions");
    expect(await readFile(file)).toEqual(original);
  });

  it("discovers models without a model ID and tests a draft without enabling or replacing saved settings", async () => {
    const draft = {
      baseUrl: "https://other.example/gateway/v1/messages", protocol: "anthropic" as const,
      model: "demo", apiKey: "other-test-only"
    };
    mock.send.mockResolvedValueOnce(Response.json({ data: [{ id: draft.model }] }));
    expect(await listModelsAction({ ...draft, model: "" })).toEqual({ ok: true, models: [draft.model], truncated: false });
    expect(await descriptionModelEnabledAction()).toBe(false);
    expect(await testConnectionAction({ ...draft, apiKey: "" })).toMatchObject({ ok: false, reason: "key" });
    expect(mock.send).toHaveBeenCalledTimes(1);
    expect(mock.send.mock.calls[0][1]).toMatchObject({ method: "GET", headers: { "x-api-key": draft.apiKey } });

    await saveDescriptionModel(provider);
    const file = path.join(root, "data", "description-model.enc");
    const original = await readFile(file);
    mock.send.mockResolvedValueOnce(Response.json({ content: [{ type: "text", text: JSON.stringify(copy) }] }));
    expect(await testConnectionAction(draft)).toEqual({ ok: true, ...copy, elapsedMs: expect.any(Number) });
    const [url, request] = mock.send.mock.calls[1];
    expect(url.href).toBe(draft.baseUrl);
    expect(request).toMatchObject({ method: "POST", headers: { "x-api-key": draft.apiKey } });
    expect(JSON.stringify(request.headers)).not.toContain(provider.apiKey);
    expect(await getDescriptionModel()).toEqual(publicSettings);
    expect(await readFile(file)).toEqual(original);
    expect(mock.revalidate).not.toHaveBeenCalled();
  });

  it("allows explicit first-time discovery without auth headers, never anonymous inference or persistence", async () => {
    const blank = { ...provider, apiKey: "" };
    mock.send.mockResolvedValueOnce(new Response("", { status: 401 }));
    expect(await listModelsAction(blank)).toEqual({ ok: false, reason: "auth" });
    mock.send.mockResolvedValueOnce(Response.json({ data: [{ id: "available" }] }));
    expect(await listModelsAction(blank)).toMatchObject({ ok: true, models: ["available"] });
    expect(await testConnectionAction(blank)).toMatchObject({ ok: false, reason: "key" });
    expect(await configureDescriptionAction(blank)).toMatchObject({ ok: false, reason: "key" });
    expect(mock.send).toHaveBeenCalledTimes(2);
    for (const [, options] of mock.send.mock.calls) expect(options).toMatchObject({ method: "GET", headers: {} });
  });

  it("automatically reuses a saved key only for the same protocol and normalized endpoint", async () => {
    await saveDescriptionModel(provider);
    const reuse = { ...provider, apiKey: "" };
    for (const change of [
      { protocol: "responses" as const }, { baseUrl: "https://other.example/v1" }, { baseUrl: provider.baseUrl + "/other" }
    ]) {
      const draft = { ...reuse, ...change };
      expect(await listModelsAction(draft)).toMatchObject({ ok: false, reason: "key" });
      expect(await testConnectionAction(draft)).toMatchObject({ ok: false, reason: "key" });
      expect(await configureDescriptionAction(draft)).toMatchObject({ ok: false, reason: "key" });
    }
    expect(mock.send).not.toHaveBeenCalled();
    mock.send.mockResolvedValueOnce(completion(copy));
    expect(await testConnectionAction({ ...reuse, baseUrl: provider.baseUrl + "/chat/completions/", model: "other" }))
      .toMatchObject({ ok: true, ...copy });
    expect(mock.send.mock.calls[0][1].headers.Authorization).toBe("Bearer " + provider.apiKey);
    expect(await getDescriptionModel()).toEqual(publicSettings);
  });

  it("honors explicit same-origin reuse for discovery, testing and saving without exposing the key", async () => {
    await saveDescriptionModel(provider);
    const reuseKeyFrom = { baseUrl: provider.baseUrl, protocol: "chat" as const };
    const draft = { ...provider, apiKey: "", baseUrl: provider.baseUrl + "/alt", protocol: "responses" as const, reuseKeyFrom };
    for (const baseUrl of ["https://sub.model.example/v1", "https://model.example:8443/v1", "https://other.example/v1"]) {
      const changed = { ...draft, baseUrl };
      expect(await listModelsAction(changed)).toMatchObject({ ok: false, reason: "key" });
      expect(await testConnectionAction(changed)).toMatchObject({ ok: false, reason: "key" });
      expect(await configureDescriptionAction(changed)).toMatchObject({ ok: false, reason: "key" });
    }
    expect(mock.send).not.toHaveBeenCalled();
    mock.send.mockResolvedValueOnce(Response.json({ data: [{ id: draft.model }] }))
      .mockResolvedValueOnce(Response.json({ output_text: JSON.stringify(copy) }));
    expect(await listModelsAction(draft)).toMatchObject({ ok: true, models: [draft.model] });
    expect(await testConnectionAction(draft)).toMatchObject({ ok: true, ...copy });
    for (const [, options] of mock.send.mock.calls) expect(options.headers.Authorization).toBe("Bearer " + provider.apiKey);
    expect(await getDescriptionModel()).toEqual(publicSettings);
    expect(await configureDescriptionAction(draft)).toEqual({
      ok: true, settings: { ...publicSettings, baseUrl: draft.baseUrl, protocol: draft.protocol }
    });
    expect(await listModelsAction({ ...draft, baseUrl: provider.baseUrl + "/another" })).toMatchObject({ ok: false, reason: "key" });
  });

  it("sends minimal facts only, accepts an existing name and ignores categories from manual requests", async () => {
    await saveDescriptionModel(provider);
    mock.send.mockResolvedValueOnce(completion({ ...copy, category: "地图" }));
    expect(await generateDescription({ ...site, categories })).toEqual({ ok: true, ...copy, categoryId: "internal-1" });
    const [target, request] = mock.send.mock.calls[0];
    expect(target.href).toBe(provider.baseUrl + "/chat/completions");
    expect(request).toMatchObject({ method: "POST", redirect: "error", headers: { Authorization: "Bearer " + provider.apiKey } });
    const payload = JSON.parse(request.body);
    expect(JSON.parse(payload.messages[1].content)).toEqual({ domain: "atlas.example", title: "Compass", pageTitle: "", description: "Maps", categories: ["地图"] });
    mock.send.mockResolvedValueOnce(completion({ ...copy, category: "地图" }));
    const forged = { ...site, categories };
    expect(await generateDescriptionAction(forged)).toEqual({ ok: true, ...copy });
    expect(JSON.parse(JSON.parse(mock.send.mock.calls[1][1].body).messages[1].content)).not.toHaveProperty("categories");
    mock.send.mockResolvedValueOnce(completion({ ...copy, category: "other" }));
    expect(await generateDescription({ ...site, categories })).toEqual({ ok: true, ...copy });
  });

  it("uses page metadata only for missing copy with a provider enabled, stripping query and fragment", async () => {
    const input = { ...site, url: site.url + "#private", description: "" };
    expect((await generateDescriptionAction(input)).ok).toBe(false);
    expect(mock.metadata).not.toHaveBeenCalled();
    await saveDescriptionModel(provider);
    mock.metadata.mockResolvedValueOnce({ title: "Map library", description: "City maps" });
    mock.send.mockResolvedValueOnce(completion(copy));
    expect(await generateDescriptionAction(input)).toEqual({ ok: true, ...copy });
    expect(mock.metadata).toHaveBeenCalledWith("https://atlas.example/view");
    const body = JSON.parse(mock.send.mock.calls[0][1].body);
    expect(JSON.parse(body.messages[1].content)).toMatchObject({ pageTitle: "Map library", description: "City maps" });
    mock.send.mockResolvedValueOnce(completion(copy));
    await generateDescriptionAction(site);
    expect(mock.metadata).toHaveBeenCalledTimes(1);
  });

  it("requires a public HTTPS URL and rechecks DNS at generation time", async () => {
    for (const baseUrl of ["http://model.example", "https://localhost", "https://model.example?key=x", "https://127.0.0.1/"]) {
      expect((await configureDescriptionAction({ ...provider, baseUrl })).ok).toBe(false);
    }
    await saveDescriptionModel(provider);
    mock.lookup.mockResolvedValue([{ address: "192.168.0.1", family: 4 }]);
    expect((await generateDescription(site)).ok).toBe(false);
    expect((await listModelsAction(provider)).ok).toBe(false);
    expect((await testConnectionAction(provider)).ok).toBe(false);
    expect(mock.send).not.toHaveBeenCalled();
  });

  it("rewrites an overlong answer once from the original facts, without echoing generated content", async () => {
    await saveDescriptionModel(provider);
    const long = "长篇解释".repeat(20);
    mock.send.mockResolvedValueOnce(completion({ ...copy, description: long })).mockResolvedValueOnce(completion(copy));
    expect(await generateDescriptionAction(site)).toEqual({ ok: true, ...copy });
    expect(mock.send).toHaveBeenCalledTimes(2);
    const [first, retry] = mock.send.mock.calls.map(([, request]) => JSON.parse(request.body).messages);
    expect(retry[1]).toEqual(first[1]);
    expect(retry[0].content).not.toBe(first[0].content);
    expect(JSON.stringify(retry)).not.toContain(long);
  });

  it("rejects the draft when both attempts are malformed", async () => {
    mock.send.mockResolvedValueOnce(completion({ ...copy, description: "站点 <script>" }))
      .mockResolvedValueOnce(completion({ ...copy, descriptionEn: "Use this site. Click here." }));
    expect(await testConnectionAction(provider)).toMatchObject({ ok: false, reason: "format" });
    expect(mock.send).toHaveBeenCalledTimes(2);
    expect(await descriptionModelEnabledAction()).toBe(false);
  });

  it("never retries insufficient facts, leaked keys or transport errors and reports only safe reasons", async () => {
    await saveDescriptionModel(provider);
    for (const [response, reason] of [
      [new Response(provider.apiKey, { status: 401 }), "auth"],
      [new Response("x".repeat(70000)), "invalid-response"],
      [completion({}), "insufficient"],
      [completion({ ...copy, descriptionEn: provider.apiKey }), "invalid-response"]
    ] as const) {
      mock.send.mockClear().mockResolvedValueOnce(response);
      expect(await generateDescription(site)).toEqual({ ok: false, reason });
      expect(mock.send).toHaveBeenCalledTimes(1);
    }
  });
});
