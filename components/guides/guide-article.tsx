import { guideArt } from "@/lib/guide-art";
import { ArrowUpRightIcon } from "@/components/icons";
import { englishTitle } from "@/lib/directory-english";
import type { Guide, GuideSite } from "@/lib/guides";
import { toSafeHttpUrl } from "@/lib/url-safety";
import { getDomain } from "@/lib/utils";
import s from "./guides.module.css";

export function GuideArticle({ guide, sites, en }: {
  guide: Guide; sites: Map<string, GuideSite>; en: boolean;
}) {
  const sitesInOrder = guide.items.flatMap(item => {
    const site = sites.get(item.linkId);
    const url = site && toSafeHttpUrl(site.url);
    return site && url ? [{ site, url, reason: en && item.reasonEn || item.reason }] : [];
  });
  const heading = (en && guide.titleEn || guide.title) || (en ? "Untitled" : "未命名专题");
  const art = guideArt(guide);
  const parts = heading.match(/^(.{4,10}[，：。！？])(.{4,10})$/u);
  return (
    <article className={s.article} lang={en ? "en" : "zh-CN"}>
      <div className={s.banner} style={{backgroundColor: art.color}}>
        <div>
          <small>✳　{en ? "GUIDE" : "专题"}　/　{sitesInOrder.length} {en ? (sitesInOrder.length === 1 ? "SITE" : "SITES") : "个网站"}</small>
          <h1>{parts ? <>{parts[1]}<br/>{parts[2]}</> : heading}</h1>
        </div>
        <div className={s.art}><img src={art.src} alt="" draggable="false"/></div>
      </div>
      <p className={s.intro}>{en && guide.introEn || guide.intro}</p>
      <ol>
        {sitesInOrder.map(({ site, url, reason }, index) => <li key={site.id}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <a data-visit={site.id} data-source="guide" href={url} target="_blank" rel="noopener noreferrer">
            <strong>{(en ? site.titleEn || englishTitle(site.title) : site.title) || getDomain(url)} <ArrowUpRightIcon width={21}/></strong>
            <small>{getDomain(url)}</small>
          </a>
          <p>{reason}</p>
        </li>)}
      </ol>
    </article>
  );
}
