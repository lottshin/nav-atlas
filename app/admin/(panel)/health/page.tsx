import Link from "next/link";
import { checkLinksAction, togglePatrol } from "@/app/admin/actions";
import { SubmitButton } from "@/components/admin/submit-button";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getStore } from "@/lib/repository";
import { getDomain } from "@/lib/utils";
import { isDue, patrolEnabled, patrolQueue } from "@/lib/patrol";
import { HEALTH_CHECK_REQUEST_LIMIT } from "@/lib/health";
import type { LinkRecord } from "@/lib/types";
import s from "@/components/admin/studio.module.css";
import c from "@/components/admin/operations.module.css";

type Params = { filter?: string; page?: string; checked?: string };

export default async function Health({ searchParams }: { searchParams: Promise<Params> }) {
  const [params, locale, enabled, { links, linkChecks }] = await Promise.all([
    searchParams, getAdminLocale(), patrolEnabled(), getStore()
  ]);
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const reviews = patrolQueue(links, "review");
  const due = patrolQueue(links, "due");
  const groups = [
    { id: "review", label: t("待复查", "Review"), sites: reviews },
    { id: "due", label: t("到期和未查", "Due"), sites: due },
    { id: "all", label: t("全部", "All"), sites: patrolQueue(links, "all") }
  ];
  const group = groups.find(g => g.id === params.filter) ?? (reviews.length ? groups[0] : due.length ? groups[1] : groups[2]);
  const count = Math.max(1, Math.ceil(group.sites.length / 20));
  const page = Math.min(count, Math.max(1, parseInt(params.page || "1",10) || 1));
  const items = group.sites.slice((page - 1) * 20, page * 20);
  const dates = new Intl.DateTimeFormat(t("zh-CN","en-US"), { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"Asia/Shanghai" });
  const path = (p:number) => "/admin/health?filter=" + group.id + "&page=" + p;
  const lastById = new Map<string, (typeof linkChecks)[number]>();
  for (const check of linkChecks) {
    const last = lastById.get(check.linkId);
    if (!last || check.checkedAt > last.checkedAt) lastById.set(check.linkId, check);
  }

  function reason(site: LinkRecord) {
    if (!site.lastCheckedAt) return t("还未检查", "Not checked");
    if (!site.httpStatus) return t("未能连接，建议重试", "Unreachable, try again");
    if (site.httpStatus === 404 || site.httpStatus === 410) return t("页面不存在", "Not found");
    if (site.httpStatus === 429) return t("请求过多，稍后再试", "Rate limited");
    if (site.httpStatus === 403 || site.httpStatus === 401) return t("需要登录或限制访问", "Access restricted");
    if (site.httpStatus >= 400) return t("暂时无法访问", "Access failed");
    if (site.titleStatus === "error") return t("未读到标题", "No page title");
    if (site.faviconStatus === "error") return t("未读到图标", "No icon");
    return isDue(site) ? t("已到复查时间", "Due for a check") : t("可以访问", "Reachable");
  }
  function check(label: string, scope:string, id?:string, disabled = false) {
    return <form action={checkLinksAction}>
      <input type="hidden" name="scope" value={scope}/>
      <input type="hidden" name="filter" value={group.id}/>
      <input type="hidden" name="page" value={page}/>
      {id && <input type="hidden" name="id" value={id}/>}
      <SubmitButton className={id ? c.textButton : s.primary} disabled={disabled} pendingLabel={t("检查中…","Checking…")}>{label}</SubmitButton>
    </form>;
  }
  return <div>
    <div className={s.head}>
      <div><h1>{t("链接巡检","Link checks")}</h1>
        <p>{t("从最久没检查的网站开始。只做标记，不会自动下架。","Oldest checks first. Nothing is removed automatically.")}</p>
      </div>
      {check(t("检查当前组","Check this group") + " · " + Math.min(HEALTH_CHECK_REQUEST_LIMIT,group.sites.length), group.id, undefined, !group.sites.length)}
    </div>
    <div className={c.strip}>
      <div><strong>{t("自动巡检","Automatic checks")} · {enabled ? t("已开启","On") : t("已关闭","Off")}</strong>
        <p>{t("开启后，每 5 分钟最多检查 8 个到期网站。正常站点每周查一次，异常站点次日复查。","Every five minutes, check up to 8 due sites. Healthy sites wait a week, flagged sites a day.")}</p>
      </div>
      <form action={togglePatrol}>
        <input type="hidden" name="enabled" value={enabled ? "no" : "yes"}/>
        <SubmitButton className={s.secondary} pendingLabel="…">{enabled ? t("暂停巡检","Pause") : t("开启巡检","Enable")}</SubmitButton>
      </form>
    </div>
    {params.checked && <p className={s.notice} role="status">{params.checked === "busy" ? t("已有检查正在运行，请稍后刷新。","A check is in progress. Refresh shortly.") :
      t("已更新 " + (Number(params.checked)||0) + " 个站点的检查结果。", "Updated " + (Number(params.checked)||0) + " check results.")}</p>}
    <nav className={c.tabs}>{groups.map(g => <Link key={g.id} href={"/admin/health?filter="+g.id} aria-current={group.id===g.id ? "page" : undefined}>{g.label} <b>{g.sites.length}</b></Link>)}</nav>
    {items.map(site => <div className={c.check} key={site.id}>
      <div><strong>{site.title}</strong><small>{getDomain(site.url)}</small></div>
      <div><span data-issue={site.status==="broken" || site.status==="warning"}>{reason(site)}</span>
        <small>{site.httpStatus ? "HTTP "+site.httpStatus+" · " : ""}{site.lastCheckedAt ? dates.format(new Date(site.lastCheckedAt)) : "—"}</small></div>
      <div className={c.rowActions}>
        <Link href={"/admin/links?edit="+encodeURIComponent(site.id)}>{t("编辑","Edit")}</Link>
        {check(t("复查","Recheck"),"single",site.id)}
      </div>
    </div>)}
    {!items.length && <p className={s.tip}>{t("这组目前没有要处理的网站。","No sites in this group.")}</p>}
    {count>1 && <div className={s.actions}>{page>1 && <Link href={path(page-1)}>←</Link>}{page} / {count}{page<count && <Link href={path(page+1)}>→</Link>}</div>}
    {linkChecks.length > 0 && <details className={c.recent}>
      <summary>{t("最近检查记录","Recent checks")}</summary>
      {[...lastById.values()].sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt)).slice(0,10).map(item =>
        <p key={item.id}>{dates.format(new Date(item.checkedAt))}　{links.find(link=>link.id===item.linkId)?.title}　{item.httpStatus ?? "—"}　{item.note}</p>
      )}
    </details>}
  </div>;
}
