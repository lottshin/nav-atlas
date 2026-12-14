import { AtlasArt } from "@/components/directory/AtlasArt";
import { ArrowUpRightIcon } from "@/components/icons";
import { englishCategory, englishChip, englishDescription, englishTitle } from "@/lib/directory-english";
import type { IntakeDraft } from "@/lib/intake";
import css from "./site-editor.module.css";

type Props = {
  draft: IntakeDraft & { illustration: string; featured?: boolean; displayChipPrimary?: string };
  name: string;
  url: string;
  category?: string;
  en: boolean;
  coverUrl?: string | null;
  onCoverError?: () => void;
};

export function SitePoster({ draft, url, name, category, en, coverUrl, onCoverError }: Props) {
  const title = en ? draft.titleEn.trim() || englishTitle(name) : name;
  const description = draft.description.trim();
  const copy = en ? draft.descriptionEn.trim() || englishDescription(description) : description;
  const label = category ? (en ? englishCategory(category) : category) : en ? "Category" : "分类";
  const chip = draft.displayChipPrimary?.trim();
  return <div className={css.poster} lang={en ? "en" : "zh-CN"}>
    <div className={css.meta}>
      {draft.featured && <b>✳ {en ? "Editor's pick" : "本期精选"}</b>}
      <span>{draft.featured || !chip ? label : en ? englishChip(chip) : chip}</span>
      <ArrowUpRightIcon width="24" />
    </div>
    <div className={css.art} key={category}>
      <AtlasArt title={name} url={url} category={category || ""} description={description}
        illustration={draft.illustration} coverUrl={coverUrl} motion onCoverError={onCoverError} />
    </div>
    <strong data-long={title.length > 12}>{title}</strong>
    {copy && <p>{copy}</p>}
  </div>;
}
