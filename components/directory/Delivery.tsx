import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { artworkFor, type SiteCard } from "@/lib/directory-window";
import { toSafeHref } from "@/lib/url-safety";
import { ArrowUpRightIcon } from "@/components/icons";
import { AtlasArt } from "./AtlasArt";
import { CatPlane } from "./CatPlane";
import { Parcel } from "./Parcel";
import { markOpened, readShelf, shelfKey, toggleSaved, type Edition, type Holiday } from "./air-mail";
import { Bookmark, SavedMail } from "./SavedMail";
import styles from "./Delivery.module.css";

type Props = {
  site: SiteCard;
  x: number;
  y: number;
  width: number;
  english: boolean;
  more: boolean;
  edition: Edition;
  season: Holiday;
  failed: boolean;
  busy: boolean;
  onAgain: () => void;
  onDismiss: () => void;
};

const pieces = Array.from({ length: 36 }, (_, index) => ({
  "--angle": (index * 137.51) + "deg",
  "--range": (34 + index * 23 % 39) + "vmin",
  "--lag": (index * 29 % 145) + "ms",
  "--color": ["#fffde9", "#bbf554", "#6486ff", "#ffab5a"][index % 4]
} as CSSProperties));

export function Delivery({ site, english, x, y, width, more, onAgain, onDismiss, edition, season, busy, failed }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const collectionButton = useRef<HTMLButtonElement>(null);
  const receipt = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState(false);
  const [shelf, setShelf] = useState(false);
  const [saved, setSaved] = useState(readShelf);
  const [writeError, setWriteError] = useState(false);
  const t = (zh: string, en: string) => english ? en : zh;
  const caption = edition === "daily" ? t("今日特送", "Daily delivery")
    : edition === "rare" ? t("星光特送", "Starlight mail") : t("纸飞机特送", "Air mail");
  const pinned = saved.includes(site.id);
  const label = pinned ? t("取消收藏", "Remove bookmark") : t("收藏本站", "Save site");

  function toggle(id: string) {
    const next = toggleSaved(id);
    setWriteError(!next);
    if (next) setSaved(next);
  }

  useEffect(() => {
    function update(event: StorageEvent) {
      if (!event.key || event.key === shelfKey) setSaved(readShelf());
    }
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useLayoutEffect(() => {
    const focus = shelf ? collectionButton.current : opened ? receipt.current : openButton.current;
    focus?.focus({ preventScroll: true });
  }, [opened, shelf, site.id]);

  return (
    <dialog ref={dialog} className={styles.delivery} aria-label={t("纸飞机特送", "Air mail")} data-edition={edition}
      onKeyDown={event => {
        if (event.key === "Escape" && shelf) {
          event.preventDefault();
          setShelf(false);
        }
      }}
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
      <button className={styles.close} type="button" onClick={onDismiss} aria-label={t("关闭", "Close")}>
        <svg viewBox="0 0 24 24" width="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 5 19 19M5 19 19 5" /></svg>
      </button>
      <button type="button" ref={collectionButton} className={styles.collection} aria-expanded={shelf} disabled={busy}
        aria-label={shelf ? t("返回礼物", "Back to gift") : t("我的收藏", "Saved sites")}
        onClick={() => { setWriteError(false); setShelf(!shelf); }}>
        {shelf ? <>← <span>{t("返回礼物", "Back to gift")}</span></> :
          <><Bookmark filled={saved.length > 0}/><span>{t("我的收藏", "Saved")} {saved.length || ""}</span></>}
      </button>
      <div key={site.id} className={styles.stage} data-open={opened} inert={shelf}>
        {!opened && <div className={styles.courier} aria-hidden="true"
          style={{ "--x": x + "px", "--y": y + "px", "--start": width / 144 } as CSSProperties}>
          <CatPlane season={season}/>
        </div>}
        <button className={styles.parcel} type="button" disabled={opened} ref={openButton}
          aria-label={t("拆开礼物", "Unwrap gift")} onClick={() => { markOpened(new Date()); setOpened(true); }}>
          <span className={styles.box}>
            <span className={styles.float}><Parcel edition={edition} season={season}/></span>
          </span>
          <span className={styles.prompt}>
            <span>{caption}</span>
            <b>{t("拆开礼物", "Unwrap gift")}</b>
          </span>
        </button>
        {opened && <>
          <div className={styles.burst} aria-hidden="true">{pieces.map((style, i) => <i key={i} style={style} />)}</div>
          <article ref={receipt} tabIndex={-1} aria-label={site.displayTitle} className={styles.ticket}>
            <div className={styles.print}>
              <header>
                <span>{edition === "rare" ? "✦" : "✳"}　{caption.toUpperCase()}</span>
                <span>{site.categoryName}</span>
                <button type="button" aria-label={label} title={label} onClick={() => toggle(site.id)} aria-pressed={pinned}>
                  <Bookmark filled={pinned} />
                </button>
              </header>
              <div className={styles.illustration}><AtlasArt {...artworkFor(site)} coverUrl={site.coverUrl} motion /></div>
              <h2>{site.displayTitle}</h2>
              <p>{site.displayDescription || site.normalizedDomain}</p>
            </div>
            <footer>
              {more && <button type="button" onClick={onAgain} disabled={busy}>{busy ? t("派送中…", "Sending…") : t("再拆一份", "Another gift")}</button>}
              <a data-visit={site.id} data-source="mail" href={toSafeHref(site.url)} target="_blank" rel="noopener noreferrer">
                {t("访问网站", "Visit site")}<ArrowUpRightIcon width={20} />
              </a>
            </footer>
          </article>
        </>}
      </div>
      {shelf && <SavedMail ids={saved} english={english} toggle={toggle}/>}
      {(writeError || failed) && <p className={styles.notice} role="status">
        {writeError ? t("此浏览器无法保存收藏。", "Can’t save bookmarks in this browser.") : t("派送失败，请重试。", "Delivery failed. Try again.")}
      </p>}
    </dialog>
  );
}
