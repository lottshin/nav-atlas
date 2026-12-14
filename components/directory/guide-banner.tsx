import { AtlasArt } from "./AtlasArt";
import { ArrowUpRightIcon } from "@/components/icons";
import styles from "./featured-banner.module.css";

export type GuideSpotlight = {
  slug: string;
  title: string;
  titleEn?: string;
  intro: string;
  introEn?: string;
  count: number;
  art?: { title: string; url: string; category?: string; description?: string; illustration?: string | null };
};

type Props = { guide: GuideSpotlight; english: boolean };

export function guideTitle({ guide, english }: Props) {
  return (english && guide.titleEn) || guide.title || (english ? "Untitled guide" : "未命名专题");
}

export function GuideFace({ guide, english }: Props) {
  const title = guideTitle({ guide, english });
  const intro = (english && guide.introEn) || guide.intro;
  const parts = title.match(/^(.{4,10}[，：。！？])(.{4,10})$/u);
  const lead = intro?.match(/^.{12,46}?[。！？]/u)?.[0] || intro;
  const sites = english ? (guide.count === 1 ? "site" : "sites") : "个网站";
  const art = guide.art ?? { title: "Book", url: "", category: "效率协作" };

  return (
    <>
      <div className={styles.label}>
        <svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3h13v18H3zM8 3v18M19 6h2v15h-5M11 8h3" />
        </svg>
        {english ? "Featured guide" : "精选专题"}
        <span>{String(guide.count).padStart(2, "0")} {sites}</span>
      </div>
      <div className={styles.copy} aria-live="polite" aria-atomic="true">
        <div key={guide.slug}>
          <h2 data-compact={title.length > (english ? 38 : 16)}>{parts ? <>{parts[1]}<br/>{parts[2]}</> : title}</h2>
          {lead && <p>{lead}</p>}
        </div>
      </div>
      <span className={styles.read}>{english ? "Read guide" : "阅读专题"}<ArrowUpRightIcon width={18}/></span>
      <div className={styles.visual} key={guide.slug}>
        <AtlasArt {...art} category={art.category ?? ""} motion />
      </div>
    </>
  );
}

// The editor uses the identical artwork and type layout, but never links to an unpublished draft.
export function GuideBanner({ guide, english }: Props) {
  return (
    <div className={styles.banner} data-guide="true">
      <div className={styles.link}>
        <GuideFace guide={guide} english={english} />
      </div>
    </div>
  );
}
