import { normalizeWebsiteUrl } from "@/lib/link-editor";

export const protocols = {
  chat: { label: "Chat Completions", base: "https://api.openai.com/v1", path: "/chat/completions" },
  responses: { label: "Responses", base: "https://api.openai.com/v1", path: "/responses" },
  anthropic: { label: "Anthropic Messages", base: "https://api.anthropic.com/v1", path: "/messages" },
  gemini: { label: "Gemini", base: "https://generativelanguage.googleapis.com/v1beta", path: "/models/{model}:generateContent" }
} as const;

export type ModelProtocol = keyof typeof protocols;
export type ModelProvider = { protocol: ModelProtocol; baseUrl: string; model: string; apiKey: string };
type Gateway = Pick<ModelProvider, "baseUrl" | "protocol">;
export type ModelDraft = Omit<ModelProvider, "protocol"> & { protocol?: ModelProtocol; reuseKeyFrom?: Gateway };

// Only normalized HTTPS endpoints reach this check. A gateway may route
// different paths to different providers, so changing a path still needs intent.
export function savedKeyPolicy(saved: Gateway, base: string, protocol: ModelProtocol) {
  if (!base || !saved.baseUrl) return "separate";
  if (saved.baseUrl === base && saved.protocol === protocol) return "automatic";
  return new URL(saved.baseUrl).origin === new URL(base).origin ? "confirm" : "separate";
}
export type ModelFailure = "auth" | "not-found" | "limited" | "timeout" | "network" | "invalid-response" | "unsupported" | "provider"
  | "dns" | "blocked" | "proxy-required" | "proxy-unavailable" | "tls";

export function isModelId(value: unknown): value is string {
  return typeof value === "string" && /^[\w][\w.:/@+-]{0,159}$/.test(value)
    && value.split("/").every(part => part && part !== "." && part !== "..");
}

// Accept the versioned base or a pasted endpoint. Preserve custom gateway prefixes.
export function modelBaseUrl(raw: string, protocol: ModelProtocol) {
  const input = raw.trim();
  if (!/^https:\/\//i.test(input) || /[?#]/.test(input) || input.length > 512) return "";
  const normalized = normalizeWebsiteUrl(input);
  if (!normalized) return "";
  const url = new URL(normalized);
  const path = url.pathname.replace(/\/+$/, "");
  const api = protocols[protocol];
  if (url.origin === new URL(api.base).origin && !path) return api.base;
  const base = path.replace(/\/(?:chat\/completions|responses|messages|models(?:\/[^/]+:generateContent)?)$/i, "");
  return url.origin + base;
}
