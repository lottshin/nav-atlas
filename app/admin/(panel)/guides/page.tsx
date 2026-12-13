import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import studio from "@/components/admin/studio.module.css";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getGuideArchive, pickGuideSite } from "@/lib/guides";
import { getCategoryRecords, getLinkRecords } from "@/lib/repository";
import { Discard } from "./discard";
import { Editor } from "./editor";
import css from "./editor.module.css";

type Props = { searchParams: Promise<{ edit?: string; new?: string }> };

export default async function GuideDesk({ searchParams }: Props) {
  if (!(await auth())?.user) redirect("/admin/login");
  const [query, guides, locale] = await Promise.all([searchParams, getGuideArchive(), getAdminLocale()]);
  const en = locale === "en";
  const [links, categories] = await Promise.all([getLinkRecords(), getCategoryRecords()]);
  const ids = new Set(links.map(site => site.id));
  if (query.edit || query.new === "1") {
    const current = guides.find(item => item.draft.id === query.edit);
    if (query.edit && !current) notFound();
    const chosen = new Set(current?.draft.items.map(item => item.linkId));
    const selected = links.filter(site => chosen.has(site.id)).map(pickGuideSite);
    return <Editor key={current?.draft.id || "new"} current={current} selected={selected}
      hasLiveSites={!!current?.live?.items.some(item => ids.has(item.linkId))}
      suggestions={links.slice(0, 25).map(pickGuideSite)}
      categories={categories.map(({ id, name }) => ({ id, name }))} en={en} />;
  }

  return (
    <div>
      <div className={studio.head}>
        <div>
          <h1>{en ? "Guides" : "专题策展"}</h1>
          <p>{en ? "Group existing sites around a question and explain your choices." : "把已有网站编成一篇专题，写下选择它们的理由。"}</p>
        </div>
        <Link className={studio.primary} href="/admin/guides?new=1">{en ? "+ New guide" : "＋ 新建专题"}</Link>
      </div>
      {!guides.length && <div className={studio.paper}>
        <h2>{en ? "What do you want to help people do?" : "这篇专题想帮读者做什么？"}</h2>
        <p className={studio.tip}>{en ? "For example: tools for making your first game. Start with a draft; only published guides are visible to visitors." : "例如「做第一款游戏要用哪些工具」。可以先保存草稿，发布后才会出现在前台。"}</p>
      </div>}
      {guides.map(({ draft, live }) => {
        const published = live?.items.some(item => ids.has(item.linkId));
        const status = !live ? (en ? "Draft" : "草稿") : !published ? (en ? "No live sites" : "站点均已移除") :
          live.featured ? (en ? "Featured" : "首页展示中") : (en ? "Published" : "已发布");
        const pending = live && live.updatedAt !== draft.updatedAt;
        return <div className={css.row} key={draft.id}>
          <Link href={"/admin/guides?edit=" + draft.id}>
            <strong>{en && draft.titleEn || draft.title}</strong>
            <small className={css.status}>
              <span data-state={published && live?.featured ? "featured" : published ? "live" : "draft"}>{status}</span>
              {draft.items.length} {en ? "sites" : "个网站"}
              {pending && (en ? " · Unpublished changes" : " · 有改动待发布")}
              {!live && draft.featured && (en ? " · Featured on publication" : " · 发布后精选")}
            </small>
          </Link>
          {!live && <Discard id={draft.id} updatedAt={draft.updatedAt} en={en} />}
          {published && live && <Link className={css.jump} href={"/guides/" + live.slug} target="_blank">{en ? "View" : "查看"} ↗</Link>}
          <Link className={studio.secondary} href={"/admin/guides?edit=" + draft.id}>{en ? "Edit" : "编辑"}</Link>
        </div>;
      })}
    </div>
  );
}
