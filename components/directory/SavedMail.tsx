import { useEffect, useState } from "react";
import { ArrowUpRightIcon } from "@/components/icons";
import { resolveMail } from "./air-mail";
import styles from "./Delivery.module.css";

type PinProps = { id: string; english: boolean; remove: () => void };

function Pin({ id, english, remove }: PinProps) {
  const [entry, setEntry] = useState<Awaited<ReturnType<typeof resolveMail>> | "error">();
  const t = (zh: string, en: string) => english ? en : zh;
  useEffect(() => {
    const request = new AbortController();
    resolveMail(id, english, request.signal)
      .then(result => { if (!request.signal.aborted) setEntry(result); })
      .catch(() => { if (!request.signal.aborted) setEntry("error"); });
    return () => request.abort();
  }, [id, english]);
  const site = entry && entry !== "error" ? entry : null;
  return <li>
    {site ? <a data-visit={id} data-source="mail" href={site.href} target="_blank" rel="noopener noreferrer">
      <span><strong>{site.title}</strong><small>{site.host}</small></span>
      <ArrowUpRightIcon width={19} />
    </a> : <span>{entry === undefined ? t("正在读取…", "Loading…") :
      entry === "error" ? t("暂时无法读取", "Temporarily unavailable") : t("站点已移除", "Site removed")}</span>}
    <button type="button" onClick={remove} aria-label={t("取消收藏", "Remove bookmark") + (site ? " " + site.title : "")}>
      <Bookmark filled />
    </button>
  </li>;
}

export function Bookmark({ filled }: { filled: boolean }) {
  return <svg width="19" height="21" viewBox="0 0 20 22" stroke="currentColor" fill={filled ? "currentColor" : "none"}
    strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 2h12a1 1 0 0 1 1 1v17l-7-5-7 5V3a1 1 0 0 1 1-1Z"/>
  </svg>;
}

const pageSize = 5;

export function SavedMail({ ids, english, toggle }: {
  ids: string[];
  english: boolean;
  toggle: (id: string) => void;
}) {
  const [current, setPage] = useState(0);
  const t = (zh: string, en: string) => english ? en : zh;
  const total = Math.ceil(ids.length / pageSize);
  const page = Math.max(0, Math.min(current, total - 1));
  return <section className={styles.shelf} aria-label={t("我的收藏", "Saved sites")}>
    <header>
      <h2>{t("我的收藏", "Saved sites")}</h2>
      <span>{t("仅此浏览器", "This browser only")}</span>
    </header>
    {ids.length > 0 ? <ul>
      {ids.slice(page * pageSize, (page + 1) * pageSize).map(id =>
        <Pin key={id} english={english} id={id} remove={() => toggle(id)} />)}
    </ul> : <p>{t("拆开礼物，点书签就能收藏。", "Unwrap a gift and tap the bookmark to save it.")}</p>}
    {total > 1 && <nav>
      <button type="button" disabled={!page} onClick={() => setPage(page - 1)}>{t("上一页", "Previous")}</button>
      <span aria-live="polite">{page + 1} / {total}</span>
      <button type="button" disabled={page >= total - 1} onClick={() => setPage(page + 1)}>{t("下一页", "Next")}</button>
    </nav>}
  </section>;
}
