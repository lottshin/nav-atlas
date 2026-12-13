"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRightIcon, MoonIcon, SearchIcon, SunIcon } from "@/components/icons";
import { englishCategory, englishChip, englishDescription, englishTitle } from "@/lib/directory-english";
import type { GuideSpotlight } from "./guide-banner";
import { FeaturedBanner } from "./featured-banner";
import { publicTitle } from "@/lib/site-brand";
import { summaryFor } from "@/lib/directory-summary";
import { categoryHref, compactPageSize, defaultPageSize } from "@/lib/category-pages";
import { pageQuery, type DirectoryWindow, type SiteCard } from "@/lib/directory-window";
import { fetchWindow, useWindow } from "./use-window";
import type { CategoryRecord, CommandItemRecord, SearchDirectoryParams, ThemeMode } from "@/lib/types";
import { toSafeHref } from "@/lib/url-safety";
import { AtlasArt } from "./AtlasArt";
import { CommandPalette } from "./command-palette";
import { useCategorySlide } from "./use-category-slide";
import { ScrollRail } from "./ScrollRail";
import { PaperPilot } from "./PaperPilot";
import { WebsiteIcon } from "./website-icon";
import styles from "./desk.module.css";

type DeskProps = {
  categories: Pick<CategoryRecord, "id" | "slug" | "name">[];
  commandItems: CommandItemRecord[];
  seed: DirectoryWindow;
  siteCount: number;
  picks: SiteCard[];
  pickCount: number;
  hasGuides: boolean;
  guides: GuideSpotlight[];
  brand: string;
  siteTitle?: string;
  featuredLabel?: string;
  initialEnglish: boolean;
  defaultTheme: ThemeMode;
  initial: SearchDirectoryParams;
  categoryStart?: { page: number; size: number };
  title?: string;
  children: ReactNode;
};

function searchHref(params: SearchDirectoryParams) {
  const values = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (!value || ((key === "featured" || key === "status") && value === "all") || (key === "sort" && value === "relevance")) continue;
    values.set(key, value);
  }
  return values.size ? "/search?" + values : "/";
}

function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return text;
  const start = text.toLowerCase().indexOf(term.toLowerCase());
  if (start < 0) return text;
  const end = start + term.length;
  return <>{text.slice(0, start)}<mark>{text.slice(start, end)}</mark>{text.slice(end)}</>;
}

function Poster({ site, number, term, english }: { site: SiteCard; number: number; term: string; english: boolean }) {
  const title = site.displayTitle;
  return (
    <a className={styles.poster} href={toSafeHref(site.url)} aria-label={(english ? "Visit " : "访问 ") + title}
      target="_blank" rel="noopener noreferrer" title={site.displayDescription}>
      <span className={styles.meta}>
        <span>NA / {String(number).padStart(2, "0")}</span>
        <span>{site.displayChipPrimary || site.categoryName}</span>
        <ArrowUpRightIcon />
      </span>
      <span className={styles.art} key={"art-" + site.id}>
        <AtlasArt title={title} url={site.url} category={site.categoryName} coverUrl={site.coverUrl} motion />
      </span>
      <span className={styles.caption} key={site.id}>
        <strong data-size={title.length > 16 ? "long" : title.length > 10 ? "medium" : "short"}>{title}</strong>
        <span><Highlight text={site.displayDescription || site.normalizedDomain} term={term} /></span>
      </span>
    </a>
  );
}

function chineseSite(site: SiteCard) {
  const summary = summaryFor(site.displayDescription);
  if (summary === site.displayDescription) return site;
  return { ...site, displayTitle: site.displayTitle === "yandex" ? "Yandex" : site.displayTitle, displayDescription: summary };
}

function localizeSite(site: SiteCard) {
  return {
    ...site,
    categoryName: englishCategory(site.categoryName),
    displayTitle: site.titleEn?.trim() || englishTitle(site.displayTitle),
    displayDescription: site.descriptionEn?.trim() || englishDescription(site.displayDescription),
    displayChipPrimary: englishChip(site.displayChipPrimary),
    displayChipSecondary: englishChip(site.displayChipSecondary)
  };
}

const hints: Record<string, string> = { category: "分类", tag: "标签", collection: "集合", view: "视图" };

export function DirectoryDesk({ categories, seed, picks, pickCount, siteCount, hasGuides, guides, brand, siteTitle = "Nav Atlas", featuredLabel, commandItems, initial, defaultTheme, title, children, initialEnglish, categoryStart }: DeskProps) {
  const [english, setEnglish] = useState(initialEnglish);
  const t = (zh: string, en: string) => english ? en : zh;
  const [zhBrand, enBrand] = brand.split("/").map(text => text.trim());
  const switchLabel = t("Switch to English", "切换到中文");
  const themeLabel = t("切换主题", "Toggle theme");
  const commands = useMemo(() => {
    return commandItems.map(item => ({
      ...item,
      label: english ? englishCategory(englishTitle(item.label)) : item.label,
      hint: english ? englishCategory(item.hint) : hints[item.kind] ?? item.hint
    }));
  }, [commandItems, english]);

  useLayoutEffect(() => {
    // A cached route can predate the visitor's language switch.
    const language = document.cookie.match(/(?:^|; )nav-language=(en|zh)(?:;|$)/)?.[1];
    if (language) setEnglish(language === "en");
  }, []);
  useLayoutEffect(() => {
    document.title = publicTitle(english);
    document.documentElement.lang = english ? "en" : "zh-CN";
    return () => { document.documentElement.lang = "zh-CN"; };
  }, [english]);

  function toggleLanguage() {
    document.cookie = "nav-language=" + (english ? "zh" : "en") + "; Path=/; Max-Age=31536000; SameSite=Lax";
    setEnglish(!english);
  }

  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [theme, setTheme] = useState(defaultTheme);
  const [query, setQuery] = useState(initial.q);
  const [layout, setLayout] = useState<"phone" | "tablet" | "desktop">(categoryStart ? "tablet" : "phone");
  const focusNext = useRef(false);
  const openWhenReady = useRef(false);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const desktop = window.matchMedia("(min-width: 1041px)");
    const tablet = window.matchMedia("(min-width: 761px)");
    const update = () => setLayout(desktop.matches ? "desktop" : tablet.matches ? "tablet" : "phone");
    update();
    desktop.addEventListener("change", update);
    tablet.addEventListener("change", update);
    return () => {
      desktop.removeEventListener("change", update);
      tablet.removeEventListener("change", update);
    };
  }, []);
  const [selected, setSelected] = useState(categoryStart ? (categoryStart.page - 1) * categoryStart.size : 0);
  const term = query.trim();
  const params = useMemo(() => ({ ...initial, q: term }), [initial, term]);
  const section = categories.find(c => c.slug === initial.category || c.id === initial.category);
  const scoped = Boolean(initial.collection || initial.tag || initial.featured !== "all" || initial.status !== "all" || title);
  const home = !initial.category && !scoped && !term;
  const categoryPage = Boolean(section && !scoped && !term);
  const categorySize = categoryStart && categoryStart.page > 1
    ? categoryStart.size : layout === "phone" ? compactPageSize : defaultPageSize;
  const perPage = categoryPage ? categorySize : home && layout === "desktop" ? 9 : compactPageSize;
  const page = Math.floor(selected / perPage);
  const offset = page * perPage;
  const { page: windowData, failed, retry } = useWindow(initial, seed, params, offset, perPage);
  const total = windowData?.total ?? 0;
  const pageCount = Math.ceil(total / perPage);
  const facets = windowData?.facets;
  const visible = useMemo(() => {
    const items = windowData?.rows.slice(0, perPage) ?? [];
    return english ? items.map(localizeSite) : items.map(site =>
      term && site.displayDescription.includes(term) && !summaryFor(site.displayDescription).includes(term) ? site : chineseSite(site)
    );
  }, [windowData, perPage, english, term]);
  const active = visible[selected - offset] ?? visible[0];
  const giftCount = windowData ? total || siteCount : 0;
  async function gift(index: number) {
    if (total && index >= offset && index < offset + visible.length) return visible[index - offset];
    const key = total ? pageQuery(params, index, 1) : "offset=" + index + "&size=1";
    const item = (await fetchWindow(key)).rows[0];
    if (!item) return undefined;
    return english ? localizeSite(item) : chineseSite(item);
  }
  useLayoutEffect(() => {
    if (windowData && windowData.offset !== offset) setSelected(windowData.offset);
  }, [windowData, offset]);
  const scopeName = title || (section && (english ? englishCategory(section.name) : section.name));
  const heading = term ? t("搜索结果", "Results") : scopeName ||
    (scoped ? t("筛选结果", "Filtered sites") : t("全部站点", "All sites"));
  const placeholder = scopeName ? t("在「" + scopeName + "」中搜索", "Search " + scopeName)
    : t("搜网站，也可以搜「观影记录」", "Try “film diary”");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  const activeSlug = section?.slug ?? "";
  const { tabs, line, leave } = useCategorySlide(activeSlug, english);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try { localStorage.setItem("nav-theme", next); } catch { /* Keep the tab's theme. */ }
  }

  function resetSelection() {
    openWhenReady.current = false;
    focusNext.current = false;
    setSelected(0);
    if (list.current) list.current.scrollTop = 0;
  }

  function changePage(delta: number) {
    const next = page + delta;
    if (next < 0 || next >= pageCount) return;
    setSelected(next * perPage);
    if (list.current) list.current.scrollTop = 0;
    if (bar.current && bar.current.getBoundingClientRect().top < 0)
      bar.current.scrollIntoView({ block: "start", behavior: "instant" });
  }

  useLayoutEffect(() => {
    if (failed) {
      openWhenReady.current = false;
      focusNext.current = false;
      return;
    }
    if (!windowData) return;
    if (openWhenReady.current) {
      openWhenReady.current = false;
      if (document.activeElement === search.current) list.current?.querySelector<HTMLAnchorElement>("a[data-index]")?.click();
    }
    if (!focusNext.current) return;
    focusNext.current = false;
    const item = list.current?.querySelectorAll("a")[selected - offset];
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [selected, offset, windowData, failed]);

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]") || e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(current => !current);
        return;
      }
      if (paletteOpen) {
        if (e.key === "Escape") setPaletteOpen(false);
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "/" && e.target !== search.current) {
        e.preventDefault();
        search.current?.focus();
        search.current?.select();
      }
      if (e.key === "Escape") {
        if (query) {
          setQuery("");
          resetSelection();
        } else search.current?.blur();
        return;
      }
      const inResults = e.target instanceof HTMLElement && list.current?.contains(e.target);
      if (e.target !== search.current && e.target !== document.body && !inResults) return;
      if (!windowData && !failed && term && e.target === search.current && e.key === "Enter") {
        e.preventDefault();
        openWhenReady.current = true;
        return;
      }
      if (!total || !list.current) return;
      const items = list.current.querySelectorAll("a");
      const vertical = e.key === "ArrowDown" || e.key === "ArrowUp";
      const horizontal = home && inResults && (e.key === "ArrowLeft" || e.key === "ArrowRight");
      if (vertical || horizontal) {
        e.preventDefault();
        const stride = home && vertical ? getComputedStyle(list.current).gridTemplateColumns.split(" ").length : 1;
        const delta = e.key === "ArrowDown" || e.key === "ArrowRight" ? stride : -stride;
        const from = inResults ? Number((e.target as HTMLElement).closest("a")?.dataset.index) : selected;
        let next = (from + delta + total) % total;
        if (home && !inResults) next = delta > 0 ? offset : offset + items.length - 1;
        if (home || inResults) {
          if (next === selected) items[next - offset]?.focus();
          else focusNext.current = true;
        } else if (next < offset || next >= offset + items.length) {
          list.current.scrollTop = 0;
        } else items[next - offset]?.scrollIntoView({ block: "nearest", behavior: "instant" });
        setSelected(next);
      }
      if (e.key === "Enter" && !inResults && !home) {
        e.preventDefault();
        items[selected - offset]?.click();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [home, paletteOpen, query, total, selected, offset, windowData, failed, term]);

  function categoryPath(slug: string) {
    if (term || scoped) return searchHref({ ...params, category: slug });
    return slug ? "/category/" + encodeURIComponent(slug) : "/";
  }
  const facetsByType = facets ? [
    ["tag", facets.tags], ["collection", facets.collections], ["status", facets.statuses]
  ] as const : [];
  const statusNames: Record<string, string> = english
    ? { healthy: "Healthy", warning: "Check needed", unknown: "Unchecked", broken: "Broken" }
    : { healthy: "正常", warning: "待复查", unknown: "未检测", broken: "失效" };
  function pageControl(delta: number) {
    const next = page + delta;
    const disabled = next < 0 || next >= pageCount;
    const label = delta < 0 ? t("上一页", "Previous page") : t("下一页", "Next page");
    const arrow = <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d={delta < 0 ? "m12 5-5 5 5 5" : "m8 5 5 5-5 5"}/>
    </svg>;
    if (!disabled && categoryStart && categoryPage && section) {
      return <Link prefetch={false} href={categoryHref(section.slug, next + 1, perPage)}
        aria-label={label} rel={delta < 0 ? "prev" : "next"} scroll={false}>
        {arrow}
      </Link>;
    }
    return <button type="button" onClick={() => changePage(delta)} disabled={disabled} aria-label={label}>{arrow}</button>;
  }

  const pager = pageCount > 1 && (
    <div role="group" aria-label={t("目录翻页", "Directory pages")} className={styles.pager}>
      {pageControl(-1)}
      <span aria-live="polite" aria-atomic="true"><b>{String(page + 1).padStart(2, "0")}</b> / {String(pageCount).padStart(2, "0")}</span>
      {pageControl(1)}
    </div>
  );
  return (
    <div className={styles.page}>
      <ScrollRail />
      <a href="#main-content" className="skip-link">{t("跳到站点列表", "Skip to directory")}</a>
      <div className={styles.frame}>
        <header className={styles.header}>
          <div className={styles.identity}>
            <Link href="/" className={styles.brand} onClick={() => { setQuery(""); resetSelection(); }}>
              <svg viewBox="0 0 38 32" width="33" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 7 13 2 25 7 36 2V25L25 30 13 25 2 30Z M13 2V25M25 7V30" />
                <path d="M5 15 10 12M16 12 22 15M28 15 33 12" strokeWidth="4" />
              </svg>
              <span>{english && enBrand ? enBrand : zhBrand}</span>
            </Link>
            {hasGuides && <Link href="/guides" className={styles.guides} prefetch={false}>
              {t("专题", "Guides")}<ArrowUpRightIcon width={16}/>
            </Link>}
          </div>
          <div className={styles.tools}>
            <button type="button" onClick={toggleLanguage} aria-label={switchLabel} title={switchLabel}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 5h13M8.5 2.5V5M12.5 5C11 10.7 7.5 14.1 3 16.5M5 8.5q2.2 4.3 6.2 6.3" />
                <path d="M12 21.5 17 10l5 11.5M13.7 18h6.6" />
              </svg>
            </button>
            <button type="button" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel} aria-pressed={theme === "dark"}>
              <SunIcon className={styles.sun} /><MoonIcon className={styles.moon} />
            </button>
          </div>
        </header>
        <section className={styles.mast} aria-label={t("网站导航", "Directory")}>
          <div className={styles.word}>
            <h1 title={siteTitle} data-long={siteTitle.length > 10}>{siteTitle || "Nav Atlas"}</h1>
            <PaperPilot count={giftCount} getGift={gift} english={english} />
          </div>
          <form action="/search" role="search" className={styles.search} onSubmit={event => event.preventDefault()}>
            <SearchIcon />
            <input ref={search} value={query} name="q" aria-label={placeholder} placeholder={placeholder}
              autoComplete="off" maxLength={512} enterKeyHint="go" onChange={event => {
                setQuery(event.target.value);
                resetSelection();
              }} />
            {query ? <button type="button" aria-label={t("清空搜索", "Clear search")} onClick={() => {
              setQuery("");
              resetSelection();
              search.current?.focus();
            }}>×</button> : <kbd>/</kbd>}
          </form>
        </section>

        <nav ref={tabs} className={styles.tabs} aria-label={t("网站分类", "Categories")}>
          {[{ name: t("全部", "All"), slug: "", id: "" }, ...categories].map(category => (
            <Link key={category.id} href={categoryPath(category.slug)} prefetch={false}
              aria-current={activeSlug === category.slug ? "page" : undefined}
              onClick={event => {
                leave(event, category.slug);
                if (category.slug === activeSlug) resetSelection();
              }}>
              {english ? englishCategory(category.name) : category.name}
              {activeSlug === category.slug && <span className={styles.line} ref={line} aria-hidden="true" />}
            </Link>
          ))}
        </nav>
        <main id="main-content" className={home ? styles.home : styles.workspace} data-category={categoryPage}>
          {home ? <FeaturedBanner guides={guides} sites={picks} count={pickCount} localize={english ? localizeSite : chineseSite} english={english} label={featuredLabel} />
            : active && <Poster site={active} number={active.serial} term={term} english={english} />}
          <section className={styles.directory}>
            <div className={styles.bar} ref={bar}>
              <h2 aria-live="polite">{heading} <span>{windowData ? String(total).padStart(2,"0") : "…"}</span></h2>
              <div className={styles.options}>
                {(term || scoped) && <>
                  <Link href={searchHref(params)} prefetch={false}>{t("结果链接", "Permalink")}</Link>
                  <Link href="/" onClick={() => { setQuery(""); resetSelection(); }}>{t("重置", "Reset")}</Link>
                </>}
                {pager}
              </div>
            </div>
            {(term || scoped) && facetsByType.some(([key, items]) => items.length > 1 || params[key] && params[key] !== "all") &&
              <div className={styles.facets}>
                {facetsByType.map(([key, items]) => items.map(item => {
                  const chosen = params[key] === item.value;
                  return <Link key={key + item.value} aria-current={chosen || undefined} prefetch={false}
                    href={searchHref({ ...params, [key]: chosen ? (key === "status" ? "all" : "") : item.value })}>
                    {key === "status" ? statusNames[item.value] : item.label} {item.count}{chosen ? " ×" : ""}
                  </Link>;
                }))}
              </div>}

            <div className={styles.list} ref={list} data-browse={!term} aria-busy={!windowData && !failed}>
              {visible.map((site, slot) => {
                const index = offset + slot;
                return (
                <a className={styles.row} key={site.id} href={toSafeHref(site.url)} rel="noopener noreferrer" target="_blank"
                  style={{ "--slot": slot } as CSSProperties}
                  data-index={index} data-selected={!home && selected === index} title={site.displayDescription || site.displayTitle}
                  onPointerMove={event => {
                    if (!home && event.pointerType === "mouse" && (event.movementX || event.movementY) && selected !== index) setSelected(index);
                  }}
                  onFocus={() => setSelected(index)}>
                  <WebsiteIcon linkId={site.id} url={site.url} title={site.displayTitle} icon={site.icon}
                    fallback={<span className={styles.glyph}><AtlasArt title={site.displayTitle} url={site.url} category={site.categoryName} /></span>}
                    iconUrl={site.iconUrl} faviconUrl={site.faviconUrl}
                    preferredSource={site.preferredFaviconSource} />
                  <span className={styles.info}>
                    <strong><Highlight text={site.displayTitle} term={term} /></strong>
                    <span className={styles.description} data-show={Boolean(term || home)}>
                      <Highlight text={site.displayDescription || site.normalizedDomain} term={term} />
                    </span>
                  </span>
                  {!home && selected === index && <span className={styles.miniArt}><AtlasArt title={site.displayTitle} url={site.url} category={site.categoryName} coverUrl={site.coverUrl} motion /></span>}
                  <span className={styles.domain}><Highlight text={site.displayChipSecondary || site.normalizedDomain} term={term} /></span>
                  <ArrowUpRightIcon />
                </a>
              );})}
              {!windowData && <div className={styles.empty} role="status">
                {failed ? <button type="button" onClick={retry}>{t("加载失败，点击重试", "Could not load. Retry")}</button>
                  : t("正在加载…", "Loading…")}
              </div>}
              {windowData && !active && <div className={styles.empty}>
                <SearchIcon />
                <strong>{term ? t("没有找到匹配的网站", "No matching sites") : t("这里还没有网站", "No sites here yet")}</strong>
                {term && section && <Link href={searchHref({ ...params, category: "" })}>{t("搜索全部分类", "Search all categories")}</Link>}
                <Link href="/" onClick={() => { setQuery(""); resetSelection(); }}>{t("查看全部站点", "See all sites")}</Link>
              </div>}
            </div>
            {pager && <div className={styles.bottomPager}>{pager}</div>}
          </section>
        </main>
        {!english && home && children}
      </div>
      <CommandPalette open={paletteOpen} items={commands} english={english} theme={theme} onClose={() => setPaletteOpen(false)} onToggleTheme={toggleTheme} />
    </div>
  );
}
