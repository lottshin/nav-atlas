import { normalizeWebsiteUrl } from "@/lib/link-editor";
import type { IntakeDraft } from "@/lib/intake";
import type { IntakeResult } from "@/lib/intake-action";

export const batchLimit = 20;

export function planQueue(text: string) {
  const urls = new Set<string>();
  let repeats = 0;
  const invalid: number[] = [];
  text.split(/\r\n?|\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const url = normalizeWebsiteUrl(line);
    if (!url) invalid.push(i + 1);
    else if (urls.has(url)) repeats++;
    else urls.add(url);
  });
  return { urls: [...urls], repeats, invalid };
}

export type Fields = IntakeDraft & { illustration: string };
export type Entry = {
  url: string;
  state: "waiting" | "reading" | "review" | "duplicate" | "saved" | "failed";
  draft: Fields;
  changes: Partial<Fields>;
  checked: boolean;
  selection?: boolean;
  note?: string;
  ai?: boolean;
};

export function newEntry(url: string, categoryId: string): Entry {
  return {
    url, state: "waiting", checked: false, changes: {},
    draft: { categoryId, title: "", titleEn: "", description: "", descriptionEn: "", icon: "", illustration: "" }
  };
}

export function selectable(row: Entry) {
  return row.state === "review" && !!row.draft.categoryId && !!row.draft.title.trim();
}

// A retry may fill gaps, but never replace a manual edit (including a cleared field).
export function reviewed(row: Entry, result: IntakeResult, preset: string, note?: string): Entry {
  if (result.status === "duplicate") {
    return { ...row, state: "duplicate", checked: false, draft: { ...row.draft, title: result.title }, note };
  }
  if (!("draft" in result)) return { ...row, state: "failed", checked: false, note };
  const draft = { ...row.draft };
  for (const key of Object.keys(result.draft) as (keyof IntakeDraft)[]) {
    if (result.draft[key]) draft[key] = result.draft[key];
  }
  if (preset) draft.categoryId = preset;
  Object.assign(draft, row.changes);
  const next: Entry = { ...row, state: "review", draft, note, ai: result.model === "generated" };
  next.checked = selectable(next) && !note && (row.selection ?? (!!draft.description.trim() && !!draft.descriptionEn.trim()));
  return next;
}
