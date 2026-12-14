import "server-only";
import { createHash } from "node:crypto";

export type OrderScope = { kind: "categories" | "sites" | "featured" } | { kind: "category"; id: string };
export type OrderRow = { id: string; label: string; detail: string; sortOrder: number; categoryId?: string; featured?: boolean };
export type OrderEdit = { scope: OrderScope; revision: string; ids: string[]; ranks?: number[] };
export type OrderSheet = { revision: string; rows: OrderRow[] };

export function checkScope(scope: OrderScope) {
  if (!scope || !(["categories", "sites", "featured"].includes(scope.kind) ||
    (scope.kind === "category" && typeof scope.id === "string" && scope.id))) throw new Error("Invalid scope");
}

function snapshot(scope: OrderScope, records: OrderRow[]) {
  checkScope(scope);
  const locale = scope.kind === "categories" ? "zh-CN" : "en";
  const ordered = [...records].sort((a, b) => a.sortOrder - b.sortOrder ||
    a.label.localeCompare(b.label, locale) || a.id.localeCompare(b.id, "en"));
  const rows = ordered.filter(item => scope.kind === "category" ? item.categoryId === scope.id
    : scope.kind !== "featured" || item.featured);
  const hash = createHash("sha256").update(JSON.stringify([scope.kind, scope.kind === "category" ? scope.id : ""]));
  for (const r of ordered) hash.update(JSON.stringify([r.id, r.sortOrder, r.categoryId, r.featured, r.label]));
  return { ordered, rows, revision: hash.digest("hex") };
}

export function orderSheet(scope: OrderScope, records: OrderRow[]): OrderSheet {
  const { rows, revision } = snapshot(scope, records);
  return { rows, revision };
}

export function planOrder(edit: OrderEdit, records: OrderRow[]) {
  const { ordered, rows, revision } = snapshot(edit.scope, records);
  if (revision !== edit.revision) throw new Error("Order changed");
  const eligible = new Map(rows.map(r => [r.id, r]));
  const { ids, ranks } = edit;
  if (!Array.isArray(ids) || ids.length !== rows.length || new Set(ids).size !== ids.length ||
    ids.some(id => !eligible.has(id))) throw new Error("Invalid permutation");

  // Scoped reorders only exchange occupied slots. Preserve sparse positions;
  // when existing ranks tie, open just enough space for a deterministic order.
  const previous = ordered.map(item => item.sortOrder);
  const limit = 2147483647;
  if (ranks !== undefined && (!Array.isArray(ranks) || ranks.length !== ordered.length ||
    ranks.some((n, i) => !Number.isInteger(n) || Math.abs(n) > limit || (i > 0 && n < ranks[i - 1])))) {
    throw new Error("Invalid ranks");
  }
  let last = -limit - 1;
  let cursor = 0;
  const next = ordered.map((slot, index) => {
    const item = eligible.has(slot.id) ? eligible.get(ids[cursor++])! : slot;
    const sortOrder = ranks?.[index] ?? Math.min(limit - ordered.length + 1 + index, Math.max(slot.sortOrder, last + 1));
    last = sortOrder;
    return { ...item, sortOrder };
  });
  const before = new Map(ordered.map(item => [item.id, item.sortOrder]));
  const changes = next.filter(item => before.get(item.id) !== item.sortOrder).map(({ id, sortOrder }) => ({ id, sortOrder }));
  const undo: OrderEdit = {
    scope: edit.scope, revision: snapshot(edit.scope, next).revision,
    ids: rows.map(row => row.id), ranks: previous
  };
  return { changes, undo };
}

export type SiteChange = { id: string; before: string | boolean; after: string | boolean };
export type SiteEdit = { field: "featured" | "categoryId"; changes: SiteChange[] };

export function checkSiteEdit({ field, changes }: SiteEdit) {
  const valid = (v: unknown) => field === "featured" ? typeof v === "boolean" : typeof v === "string" && !!v;
  if ((field !== "featured" && field !== "categoryId") || !Array.isArray(changes) || !changes.length ||
    changes.length > 25 || changes.some(c => !c || typeof c.id !== "string" || !c.id || !valid(c.before) || !valid(c.after)) ||
    new Set(changes.map(c => c.id)).size !== changes.length) throw new Error("Invalid site change");
}
