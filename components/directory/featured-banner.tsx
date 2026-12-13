import { useRef, useState } from "react";
import { ArrowUpRightIcon } from "@/components/icons";
import type { PublicDirectoryLink } from "@/lib/types";
import { toSafeHref } from "@/lib/url-safety";
import { AtlasArt } from "./AtlasArt";
import styles from "./featured-banner.module.css";

const pad = (n: number) => String(n).padStart(2, "0");

export function FeaturedBanner({ sites, english, label }: { sites: PublicDirectoryLink[]; english: boolean; label?: string }) {
  const [position, setPosition] = useState(0);
  const [direction, setDirection] = useState(1);
  const [wrap, setWrap] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const index = position < sites.length ? position : 0;
  const site = sites[index];
  if (!site) return null;

  function turn(delta: number) {
    setWrap(index + delta < 0 || index + delta >= sites.length);
    setDirection(delta);
    setPosition((index + delta + sites.length) % sites.length);
  }

  return (
    <section className={styles.banner} aria-label={english ? "Editor's picks" : "精选站点"}
      data-back={direction < 0}
      onKeyDown={event => {
        if (sites.length < 2 || event.altKey || event.metaKey || event.ctrlKey) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          turn(event.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      <a className={styles.link} href={toSafeHref(site.url)} target="_blank" rel="noopener noreferrer"
        aria-label={(english ? "Visit " : "访问 ") + site.displayTitle}
        onPointerDown={event => {
          swiped.current = false;
          if (event.pointerType === "touch") start.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => { start.current = null; }}
        onPointerUp={event => {
          if (!start.current || sites.length < 2) return;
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
          <AtlasArt title={site.displayTitle} url={site.url} category={site.categoryName} coverUrl={site.coverUrl} motion />
        </div>
      </a>
      {sites.length > 1 && (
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
            <svg viewBox="0 0 24 24" width="21" style={{ left: index / (sites.length - 1) * 100 + "%" }}>
              <path d="M2 2 23 12 2 22l3-9 12-1-12-1Z" fill="currentColor" />
            </svg>
          </span>
          <span>{pad(sites.length)}</span>
        </div>
      )}
    </section>
  );
}
