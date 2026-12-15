"use client";

import { useActionState, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { prepareWebsite } from "@/lib/intake-action";
import { ModelSetup, useWritingModel } from "./writing-model";
import { generateDescriptionAction } from "@/app/admin/description-actions";
import type { IntakeDraft } from "@/lib/intake";

import { saveLinkAction, type SaveLinkActionState } from "@/app/admin/actions";
import { SitePoster } from "./site-poster";
import { WebsiteIcon } from "@/components/directory/website-icon";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { ControlIcon } from "./control-icon";
import { BatchIntake } from "./batch-intake";
import { ArrowUpRightIcon } from "@/components/icons";
import { englishCategory, englishChip, englishDescription, englishTitle } from "@/lib/directory-english";
import { IllustrationPicker } from "./illustration-picker";
import { ConfirmDialog } from "./confirm-dialog";
import { resolveIllustration } from "@/lib/illustrations";
import { normalizeCoverUrl, normalizeWebsiteUrl } from "@/lib/link-editor";
import { modelMessage } from "@/lib/model-messages";
import { isSafeIconInput } from "@/lib/url-safety";
import type { AdminLocale } from "@/lib/admin-locale";
import type { CategoryRecord, LinkRecord } from "@/lib/types";
import { getDomain } from "@/lib/utils";
import css from "./site-editor.module.css";

type Props = {
  locale: AdminLocale;
  site: LinkRecord | null;
  categories: Pick<CategoryRecord, "id" | "name">[];
  prefillUrl?: string;
  autoStart?: boolean;
  batchText?: string;
  categoryId: string;
  categoryPreset?: boolean;
  featured: boolean;
  onClose: (message?: string) => void;
};

const initialResult: SaveLinkActionState = {
  status: "idle",
  message: "",
  requestId: null,
  editorSessionKey: null
};

async function resizeIcon(file: File) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d");
    if (!context || !image.width || !image.height) throw new Error("Invalid image");
    const scale = 64 / Math.max(image.width, image.height);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    context.imageSmoothingQuality = "high";
    context.drawImage(image, Math.floor((64 - width) / 2), Math.floor((64 - height) / 2), width, height);
    const result = canvas.toDataURL("image/png");
    if (!result.startsWith("data:image/png;base64,")) throw new Error("Invalid preview");
    return result;
  } finally {
    image.close();
  }
}

export function SiteEditor(props: Props) {
  const [batch, setBatch] = useState(props.batchText);
  if (batch !== undefined) return <BatchIntake {...props} initialText={batch}
    onSingle={() => setBatch(undefined)} />;
  return <SingleSiteEditor {...props} onBatch={setBatch} />;
}

function SingleSiteEditor({ locale, site, categories, categoryId, categoryPreset = false, prefillUrl = "", featured, onClose, autoStart, onBatch }: Props & { onBatch: (text: string) => void }) {
  const t = (zh: string, en: string) => locale === "zh" ? zh : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const error = useRef<HTMLParagraphElement>(null);
  const address = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLFieldSetElement>(null);
  const poster = useRef<HTMLElement>(null);
  const scrollPosition = useRef({ content: 0, art: 0, display: 0 });
  const [section, setSection] = useState<keyof typeof scrollPosition.current>("content");
  const lastField = useRef<HTMLElement | null>(null);
  const closePosition = useRef(0);
  const backdrop = useRef(false);
  const session = useId();
  const [result, action, pending] = useActionState(saveLinkAction, initialResult);
  const [previewEn, setPreviewEn] = useState(locale === "en");
  const [showPoster, setShowPoster] = useState(false);
  const [failedCover, setFailedCover] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [discard, setDiscard] = useState(false);
  const iconFile = useRef<HTMLInputElement>(null);
  const [iconError, setIconError] = useState("");
  const [processingIcon, setProcessingIcon] = useState(false);

  const initial = {
    title: site?.title ?? "",
    url: site?.url ?? prefillUrl,
    description: site?.description ?? "",
    categoryId: site?.categoryId ?? categoryId,
    featured: site?.featured ?? featured,
    titleEn: site?.titleEn ?? "",
    descriptionEn: site?.descriptionEn ?? "",
    coverUrl: site?.coverUrl ?? "",
    illustration: site?.illustration ?? "",
    sortOrder: String(site?.sortOrder ?? 0),
    displayChipPrimary: site?.displayChipPrimary ?? "",
    displayChipSecondary: site?.displayChipSecondary ?? "",
    icon: site?.icon ?? ""
  };
  const [draft, setDraft] = useState(initial);
  const localIcon = /^data:image\//i.test(draft.icon) && isSafeIconInput(draft.icon);
  const selectedCategory = useSearchParams().get("category");
  const keepCategory = categoryPreset || (!!categoryId && selectedCategory === categoryId);
  type Key = keyof IntakeDraft;
  const edited = useRef(new Set<Key>());
  const request = useRef(0);
  const [beforeFill, setBeforeFill] = useState<Partial<IntakeDraft>>({});
  const [suggestion, setSuggestion] = useState<{
    message: string;
    categoryId?: string;
    retry?: boolean;
  } | null>(null);
  const [reading, setReading] = useState(false);
  const [duplicateUrl, setDuplicateUrl] = useState("");
  const modelEnabled = useWritingModel();
  const [writing, setWriting] = useState(false);
  const [beforeCopy, setBeforeCopy] = useState<Partial<Pick<IntakeDraft, "description" | "descriptionEn">>>({});
  const [proposal, setProposal] = useState<Pick<IntakeDraft, "description" | "descriptionEn"> | null>(null);
  const [writingError, setWritingError] = useState("");
  const [sameCopy, setSameCopy] = useState(false);
  const recommended = categories.find(item => item.id === suggestion?.categoryId);

  useEffect(() => () => { request.current = -1; }, []);

  function applyCopy(copy: Pick<IntakeDraft, "description" | "descriptionEn">) {
    setBeforeCopy(current => ({ description: draft.description, descriptionEn: draft.descriptionEn, ...current }));
    setDraft(current => ({ ...current, description: copy.description, descriptionEn: copy.descriptionEn }));
    setProposal(null);
  }

  function undoCopy() {
    setSameCopy(false);
    setDraft(current => ({ ...current, ...beforeCopy }));
    setBeforeCopy({});
    setProposal(null);
    setWritingError("");
  }

  async function writeCopy() {
    if (!url || pending || writing || reading) return;
    if (!description && !draft.descriptionEn.trim()) return autoFill();
    const ticket = ++request.current;
    setWriting(true);
    setSameCopy(false);
    setSuggestion(null);
    setWritingError("");
    setProposal(null);
    const failure = t("没能生成，请补充名称或简介后重试，或检查模型设置。", "Couldn’t generate text. Add a name or description, or check model settings.");
    try {
      const copy = await generateDescriptionAction({ url, title: originalName, description: description || draft.descriptionEn });
      if (ticket !== request.current) return;
      if (!copy.ok) {
        setWritingError(modelMessage(copy.reason, locale === "en"));
      } else if (copy.description === description && copy.descriptionEn === draft.descriptionEn.trim()) {
        setSameCopy(true);
      } else if (description || draft.descriptionEn.trim()) {
        setProposal(copy);
      } else {
        applyCopy(copy);
      }
    } catch {
      if (ticket === request.current) setWritingError(failure);
    } finally {
      if (ticket === request.current) setWriting(false);
    }
  }

  function markEdited(key: Key) {
    edited.current.add(key);
    setBeforeFill(current => {
      if (!(key in current)) return current;
      const previous = { ...current };
      delete previous[key];
      return previous;
    });
  }

  function changeIcon(icon: string) {
    markEdited("icon");
    setDraft(current => ({ ...current, icon }));
    setIconError("");
  }

  async function chooseIcon(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > 2 * 1024 * 1024) {
      setIconError(t("请选择 2 MB 以内的 PNG、JPG 或 WebP。", "Choose a PNG, JPG or WebP up to 2 MB."));
      return;
    }
    setProcessingIcon(true);
    setIconError("");
    try {
      changeIcon(await resizeIcon(file));
    } catch {
      setIconError(t("无法读取图片，请换一张。", "Couldn’t read this image. Try another."));
    } finally {
      setProcessingIcon(false);
    }
  }

  function undoFill() {
    setSameCopy(false);
    // Keep an explicitly accepted rewrite on top, but undo to the pre-fill
    // text if the user later undoes that rewrite as well.
    const next = { ...draft, ...beforeFill };
    const copy = { ...beforeCopy };
    for (const key of ["description", "descriptionEn"] as const) {
      if (copy[key] !== undefined && beforeFill[key] !== undefined) {
        copy[key] = beforeFill[key];
        next[key] = draft[key];
      }
    }
    setBeforeCopy(copy);
    setBeforeFill({});
    setSuggestion(null);
    setProposal(null);
    setWritingError("");
    setDraft(next);
  }

  async function autoFill() {
    if (!url || reading || writing || pending || duplicate) return;
    setPasted("");
    const ticket = ++request.current;
    // A cleared field can be filled again on an explicit retry. An edit made
    // during this request, including a deliberate deletion, always wins.
    for (const key of edited.current) if (!draft[key].trim()) edited.current.delete(key);
    setReading(true);
    setSameCopy(false);
    setWritingError("");
    setProposal(null);
    setSuggestion(null);
    try {
      const result = await prepareWebsite(url, site?.id, { title: draft.title, description: draft.description || draft.descriptionEn });
      if (ticket !== request.current) return;
      if (result.status === "duplicate") {
        setDuplicateUrl(url);
        setSuggestion({ message: t("已收录：" + result.title + "。请编辑已有站点。", "Already listed: " + result.title + ". Edit that site instead.") });
        return;
      }
      if (!("draft" in result)) {
        setSuggestion({
          message: result.status === "unauthorized" ? t("请重新登录。", "Sign in again.")
            : t("请检查网址。", "Check the website address.")
        });
        return;
      }
      const previous: Partial<IntakeDraft> = {};
      const fill: Partial<IntakeDraft> = {};
      for (const key of Object.keys(result.draft) as Key[]) {
        if (!result.draft[key] || edited.current.has(key)) continue;
        if ((key === "title" || key === "titleEn") && result.draft[key].toLowerCase() === domain.toLowerCase()) continue;
        if (key === "categoryId" ? site || keepCategory : draft[key].trim() && !(key in beforeFill)) continue;
        if (result.model === "unavailable" && draft[key].trim() && (key === "description" || key === "descriptionEn")) continue;
        if (key in beforeCopy) continue;
        if (draft[key] === result.draft[key]) continue;
        previous[key] = beforeFill[key] ?? draft[key];
        fill[key] = result.draft[key];
      }
      setBeforeFill(current => ({ ...current, ...previous }));
      setDraft(current => ({ ...current, ...fill }));
      const applied = Object.keys(fill).length > 0;
      const needsCopy = !(fill.description || draft.description.trim());
      const issue = result.pageIssue;
      const modelError = result.model === "unavailable" && result.reason !== "insufficient" && (result.reason !== "format" || needsCopy)
        ? result.reason : undefined;
      let message = "";
      if (modelError) message = modelMessage(modelError, locale === "en");
      else if (needsCopy && (issue || result.status === "partial")) {
        message = issue === "blocked" ? t("服务器无法读取这个地址，请补充站名或用途。", "The server can’t read this address. Add a name or purpose.")
          : issue === "timeout" ? t("读取网页超时，可重试或手动填写。", "The page timed out. Retry or enter details manually.")
          : issue === "empty" ? t("网页没有提供简介，可补充用途后重试。", "No page summary. Add a few details and retry.")
          : t("暂时无法读取网页，可重试或手动填写。", "Couldn’t reach the page. Retry or enter details manually.");
      } else if (needsCopy) message = t("缺少简介，可补充站名或用途后重试。", "Add the name or purpose and retry.");
      else if (!draft.categoryId && !fill.categoryId) message = t("未匹配到分类，请手动选择。", "No category match. Select one manually.");
      else if (applied) message = t("已补全，请核对。", "Review before saving.");
      else message = t("未发现需要补充的内容。", "Nothing new to fill.");
      setSuggestion({ message, categoryId: result.draft.categoryId, retry: needsCopy || !!modelError });
    } catch {
      if (ticket === request.current) {
        setSuggestion({ message: t("暂时无法自动填写，可重试或手动编辑。", "Unable to fetch details. Retry or edit manually."), retry: true });
      }
    } finally {
      if (ticket === request.current) setReading(false);
    }
  }

  const changed = (Object.keys(initial) as Array<keyof typeof draft>).some(key => initial[key] !== draft[key]);
  const url = normalizeWebsiteUrl(draft.url);
  const domain = url ? getDomain(url) : "";
  const coverUrl = normalizeCoverUrl(draft.coverUrl);
  const invalidCover = !!draft.coverUrl.trim() && !coverUrl;
  const invalidUrl = !url && showValidation;
  const category = categories.find(option => option.id === draft.categoryId);
  const invalidCategory = !category && submitted;
  const invalidIcon = !isSafeIconInput(draft.icon);
  const invalidOrder = !Number.isInteger(Number(draft.sortOrder)) || Math.abs(Number(draft.sortOrder)) > 2147483647;
  const busy = pending || processingIcon || reading || writing;
  const duplicate = !!duplicateUrl && duplicateUrl === url;
  const canUndoFill = Object.keys(beforeFill).length > 0;
  const hasEnglishTitle = !!draft.titleEn.trim() && draft.titleEn.trim().toLowerCase() !== domain.toLowerCase();
  const originalName = draft.title.trim() || domain;
  const name = originalName || t("站点名称", "Site name");
  const description = draft.description.trim();
  const previewCategory = category ? (previewEn ? englishCategory(category.name) : category.name) : t("分类", "Category");
  // Only a user paste or the overview submit starts a lookup. A URL from
  // query parameters alone must never trigger a model request.
  const [pasted, setPasted] = useState(autoStart ? url : "");
  const latestFill = useRef(autoFill);
  useEffect(() => { latestFill.current = autoFill; });
  useEffect(() => {
    if (!pasted || pasted !== url) return;
    const timer = window.setTimeout(() => { setPasted(""); void latestFill.current(); }, 180);
    return () => window.clearTimeout(timer);
  }, [pasted, url]);
  const allowBatch = !site && !changed && !busy && !url && !!categories.length;

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    if (window.matchMedia("(pointer: fine)").matches) address.current?.focus({ preventScroll: true });
    else node.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    return () => node.close();
  }, []);

  useEffect(() => {
    if (!changed || pending) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed, pending]);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 740px)");
    const resetPreview = () => setShowPoster(false);
    mobile.addEventListener("change", resetPreview);
    return () => mobile.removeEventListener("change", resetPreview);
  }, []);

  useLayoutEffect(() => {
    if (showPoster) {
      if (poster.current) poster.current.scrollTop = 0;
    } else if (scroller.current) {
      scroller.current.scrollTop = scrollPosition.current[section];
    }
  }, [section, showPoster]);

  function switchSection(next: typeof section, preview = false) {
    if (!showPoster) scrollPosition.current[section] = scroller.current?.scrollTop ?? 0;
    setShowPoster(preview);
    setSection(next);
    lastField.current = null;
  }

  function togglePoster() {
    switchSection(section, !showPoster);
  }

  useEffect(() => {
    if (!result.requestId) return;
    if (result.status === "success") onClose(result.message);
    else error.current?.focus();
  }, [result, onClose]);

  function requestClose() {
    if (pending || discard || proposal) return;
    if (!changed) return onClose();
    closePosition.current = scroller.current?.scrollTop ?? 0;
    setDiscard(true);
  }

  function keepEditing() {
    setDiscard(false);
    requestAnimationFrame(() => {
      if (!dialog.current?.open || !scroller.current) return;
      const field = lastField.current;
      if (field?.isConnected && field.getClientRects().length && window.matchMedia("(pointer: fine)").matches) {
        field.focus({ preventScroll: true });
      }
      scroller.current.scrollTop = closePosition.current;
    });
  }

  function changeUrl(value: string, paste = false) {
    setWriting(false);
    setSameCopy(false);
    setWritingError("");
    setProposal(null);
    setPasted(paste ? normalizeWebsiteUrl(value) : "");
    request.current++;
    setReading(false);
    setShowValidation(false);
    setDuplicateUrl("");
    setSuggestion(null);
    setDraft({ ...draft, ...beforeCopy, ...beforeFill, url: value });
    setBeforeCopy({});
    setBeforeFill({});
  }

  function field(name: Exclude<keyof typeof draft, "featured">) {
    return {
      name,
      value: draft[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        if (["title", "description", "descriptionEn"].includes(name)) {
          setSameCopy(false);
          if (writing) request.current++;
          setWriting(false);
          setWritingError("");
          setProposal(null);
        }
        if (name === "url") {
          changeUrl(event.target.value);
        } else {
          if (name === "description" || name === "descriptionEn") {
            setBeforeCopy(current => {
              const previous = { ...current };
              delete previous[name];
              return previous;
            });
          }
          if (["title", "description", "titleEn", "descriptionEn", "categoryId", "icon"].includes(name)) {
            markEdited(name as Key);
            if (!duplicate) setSuggestion(null);
          }
          setDraft({ ...draft, [name]: event.target.value });
        }
        if (name === "coverUrl") setFailedCover("");
      }
    };
  }

  const revisions = proposal ? [
    { language: "zh-CN", label: t("中文", "Chinese"), from: description, to: proposal.description },
    { language: "en", label: t("英文", "English"), from: draft.descriptionEn.trim(), to: proposal.descriptionEn }
  ].filter(line => line.from !== line.to) : [];
  const subject = originalName.length > 48 ? originalName.slice(0, 47) + "…" : originalName;
  const listTag = draft.displayChipSecondary.trim();
  const listName = previewEn ? draft.titleEn.trim() || englishTitle(name) : name;
  const listText = previewEn ? draft.descriptionEn.trim() || englishDescription(description) : description;
  // A preview must not start favicon discovery for an unpublished address.
  const savedIcon = site && site.url === url && site.icon === draft.icon ? site : null;
  const listPreview = section === "display" && <div className={css.listPreview}>
    <h3>{t("列表预览", "List preview")}</h3>
    <div className={css.listRow} lang={previewEn ? "en" : "zh-CN"}>
      <WebsiteIcon url={savedIcon?.url ?? ""} title={listName} icon={invalidIcon ? "" : draft.icon}
        linkId={savedIcon?.id} iconUrl={savedIcon?.iconUrl} faviconUrl={savedIcon?.faviconUrl}
        fallback={<span className={css.listArt}><AtlasArt title={name} url={url} category={category?.name || ""}
          description={description} illustration={draft.illustration}/></span>}/>
      <span className={css.listCopy}>
        <strong>{listName}</strong>
        <span>{listText || domain}</span>
      </span>
      <small>{(previewEn ? englishChip(listTag) : listTag) || domain}</small>
      <ArrowUpRightIcon width={17}/>
    </div>
  </div>;

  return <>
    <dialog ref={dialog} className={css.sheet + " " + css.single} aria-labelledby="site-editor-title"
      onCancel={event => { event.preventDefault(); if (showPoster && !discard) togglePoster(); else requestClose(); }}
      onKeyDown={event => {
        if (event.defaultPrevented || event.nativeEvent.isComposing) return;
        // Repeated native close requests can emit a non-cancelable cancel event.
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) {
            if (showPoster && !discard) togglePoster();
            else requestClose();
          }
          return;
        }
        if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "s") return;
        event.preventDefault();
        if (!event.repeat && !busy && !discard && categories.length) dialog.current?.querySelector("form")?.requestSubmit();
      }}
      onPointerDown={event => { backdrop.current = event.target === event.currentTarget; }}
      onClick={event => {
        if (backdrop.current && event.target === event.currentTarget) requestClose();
        backdrop.current = false;
      }}>
      <form action={action} noValidate onSubmit={event => {
        if (busy || discard || !categories.length) { event.preventDefault(); return; }
        request.current++;
        const form = event.currentTarget;
        const order = form.elements.namedItem("sortOrder") as HTMLInputElement;
        const first = !url || duplicate ? "url" : !category ? "categoryId" : invalidCover ? "coverUrl"
          : invalidOrder || order.validity.badInput ? "sortOrder" : invalidIcon ? "icon" : "";
        if (first) {
          event.preventDefault();
          setShowValidation(true);
          setSubmitted(true);
          switchSection(first === "coverUrl" ? "art" : first === "sortOrder" || first === "icon" ? "display" : "content");
          const input = form.elements.namedItem(first) as HTMLInputElement;
          input.closest("details")?.setAttribute("open", "");
          requestAnimationFrame(() => {
            input.focus({ preventScroll: true });
            input.scrollIntoView({ block: "center" });
          });
        }
      }}>
        <header className={css.heading}>
          <h2 tabIndex={-1} id="site-editor-title">{site ? t("编辑站点", "Edit site") : t("新增站点", "Add site")}</h2>
          {domain && <span className={css.domain} dir="auto">{domain}</span>}
          <button type="button" className={css.posterToggle} aria-pressed={showPoster} onClick={togglePoster}>
            <ControlIcon name={showPoster ? "pen" : "eye"} size={17} />
            {showPoster ? t("返回编辑", "Edit") : t("预览", "Preview")}
          </button>
          <button type="button" aria-label={t("关闭编辑器", "Close editor")} disabled={pending} onClick={requestClose}>
            <ControlIcon name="close" size={21}/>
          </button>
        </header>
        <div className={css.sections} data-preview={showPoster} role="group" aria-label={t("站点编辑分区", "Site editor sections")}>
          {([
            ["content", t("基本信息", "Details"), invalidUrl || duplicate || invalidCategory],
            ["art", t("封面插画", "Cover"), invalidCover],
            ["display", t("展示设置", "Display"), invalidOrder || invalidIcon]
          ] as const).map(([key, label, issue]) =>
            <button key={key} type="button" aria-controls={session + "-" + key}
              aria-pressed={section === key} onClick={() => switchSection(key)}>
              {label}{issue && <span className={css.issue} aria-label={t("需要修改", "Invalid value")} role="img"/>}
            </button>
          )}
        </div>
        <div className={css.body} data-preview={showPoster} data-section={section} onFocusCapture={event => {
          if (event.target.matches("input, textarea, select, summary")) lastField.current = event.target;
        }}>
          <fieldset ref={scroller} className={css.fields} disabled={pending}>
            {site && <input type="hidden" name="id" value={site.id} />}
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="editorSessionKey" value={session} />
            <div id={session + "-content"} hidden={section !== "content"}>
            <div className={css.addressLabel}>
              <label htmlFor={session + "-url"}>{t("网址", "Website")}</label>
              {allowBatch && <button type="button" className={css.action} onClick={() => onBatch("")}>{t("批量收录", "Add multiple")}</button>}
              {canUndoFill && !duplicate && <button type="button" disabled={busy} onClick={undoFill}>
                <svg width="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3 3 7l4 4M4 7h8a5 5 0 1 1 0 10H9"/></svg>
                {t("撤销填写", "Undo autofill")}
              </button>}
            </div>
            <div className={css.address}>
              <div className={css.field}>
                <input id={session + "-url"} {...field("url")} inputMode="url" maxLength={4096} autoComplete="off" autoCapitalize="off"
                  ref={address} required spellCheck={false} placeholder="example.com" aria-invalid={invalidUrl || duplicate}
                  aria-describedby={invalidUrl ? "site-address-error" : duplicate ? "site-match" : undefined}
                  onPaste={event => {
                    if (site) return;
                    const text = event.clipboardData.getData("text").trim();
                    if (/[\r\n]/.test(text)) {
                      event.preventDefault();
                      if (allowBatch) onBatch(text);
                      else setSuggestion({ message: t("当前有未完成的内容，请在空白编辑器中批量粘贴。", "Paste multiple URLs in a blank editor.") });
                      return;
                    }
                    const field = event.currentTarget;
                    if (field.selectionStart === 0 && field.selectionEnd === field.value.length && normalizeWebsiteUrl(text)) {
                      event.preventDefault();
                      changeUrl(text, true);
                    }
                  }}
                  onKeyDown={event => {
                    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    if (!url) setShowValidation(true);
                    else if (!busy && !duplicate) void autoFill();
                  }}
                  onBlur={() => setShowValidation(Boolean(draft.url.trim()))}
                  onInvalid={() => setShowValidation(true)} />
              </div>
              <button type="button" disabled={!url || busy || duplicate}
                className={css.fill} aria-busy={reading} onClick={autoFill}>
                {reading ? <span aria-hidden="true" className={css.spinner} /> : <ControlIcon name="pen" size={16}/>}
                {reading ? t("处理中", "Working") : suggestion?.retry ? t("重新填写", "Retry") : t("自动填写", "Autofill")}
              </button>
            </div>
            {invalidUrl && <small className={css.validation} id="site-address-error">{t("请填写有效网址，例如 example.com", "Enter a valid site, e.g. example.com")}</small>}
            {suggestion && <div className={css.suggestion} id="site-match" role="status" data-error={duplicate}>
              <span>{suggestion.message}</span>
              {recommended && draft.categoryId !== recommended.id && <button type="button" disabled={busy} onClick={() => {
                markEdited("categoryId");
                setDraft({ ...draft, categoryId: recommended.id });
              }}>{t("改用分类：", "Use category: ")}{recommended.name}</button>}
            </div>}
            <div className={css.pair}>
              <label className={css.field}>
                <span>{t("名称", "Name")}</span>
                <input {...field("title")} onFocus={() => setPreviewEn(false)} maxLength={200} placeholder={domain || t("留空用域名", "Defaults to domain")} />
              </label>
              <label className={css.field}>
                <span>{t("分类", "Category")}</span>
                <select {...field("categoryId")} required aria-invalid={invalidCategory} aria-describedby={invalidCategory ? "site-category-error" : undefined}>
                  <option disabled value="">{t("选择分类", "Choose…")}</option>
                  {categories.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
                </select>
                {invalidCategory && <small role="alert" id="site-category-error" className={css.error}>{t("请选择一个分类。", "Select a category.")}</small>}
              </label>
            </div>
            {!categories.length && <Link href="/admin/links?newCategory=1" className={css.action}>
              {t("还没有分类，先创建一个 →", "Create your first category →")}
            </Link>}
            <div className={css.field}>
              <div className={css.copyHead}>
                <label htmlFor={session + "-description"}>{t("一句话介绍", "Description")}</label>
                <div className={css.copyActions}>
                {Object.keys(beforeCopy).length > 0 && <button type="button" onClick={undoCopy} disabled={busy}>
                  {t("撤销生成", "Undo copy")}
                </button>}
                {modelEnabled === false && <ModelSetup en={locale === "en"} />}
                {modelEnabled && <button type="button" className={css.action} disabled={!url || busy || duplicate}
                  aria-busy={writing} onClick={writeCopy}>
                  {writing ? t("AI 生成中…", "AI writing…") : description.length > 32 ? t("AI 精简简介", "Shorten with AI") :
                    description || draft.descriptionEn.trim() ? t("AI 改写", "AI rewrite") : t("AI 生成简介", "Generate with AI")}
                </button>}
                </div>
              </div>
              <textarea {...field("description")} id={session + "-description"} onFocus={() => setPreviewEn(false)} maxLength={2000} rows={2}
                placeholder={t("它能做什么？比如：写观影记录，翻朋友的片单。", "What is it for? Try: Keep a film diary and share watchlists.")} />
              {writingError && <small role="alert" className={css.error}>{writingError}</small>}
              {sameCopy && <small role="status">{t("生成的简介与原文相同。", "The generated copy matches the original.")}</small>}
            </div>
            <details className={css.options}>
              <summary>{t("英文版", "English copy")}
                {draft.descriptionEn.trim() ? <small>{t("已填写", "Added")}</small>
                  : hasEnglishTitle && <small>{t("仅名称", "Name only")}</small>}
              </summary>
              <div>
                <label className={css.field}>
                  <span>{t("英文名称", "English name")}</span>
                  <input {...field("titleEn")} onFocus={() => setPreviewEn(true)} maxLength={200} placeholder={englishTitle(originalName) || "Site name"} />
                </label>
                <label className={css.field}>
                  <span>{t("英文介绍", "English description")}</span>
                  <textarea {...field("descriptionEn")} onFocus={() => setPreviewEn(true)} maxLength={2000} rows={2}
                    placeholder={englishDescription(description) || "What can visitors do here?"} />
                </label>
              </div>
            </details>
            <label className={css.feature}>
              <span>{t("首页精选", "Feature on home")}</span>
              <input type="checkbox" role="switch" name="featured" checked={draft.featured}
                onChange={event => setDraft({ ...draft, featured: event.target.checked })} />
            </label>
            </div>
            <div id={session + "-art"} hidden={section !== "art"} className={css.coverSection}>
                <input type="hidden" name="illustration" value={draft.illustration} />
                {section === "art" && !draft.coverUrl.trim() && <IllustrationPicker suggestions={8} value={draft.illustration} english={locale === "en"}
                  automatic={resolveIllustration({ title: originalName, url, category: category?.name ?? "", description }).id}
                  onChange={illustration => setDraft(current => ({ ...current, illustration }))} />}
                <label className={css.field}>
                  <span>{t("自定义图片地址", "Custom image URL")}</span>
                  <input {...field("coverUrl")} aria-invalid={invalidCover} inputMode="url" placeholder="https://example.com/cover.webp" spellCheck={false} />
                  {invalidCover ? <small className={css.error}>{t("请输入 HTTPS 图片地址或站内图片路径。", "Use an HTTPS image URL or a local image path.")}</small>
                    : coverUrl && coverUrl === failedCover ? <small className={css.error}>{t("图片未能载入，暂时显示插画。", "Image failed to load. Showing the illustration instead.")}</small>
                    : <small>{t("自定义图片优先，留空使用插画。", "A custom image takes priority. Leave blank for illustrations.")}</small>}
                </label>
                {draft.coverUrl && <button className={css.action} type="button" onClick={() => setDraft({ ...draft, coverUrl: "" })}>
                  {t("改用插画", "Use illustration")}
                </button>}
            </div>
            <div id={session + "-display"} hidden={section !== "display"} className={css.displaySection}>
                <div className={`${css.pair} ${css.iconPair}`}>
                  <label className={css.field}>
                    <span>{t("顺序", "Order")}</span>
                    <input {...field("sortOrder")} type="number" step="1" placeholder="0" aria-invalid={invalidOrder} />
                    {invalidOrder ? <small className={css.error}>{t("请输入有效整数。", "Enter a valid integer.")}</small>
                      : <small>{t("数字越小越靠前", "Lower numbers first")}</small>}
                  </label>
                  <div className={css.field} aria-busy={processingIcon}>
                    <span id="site-icon-label">{t("网站图标", "Site icon")}</span>
                    {localIcon ? <>
                      <input type="hidden" name="icon" value={draft.icon} />
                      <div className={css.localIcon}>
                        <img src={draft.icon} alt={t("图标预览", "Icon preview")} width={28} height={28} />
                        {t("本地图标", "Local icon")}
                      </div>
                    </> : <input name="icon" value={draft.icon} onChange={event => changeIcon(event.target.value)}
                      aria-labelledby="site-icon-label" disabled={processingIcon} spellCheck={false} aria-invalid={invalidIcon}
                      placeholder={t("留空自动获取", "Automatic")} />}
                    <input type="file" ref={iconFile} className={css.iconFile} accept="image/png,image/jpeg,image/webp"
                      aria-label={t("选择本地图标", "Choose local icon")} onChange={event => void chooseIcon(event.currentTarget)} />
                    <div className={css.iconActions}>
                      <button type="button" className={css.action} disabled={processingIcon} onClick={() => iconFile.current?.click()}>
                        {processingIcon ? t("处理中…", "Reading…") : localIcon ? t("更换图片", "Replace") : t("选择图片", "Choose image")}
                      </button>
                      {draft.icon && <button type="button" className={css.action} disabled={processingIcon} onClick={() => changeIcon("")}>
                        {t("恢复自动", "Reset to auto")}
                      </button>}
                    </div>
                    {iconError && <small role="alert" className={css.error}>{iconError}</small>}
                    {invalidIcon && <small role="alert" className={css.error}>{t("图标地址无效，请修改或清空。", "Correct or clear the icon URL.")}</small>}
                  </div>
                </div>
                <div className={css.pair}>
                  <label className={css.field}>
                    <span>{t("海报标签", "Poster label")}</span>
                    <input {...field("displayChipPrimary")} maxLength={14} placeholder={previewCategory} />
                  </label>
                  <label className={css.field}>
                    <span>{t("列表标签", "List label")}</span>
                    <input {...field("displayChipSecondary")} maxLength={14} placeholder={domain} />
                  </label>
                </div>
                <div className={css.chipActions}>
                  <button className={css.action} type="button" onClick={() => setDraft({
                    ...draft,
                    displayChipPrimary: draft.displayChipSecondary,
                    displayChipSecondary: draft.displayChipPrimary
                  })}>{t("交换标签", "Swap labels")}</button>
                  <button className={css.action} type="button" onClick={() => setDraft({ ...draft, displayChipSecondary: "" })}>
                    {t("清空列表标签", "Clear list label")}
                  </button>
                </div>
                {listPreview}
            </div>
          </fieldset>

          <aside ref={poster} className={css.preview} aria-label={t("实时预览", "Live preview")}>
            <div className={css.previewHeader}>
              <span>{t("实时预览", "Live preview")}</span>
              <div>
                <button type="button" aria-pressed={!previewEn} onClick={() => setPreviewEn(false)}>中文</button>
                <button type="button" aria-pressed={previewEn} onClick={() => setPreviewEn(true)}>EN</button>
              </div>
            </div>
            <SitePoster draft={draft} url={url} name={name} category={category?.name}
              en={previewEn} coverUrl={coverUrl} onCoverError={() => setFailedCover(coverUrl || "")} />
            {url && section !== "display" && <div className={css.previewFoot}>
              <a className={css.visit} href={url} target="_blank" rel="noreferrer noopener">
                {domain}<ArrowUpRightIcon width="16" />
              </a>
              {beforeFill.icon !== undefined && draft.icon && <button type="button" onClick={() => {
                switchSection("display");
                const field = dialog.current?.querySelector<HTMLInputElement>('input[name="icon"]');
                field?.closest("details")?.setAttribute("open", "");
                requestAnimationFrame(() => {
                  field?.focus({ preventScroll:true });
                  field?.scrollIntoView({ block:"center" });
                });
              }}>{t("修改图标", "Edit icon")}</button>}
            </div>}
          </aside>
        </div>

        <footer className={css.footer}>
          {result.status === "error" && !pending
            ? <p ref={error} role="alert" tabIndex={-1} className={css.error}>{result.message}</p>
            : <span className={css.saveHint} role="status" data-changed={changed}>
                {pending ? t("正在保存", "Saving") : writing ? t("正在生成简介", "Writing copy") : reading ? t("正在读取站点", "Reading site") : changed ? t("有未保存的修改", "Unsaved changes") :
                  t("保存后将在前台显示", "Visible on save")}
              </span>}
          <button type="button" className={css.cancel} disabled={pending} onClick={requestClose}>{t("取消", "Cancel")}</button>
          <button className={css.primary} type="submit" disabled={busy || duplicate || !categories.length} aria-keyshortcuts="Meta+S Control+S">
            <ControlIcon name="check" size={17}/>
            {pending ? t("保存中…", "Saving…") : site ? t("保存修改", "Save changes") : t("创建站点", "Create site")}
          </button>
        </footer>
      </form>
    </dialog>
    {discard && <ConfirmDialog destructive
      title={t("放弃未保存的修改？", "Discard unsaved changes?")}
      description={site
        ? t(`「${subject || site.title}」将保留上次保存的版本。`, `“${subject || site.title}” will keep its last saved version.`)
        : subject
          ? t(`「${subject}」不会被收录，已填内容将丢失。`, `“${subject}” won’t be added. Your entries will be lost.`)
          : t("放弃后，本次填写的内容将丢失。", "The information you entered will be lost.")}
      confirmLabel={t("放弃修改", "Discard")} cancelLabel={t("继续编辑", "Keep editing")}
      onConfirm={() => onClose()} onCancel={keepEditing} />}
    {proposal && !discard && <ConfirmDialog
      title={t("替换站点简介？", "Replace description?")}
      description={t("只替换下方有变化的内容，保存站点后生效。", "Only the changes below will be applied when you save this site.")}
      confirmLabel={t("采用新文案", "Use new copy")} cancelLabel={t("保留原文", "Keep original")}
      onConfirm={() => applyCopy(proposal)} onCancel={() => setProposal(null)}>
      {revisions.map(line => <div className={css.revision} key={line.language}>
        <strong>{line.label}</strong>
        {line.from && <p lang={line.language}>{line.from}</p>}
        <p lang={line.language}>{line.to}</p>
      </div>)}
    </ConfirmDialog>}
  </>;
}
