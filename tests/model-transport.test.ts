import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ModelProvider } from "@/lib/model-protocol";
import { requestCompletion, requestModels } from "@/lib/model-transport";

const mock = vi.hoisted(() => ({ lookup: vi.fn(), send: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: mock.lookup }));
vi.mock("undici", () => ({ Agent: class { async close() {} }, fetch: mock.send }));

const key = "fixture-token";
const chat: ModelProvider = { protocol: "chat", baseUrl: "https://model.example/gateway/v1", model: "sample-model", apiKey: key };
const gemini: ModelProvider = { ...chat, protocol: "gemini", baseUrl: "https://model.example/v1beta" };

beforeEach(() => {
  mock.lookup.mockReset().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
  mock.send.mockReset();
});

describe("provider protocols", () => {
  it.each([
    {
      protocol: "chat", path: "/chat/completions", auth: { Authorization: "Bearer " + key },
      model: "gpt-5", body: { messages: [{ role: "developer", content: "rule" }, { role: "user", content: "input" }] },
      response: { choices: [{ message: { content: "result" } }] }
    },
    {
      protocol: "responses", path: "/responses", auth: { Authorization: "Bearer " + key },
      model: "other", body: { input: "input", instructions: "rule", store: false },
      response: { output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "result" }] }] }
    },
    {
      protocol: "anthropic", path: "/messages", auth: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      model: "other", body: { system: "rule", messages: [{ role: "user", content: "input" }] },
      response: { content: [{ type: "thinking", thinking: "reasoning" }, { type: "text", text: "result" }] }
    },
    {
      protocol: "gemini", path: "/models/sample:generateContent", auth: { "x-goog-api-key": key },
      model: "models/sample", body: { systemInstruction: { parts: [{ text: "rule" }] }, contents: [{ parts: [{ text: "input" }] }] },
      response: { candidates: [{ content: { parts: [{ thought: true, text: "reasoning" }, { text: "result" }] } }] }
    }
  ] as const)("uses $protocol wire format and only returns the visible answer", async row => {
    mock.send.mockResolvedValueOnce(Response.json(row.response));
    const provider = { ...chat, protocol: row.protocol, model: row.model };
    expect(await requestCompletion(provider, "rule", "input")).toEqual({ ok: true, text: "result" });
    const [url, request] = mock.send.mock.calls[0];
    expect(url.href).toBe(chat.baseUrl + row.path);
    expect(request).toMatchObject({ method: "POST", headers: row.auth, redirect: "error" });
    expect(request.body).not.toContain(key);
    expect(JSON.parse(request.body)).toMatchObject(row.body);
    expect(JSON.parse(request.body)).not.toHaveProperty("temperature");
  });

  it("accepts model IDs from gateways but rejects echoed credentials, HTML and path tricks", async () => {
    mock.send.mockResolvedValueOnce(Response.json({
      data: ["platform/model:free", "platform/model:free", key, "prefix-" + key, "<em>", "../../model"].map(id => ({ id }))
    }));
    expect(await requestModels({ ...chat, protocol: "responses" })).toEqual({
      ok: true, models: ["platform/model:free"], truncated: false
    });
    const [url, request] = mock.send.mock.calls[0];
    expect(url.href).toBe(chat.baseUrl + "/models");
    expect(request).toMatchObject({ method: "GET", redirect: "error", headers: { Authorization: "Bearer " + key } });
  });

  it("filters Gemini capabilities even on a second page and encodes opaque cursors", async () => {
    mock.send.mockResolvedValueOnce(Response.json({
      models: [{ name: "models/embed", supportedGenerationMethods: ["embedContent"] }], nextPageToken: "a=&key=ignored"
    })).mockResolvedValueOnce(Response.json({
      models: [{ name: "models/write", supportedGenerationMethods: ["generateContent"] }]
    }));
    expect(await requestModels(gemini)).toEqual({ ok: true, models: ["write"], truncated: false });
    const [url, request] = mock.send.mock.calls[1];
    expect(url.href).toBe(gemini.baseUrl + "/models?pageSize=100&pageToken=a%3D%26key%3Dignored");
    expect(request).toMatchObject({ method: "GET", redirect: "error", headers: { "x-goog-api-key": key } });
  });

  it("stops on a repeated Anthropic cursor without losing usable results", async () => {
    mock.send.mockImplementation(() => Response.json({ data: [{ id: "text" }], has_more: true, last_id: "text" }));
    expect(await requestModels({ ...chat, protocol: "anthropic" })).toEqual({ ok: true, models: ["text"], truncated: true });
    expect(mock.send).toHaveBeenCalledTimes(2);
    expect(mock.send.mock.calls[1][0].searchParams.get("after_id")).toBe("text");
    expect(mock.send.mock.calls[1][1].headers).toMatchObject({ "x-api-key": key, "anthropic-version": "2023-06-01" });
  });

  it("blocks invalid destinations, stale DNS and redirects on authenticated requests", async () => {
    mock.lookup.mockResolvedValueOnce([{ address: "192.168.1.10", family: 4 }]);
    expect((await requestModels(chat)).ok).toBe(false);
    expect((await requestCompletion({ ...chat, baseUrl: "http://model.example" }, "", "")).ok).toBe(false);
    expect(mock.send).not.toHaveBeenCalled();
    mock.send.mockResolvedValueOnce(Response.redirect("https://other.example/"));
    expect((await requestModels(chat)).ok).toBe(false);
    expect(mock.send).toHaveBeenCalledTimes(1);
  });

  it("returns safe actionable failures, never upstream error text or oversized responses", async () => {
    for (const [status, reason] of [[403, "auth"], [404, "not-found"], [429, "limited"], [504, "timeout"]] as const) {
      mock.send.mockResolvedValueOnce(new Response(key, { status }));
      expect(await requestModels(chat)).toEqual({ ok: false, reason });
    }
    mock.send.mockResolvedValueOnce(Response.json({ data: [], extra: "x".repeat(2 * 1024 * 1024) }));
    expect(await requestModels(chat)).toEqual({ ok: false, reason: "invalid-response" });
    mock.send.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: key } }] }));
    expect(await requestCompletion(chat, "", "")).toEqual({ ok: false, reason: "invalid-response" });
    mock.send.mockRejectedValueOnce(new DOMException(key, "TimeoutError"));
    expect(await requestModels(chat)).toEqual({ ok: false, reason: "timeout" });
  });
});
