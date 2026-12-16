import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { GuideFace, guideTitle, type GuideSpotlight } from "./guide-banner";
import { guideArt } from "@/lib/guide-art";
import { ArrowUpRightIcon } from "@/components/icons";
import { artworkFor, type SiteCard } from "@/lib/directory-window";
import { toSafeHref } from "@/lib/url-safety";
import { fetchWindow } from "./use-window";
import { AtlasArt } from "./AtlasArt";
import styles from "./featured-banner.module.css";

const pad = (n: number) => String(n).padStart(2, "0");

export function FeaturedBanner({ sites, guides, english, label, count: siteCount, localize }: {
  guides: GuideSpotlight[];
  sites: SiteCard[];
  english: boolean;
  count: number;
  label?: string;
  localize: (site: SiteCard) => SiteCard;
}) {
  const [position, setPosition] = useState(0);
  const [direction, setDirection] = useState(1);
  const [wrap, setWrap] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [extra, setExtra] = useState<SiteCard>();
  const requestId = useRef(0);
  const count = guides.length + siteCount;
  const index = position < count ? position : 0;
  const guide = guides[index];
  const current = sites[index - guides.length] ?? extra;
  const site = !guide && current ? localize(current) : undefined;
  if (!site && !guide) return null;
  const target = site ? toSafeHref(site.url) : "/guides/" + encodeURIComponent(guide.slug);
  const name = site ? site.displayTitle : guideTitle({ guide, english });

  async function turn(delta: number) {
    const next = (index + delta + count) % count;
    const request = ++requestId.current;
    // The API only knows about sites, not the editorial slides placed before them.
    const siteIndex = next - guides.length;
    if (siteIndex >= 0 && !sites[siteIndex]) {
      try {
        const { rows } = await fetchWindow("featured=true&size=1&offset=" + siteIndex);
        if (request !== requestId.current || !rows[0]) return;
        setExtra(rows[0]);
      } catch { return; }
    }
    setWrap(index + delta < 0 || index + delta >= count);
    setDirection(delta);
    setPosition(next);
  }

  return (
    <section className={styles.banner} aria-label={english ? "Editor's picks" : "精选推荐"}
      data-guide={!!guide} data-paged={count > 1}
      style={guide ? { "--guide-ink": guideArt(guide).color } as CSSProperties : undefined}
      data-back={direction < 0}
      onKeyDown={event => {
        if (count < 2 || event.altKey || event.metaKey || event.ctrlKey) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          turn(event.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      <a className={styles.link} href={target} data-visit={site?.id} data-source="featured"
        target={guide ? undefined : "_blank"} rel={guide ? undefined : "noopener noreferrer"}
        aria-label={guide ? (english ? "Read guide: " : "阅读专题：") + name : (english ? "Visit " : "访问 ") + name}
        onPointerDown={event => {
          swiped.current = false;
          if (event.pointerType === "touch") start.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => { start.current = null; }}
        onPointerUp={event => {
          if (!start.current || count < 2) return;
          const dx = event.clientX - start.current.x;
          const dy = event.clientY - start.current.y;
          start.current = null;
          if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            swiped.current = true;
            turn(dx < 0 ? 1 : -1);
          }
        }}
        onClick={event => {
          if (swiped.current && event.detail) event.preventDefault();
          swiped.current = false;
        }}>
        {site ? <>
          <div className={styles.label}>
            <svg width="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true">
              <path d="M12 0v24M0 12h24M3.5 3.5l17 17M20.5 3.5l-17 17" />
            </svg>
            {english ? "Editor's pick" : label?.trim() || "本期精选"}
            <span>{site.categoryName}</span>
          </div>
          <div aria-live="polite" aria-atomic="true" className={styles.copy}>
            <div key={site.id}>
              <h2 data-long={site.displayTitle.length > 11}>{site.displayTitle}<ArrowUpRightIcon /></h2>
              <p>{site.displayDescription || site.normalizedDomain}</p>
            </div>
          </div>
          <div className={styles.visual} key={site.id}>
            <AtlasArt {...artworkFor(site)} coverUrl={site.coverUrl} motion />
          </div>
        </> : <GuideFace guide={guide} english={english}/>}
      </a>
      {guide && <Link className={styles.allGuides} href="/guides" prefetch={false}>
        {english ? "All guides" : "全部专题"} <span aria-hidden="true">→</span>
      </Link>}
      {count > 1 && (
        <div className={styles.controls}>
          {[-1, 1].map(delta => (
            <button type="button" key={delta} onClick={() => turn(delta)}
              aria-label={delta < 0 ? (english ? "Previous pick" : "上一个精选") : (english ? "Next pick" : "下一个精选")}>
              <svg width="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true">
                <path d="M3 12h17M13 5l7 7-7 7" />
              </svg>
            </button>
          ))}
          <span>{pad(index + 1)}</span>
          <span className={styles.track} data-wrap={wrap} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="21" style={{ left: index / (count - 1) * 100 + "%" }}>
              <path d="M2 2 23 12 2 22l3-9 12-1-12-1Z" fill="currentColor" />
            </svg>
          </span>
          <span>{pad(count)}</span>
        </div>
      )}
    </section>
  );
}
