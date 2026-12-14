import type { Guide } from "@/lib/guides";

// Recovery belongs to one browser tab. Never publish or write a server draft here.
const prefix = "nav-atlas:guide:";
const key = (loginId: string, id: string) => prefix + loginId + ":" + (id || "new");

export function readRecovery(loginId: string, id: string): Guide | null {
  if (!loginId) return null;
  try {
    const draft = JSON.parse(sessionStorage.getItem(key(loginId, id)) ?? "null") as Guide | null;
    if (!draft || draft.id !== id || !Array.isArray(draft.items) || draft.items.length > 60 ||
        ![draft.title, draft.titleEn, draft.intro, draft.introEn, draft.slug, draft.updatedAt].every(value => typeof value === "string") ||
        !draft.items.every(item => item && [item.linkId, item.reason, item.reasonEn].every(value => typeof value === "string"))) return null;
    return draft;
  } catch {
    return null;
  }
}

export function keepRecovery(loginId: string, id: string, draft?: Guide) {
  if (!loginId) return false;
  try {
    if (draft) sessionStorage.setItem(key(loginId, id), JSON.stringify(draft));
    else sessionStorage.removeItem(key(loginId, id));
    return true;
  } catch {
    return false;
  }
}

export function clearGuideRecovery() {
  try {
    for (const name of Object.keys(sessionStorage)) {
      if (name.startsWith(prefix)) sessionStorage.removeItem(name);
    }
  } catch { /* Storage may be disabled. */ }
}
