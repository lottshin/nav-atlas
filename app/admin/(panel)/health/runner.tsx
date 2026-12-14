"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { checkLinksAction } from "@/app/admin/actions";
import { ControlIcon } from "@/components/admin/control-icon";
import { pageReceived, recordedFailure, type FailureKind } from "@/lib/link-evidence";
import type { PatrolScope } from "@/lib/patrol";
import s from "@/components/admin/studio.module.css";
import h from "./health.module.css";

type Result = NonNullable<Awaited<ReturnType<typeof checkLinksAction>>>["results"][number];
type Run = { target: string; done: number; total: number; rows: Result[]; state: "running" | "stopping" | "stopped" | "done" | "busy" | "error" };
const Context = createContext<{ run: (id?: string) => void; current?: Run; en: boolean } | null>(null);

export function PatrolRunner({ ids, scope, en, children }: {
  ids: string[]; scope: PatrolScope; en: boolean; children: ReactNode;
}) {
  const [current, setCurrent] = useState<Run>();
  const stop = useRef(false);
  const running = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  async function run(id?: string) {
    if (running.current) return;
    running.current = true;
    stop.current = false;
    const targets = id ? [id] : ids;
    let next: Run = { target: id || "", done: 0, total: targets.length, rows: [], state: "running" };
    setCurrent(next);
    try {
      for (let i = 0; i < targets.length; i += 4) {
        const batch = targets.slice(i, i + 4);
        const result = await checkLinksAction(id ? "single" : scope, batch);
        if (!result) { setCurrent({ ...next, state: "busy" }); return; }
        next = { ...next, done: i + batch.length, rows: [...next.rows, ...result.results] };
        if (next.done === next.total || stop.current) break;
        setCurrent(next);
      }
      setCurrent({ ...next, state: next.done === next.total ? "done" : "stopped" });
    } catch { setCurrent({ ...next, state: "error" }); }
    finally { running.current = false; }
  }

  return <Context.Provider value={{ current, run, en }}>
    {children}
    {current && <Report result={current} en={en} stop={() => {
      stop.current = true;
      setCurrent({ ...current, state: "stopping" });
    }} close={() => setCurrent(undefined)} />}
  </Context.Provider>;
}

export function CheckButton({ id, count }: { id?: string; count?: number }) {
  const { run, current, en } = useContext(Context)!;
  const t = (zh: string, english: string) => en ? english : zh;
  const active = current?.state === "running" || current?.state === "stopping";
  const checking = active && current.target === (id || "");
  return <button type="button" disabled={active || count === 0} onClick={() => run(id)} className={id ? h.check : s.primary}>
    <span className={checking ? h.spin : undefined}><ControlIcon name="refresh" size={15}/></span>
    {checking ? t("巡检中…", "Checking…") : id ? t("复查", "Recheck") : t("检查当前组", "Check group") + " · " + count}
  </button>;
}

function Report({ result, en, stop, close }: { result: Run; en: boolean; stop: () => void; close: () => void }) {
  const t = (zh: string, english: string) => en ? english : zh;
  const { rows, state, done, total } = result;
  const active = state === "running" || state === "stopping";
  const reached = rows.filter(r => pageReceived(r.http)).length;
  const noResponse = rows.filter(r => !r.http).length;
  const labels = {
    running: t("正在检查", "Checking"), stopping: t("本批完成后停止", "Stopping after this batch"),
    stopped: t("已停止", "Stopped"), done: t("巡检完成", "Complete"),
    busy: t("已有巡检在运行，请稍后再试", "Already running. Try again shortly."),
    error: t("巡检中断，请刷新核对", "Interrupted. Refresh to check.")
  };
  const problems: Record<FailureKind, string> = {
    dns: t("域名解析失败", "DNS failed"), refused: t("连接中断","Connection failed"), tls: t("证书异常","TLS failed"),
    timeout: t("超时","Timeout"), nonpublic: t("地址受限","Reserved address"), redirect: t("跳转过多","Redirect limit"),
    policy: t("请求受限","Blocked"), unreachable: t("无响应","No response")
  };
  return <aside className={h.report}>
    <header>
      <strong role="status">{labels[state]}　{done} / {total}</strong>
      {active ? <button disabled={state === "stopping"} onClick={stop}>{t("停止","Stop")}</button> :
        <button aria-label={t("关闭结果","Close results")} onClick={close}><ControlIcon name="close"/></button>}
    </header>
    {active && <div className={h.track}><i style={{ width: (done / total * 100) + "%" }}/></div>}
    {!!done && <p>{t("可达 ", "Reached ") + reached + t(" · 其他响应 ", " · Other HTTP ") + (rows.length - noResponse - reached)
      + t(" · 未连通 ", " · No response ") + noResponse}{done > rows.length && t(" · 跳过 ", " · Skipped ") + (done - rows.length)}</p>}
    {!!rows.length && <details open={total === 1}>
      <summary>{t("本轮结果", "Results")}</summary>
      <div>{rows.map(r => <div key={r.id}><span>{r.title}</span><b>{r.http ? "HTTP " + r.http +
        (r.status === "warning" && pageReceived(r.http) ? t(" · 信息不全"," · Incomplete") : "") :
        problems[recordedFailure("network:" + r.failure)]}</b></div>)}</div>
    </details>}
  </aside>;
}
