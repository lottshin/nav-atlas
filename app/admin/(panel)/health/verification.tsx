"use client";

import { useState, useTransition } from "react";
import { ArrowUpRightIcon } from "@/components/icons";
import { compareChecks, recent, type Network, type Observations, type Verdict } from "@/lib/link-evidence";
import { verifyInBrowser } from "./actions";
import c from "./health.module.css";

type Props = {
  id: string; url: string; version: string; en: boolean; notes: Observations;
  now: number; lastCheckedAt: string | null; httpStatus: number | null;
};

export function Verification({ id, url, version, en, notes, now, lastCheckedAt, httpStatus }: Props) {
  const t = (zh: string, english: string) => en ? english : zh;
  const [busy, start] = useTransition();
  const [error, setError] = useState(false);
  const summary = compareChecks({ lastCheckedAt, httpStatus }, notes, now);
  const labels = {
    unchecked: t("换个网络核对", "Compare networks"),
    expired: t("记录已过期，建议重新核对", "Old observations · check again"),
    serverOnly: t("服务器收到了网页，浏览器未打开", "Server responded, browser failed"),
    browserOnly: t("浏览器能打开，服务器未通过", "Browser works, server check failed"),
    different: t("不同网络结果不一致，网站仍可访问", "Reachable on one network, not the other"),
    verified: t("浏览器已确认可访问", "Verified in browser"),
    second: t("还需另一条网络核对", "Try a second network"),
    missing: t("两条网络都显示页面不存在，建议核对网址", "Not found on either network · review the URL"),
    inconclusive: t("两次都未能确认，稍后再试", "Inconclusive · try again later")
  };
  const choices: Record<Verdict, string> = {
    works: t("能打开", "Works"), fails: t("打不开", "Can't load"), missing: t("页面不存在", "Not found")
  };
  const dates = new Intl.DateTimeFormat(t("zh-CN","en-US"), {month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Shanghai"});
  function record(source: Network, result: Verdict | "clear") {
    start(async () => setError(!await verifyInBrowser(id,version,source,result).catch(() => false)));
  }

  return <details className={c.compare}>
    <summary><span aria-live="polite">{labels[summary]}</span></summary>
    <div className={c.panel}>
      <div className={c.guide}>
        <p>{t("分别用国内直连和另一条网络打开同一网址，看到目标内容后再选「能打开」。只比较 24 小时内的记录。",
          "Open the same link using mainland direct access and another network. Mark it as working only if the intended page loads. Results expire after 24 hours.")}</p>
        <a href={url} target="_blank" rel="noreferrer noopener">{t("打开原站","Visit site")}<ArrowUpRightIcon width={18}/></a>
      </div>
      {(["direct","other"] as const).map(source => {
        const current = notes[source];
        const label = source === "direct" ? t("国内直连", "Mainland direct") : t("另一网络", "Other network");
        return <div key={source} className={c.source}>
          <div>
            <strong>{label}</strong>
            <small>{current ? dates.format(new Date(current.at)) + (recent(current.at,now) ? "" : t(" · 已过期", " · expired")) : t("未记录","No result")}</small>
          </div>
          <div className={c.verdict} role="group" aria-label={label}>
            {(Object.keys(choices) as Verdict[]).map(option =>
              <button type="button" key={option} disabled={busy}
                aria-pressed={current?.result === option && recent(current.at,now)} onClick={() => record(source,option)}>
                {choices[option]}
              </button>)}
            {current && <button type="button" disabled={busy} onClick={() => record(source,"clear")}>{t("清除","Clear")}</button>}
          </div>
        </div>;
      })}
      {error && <p role="alert">{t("保存失败，请刷新后核对当前网址。", "Unable to save. Refresh and check the URL.")}</p>}
    </div>
  </details>;
}
