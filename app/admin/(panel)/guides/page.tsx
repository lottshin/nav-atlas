import { ControlIcon } from "@/components/admin/control-icon";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { ArrowUpRightIcon } from "@/components/icons";
import studio from "@/components/admin/studio.module.css";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getDescriptionModel } from "@/lib/description-model";
import { getGuideArchive, guideSitePage, pickGuideSite } from "@/lib/guides";
import { getCategoryRecords, getLinkRecords } from "@/lib/repository";
import { Discard } from "./discard";
import { Editor } from "./editor";
import css from "./list.module.css";

type Props = { searchParams: Promise<{ edit?: string; new?: string; show?: string }> };

export default async function GuideDesk({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/admin/login");
  const [query, guides, locale] = await Promise.all([searchParams, getGuideArchive(), getAdminLocale()]);
  const en = locale === "en";
  const [links, categories] = await Promise.all([getLinkRecords(), getCategoryRecords()]);
  const sites = new Map(links.map(site => [site.id, site]));
  if (query.edit || query.new === "1") {
    const current = guides.find(item => item.draft.id === query.edit);
    if (query.edit && !current) notFound();
    const chosen = new Set(current?.draft.items.map(item => item.linkId));
    const selected = links.filter(site => chosen.has(site.id)).map(pickGuideSite);
    return <Editor key={session.user.loginId + ":" + (current?.draft.id || "new")}
      modelEnabled={(await getDescriptionModel()).enabled}
      loginId={session.user.loginId} current={current} selected={selected}
      hasLiveSites={!!current?.live?.items.some(item => sites.has(item.linkId))}
      suggestions={guideSitePage(links, "", [...chosen])}
      categories={categories.map(({ id, name }) => ({ id, name }))} en={en} />;
  }

  const categoryNames = new Map(categories.map(category => [category.id, category.name]));
  const rows = guides.map(({ draft, live }) => {
    const current = live?.items.filter(item => sites.has(item.linkId)) ?? [];
    const published = current.length > 0;
    const included = draft.items.filter(item => sites.has(item.linkId));
    const first = sites.get(included[0]?.linkId) ?? sites.get(current[0]?.linkId);
    return { draft, live, first, published, count: included.length };
  });
  const filters = [
    { key: "all", name: en ? "All" : "全部", count: rows.length },
    { key: "live", name: en ? "Published" : "已发布", count: rows.filter(row => row.published).length },
    { key: "draft", name: en ? "Unpublished" : "未发布", count: rows.filter(row => !row.published).length }
  ];
  const show = rows.length > 5 ? query.show : undefined;
  const visible = rows.filter(row => show === "draft" ? !row.published : show === "live" ? row.published : true);

  return (
    <div className={css.desk}>
      <div className={studio.head}>
        <div>
          <h1>{en ? "Guides" : "专题策展"}</h1>
          <p>{en ? "Group existing sites around a question and explain your choices." : "把已有网站编成一篇专题，写下选择它们的理由。"}</p>
        </div>
        <Link className={studio.primary} href="/admin/guides?new=1"><ControlIcon name="add" size={17} />{en ? "New guide" : "新建专题"}</Link>
      </div>
      {rows.length > 5 && <nav className={css.tabs} aria-label={en ? "Publication status" : "发布状态"}>
        {filters.map(filter => <Link key={filter.key} href={filter.key === "all" ? "/admin/guides" : "/admin/guides?show=" + filter.key}
          aria-current={(show || "all") === filter.key ? "page" : undefined}>
          {filter.name} <small>{filter.count}</small>
        </Link>)}
      </nav>}
      {!rows.length ? <div className={css.empty}>
        <div className={css.art}><AtlasArt url="" category="" title="" illustration="book" /></div>
        <div>
          <h2>{en ? "What would you help someone do?" : "这篇专题想帮读者做什么？"}</h2>
          <p className={studio.tip}>{en ? "Try “Tools for your first game”. Save a draft first; publish when it’s ready." : "例如「做第一款游戏要用哪些工具」。先保存草稿，发布后才会在前台展示。"}</p>
        </div>
      </div> : !visible.length && <p className={css.noResults}>
        {en ? "No matching guides." : "没有符合条件的专题。"} <Link href="/admin/guides">{en ? "Show all" : "查看全部"}</Link>
      </p>}
      {visible.map(({ draft, live, first, published, count }) => {
        const missing = draft.items.length - count;
        const status = !live ? (en ? "Draft" : "草稿") : !published ? (en ? "No live sites" : "已发布站点均已移除") :
          live.featured ? (en ? "Featured" : "首页展示中") : (en ? "Published" : "已发布");
        const pending = live && live.updatedAt !== draft.updatedAt;
        const title = (en && draft.titleEn || draft.title) || (en ? "Untitled guide" : "未命名专题");
        const intro = en && draft.introEn || draft.intro;
        const liveTitle = live && (en && live.titleEn || live.title);
        const editHref = "/admin/guides?edit=" + encodeURIComponent(draft.id);
        return <article key={draft.id} className={css.row}>
          <Link href={editHref} className={css.entry}>
            <span className={css.art} data-draft={!published}>
              {first ? <AtlasArt title={first.title} url={first.url} category={categoryNames.get(first.categoryId) ?? ""}
                description={first.description} illustration={first.illustration} />
                : <AtlasArt url="" title="" category="" illustration="book" />}
            </span>
            <div className={css.copy}>
              <div className={css.meta}>
                <strong data-state={published ? live?.featured ? "featured" : "live" : "draft"}>{status}</strong>
                <span>{count} {en ? count === 1 ? "site" : "sites" : "个网站"}</span>
                {missing > 0 && <span>{en ? `${missing} removed` : `已移除 ${missing} 个`}</span>}
                {pending && <span className={css.changed}>{en ? "Unpublished changes" : "有改动待发布"}</span>}
                {!live && draft.featured && <span>{en ? "Featured on publication" : "发布后精选"}</span>}
              </div>
              <h2>{title}</h2>
              {intro && <p>{intro}</p>}
              {pending && published && liveTitle !== title && <small>{en ? "Live title: " : "线上标题："}{liveTitle}</small>}
            </div>
          </Link>
          <div className={css.buttons}>
            {!live && <Discard loginId={session.user.loginId} id={draft.id} title={title} updatedAt={draft.updatedAt} en={en} />}
            {published && live && <Link className={css.jump} href={"/guides/" + live.slug} target="_blank" rel="noopener noreferrer">
              {en ? "View live" : "前台查看"} <ArrowUpRightIcon width={16} /></Link>}
            <Link className={studio.secondary} href={editHref} aria-label={(en ? "Edit " : "编辑专题：") + title}>{en ? "Edit" : "编辑"}</Link>
          </div>
        </article>;
      })}
    </div>
  );
}
