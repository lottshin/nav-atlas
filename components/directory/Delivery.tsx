import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { PublicDirectoryLink } from "@/lib/types";
import { toSafeHref } from "@/lib/url-safety";
import { ArrowUpRightIcon } from "@/components/icons";
import { AtlasArt } from "./AtlasArt";
import { CatPlane } from "./CatPlane";
import { Parcel } from "./Parcel";
import styles from "./Delivery.module.css";

type Props = {
  site: PublicDirectoryLink;
  x: number;
  y: number;
  width: number;
  english: boolean;
  more: boolean;
  onAgain: () => void;
  onDismiss: () => void;
};

const pieces = Array.from({ length: 36 }, (_, index) => ({
  "--angle": (index * 137.51) + "deg",
  "--range": (34 + index * 23 % 39) + "vmin",
  "--lag": (index * 29 % 145) + "ms",
  "--color": ["#fffde9", "#bbf554", "#6486ff", "#ffab5a"][index % 4]
} as CSSProperties));

export function Delivery({ site, english, x, y, width, more, onAgain, onDismiss }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const receipt = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState(false);
  const t = (zh: string, en: string) => english ? en : zh;

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useLayoutEffect(() => {
    const focus = opened ? receipt.current : openButton.current;
    focus?.focus({ preventScroll: true });
  }, [opened, site.id]);

  return (
    <dialog ref={dialog} className={styles.delivery} aria-label={t("纸飞机特送", "Air mail")}
      onCancel={e => { e.preventDefault(); onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
      <button className={styles.close} type="button" onClick={onDismiss} aria-label={t("关闭", "Close")}>
        <svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 5 19 19M5 19 19 5" /></svg>
      </button>
      <div key={site.id} className={styles.stage} data-open={opened}>
        {!opened && <div className={styles.courier} aria-hidden="true"
          style={{ "--x": x + "px", "--y": y + "px", "--start": width / 144 } as CSSProperties}>
          <CatPlane />
        </div>}
        <button className={styles.parcel} type="button" disabled={opened} ref={openButton}
          aria-label={t("拆开礼物", "Unwrap gift")} onClick={() => setOpened(true)}>
          <span className={styles.box}>
            <span className={styles.float}><Parcel /></span>
          </span>
          <span className={styles.prompt}>
            <span>{t("纸飞机特送", "Air mail")}</span>
            <b>{t("拆开礼物", "Unwrap gift")}</b>
          </span>
        </button>
        {opened && <>
          <div className={styles.burst} aria-hidden="true">{pieces.map((style, i) => <i key={i} style={style} />)}</div>
          <article ref={receipt} tabIndex={-1} aria-label={site.displayTitle} className={styles.ticket}>
            <div className={styles.print}>
              <header><span>✳　{t("纸飞机特送", "AIR MAIL")}</span><span>{site.categoryName}</span></header>
              <div className={styles.illustration}><AtlasArt title={site.displayTitle} url={site.url} category={site.categoryName} coverUrl={site.coverUrl} motion /></div>
              <h2>{site.displayTitle}</h2>
              <p>{site.displayDescription || site.normalizedDomain}</p>
            </div>
            <footer>
              {more && <button type="button" onClick={() => { setOpened(false); onAgain(); }}>{t("再拆一份", "Another gift")}</button>}
              <a href={toSafeHref(site.url)} target="_blank" rel="noopener noreferrer">
                {t("访问网站", "Visit site")}<ArrowUpRightIcon width={20} />
              </a>
            </footer>
          </article>
        </>}
      </div>
    </dialog>
  );
}
