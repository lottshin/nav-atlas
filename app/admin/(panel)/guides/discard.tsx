"use client";

import { useTransition, useState } from "react";
import { removeDraft } from "./actions";
import c from "@/components/admin/operations.module.css";

export function Discard({ id, updatedAt, en }: { id:string; updatedAt:string; en:boolean }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return <button type="button" className={c.textButton} disabled={pending} onClick={() => {
    if (!window.confirm(en ? "Delete this draft? This cannot be undone." : "确认删除这份草稿？删除后无法恢复。")) return;
    start(async () => setFailed(!await removeDraft(id, updatedAt).catch(() => false)));
  }}>
    {pending ? "…" : failed ? (en ? "Refresh and try again" : "请刷新后再试") : (en ? "Delete" : "删除草稿")}
  </button>;
}
