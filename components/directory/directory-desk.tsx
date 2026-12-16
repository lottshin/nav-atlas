"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRightIcon, SearchIcon } from "@/components/icons";
import { usePublicTheme } from "@/components/theme/theme-sync";
import { PublicThemeButton } from "@/components/theme/public-theme-button";
import { englishCategory, englishChip, englishDescription, englishTitle } from "@/lib/directory-english";
import type { GuideSpotlight } from "./guide-banner";
import { FeaturedBanner } from "./featured-banner";
import { pageTitle, siteSlogan } from "@/lib/site-brand";
import { categoryHeading } from "@/lib/category-copy";
import { categoryHref, compactPageSize, defaultPageSize, listingStart, searchHref, type ListingStart } from "@/lib/category-pages";
import { artworkFor, maxPageSize, pageQuery, type DirectoryWindow, type SiteCard } from "@/lib/directory-window";
import { PublicTraffic, useSearchTraffic } from "./public-traffic";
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
  related: { slug: string; title: string; titleEn: string }[];
  brand: string;
  siteTitle?: string;
  featuredLabel?: string;
  initialEnglish: boolean;
  defaultTheme: ThemeMode;
  initial: SearchDirectoryParams;
  start?: ListingStart;
  title?: string;
  children: ReactNode;
};

function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return text;
  const words = term.normalize("NFKC").split(/\s+/).filter(Boolean).sort((a,b) => b.length-a.length);
  if (!words.length) return text;
  const pattern = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return text.split(new RegExp("(" + pattern + ")", "iu")).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part);
}

function Poster({ site, number, term, english }: { site: SiteCard; number: number; term: string; english: boolean }) {
  const title = site.displayTitle;
  return (
    <a data-visit={site.id} data-source={term ? "search" : "list"} className={styles.poster} href={toSafeHref(site.url)} aria-label={(english ? "Visit " : "访问 ") + title}
      target="_blank" rel="noopener noreferrer" title={site.displayDescription}>
      <span className={styles.meta}>
        <span>NA / {String(number).padStart(2, "0")}</span>
        <span>{site.displayChipPrimary || site.categoryName}</span>
        <ArrowUpRightIcon />
      </span>
      <span className={styles.art} key={"art-" + site.id}>
        <AtlasArt {...artworkFor(site)} coverUrl={site.coverUrl} motion />
      </span>
      <span className={styles.caption} key={site.id}>
        <strong data-size={title.length > 16 ? "long" : title.length > 10 ? "medium" : "short"}>{title}</strong>
        <span><Highlight text={site.displayDescription || site.normalizedDomain} term={term} /></span>
      </span>
    </a>
  );
}

function localizeSite(site: SiteCard) {
  return {
    ...site,
    artSource: artworkFor(site),
    categoryName: englishCategory(site.categoryName),
    displayTitle: site.titleEn?.trim() || englishTitle(site.displayTitle),
    displayDescription: site.descriptionEn?.trim() || englishDescription(site.displayDescription),
    displayChipPrimary: englishChip(site.displayChipPrimary),
    displayChipSecondary: englishChip(site.displayChipSecondary)
  };
}

const hints: Record<string, string> = { category: "分类", tag: "标签", collection: "集合", view: "视图" };

export function DirectoryDesk({ categories, seed, picks, pickCount, siteCount, hasGuides, guides, related, brand, siteTitle = "Nav Atlas", featuredLabel, commandItems, initial, defaultTheme, title, children, initialEnglish, start }: DeskProps) {
  const [english, setEnglish] = useState(initialEnglish);
  const t = (zh: string, en: string) => english ? en : zh;
  const [zhBrand, enBrand] = brand.split("/").map(text => text.trim());
  const switchLabel = t("Switch to English", "切换到中文");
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
    document.documentElement.lang = english ? "en" : "zh-CN";
    return () => { document.documentElement.lang = "zh-CN"; };
  }, [english]);

  function toggleLanguage() {
    document.cookie = "nav-language=" + (english ? "zh" : "en") + "; Path=/; Max-Age=31536000; SameSite=Lax";
    setEnglish(!english);
  }

  const search = useRef<HTMLInputElement>(null);
  const [explore, setExplore] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, toggleTheme } = usePublicTheme(defaultTheme);
  // The router can restore an earlier server seed after a shallow history
  // replacement. Prefer the actual address when returning from a guide.
  const address = useSearchParams();
  const [query, setQuery] = useState(() => address.get("q") ?? (title ? initial.q : ""));
  const [composition, setComposition] = useState<string | null>(null);
  const swiping = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);
  const lastPage = useRef(0);
  const [layout, setLayout] = useState<"phone" | "tablet" | "desktop">(initial.category ? "tablet" : "phone");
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
  const term = query.trim();
  const params = useMemo(() => ({ ...initial, q: term }), [initial, term]);
  const section = categories.find(c => c.slug === initial.category || c.id === initial.category);
  const scoped = Boolean(initial.collection || initial.tag || initial.featured !== "all" || title);
  const home = !initial.category && !scoped && !term;
  const categoryPage = Boolean(section && !scoped && !term);
  const standard = home ? maxPageSize : categoryPage ? defaultPageSize : compactPageSize;
  const position = listingStart({ page: address.get("page"), size: address.get("size") }, standard);
  const [selected, setSelected] = useState(() => start?.page === position.page && start.size === position.size
    ? seed.offset : (position.page - 1) * position.size);
  const perPage = position.pinned ? position.size :
    categoryPage && layout !== "phone" ? defaultPageSize : home && layout === "desktop" ? maxPageSize : compactPageSize;
  const page = Math.floor(selected / perPage);
  const context = term ? t("站内搜索", "Search") : title ||
    (categoryPage && section ? categoryHeading(section.name, page + 1, english) : undefined);
  useLayoutEffect(() => {
    document.title = pageTitle(english, context);
  }, [english, context]);
  const BrandLabel = home ? "h1" : "span";
  const ListHeading = home ? "h2" : "h1";
  const offset = page * perPage;
  const { page: windowData, previous, failed, retry } = useWindow(initial, seed, params, offset, perPage);
  const display = windowData ?? previous;
  const examples = useMemo(() => {
    if (initial.q) return [];
    const labels = seed.rows.flatMap(site => [site.displayChipPrimary, site.displayChipSecondary]);
    const localized = english ? labels.map(englishChip) : labels;
    return [...new Set(localized.filter((label): label is string => !!label && label.length <= 22))].slice(0, 3);
  }, [initial.q, seed.rows, english]);
  const showExamples = explore && !query && composition === null && !!examples.length && !paletteOpen;
  const total = windowData?.total ?? 0;
  const tracking = useSearchTraffic(term, windowData?.total, !!initial.category || scoped);
  const trackInput = tracking.type;
  const pageCount = Math.ceil(total / perPage);
  const facets = windowData?.facets;
  const visible = useMemo(() => {
    const items = display?.rows.slice(0, perPage) ?? [];
    return english ? items.map(localizeSite) : items;
  }, [display, perPage, english]);
  const active = visible[selected - offset] ?? visible[0];
  useLayoutEffect(() => {
    const previous = lastPage.current;
    if (!windowData || previous === offset) return;
    lastPage.current = offset;
    if (!list.current?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = list.current.animate([
      { opacity: .4, transform: "translateX(" + (offset > previous ? 14 : -14) + "px)" },
      { opacity: 1, transform: "none" }
    ], { duration: 245, easing: "cubic-bezier(.2,.7,.2,1)" });
    return () => animation.cancel();
  }, [offset, windowData]);
  const giftCount = windowData ? total || siteCount : 0;
  async function gift(index: number) {
    if (total && index >= offset && index < offset + visible.length) return visible[index - offset];
    const key = total ? pageQuery(params, index, 1) : "offset=" + index + "&size=1";
    const item = (await fetchWindow(key)).rows[0];
    if (!item) return undefined;
    return english ? localizeSite(item) : item;
  }
  useLayoutEffect(() => {
    if (windowData && windowData.offset !== offset) setSelected(windowData.offset);
  }, [windowData, offset]);
  const scopeName = title || (section && (english ? englishCategory(section.name) : section.name));
  const heading = term ? t("搜索结果", "Results") : scopeName ||
    (scoped ? t("筛选结果", "Filtered sites") : t("全部站点", "All sites"));
  const placeholder = scopeName ? t("在「" + scopeName + "」中搜索", "Search " + scopeName)
    : t("搜网站，也可以搜「观影记录」", "Try “film diary”");

  const activeSlug = section?.slug ?? "";
  const { tabs, line, leave, content } = useCategorySlide(activeSlug, english);

  function resetSelection() {
    openWhenReady.current = false;
    focusNext.current = false;
    setSelected(0);
    if (list.current) list.current.scrollTop = 0;
  }

  const changeQuery = useCallback((value: string) => {
    setComposition(null);
    trackInput(value);
    setQuery(value);
    resetSelection();
    const q = value.trim();
    const href = !q && section && !scoped ? categoryHref(section.slug) : searchHref({ ...params, q });
    // Keep typing in the same field without a route request per keystroke.
    window.history.replaceState(null, "", href);
  }, [params, section, scoped, trackInput]);

  const rememberPage = useCallback((next: number) => {
    const href = categoryPage && section ? categoryHref(section.slug, next + 1, perPage)
      : searchHref(params, next + 1, perPage);
    window.history.replaceState(null, "", href);
  }, [categoryPage, section, params, perPage]);

  function changePage(delta: number) {
    const next = page + delta;
    if (next < 0 || next >= pageCount) return;
    rememberPage(next);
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
      if (paletteOpen) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "/" && e.target !== search.current) {
        e.preventDefault();
        search.current?.focus();
        search.current?.select();
      }
      if (e.key === "Escape") {
        setExplore(false);
        if (query) {
          changeQuery("");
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
        if (Math.floor(next / perPage) !== page) rememberPage(Math.floor(next / perPage));
        setSelected(next);
      }
      if (e.key === "Enter" && !inResults && !home) {
        e.preventDefault();
        items[selected - offset]?.click();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [home, paletteOpen, query, total, selected, offset, windowData, failed, term, changeQuery, rememberPage, page, perPage]);

  function categoryPath(slug: string) {
    if (term || scoped) return searchHref({ ...params, category: slug });
    return slug ? "/category/" + encodeURIComponent(slug) : "/";
  }
  const facetsByType = facets ? [
    ["tag", facets.tags], ["collection", facets.collections]
  ] as const : [];
  function pageControl(delta: number) {
    const next = page + delta;
    const disabled = next < 0 || next >= pageCount;
    const label = delta < 0 ? t("上一页", "Previous page") : t("下一页", "Next page");
    const arrow = <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d={delta < 0 ? "m12 5-5 5 5 5" : "m8 5 5 5-5 5"}/>
    </svg>;
    if (!disabled && categoryPage && section) {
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
      <PublicTraffic />
      <a href="#main-content" className="skip-link">{t("跳到站点列表", "Skip to directory")}</a>
      <div className={styles.frame}>
        <header className={styles.header}>
          <div className={styles.identity}>
            <Link href="/" className={styles.brand} onClick={() => { setQuery(""); resetSelection(); }}>
              <svg viewBox="0 0 38 32" width="33" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 7 13 2 25 7 36 2V25L25 30 13 25 2 30Z M13 2V25M25 7V30" />
                <path d="M5 15 10 12M16 12 22 15M28 15 33 12" strokeWidth="4" />
              </svg>
              <BrandLabel>{english && enBrand ? enBrand : zhBrand}</BrandLabel>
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
            <PublicThemeButton en={english} theme={theme} toggleTheme={toggleTheme} />
          </div>
        </header>
        <section className={styles.mast} aria-label={t("网站导航", "Directory")}>
          <div className={styles.mastIdentity}>
            <div className={styles.word}>
              <p title={siteTitle} data-long={siteTitle.length > 10}>{siteTitle || "Nav Atlas"}</p>
              <PaperPilot count={giftCount} getGift={gift} english={english}
                patrol={home && !paletteOpen && !!visible.length} scope={JSON.stringify(params)} />
            </div>
            <p className={styles.slogan}>{siteSlogan(english, zhBrand)}</p>
          </div>
          <form action="/search" role="search" className={styles.search} onSubmit={event => event.preventDefault()}
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setExplore(false); }}
            data-busy={!windowData && !failed && !!term}>
            <SearchIcon />
            <input ref={search} value={composition ?? query} name="q" aria-label={placeholder} placeholder={placeholder}
              onFocus={() => setExplore(true)} onClick={() => setExplore(true)}
              aria-controls={showExamples ? "query-examples" : "site-results"}
              autoComplete="off" maxLength={512} enterKeyHint="go" autoCapitalize="off" spellCheck={false}
              onCompositionStart={() => { tracking.start(); setComposition(query); }}
              onCompositionEnd={e => { tracking.end(); changeQuery(e.currentTarget.value); }}
              onChange={event => {
                if ((event.nativeEvent as InputEvent).isComposing) setComposition(event.target.value);
                else changeQuery(event.target.value);
              }} />
            {query ? <button type="button" aria-label={t("清空搜索", "Clear search")} onClick={() => {
              changeQuery("");
              search.current?.focus();
            }}>×</button> : <kbd>/</kbd>}
            {showExamples && <div className={styles.examples} id="query-examples">
              <span>{t("试试","Try")}</span>
              {examples.map(word => <button key={word} type="button" onPointerDown={e => e.preventDefault()}
                onClick={() => { changeQuery(word); search.current?.focus({ preventScroll:true }); }}>
                {word}
              </button>)}
            </div>}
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
        <main ref={content} id="main-content" className={home ? styles.home : styles.workspace} data-category={categoryPage}>
          {home ? <FeaturedBanner guides={guides} sites={picks} count={pickCount} localize={english ? localizeSite : site => site} english={english} label={featuredLabel} />
            : active ? <div className={styles.preview} inert={!!previous}><Poster site={active} number={active.serial} term={term} english={english} /></div>
            : <div aria-hidden="true" className={styles.standby} data-loading={!windowData && !failed}>
                <AtlasArt title="" url="" category="" illustration={windowData ? "magnifier" : "orbit"} motion={!!windowData}/>
              </div>}
          <section className={styles.directory}>
            <div className={styles.bar} ref={bar}>
              <ListHeading aria-live="polite">{heading} <span>{windowData ? String(total).padStart(2,"0") : "…"}</span></ListHeading>
              <div className={styles.options}>
                {(term || scoped) && <>
                  <Link href={searchHref(params, page + 1)} prefetch={false}>{t("结果链接", "Permalink")}</Link>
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
                    href={searchHref({ ...params, [key]: chosen ? "" : item.value })}>
                    {item.label} {item.count}{chosen ? " ×" : ""}
                  </Link>;
                }))}
              </div>}

            <div id="site-results" className={styles.list} ref={list} data-browse={!term} aria-busy={!windowData && !failed} inert={!!previous}
              onTouchStart={e => {
                const p = e.touches[0];
                swiping.current = pageCount > 1 && e.touches.length === 1 && p.clientX > 26 && p.clientX < innerWidth - 26
                  ? { x:p.clientX, y:p.clientY } : null;
              }}
              onTouchCancel={() => { swiping.current = null; }}
              onTouchEnd={e => {
                const start = swiping.current;
                swiping.current = null;
                if (!start || e.touches.length || !e.changedTouches.length) return;
                const p = e.changedTouches[0];
                const dx = p.clientX - start.x;
                if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(p.clientY - start.y) * 1.7) return;
                suppressClick.current = performance.now() + 420;
                changePage(dx < 0 ? 1 : -1);
              }}
              onClickCapture={e => {
                if (e.detail && performance.now() < suppressClick.current) { e.preventDefault(); e.stopPropagation(); }
              }}>
              {visible.map((site, slot) => {
                const index = offset + slot;
                return (
                <a data-visit={site.id} data-source={term ? "search" : "list"} className={styles.row} key={site.id} href={toSafeHref(site.url)} rel="noopener noreferrer" target="_blank"
                  style={{ "--slot": slot } as CSSProperties}
                  data-index={index} data-selected={!home && selected === index} title={site.displayDescription || site.displayTitle}
                  onPointerMove={event => {
                    if (!home && event.pointerType === "mouse" && (event.movementX || event.movementY) && selected !== index) setSelected(index);
                  }}
                  onFocus={() => setSelected(index)}>
                  <WebsiteIcon eager linkId={site.id} url={site.url} title={site.displayTitle} icon={site.icon}
                    fallback={<span className={styles.glyph}><AtlasArt {...artworkFor(site)} /></span>}
                    iconUrl={site.iconUrl} faviconUrl={site.faviconUrl}
                    preferredSource={site.preferredFaviconSource} />
                  <span className={styles.info}>
                    <strong><Highlight text={site.displayTitle} term={term} /></strong>
                    <span className={styles.description} data-show={Boolean(term || home)}>
                      <Highlight text={site.displayDescription || site.normalizedDomain} term={term} />
                    </span>
                  </span>
                  {!home && selected === index && <span className={styles.miniArt}><AtlasArt {...artworkFor(site)} coverUrl={site.coverUrl} motion /></span>}
                  <span className={styles.domain}><Highlight text={site.displayChipSecondary || site.normalizedDomain} term={term} /></span>
                  <ArrowUpRightIcon />
                </a>
              );})}
              {!display && <div className={styles.empty} role="status">
                {failed ? <button type="button" onClick={retry}>{t("加载失败，点击重试", "Could not load. Retry")}</button>
                  : t("正在加载…", "Loading…")}
              </div>}
              {windowData && !active && <div className={styles.empty}>
                <SearchIcon />
                <strong>{term ? t("没有找到匹配的网站", "No matching sites") : t("这里还没有网站", "No sites here yet")}</strong>
                {!!windowData.suggestions?.length && <div className={styles.suggestions}>
                  <span>{t("试试", "Try")}</span>
                  {windowData.suggestions.map(word => <button key={word} onClick={() => {
                    changeQuery(word);
                    search.current?.focus({ preventScroll:true });
                  }}>{word}</button>)}
                </div>}
                {term && section && <Link href={searchHref({ ...params, category: "" })}>{t("搜索全部分类", "Search all categories")}</Link>}
                <Link href="/" onClick={() => { setQuery(""); resetSelection(); }}>{t("查看全部站点", "See all sites")}</Link>
              </div>}
            </div>
            {pager && <div className={styles.bottomPager}>{pager}</div>}
          </section>
        </main>
        {categoryPage && related.length > 0 && <aside className={styles.related}>
          <span>{t("相关专题", "Related guides")}</span>
          {related.map(guide => <Link key={guide.slug} href={"/guides/" + encodeURIComponent(guide.slug)}>
            {english && guide.titleEn || guide.title} ↗
          </Link>)}
        </aside>}
        {!english && home && children}
      </div>
      <CommandPalette open={paletteOpen} items={commands} english={english} theme={theme} onClose={() => setPaletteOpen(false)} onToggleTheme={toggleTheme} />
    </div>
  );
}
