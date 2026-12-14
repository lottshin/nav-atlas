import "server-only";

import { isModelId, protocols, type ModelFailure, type ModelProtocol, type ModelProvider } from "@/lib/model-protocol";
import { fetchModelJson, ModelConnectionError, PayloadTooLargeError, UnsafeRemoteUrlError } from "@/lib/ssrf-guard";

type Failure = { ok: false; reason: ModelFailure };
type Completion = { ok: true; text: string } | Failure;
type Catalog = { ok: true; models: string[]; truncated: boolean } | Failure;

function credentials({ protocol, apiKey }: ModelProvider): Record<string, string> {
  if (!apiKey) return protocol === "anthropic" ? { "anthropic-version": "2023-06-01" } : {};
  if (protocol === "anthropic") return { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
  if (protocol === "gemini") return { "x-goog-api-key": apiKey };
  return { Authorization: "Bearer " + apiKey };
}

function failure(status: number): ModelFailure {
  if (status === 401 || status === 403) return "auth";
  if (status === 402 || status === 429) return "limited";
  if (status === 404) return "not-found";
  if (status === 408 || status === 504) return "timeout";
  if ([400, 405, 415, 422, 501].includes(status)) return "unsupported";
  return "provider";
}

// Do not propagate upstream error text, prompts or credential-bearing request details.
async function send(provider: ModelProvider, route: string, signal: AbortSignal, payload?: unknown) {
  try {
    const result = await fetchModelJson(provider.baseUrl + route, credentials(provider), signal, payload);
    return result.ok ? result : { ok: false as const, reason: failure(result.status) };
  } catch (error) {
    if (error instanceof ModelConnectionError || error instanceof UnsafeRemoteUrlError) {
      return { ok: false as const, reason: error.reason };
    }
    const timeout = signal.aborted || (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name));
    const invalid = error instanceof SyntaxError || error instanceof PayloadTooLargeError;
    const reason: ModelFailure = timeout ? "timeout" : invalid ? "invalid-response" : "network";
    return { ok: false as const, reason };
  }
}

function buildRequest({ protocol, model }: ModelProvider, system: string, prompt: string, guide: boolean) {
  // A guide may contain eight independent bilingual fields in one request.
  const budget = guide ? 4096 : 1024;
  const user = { role: "user", content: prompt };
  const path = protocols[protocol].path;
  switch (protocol) {
    case "chat": {
      // Modern OpenAI reasoning models count hidden tokens against the same budget.
      // Older third-party Chat Completions gateways only accept max_tokens.
      const modern = /^(?:openai\/)?(?:o[1-9]|gpt-[5-9])/i.test(model);
      return { path, body: {
        model, stream: false, ...(modern ? { max_completion_tokens: guide ? 4096 : 2048 } : { max_tokens: budget }),
        messages: [{ role: modern ? "developer" : "system", content: system }, user]
      } };
    }
    case "responses":
      return { path, body: {
        model, store: false, instructions: system, input: prompt, max_output_tokens: guide ? 4096 : 2048
      } };
    case "anthropic":
      return { path, body: { model, max_tokens: budget, system, messages: [user] } };
    case "gemini":
      return {
        path: path.replace("{model}", encodeURIComponent(model.replace(/^models\//, ""))),
        body: {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: guide ? 4096 : 2048 }
        }
      };
  }
}

function blocks(input: unknown): Record<string, unknown>[] {
  return Array.isArray(input) ? input.filter(item => item && typeof item === "object") : [];
}

function textBlocks(input: unknown, type?: string): string {
  return blocks(input)
    .filter(block => !block.thought && (!type || block.type === type) && typeof block.text === "string")
    .map(block => block.text).join("");
}

function extractText(protocol: ModelProtocol, data: unknown) {
  const result = data as {
    choices?: { message?: { content?: unknown } }[];
    status?: string; output?: unknown; output_text?: unknown;
    content?: unknown;
    candidates?: { content?: { parts?: unknown } }[];
  } | null;
  switch (protocol) {
    case "chat": {
      const content = result?.choices?.[0]?.message?.content;
      return typeof content === "string" ? content : textBlocks(content, "text");
    }
    case "responses":
      if (result?.status && result.status !== "completed") return "";
      if (typeof result?.output_text === "string") return result.output_text;
      return blocks(result?.output).filter(item => item.type === "message")
        .map(item => textBlocks(item.content, "output_text")).join("");
    case "anthropic":
      return textBlocks(result?.content, "text");
    case "gemini":
      return textBlocks(result?.candidates?.[0]?.content?.parts);
  }
}

export async function requestCompletion(provider: ModelProvider, system: string, prompt: string, purpose: "short" | "guide" = "short"): Promise<Completion> {
  if (!provider.apiKey || !isModelId(provider.model) || provider.model.includes(provider.apiKey)) return { ok: false, reason: "unsupported" };
  const { path, body } = buildRequest(provider, system, prompt, purpose === "guide");
  const result = await send(provider, path, AbortSignal.timeout(purpose === "guide" ? 60000 : 15000), body);
  if (!result.ok) return result;
  const text = extractText(provider.protocol, result.data).trim();
  if (!text || text.includes(provider.apiKey)) return { ok: false, reason: "invalid-response" };
  return { ok: true, text };
}

const maxPages = 5;
const maxModels = 500;

function modelPath(protocol: ModelProtocol, cursor: string) {
  if (protocol === "gemini") return "/models?pageSize=100" + (cursor ? "&" + new URLSearchParams({ pageToken: cursor }) : "");
  if (protocol === "anthropic") return "/models?limit=100" + (cursor ? "&" + new URLSearchParams({ after_id: cursor }) : "");
  return "/models";
}

export async function requestModels(provider: ModelProvider): Promise<Catalog> {
  const { protocol, apiKey } = provider;
  const gemini = protocol === "gemini";
  const models = new Set<string>();
  const seen = new Set<string>();
  const signal = AbortSignal.timeout(15000);
  let cursor = "";
  let truncated = false;
  for (let page = 0; page < maxPages; page++) {
    const response = await send(provider, modelPath(protocol, cursor), signal);
    if (!response.ok) {
      if (!models.size) return response;
      truncated = true;
      break;
    }
    const data = response.data as Record<string, unknown> | null;
    const entries = gemini ? data?.models : data?.data;
    if (!Array.isArray(entries)) return { ok: false, reason: "invalid-response" };
    for (const entry of blocks(entries)) {
      if (gemini && (!Array.isArray(entry.supportedGenerationMethods) ||
          !entry.supportedGenerationMethods.includes("generateContent"))) continue;
      const raw = gemini ? entry.name : entry.id;
      if (typeof raw !== "string" || (apiKey && raw.includes(apiKey))) continue;
      const id = gemini ? raw.replace(/^models\//, "") : raw;
      if (!isModelId(id) || models.has(id)) continue;
      if (models.size === maxModels) { truncated = true; break; }
      models.add(id);
    }

    // Never follow a provider-supplied URL. Encode only a bounded cursor on the same route.
    const next = gemini ? data?.nextPageToken : protocol === "anthropic" && data?.has_more ? data.last_id : "";
    if (!next) break;
    if (models.size >= maxModels || page === maxPages - 1 || typeof next !== "string" ||
        next.length > 2048 || (apiKey && next.includes(apiKey)) || seen.has(next)) {
      truncated = true;
      break;
    }
    seen.add(next);
    cursor = next;
  }
  return { ok: true, models: [...models].sort(), truncated };
}
