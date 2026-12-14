import Link from "next/link";
import { togglePatrol } from "@/app/admin/actions";
import { SubmitButton } from "@/components/admin/submit-button";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getStore } from "@/lib/repository";
import { getVerifications, verificationKey } from "@/lib/link-verifications";
import { pageReceived, recordedFailure, needsLinkReview, recent, type FailureKind } from "@/lib/link-evidence";
import { toSafeHttpUrl } from "@/lib/url-safety";
import { Verification } from "./verification";
import h from "./health.module.css";
import { getDomain } from "@/lib/utils";
import { isDue, patrolEnabled, patrolQueue } from "@/lib/patrol";
import { PatrolRunner, CheckButton } from "./runner";
import { ControlIcon } from "@/components/admin/control-icon";
import type { LinkRecord } from "@/lib/types";
import s from "@/components/admin/studio.module.css";
import c from "@/components/admin/operations.module.css";

type Params = { filter?: string; page?: string };

export default async function Health({ searchParams }: { searchParams: Promise<Params> }) {
  const now = Date.now();
  const [params, locale, enabled, manual, { links, linkChecks }] = await Promise.all([
    searchParams, getAdminLocale(), patrolEnabled(), getVerifications(), getStore()
  ]);
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const reviews = patrolQueue(links, "review");
  const due = patrolQueue(links, "due");
  const groups = [
    { id: "review", label: t("待复查", "Review"), sites: reviews },
    { id: "details", label: t("信息不全", "Details"), sites: patrolQueue(links, "details") },
    { id: "due", label: t("到期和未查", "Due"), sites: due },
    { id: "all", label: t("全部", "All"), sites: patrolQueue(links, "all") }
  ] as const;
  const group = groups.find(g => g.id === params.filter) ?? (reviews.length ? groups[0] : due.length ? groups[2] : groups[3]);
  const count = Math.max(1, Math.ceil(group.sites.length / 20));
  const page = Math.min(count, Math.max(1, parseInt(params.page || "1",10) || 1));
  const items = group.sites.slice((page - 1) * 20, page * 20);
  const dates = new Intl.DateTimeFormat(t("zh-CN","en-US"), { year:"numeric", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"Asia/Shanghai" });
  const path = (p:number) => "/admin/health?filter=" + group.id + "&page=" + p;
  const lastById = new Map<string, (typeof linkChecks)[number]>();
  for (const check of linkChecks) {
    const last = lastById.get(check.linkId);
    if (!last || check.checkedAt > last.checkedAt) lastById.set(check.linkId, check);
  }

  const failures: Record<FailureKind,string> = {
    dns: t("域名解析失败","DNS lookup failed"),
    timeout: t("请求超时","Request timed out"),
    tls: t("证书或加密连接异常","Certificate or TLS error"),
    refused: t("连接被拒绝或中断","Connection refused or reset"),
    redirect: t("重定向过多","Too many redirects"),
    policy: t("巡检未完成请求","Request blocked locally"),
    nonpublic: t("私有或保留地址，已停止巡检","Private or reserved address · check stopped"),
    unreachable: t("未收到网页响应","No page response")
  };
  function reason(site: LinkRecord) {
    if (!site.lastCheckedAt) return t("还未检查", "Not checked");
    if (!site.httpStatus) {
      const note = lastById.get(site.id)?.note;
      return failures[recordedFailure(note)];
    }
    if (site.httpStatus === 202) return t("请求已接受，页面内容待核实", "Accepted · verify page content");
    if (site.httpStatus === 204 || site.httpStatus === 205) return t("服务器未返回内容", "Empty response");
    if (site.httpStatus === 404 || site.httpStatus === 410) return t("该地址未找到页面", "Page not found at this URL");
    if (site.httpStatus === 429) return t("请求被限流", "Rate limited");
    if (site.httpStatus === 403 || site.httpStatus === 401) return t("需要登录或限制访问", "Access restricted");
    if (site.httpStatus >= 500) return t("对方服务器报错", "Remote server error");
    if (site.httpStatus >= 300) return t("未获得目标页面", "Target page not returned");
    if (site.titleStatus === "error") return t("可访问，未读到标题", "Responded · title missing");
    if (site.faviconStatus === "error") return t("可访问，图标未加载", "Responded · icon missing");
    return isDue(site) ? t("上次可达，已到复查时间", "Reached previously · due") : t("服务器可以访问", "Server reached the page");
  }
  const reached = links.filter(site => pageReceived(site.httpStatus) && !isDue(site,now)).length;
  const last = links.map(l => l.lastCheckedAt).filter((at): at is string => !!at).sort().at(-1);
  const unchecked = links.filter(site => !site.lastCheckedAt).length;
  return <PatrolRunner scope={group.id} ids={group.sites.map(site => site.id)} en={locale === "en"}>
    <div className={s.head}>
      <div><h1>{t("链接巡检","Link checks")}</h1>
        <p>{t("巡检只代表当前服务器的网络。遇到异常，换个网络打开原站再判断。","Checks reflect this server only. Compare with another network before removing a site.")}</p>
      </div>
      <CheckButton count={group.sites.length}/>
    </div>
    <section className={h.summary}>
      <div className={h.numbers}>
        <div><span>{t("近期可达","Reachable")}</span><strong>{reached}<small> / {links.length}</small></strong></div>
        <div><span>{t("待复查","Review")}</span><strong>{reviews.length}</strong></div>
        <div><span>{t("从未检查","Unchecked")}</span><strong>{unchecked}</strong></div>
      </div>
      <div className={h.auto}>
        <div><strong>{t("自动巡检","Automatic checks")}</strong>
          <p>{enabled ? t("每 5 分钟检查最多 8 个到期站点", "Up to 8 due sites every 5 minutes") :
            t("已关闭，可手动检查任意分组", "Off · run any group manually")}</p>
        </div>
        <form action={togglePatrol}>
          <input type="hidden" name="enabled" value={enabled ? "no" : "yes"}/>
          <SubmitButton className={h.toggle} pendingLabel="…">{enabled ? t("暂停巡检","Pause") : t("开启巡检","Enable")}</SubmitButton>
        </form>
      </div>
    </section>
    <p className={h.tip}>{last && <>{t("最近检查：","Last check: ")}{dates.format(new Date(last))} · </>}{t("可达站点每 7 天复查，异常次日复查。标题或图标缺失单列，巡检不会自动下架站点。","Recheck reachable sites weekly and failures after a day. Missing titles or icons are separate. No automatic removal.")}</p>
    <nav className={c.tabs}>{groups.map(g => <Link key={g.id} href={"/admin/health?filter="+g.id} aria-current={group.id===g.id ? "page" : undefined}>{g.label} <b>{g.sites.length}</b></Link>)}</nav>
    {items.map(site => {
      const version = verificationKey(site);
      const notes = manual[version] ?? {};
      const url = toSafeHttpUrl(site.url);
      const issue = needsLinkReview(site);
      const localBlock = !!site.lastCheckedAt && !site.httpStatus && ["policy","nonpublic"].includes(recordedFailure(lastById.get(site.id)?.note));
      const stale = !!site.lastCheckedAt && !recent(site.lastCheckedAt,now);
      return <section className={h.entry} key={site.id}>
        <div className={h.row}>
          <div className={h.identity}>
            {url ? <a href={url} target="_blank" rel="noreferrer noopener">{site.title} ↗</a> : <strong>{site.title}</strong>}
            <small>{getDomain(site.url)}</small>
          </div>
          <div className={h.result}>
            <span data-issue={issue} data-reached={pageReceived(site.httpStatus) && !isDue(site,now)}>{reason(site)}</span>
            <small>{site.httpStatus ? "HTTP "+site.httpStatus+" · " : localBlock ? t("未向目标发出请求 · ", "Not requested · ") : ""}{site.lastCheckedAt ? dates.format(new Date(site.lastCheckedAt)) : "—"}
              {stale && issue && t(" · 旧记录", " · old result")}</small>
          </div>
          <div className={h.rowActions}>
            <Link href={"/admin/links?edit="+encodeURIComponent(site.id)}>{t("编辑","Edit")}</Link>
            <CheckButton id={site.id}/>
          </div>
        </div>
        {url && (issue || notes.direct || notes.other) &&
          <Verification key={version} id={site.id} url={url} version={version} notes={notes} now={now}
            en={locale==="en"} lastCheckedAt={localBlock ? null : site.lastCheckedAt} httpStatus={site.httpStatus} />}
      </section>;
    })}
    {!items.length && <p className={s.tip}>{t("这组目前没有要处理的网站。","No sites in this group.")}</p>}
    {count > 1 && <nav className={h.pager}>
      {page > 1 && <Link href={path(page - 1)} aria-label={t("上一页", "Previous")}><ControlIcon name="prev"/></Link>}
      {page} / {count}
      {page < count && <Link href={path(page + 1)} aria-label={t("下一页", "Next")}><ControlIcon name="next"/></Link>}
    </nav>}
    {lastById.size > 0 && <details className={h.recent}>
      <summary>{t("最近检查记录","Recent checks")} <ControlIcon name="expand" size={16}/></summary>
      {[...lastById.values()].sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt)).slice(0,10).map(item => {
        const link = links.find(link => link.id === item.linkId);
        return link && <div key={item.id}>
          <span>{link.title}</span><span>{item.httpStatus ? "HTTP " + item.httpStatus + " · " : ""}{reason(link)}</span>
          <time>{dates.format(new Date(item.checkedAt))}</time>
        </div>;
      })}
    </details>}
  </PatrolRunner>;
}
