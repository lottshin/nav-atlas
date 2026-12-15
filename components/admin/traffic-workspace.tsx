"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, type PointerEvent } from "react";
import type { trafficReport } from "@/lib/traffic";
import type { AdminLocale } from "@/lib/admin-locale";
import { ArrowUpRightIcon, SiteIcon } from "@/components/icons";
import { TopicDesk, type Topic } from "./topic-desk";
import type { geoStatus } from "@/lib/traffic-geo";

import s from "./studio.module.css";
import layout from "./reports.module.css";
import css from "./traffic-workspace.module.css";

type Report = Awaited<ReturnType<typeof trafficReport>>;
// Render localized map labels once: browser and server ICU versions can differ.
const Audience = dynamic(() => import("./traffic-insights"), {
  ssr: false,
  loading: () => <div className={css.loading} aria-busy="true" />
});
type Props = {
  locale: AdminLocale;
  section: "overview" | "engagement" | "audience";
  geo?: Awaited<ReturnType<typeof geoStatus>>;
  report: Omit<Report, "popular" | "gaps"> & {
    popular: (Report["popular"][number] & { title: string | null })[];
    gaps: (Report["gaps"][number] & { found: boolean })[];
  };
};

function FlightPrint() {
  return <svg className={css.print} viewBox="0 0 600 322" fill="none" aria-hidden="true">
    <circle cx="410" cy="153" r="94" fill="var(--studio-lime)"/>
    <g stroke="currentColor">
      <circle cx="410" cy="153" r="109" strokeDasharray="1 5" opacity=".7"/>
      {[0, 1, 2, 3].map(k => <path key={k} d="M410 31v18" transform={"rotate(" + (k * 90) + " 410 153)"} />)}
    </g>
    <g className={css.terrain} stroke="currentColor" strokeWidth="1.15">
      {Array.from({length: 28}, (_, i) => <path key={i} fill={i === 0 ? "var(--print-bg)" : "none"}
        d={"M-8 " + (294+i*4) + " C109 " + (213+i*3.6) + " 182 " + (334+i*2) + " 310 " + (230+i*6) +
        " S471 " + (249+i*2) + " 608 " + (128+i*9) + (i === 0 ? "V340H-8Z" : "")}/>)}
    </g>
    <path d="M25 205C147 242 255 100 197 115C133 131 215 237 368 109" stroke="currentColor" strokeWidth="1.9" strokeDasharray="5 6" strokeLinecap="round" />
    <g fill="currentColor">
      <circle cx="25" cy="205" r="4"/>
      <path d="M278 68h20m-10-10v20m219 12h14m-7-7v14m-402 61h12m-6-6v12" stroke="currentColor" strokeWidth="1.8"/>
      <path d="M305 148q1 11 11 12-10 1-11 12-1-11-11-12 10-1 11-12M527 129q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9"/>
    </g>
    <g className={css.plane} strokeLinejoin="round" strokeWidth="2.6" stroke="var(--print-ink)">
      <path d="M326 80 475 48 400 153 389 105Z" fill="#fff"/>
      <path d="m389 105 86-57-67 68-8 37Z" fill="var(--print-ink)"/>
      <path d="M408 116 475 48 448 146Z" fill="#fff"/>
      <path d="m400 153 8-37 13 10Z" fill="#3559d6"/>
    </g>
  </svg>;
}

function curve(values: (number | null)[], peak: number) {
  const step = 1000 / (values.length - 1);
  const y = (i: number) => 200 - (values[i] ?? 0) / peak * 200;
  let line = "", fill = "";
  values.forEach((value, i) => {
    if (value === null) return;
    const x = step * i;
    const segment = values[i-1] == null ? "M" + x + " " + y(i) + "h0" :
      "C" + [x - step * .56, y(i - 1), x - step * .44, y(i), x, y(i)].join(" ");
    line += segment;
    fill += values[i-1] == null ? "M" + x + " 200V" + y(i) : segment;
    if (values[i+1] == null) fill += "V200Z";
  });
  return { line, fill };
}

function Ranking({ title, rows, empty }: {
  title: string; empty: string; rows: { label: string; count: number; href?: string }[];
}) {
  return <section>
    <h2>{title}</h2>
    {!rows.length && <p className={css.empty}>{empty}</p>}
    {rows.map(({ label, count, href }, i) => {
      const content = <>
        <span className={css.rank}>{String(i + 1).padStart(2, "0")}</span>
        <span className={css.label}>{label}{href && <ArrowUpRightIcon width={14} height={14}/>}</span>
        <i aria-hidden="true"><span style={{ width: 100 * count / rows[0].count + "%" }} /></i>
        <b>{count.toLocaleString()}</b>
      </>;
      return href ? <Link href={href} key={i} prefetch={false} className={css.row}>{content}</Link>
        : <div className={css.row} key={i}>{content}</div>;
    })}
  </section>;
}

export function TrafficWorkspace({ locale, report, section, geo }: Props) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const { trend, totals, popular, origins, searches, gaps, arrivals, measured } = report;
  const engagement = section === "engagement";
  const metrics: (keyof typeof totals)[] = engagement ? ["clicks", "searches", "empty"] : ["views", "visits", "visitors"];
  const [metric, setMetric] = useState(metrics[0]);
  const url = (days: number, tab = section) => "/admin/traffic?days=" + days + (tab === "overview" ? "" : "&view=" + tab);
  const [day, setDay] = useState<number>();
  const [topic, setTopic] = useState<Topic>();
  const selected = trend[day ?? -1] ?? trend[trend.length - 1];
  const peak = Math.max(1, ...trend.map(d => d[metric]));
  const labels = {
    views: t("页面浏览", "Page views"), visits: t("访问次数", "Visits"), visitors: t("独立访客", "Visitors"),
    clicks: t("外链点击", "Site clicks"),
    searches: t("站内搜索", "Searches"), empty: t("无结果搜索", "No results")
  };
  const empty = engagement ? !totals.clicks && !totals.searches : !totals.views;
  const icons = { views: "globe", visits: "clock", visitors: "users", clicks: "link", searches: "search", empty: "compass" };
  const audienceMetric = (key: keyof typeof totals) => key === "visits" || key === "visitors";
  const unavailable = (row: typeof selected) => audienceMetric(metric) && row.views > 0 && !row.measured;
  const { line, fill } = curve(trend.map(row => unavailable(row) ? null : row[metric]), peak);
  const channelNames = {
    direct: t("直接访问或未知", "Direct or unknown"), portfolio: t("个人主页", "Portfolio"),
    github: "GitHub", google: "Google", bing: "Bing", baidu: t("百度", "Baidu"),
    x: "X", rednote: t("小红书", "rednote"), other: t("其他外部网站", "Other referrals")
  };
  const definitions = {
    views: t("每次打开或刷新公开页面都计一次浏览（PV）。", "Every public page load or refresh counts as a page view (PV)."),
    visits: t("同一浏览器间隔 30 分钟或更久再次浏览，计为新的一次访问。", "A new visit starts after 30 minutes or more between page views."),
    visitors: t("按浏览器估算独立访客（UV）。上方按整个周期去重，图中按天去重。", "Estimated unique browsers (UV). The total deduplicates across the period; the chart deduplicates each day."),
    clicks: t("访客点击推荐网站的次数。", "Clicks to listed websites."),
    searches: t("只统计主搜索框中已完成的搜索，过滤疑似敏感词。", "Completed searches in the main search box, excluding likely sensitive terms."),
    empty: t("包括全站和筛选范围内没有匹配结果的搜索。", "Searches with no matches sitewide or within the selected filters.")
  };
  function point(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const index = Math.round((event.clientX - bounds.left) * (trend.length - 1) / bounds.width);
    setDay(Math.min(trend.length - 1, Math.max(0, index)));
  }
  const source = {
    list: t("站点列表与海报", "Lists & posters"), featured: t("首页精选", "Featured banner"),
    search: t("搜索结果", "Search results"), guide: t("专题文章", "Guides"),
    mail: t("纸飞机与收藏", "Gifts & saved sites"), palette: t("快捷搜索", "Command palette")
  };
  const siteSearch = (q: string) => "/admin/links?view=all&q=" + encodeURIComponent(q);
  const date = (d: string) => d.slice(5).replace("-", "/");
  const noClicks = t("有访客打开外部站点后，这里会显示点击次数。", "Clicks appear when visitors open a listed site.");
  return <div className={css.work}>
    <header className={s.head}>
      <h1>{t("访问统计", "Analytics")}</h1>
      <nav aria-label={t("统计周期", "Time period")} className={css.range}>
        {[7, 30, 90].map(n => <Link key={n} href={url(n)} prefetch={false}
          aria-current={trend.length === n ? "page" : undefined} onClick={() => setDay(undefined)}>
          {n + t(" 天", " days")}
        </Link>)}
      </nav>
    </header>
    <nav className={layout.tabs} aria-label={t("报表","Reports")}>
      <Link href={url(trend.length,"overview")} prefetch={false} aria-current={section === "overview" ? "page" : undefined}>{t("访问概览","Overview")}</Link>
      <Link href={url(trend.length,"engagement")} prefetch={false} aria-current={engagement ? "page" : undefined}>{t("点击与搜索","Engagement")}</Link>
      <Link href={url(trend.length,"audience")} prefetch={false} aria-current={section === "audience" ? "page" : undefined}>{t("访客画像","Audience")}</Link>
    </nav>
    {section === "audience" ? <Audience locale={locale} data={report.profile} views={totals.views} geo={geo}/> : <>
    <section className={css.panel} aria-label={t("每日趋势", "Daily activity")}>
      {empty && <div className={css.hero}>
        <FlightPrint />
        <div className={css.lead}>
          <div className={css.interval}>{date(trend[0].date)} — {date(trend[trend.length - 1].date)}</div>
          <h2>{engagement ? t("暂无点击和搜索", "No clicks or searches yet") : t("暂无访问记录", "No visits yet")}</h2>
          <p>{engagement ? t("访客打开外链或使用站内搜索后，这里会显示每日趋势。", "Trends appear when visitors follow a link or search the directory.") : t("首位访客到来后，这里会显示每日趋势。已登录管理员的浏览不计入统计。", "Trends appear after the first visit. Signed-in admins are excluded.")}</p>
          <a className={css.visit} href="/" target="_blank" rel="noopener noreferrer">{t("打开前台", "Open directory")}<ArrowUpRightIcon width={16} height={16}/></a>
        </div>
      </div>}
      {!empty && <div className={css.metrics}>
        {metrics.map(key => <button key={key}
          aria-pressed={metric === key} onClick={() => { setMetric(key); setDay(undefined); }}>
          <span><SiteIcon name={icons[key]} width={17} height={17}/>{labels[key]}</span>
          <strong>{audienceMetric(key) && totals.views && !measured ? "—" : totals[key].toLocaleString()}</strong>
        </button>)}
      </div>}
      {!empty && <div className={css.chart}>
        <div className={css.readout} aria-live="polite">
          <strong>{labels[metric]}</strong>
          <span>{selected.date}<b>{unavailable(selected) ? "—" : selected[metric].toLocaleString()}</b></span>
        </div>
        <p className={css.explain}>{definitions[metric]}</p>
        <div className={css.plot}>
          <div className={css.scale}><span>{peak.toLocaleString()}</span><span>0</span></div>
          <div className={css.graph} role="slider" tabIndex={0} aria-valuemin={1} aria-valuemax={trend.length}
            aria-valuenow={trend.indexOf(selected) + 1} aria-valuetext={selected.date + " · " + (unavailable(selected) ? t("未统计","Unavailable") : selected[metric])}
            aria-label={labels[metric]} onPointerLeave={e => { if (e.pointerType === "mouse") setDay(undefined); }}
            onPointerDown={point} onPointerMove={point}
            onKeyDown={e => {
              const i = trend.indexOf(selected);
              const next = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, Home: 0, End: trend.length - 1 };
              if (Object.hasOwn(next, e.key)) {
                e.preventDefault();
                setDay(Math.max(0, Math.min(trend.length - 1, next[e.key as keyof typeof next])));
              }
            }}>
            <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="trend-fill" x2="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".21"/>
                  <stop offset="1" stopColor="currentColor" stopOpacity=".015"/>
                </linearGradient>
              </defs>
              {[0,50,100,150,200].map(y => <path key={y} d={"M0 " + y + "h1000"} stroke="var(--studio-line)"
                vectorEffect="non-scaling-stroke" strokeDasharray={y === 200 ? undefined : "2 4"} />)}
              <path d={fill} fill="url(#trend-fill)"/>
              <path d={line} vectorEffect="non-scaling-stroke" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"/>
            </svg>
            <span className={css.cursor} style={{ left: 100 * trend.indexOf(selected) / (trend.length - 1) + "%" }}>
              {!unavailable(selected) && <i style={{ bottom: 100 * selected[metric] / peak + "%" }}/>}
            </span>
          </div>
          <div className={css.axis}>{[0, Math.floor(trend.length / 2), trend.length - 1].map(i =>
            <span key={i}>{date(trend[i].date)}</span>)}</div>
        </div>
        {!engagement && measured < totals.views && <p className={css.note}>{t(
          `有 ${(totals.views - measured).toLocaleString()} 次浏览来自旧版或无法使用本地存储，未计入访问次数、独立访客及来源。`,
          `${(totals.views - measured).toLocaleString()} views predate tracking or lack storage. Visits, visitors and referrals exclude them.`)}</p>}
      </div>}
    </section>
    {!engagement && arrivals.length > 0 && <section className={css.incoming}>
      <div><h2>{t("访问来源", "Incoming traffic")}</h2>
        <p className={css.explain}>{t("按每次访问的首个入口统计。", "First entry point of each visit.")}</p>
      </div>
      <ol>{arrivals.map(({ channel, count }) => <li key={channel}>
          <span>{channelNames[channel]}</span>
          <i aria-hidden="true"><span style={{ width: 100 * count / totals.visits + "%" }}/></i>
          <small>{(100 * count / totals.visits).toFixed(1)}%</small><b>{count.toLocaleString()}</b>
        </li>)}</ol>
    </section>}
    {engagement && <div className={css.planning}>
      <button className={s.secondary} onClick={() => setTopic(gaps[0] || {term: searches[0]?.term || ""})}>
        <SiteIcon name="pen" width={17}/>{t("选题工作台","Plan a guide")}
      </button>
      <p>{t("从站内搜索词出发，查缺少的网站，或起草一篇专题。","Use search terms to find gaps in the directory or start a guide.")}</p>
    </div>}
    {engagement && !empty && <div className={css.columns}>
      <Ranking title={t("热门站点", "Most clicked")} empty={noClicks}
        rows={popular.map(r => ({ label: r.title || t("已移除站点", "Removed site"), count: r.count,
          href: r.title ? "/admin/links?edit=" + encodeURIComponent(r.id) : undefined }))}/>
      <Ranking title={t("外链点击入口", "Outbound click sources")} empty={t("按精选、列表、搜索等入口区分点击来源。", "Clicks will be grouped by entry point.")}
        rows={origins.filter(o => o.count).map(o => ({ label: source[o.source], count: o.count }))}/>
      <Ranking title={t("常搜词", "Top searches")} empty={t("访客使用站内搜索后，这里会显示常搜词。", "Search terms will appear here.")}
        rows={searches.map(r => ({ label: r.term, count: r.total, href: siteSearch(r.term) }))}/>
      <section>
        <h2>{t("未命中搜索", "Unanswered searches")}</h2>
        {!gaps.length && <p className={css.empty}>{t("暂时没有无结果搜索。", "No unanswered searches in this period.")}</p>}
        {gaps.map(g => <button type="button" className={css.gap} key={g.term} onClick={() => setTopic(g)}>
          <strong>{g.term}<small data-found={g.found}>{g.found ? t("全站已能搜到", "Now found sitewide") : t("全站暂无匹配", "No sitewide match")}</small></strong>
          <span>{!!g.empty && t("全站 ", "All ") + g.empty}{!!g.empty && !!g.scopedEmpty && " · "}
            {!!g.scopedEmpty && t("筛选内 ", "Filtered ") + g.scopedEmpty}</span>
          <b>{t("选题","Plan")}</b>
        </button>)}
        {gaps.length > 0 && <p className={s.tip}>{t("上方为历史未命中次数。点词查看当前收录建议，或用已有站点起草专题。",
          "Historical misses. Open a term for collection ideas or a guide using existing sites.")}</p>}
      </section>
    </div>}
    </>}
    {topic && <TopicDesk topic={topic} en={locale === "en"} close={() => setTopic(undefined)} />}
    <footer className={css.foot}>
      <details>
        <summary>{t("统计说明 · 北京时间", "How we count · UTC+8")}</summary>
        <p>{t("保留最近 90 天的每日汇总。新版排除已登录管理员和可识别的自动化访问。不同设备、不同浏览器或清除本地存储后会分别计数。", "Daily totals for 90 days. New data excludes signed-in admins and recognized bots. Different browsers, devices and cleared storage count separately.")}</p>
      </details>
    </footer>
  </div>;
}
