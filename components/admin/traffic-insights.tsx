"use client";

import { useState, type KeyboardEvent } from "react";
import type { AdminLocale } from "@/lib/admin-locale";
import type { profileReport } from "@/lib/traffic-profile";
import type { geoStatus } from "@/lib/traffic-geo";
import { CatPlane } from "@/components/directory/CatPlane";
import world from "./traffic-world.json";
import provinces from "./traffic-provinces.json";
import s from "./traffic-insights.module.css";
import { GeoSettings } from "./geo-settings";
import { localNames } from "@/lib/provinces";

type Data = ReturnType<typeof profileReport>;
type Props = { data: Data; locale: AdminLocale; views: number; geo?: Awaited<ReturnType<typeof geoStatus>> };
type Counts = Record<string, number>;
const rows = (counts: Counts) => Object.entries(counts).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]));
const pct = (value: number, total: number) => total ? (value / total * 100).toFixed(1) + "%" : "—";
const intensity = (n: number, max: number) => n
  ? "color-mix(in srgb, var(--studio-accent) " + (24 + 76*Math.sqrt(n/max)) + "%, var(--studio-surface))"
  : "var(--studio-line)";

function Geography({ data, locale, geo }: Props) {
  const zh = locale === "zh";
  const [local, setLocal] = useState(false);
  const [selected, select] = useState("");
  const stats = local ? data.province : data.country;
  const map = local ? provinces : world;
  const list = rows(stats);
  const measured = list.reduce((a,[,n])=>a+n,0);
  const base = local ? ["CN","HK","MO","TW"].reduce((n,k)=>n+(data.country[k] || 0),0) : data.views;
  const max = list[0]?.[1] || 1;
  const active = selected || list[0]?.[0];
  const names = new Intl.DisplayNames(zh ? "zh-CN" : "en", { type:"region" });
  const name = (id: string) => local ? localNames[id]?.[zh?0:1] ?? id : names.of(id) || id;
  const messages = {
    proxy: zh ? "地域统计尚未配置。" : "Location tracking is not configured.",
    missing: zh ? "尚未安装地域库。" : "The City database is not installed.",
    invalid: zh ? "地域库无法读取，请重新上传。" : "Upload a valid City database.",
    ready: zh ? "本地查询，仅保留地区计数。" : "Local lookup. Only regional totals are stored."
  };
  const settings = <GeoSettings zh={zh} provinceName={code=>localNames[code]?.[zh?0:1] ?? code}/>;
  if (!Object.keys(data.country).length) return <section className={s.geoEmpty}>
    <div>
      <h2>{zh ? "地域分布" : "Locations"}</h2>
      <p>{geo === "ready" ? (zh ? "本周期暂无可定位的浏览。" : "No located views in this period.") : geo && messages[geo]}</p>
    </div>
    {settings}
  </section>;
  return <section className={s.geo}>
    <header>
      <h2>{zh ? "地域分布" : "Locations"}</h2>
      <div className={s.switcher}>
        {[zh ? "全球" : "World",zh ? "国内" : "China"].map((label,i) =>
          <button key={i} aria-pressed={local===!!i} onClick={()=>{setLocal(!!i); select("");}}>{label}</button>)}
      </div>
    </header>
    <div className={s.geoBody}>
      <div className={s.map}>
        <svg viewBox={local ? "0 0 780 550" : "0 0 1000 450"} aria-label={zh ? "按浏览量着色，详情见地区列表" : "Views by location. See the list for details."} role="img">
          {Object.entries(map).map(([id,d]) => <path key={id} d={d} fillRule="evenodd"
            fill={intensity(stats[id] || 0,max)} data-active={active===id}
            onPointerEnter={()=>select(id)} onClick={()=>select(id)}>
            <title>{name(id)+" · "+(stats[id] || 0)}</title>
          </path>)}
        </svg>
        <div className={s.mapCaption}>
          <span>{active ? name(active)+" · "+(stats[active] || 0).toLocaleString() : (zh ? "暂无地域数据" : "No location data")}</span>
          <span>{zh ? "少" : "Low"}{[0,.1,.3,.6,1].map(i=><i key={i} style={{background:intensity(i,1)}}/>)}{zh ? "多" : "High"}</span>
        </div>
      </div>
      <div className={s.locations}>
        <p>{zh ? "已定位浏览" : "Located views"} <strong>{measured.toLocaleString()}</strong> / {base.toLocaleString()}</p>
        {list.length>0 && <ol>{list.map(([id,n])=><li key={id}>
          <button onClick={()=>select(id)} onFocus={()=>select(id)} aria-pressed={active===id}>
            <span>{name(id)}</span><small>{pct(n,base)}</small><b>{n.toLocaleString()}</b>
          </button></li>)}</ol>}
        {base>measured && <p>{zh ? "未知地区" : "Unknown location"} · {(base-measured).toLocaleString()}</p>}
        <p>{geo && messages[geo]}</p>
        {data.dbip && <p>{zh ? "地域数据：" : "IP data: "}<a href="https://db-ip.com/" target="_blank" rel="noopener noreferrer">DB-IP</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>}
        {settings}
      </div>
    </div>
  </section>;
}

function Heatmap({ data, locale }: Props) {
  const zh = locale === "zh";
  const days = zh ? ["周一","周二","周三","周四","周五","周六","周日"] : ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const cells = data.heat.flat();
  const max = Math.max(...cells);
  const [picked, pick] = useState<number>();
  const index = picked ?? cells.indexOf(max);
  const hour = (n: number) => String(n).padStart(2,"0");
  const label = (i: number) => days[Math.floor(i/24)] + " " + hour(i%24) + ":00–" + hour(i%24+1) + ":00 · " + cells[i].toLocaleString() + (zh ? " 次浏览" : " views");
  function move(e: KeyboardEvent) {
    const step = { ArrowRight:1, ArrowLeft:-1, ArrowUp:-24, ArrowDown:24 }[e.key];
    if (!step) return;
    e.preventDefault();
    pick(Math.max(0, Math.min(167, index+step)));
  }
  return <section className={s.times}>
    <header><h2>{zh ? "访问时段" : "Time of day"}</h2><p>{zh ? "北京时间" : "UTC+8"}</p></header>
    <div className={s.heat} role="slider" aria-label={zh ? "每小时浏览量" : "Hourly views"}
      aria-valuemin={0} aria-valuemax={167} aria-valuenow={index} aria-valuetext={label(index)} tabIndex={0} onKeyDown={move}>
      <div className={s.axis}><span/>{data.hours.map((_,h)=><span key={h}>{h%3===0 ? hour(h) : ""}</span>)}</div>
      {data.heat.map((day,i)=><div key={i}><span>{days[i]}</span>
        {day.map((n,h)=><i key={h} style={{background:intensity(n,max)}} data-active={index===24*i+h}
          onPointerEnter={()=>pick(24*i+h)} onClick={()=>pick(24*i+h)}/>)}
      </div>)}
    </div>
    <footer><span>{max ? label(index) : (zh?"暂无时段数据":"No hourly data yet")}</span>
      {picked!==undefined && max>0 && <button onClick={()=>pick(undefined)}>{zh?"查看峰值":"Show peak"}</button>}
    </footer>
  </section>;
}

export default function Insights(props: Props) {
  const { data, views, locale } = props;
  const zh = locale === "zh";
  const labels: Record<string,string> = {
    phone:zh?"手机":"Phone", tablet:zh?"平板":"Tablet", desktop:zh?"电脑":"Desktop",
    wechat:zh?"微信":"WeChat", other:zh?"其他":"Other"
  };
  const groups: [string,Counts][] = [
    [zh?"设备":"Devices",data.device],[zh?"操作系统":"Operating systems",data.os],[zh?"浏览器":"Browsers",data.browser]
  ];
  if (!data.views) return <div className={s.insights}>
    <section className={s.waiting}>
      <div>
        <h2>{zh ? "本周期暂无访客画像" : "No audience data for this period"}</h2>
        <p>{zh ? "有新的访客浏览后，这里会显示访问时段、设备和新老访客比例。升级前的浏览不补算。" :
          "New visits will show activity by hour, device and visitor type. Earlier views have no profile data."}</p>
      </div>
      <div className={s.pilot} aria-hidden="true"><CatPlane/></div>
    </section>
    <Geography {...props}/>
  </div>;
  return <div className={s.insights}>
    <p>{
      zh ? "画像覆盖 "+data.views.toLocaleString()+" / "+views.toLocaleString()+" 次浏览。地域、时段和设备均按浏览量统计。" :
      "Profile coverage: "+data.views.toLocaleString()+" / "+views.toLocaleString()+" views. Location, time and device breakdowns count page views."}</p>
    <div className={s.split}>
      <section className={s.audience}>
        <h2>{zh?"新老访客":"New vs returning"}</h2>
        {data.visitors ? <>
          <div className={s.ring} style={{background:"conic-gradient(var(--studio-accent) "+pct(data.newcomers,data.visitors)+", var(--studio-line) 0)"}}>
            <div><strong>{data.visitors.toLocaleString()}</strong><small>{zh?"独立访客":"Visitors"}</small></div>
          </div>
          {[data.newcomers,data.returning].map((n,i)=><div className={s.cohort} key={i}>
            <i/><span>{i ? (zh?"回访者":"Returning") : (zh?"新访客":"New")}</span>
            <small>{pct(n,data.visitors)}</small><b>{n.toLocaleString()}</b>
          </div>)}
          <p>{zh?"按浏览器估算。周期内首次到访后再来，仍归为新访客。":"Estimated per browser. First-time visitors stay in the new group for this period."}</p>
        </> : <p>{zh?"暂无可区分新老访客的浏览记录。":"No eligible visitors yet."}</p>}
      </section>
      <Heatmap {...props}/>
    </div>
    <Geography {...props}/>
    <div className={s.breakdowns}>
      {groups.map(([title,counts])=><section key={title}><h2>{title}</h2>
      {rows(counts).map(([label,n])=><div className={s.row} key={label}>
        <span>{labels[label] || label}</span><small>{pct(n,data.views)}</small><b>{n.toLocaleString()}</b>
        <i><i style={{width:pct(n,data.views)}}/></i>
      </div>)}</section>)}
    </div>
  </div>;
}
