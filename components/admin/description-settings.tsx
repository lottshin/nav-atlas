"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { ModelDirtyContext } from "./settings-workspace";
import { AtlasArt } from "@/components/directory/AtlasArt";
import { configureDescriptionAction, listModelsAction, testConnectionAction } from "@/app/admin/description-actions";
import type { AdminLocale } from "@/lib/admin-locale";
import type { DescriptionSettings } from "@/lib/description-model";
import { descriptionLimits, guideLimits, summaryLimits } from "@/lib/writing-limits";
import { modelMessage } from "@/lib/model-messages";
import { isModelId, modelBaseUrl, protocols, savedKeyPolicy, type ModelProtocol } from "@/lib/model-protocol";
import { notifyModelChange } from "./writing-model";
import { CopyControl } from "./copy-control";
import { ControlIcon } from "./control-icon";
import { useSecretVisibility } from "./use-secret-visibility";
import s from "./studio.module.css";
import css from "./description-settings.module.css";

type Target = "base" | "key" | "model";
type Task = "list" | "test" | "save" | "clear";
type Report = Awaited<ReturnType<typeof testConnectionAction>>;
type Catalog = Extract<Awaited<ReturnType<typeof listModelsAction>>, { ok: true }>;

export function DescriptionSettingsPanel({ locale, initial }: { locale: AdminLocale; initial: DescriptionSettings }) {
  const en = locale === "en";
  const t = (zh: string, english: string) => en ? english : zh;
  const keyField = useRef<HTMLInputElement>(null);
  const filterField = useRef<HTMLInputElement>(null);
  const listButton = useRef<HTMLButtonElement>(null);
  const testButton = useRef<HTMLButtonElement>(null);
  const resultBox = useRef<HTMLDivElement>(null);
  const reportBox = useRef<HTMLParagraphElement>(null);
  const [invalid, setInvalid] = useState<Target | null>(null);
  const [active, setActive] = useState(0);
  const { visible: showKey, setVisible: setShowKey, guard } = useSecretVisibility();
  const [saved, setSaved] = useState(initial);
  const [protocol, setProtocol] = useState(initial.protocol);
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [model, setModel] = useState(initial.model);
  // The key itself lives only in the password input. Track where it was entered,
  // including a draft entered before the URL was filled in.
  const [keyOrigin, setKeyOrigin] = useState<string | null>(null);
  const [reuseTarget, setReuseTarget] = useState("");
  const keyEntered = keyOrigin !== null;
  const [confirmation, setConfirmation] = useState<"clear" | "reset" | null>(null);
  const [busy, setBusy] = useState<Task | null>(null);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [failedAction, setFailedAction] = useState<Task | null>(null);
  const [listError, setListError] = useState("");
  const [keyRequested, setKeyRequested] = useState(false);
  const [test, setTest] = useState<Report | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [browsing, setBrowsing] = useState(false);
  const [query, setQuery] = useState("");
  const base = modelBaseUrl(baseUrl, protocol);
  const origin = base ? new URL(base).origin : "";
  const movedKey = !!keyOrigin && !!origin && keyOrigin !== origin;
  const policy = saved.enabled ? savedKeyPolicy(saved, base, protocol) : "separate";
  const targetId = protocol + ":" + base;
  const confirmed = policy === "confirm" && reuseTarget === targetId;
  const canReuse = policy === "automatic" || confirmed;
  const changed = [keyEntered, protocol !== saved.protocol, model !== saved.model, baseUrl !== saved.baseUrl].filter(Boolean).length;
  const dirty = changed > 0;
  const reportDirty = useContext(ModelDirtyContext);
  useEffect(() => { reportDirty?.(dirty); }, [dirty, reportDirty]);
  const matched = catalog?.models.filter(id => id.toLowerCase().includes(query.trim().toLowerCase())) || [];
  const spec = protocols[protocol];

  const chosen = browsing && matched[active];
  const revealLabel = showKey ? t("隐藏密钥", "Hide key") : t("显示密钥", "Show key");
  const stored = !keyEntered && canReuse;

  useEffect(() => {
    if (busy) return;
    if (keyRequested) {
      keyField.current?.focus();
    } else if (invalid) {
      document.getElementById("provider-" + invalid)?.focus({ preventScroll:true });
      document.getElementById("provider-" + invalid + "-error")?.scrollIntoView({ block: "nearest" });
    } else if (browsing) {
      filterField.current?.focus();
    } else if (listError) {
      listButton.current?.focus({ preventScroll:true });
      document.getElementById("provider-list-error")?.scrollIntoView({ block: "nearest" });
    } else if (notice || problem) {
      reportBox.current?.focus({ preventScroll:true });
      reportBox.current?.scrollIntoView({ block: "nearest" });
    } else if (test) {
      testButton.current?.focus({ preventScroll:true });
      resultBox.current?.scrollIntoView({ block: "nearest" });
    }
  }, [invalid, busy, browsing, notice, problem, test, listError, keyRequested]);
  useEffect(() => {
    if (chosen) document.getElementById("suggested-model-" + active)?.scrollIntoView({ block: "nearest" });
  }, [active, chosen]);

  function invalidate(source: "protocol" | "url" | "key" | "model") {
    setFailedAction(null);
    setKeyRequested(false);
    setInvalid(null);
    setTest(null);
    setNotice("");
    setProblem("");
    setListError("");
    if (source !== "key" || !keyField.current?.value) setShowKey(false);
    if (source !== "model") {
      setCatalog(null);
      setBrowsing(false);
      setQuery("");
    }
    if (source === "key") setReuseTarget("");
  }

  function chooseProtocol(next: ModelProtocol) {
    invalidate("protocol");
    setProtocol(next);
    const standard = Object.values(protocols).some(p => p.base === base);
    if (!baseUrl || standard) {
      const nextBase = protocols[next].base;
      setBaseUrl(nextBase);
      if (base !== nextBase) setModel(nextBase === saved.baseUrl ? saved.model : "");
    }
  }

  function chooseModel(id: string, fromList = false) {
    if (fromList) requestAnimationFrame(() => testButton.current?.focus());
    invalidate("model");
    setModel(id);
    setBrowsing(false);
  }

  function reset(settings: DescriptionSettings) {
    setConfirmation(null);
    invalidate("protocol");
    if (keyField.current) keyField.current.value = "";
    setKeyOrigin(null);
    setReuseTarget("");
    setBaseUrl(settings.baseUrl);
    setModel(settings.model);
    setProtocol(settings.protocol);
  }

  function discardChanges() {
    reset(saved);
    requestAnimationFrame(() => document.getElementById("model-title")?.focus());
  }

  async function run(task: Task) {
    if (busy || (confirmation && task !== "clear")) return;
    setShowKey(false);
    if (task !== "clear" && movedKey) {
      document.getElementById("provider-use-draft")?.focus();
      return;
    }
    const input = {
      baseUrl, protocol, model, apiKey: keyField.current?.value ?? "",
      reuseKeyFrom: confirmed ? { baseUrl: saved.baseUrl, protocol: saved.protocol } : undefined
    };
    setFailedAction(null);
    setKeyRequested(false);
    setInvalid(null);
    setNotice("");
    setProblem("");
    setListError("");
    setBrowsing(false);
    if (task !== "clear") {
      const target = !base ? "base" : !canReuse && !input.apiKey.trim() && (task !== "list" || saved.enabled) ? "key"
        : task !== "list" && !isModelId(model.trim()) ? "model" : null;
      if (target) {
        setInvalid(target);
        document.getElementById("provider-" + target)?.focus();
        setProblem(target === "key" && policy === "confirm" ? t("请选择沿用已保存密钥，或输入新密钥。", "Choose the saved key or enter a new one.")
          : target === "base" ? t("请填写 HTTPS 接口地址，不带查询参数。", "Enter an HTTPS base URL without a query.")
          : target === "key" ? t("请填写当前服务的密钥。", "Enter a key for this service.") : modelMessage("model", en));
        return;
      }
    }
    if (task !== "clear" && input.apiKey && !keyOrigin) setKeyOrigin(origin);
    setBusy(task);
    if (task === "list" || task === "test") setTest(null);
    try {
      if (task === "list") {
        setCatalog(null);
        setQuery("");
        setActive(0);
        const result = await listModelsAction(input);
        if (!result.ok) {
          if (result.reason === "auth" && !input.apiKey && !canReuse) {
            setKeyRequested(true);
          } else if (result.reason === "auth" || result.reason === "key" || result.reason === "endpoint") {
            setInvalid(result.reason === "endpoint" ? "base" : "key");
            setProblem(modelMessage(result.reason, en));
          } else {
            setListError(["unsupported", "not-found"].includes(result.reason)
              ? t("网关没有提供该列表接口。请核对协议和地址，或手动填写模型 ID。", "Model list not supported here. Check the protocol and URL, or enter a model ID.")
              : modelMessage(result.reason, en));
          }
        } else if (!result.models.length) {
          setListError(t("服务商返回了空列表，可手动填写模型 ID。", "No models listed. Enter a model ID manually."));
        } else {
          setCatalog(result);
          if (!model && result.models.length === 1) {
            setModel(result.models[0]);
            requestAnimationFrame(() => testButton.current?.focus());
          } else {
            setActive(Math.max(result.models.indexOf(model), 0));
            setBrowsing(true);
          }
        }
      } else if (task === "test") {
        const report = await testConnectionAction(input);
        setTest(report);
        if (!report.ok) {
          if (report.reason === "auth" || report.reason === "key" || report.reason === "endpoint") {
            setInvalid(report.reason === "endpoint" ? "base" : "key");
            setProblem(modelMessage(report.reason, en));
          }
        }
      } else {
        const result = await configureDescriptionAction(task === "clear" ? null : input);
        if (!result.ok) {
          setFailedAction(task);
          if (result.reason === "model" || result.reason === "key" || result.reason === "endpoint") {
            setInvalid(result.reason === "endpoint" ? "base" : result.reason);
          }
          return setProblem(modelMessage(result.reason, en));
        }
        const priorTest = test;
        setSaved(result.settings);
        reset(result.settings);
        notifyModelChange();
        if (task === "save") {
          setTest(priorTest);
          setCatalog(catalog);
        }
        setNotice(task === "clear" ? t("配置已清除，自动填写将使用网页信息。", "Removed. Autofill will use page details.")
          : t("配置已保存并启用。", "Settings saved and enabled."));
      }
    } catch {
      setFailedAction(task);
      if (task === "list") setListError(modelMessage("failed", en));
      else setProblem(modelMessage("failed", en));
    } finally {
      if (task === "clear") setConfirmation(null);
      setBusy(null);
    }
  }

  const previewPath = spec.path.replace("{model}", model.trim().replace(/^models\//, "") || "{model}");
  const state = saved.unreadable ? t("需重新配置", "Reconnect") :
    saved.enabled ? t("已启用", "Enabled") : t("未启用", "Off");
  const status = busy === "test" ? t("正在试写…", "Testing…") :
    test?.ok ? t("连接成功 · 试写通过", "Connected · Sample passed") :
      !test ? t("尚未测试", "Not tested") :
        test.reason === "format" || test.reason === "insufficient" ? t("已连接 · 试写未通过", "Connected · Sample rejected") :
          t("测试未通过", "Test unsuccessful");
  const charge = t("试写一条双语简介，服务商可能计费。", "One bilingual sample. Provider charges may apply.");
  return (
    <section id="description-model" className={s.settings + " " + css.panel} aria-labelledby="model-title">
      <form noValidate onSubmit={event => { event.preventDefault(); if (!confirmation) void run("save"); }}
        onKeyDown={event => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || confirmation) return;
          const field = (event.target as HTMLElement).id;
          if (!["provider-base", "provider-key", "provider-model"].includes(field)) return;
          event.preventDefault();
          if (field === "provider-base") keyField.current?.focus();
          else if (field === "provider-key") void run("list");
          else testButton.current?.focus();
        }}>
        <fieldset className={s.paper} disabled={!!busy} aria-busy={!!busy}>
          <header>
            <h2 id="model-title" tabIndex={-1}>{t("模型连接", "Model connection")}</h2>
            {dirty && <button type="button" className={css.reset} onClick={() => {
              if (keyEntered || changed > 1) { setShowKey(false); setConfirmation("reset"); }
              else discardChanges();
            }}><ControlIcon name="undo" size={16}/>{t("撤销修改", "Reset")}</button>}
          </header>
          <label>{t("接口协议", "Protocol")}
            <select value={protocol} onChange={event => chooseProtocol(event.target.value as ModelProtocol)}>
              {Object.entries(protocols).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
            </select>
          </label>
          <div className={css.control}>
            <div className={css.row}>
              <label htmlFor="provider-base">{t("接口地址", "Base URL")}</label>
              {baseUrl !== spec.base && <button type="button" className={css.inline} onClick={() => {
                invalidate("url"); setBaseUrl(spec.base);
              }}>{t("填入官方地址", "Use official URL")}</button>}
            </div>
            <input type="url" id="provider-base" aria-invalid={invalid === "base"} aria-describedby={invalid === "base" ? "provider-base-error" : undefined}
              value={baseUrl} required maxLength={512} autoComplete="off" spellCheck={false}
              placeholder={spec.base} onChange={event => { invalidate("url"); setBaseUrl(event.target.value); }} />
            {invalid === "base" && problem && <small id="provider-base-error" className={css.error} role="alert">{problem}</small>}
          </div>
          <div className={css.control}>
            <div className={css.row}>
              <label htmlFor="provider-key">API Key</label>
              {keyEntered && <CopyControl read={() => keyField.current?.value ?? ""} en={en} label={t("复制密钥", "Copy API key")} />}
              {stored && !confirmed && <span className={css.keyState}>{t("已加密保存", "Saved securely")}</span>}
              {!keyEntered && policy === "confirm" && <button className={css.inline} type="button"
                aria-pressed={confirmed} onClick={() => {
                  invalidate("key");
                  setReuseTarget(confirmed ? "" : targetId);
                }}>
                {confirmed ? t("取消沿用", "Stop reusing") : t("沿用已保存密钥", "Use saved key")}
              </button>}
            </div>
            <div className={css.secret} data-stored={stored} {...guard}>
              <input id="provider-key" aria-invalid={invalid === "key"} aria-describedby={invalid === "key" ? "provider-key-error" : canReuse && !keyEntered ? "provider-key-hint" : undefined}
                ref={keyField} type={showKey ? "text" : "password"}
                spellCheck={false} autoCapitalize="off" required={!canReuse} maxLength={4096} autoComplete="new-password"
                onChange={event => { invalidate("key"); setKeyOrigin(event.target.value ? origin : null); }}
                placeholder={stored ? "••••••••••••" : t("输入服务商密钥", "Enter a provider key")} />
              {keyEntered ? <button className={css.eye} type="button" aria-controls="provider-key"
                aria-pressed={showKey} aria-label={revealLabel} title={revealLabel}
                onMouseDown={event => event.preventDefault()}
                onClick={() => { keyField.current?.focus({ preventScroll: true }); setShowKey(!showKey); }}>
                <ControlIcon name={showKey ? "hidden" : "eye"} size={19} />
              </button> : stored && <button type="button" className={css.replace} onClick={() => keyField.current?.focus()}>
                <ControlIcon name="pen" size={15} />{t("更换", "Replace")}
              </button>}
            </div>
            {!keyEntered && canReuse && <small id="provider-key-hint" className={css.scopeHint}>
              {t("留空沿用已保存的密钥。仅新输入的密钥可查看和复制。",
                "Leave blank to reuse the stored key. Only new keys can be viewed or copied.")}
            </small>}
            {movedKey && <div className={css.keyScope}>
              <span>{t("密钥已保留，尚未发给新地址。", "Key retained. It has not been sent to the new address.")}</span>
              <button id="provider-use-draft" type="button" className={css.inline} onClick={() => setKeyOrigin(origin)}>
                {t("用于 ", "Use for ")}{new URL(origin).host}
              </button>
            </div>}
            {!keyEntered && saved.enabled && origin && policy === "separate" &&
              <small className={css.scopeHint}>{t("主机或端口已变更，请为新地址输入密钥。", "Different host or port. Enter a key for this address.")}</small>}
            {invalid === "key" && problem && <small id="provider-key-error" className={css.error} role="alert">{problem}</small>}
            {keyRequested && <small role="status" className={s.notice}>{t("已连通网关。输入密钥后可获取模型。", "Gateway reached. Enter your API key to list models.")}</small>}
          </div>
          <div className={css.control}>
            <label htmlFor="provider-model">{t("模型 ID", "Model ID")}</label>
            <div className={css.row}>
              <input id="provider-model" aria-invalid={invalid === "model"} aria-describedby={invalid === "model" ? "provider-model-error" : undefined}
                value={model} required maxLength={160} autoComplete="off" spellCheck={false}
                placeholder={t("输入或选择模型", "Type or select")} onChange={event => chooseModel(event.target.value)} />
              <button ref={listButton} type="button" className={s.secondary} aria-busy={busy === "list"}
                aria-describedby={listError ? "provider-list-error" : undefined} onClick={() => void run("list")}>
                <ControlIcon name={catalog || busy === "list" ? "refresh" : "down"} size={16} />
                {busy === "list" ? t("获取中…", "Loading…") : catalog ? t("刷新列表", "Refresh") : t("获取模型", "Fetch models")}
              </button>
            </div>
            {invalid === "model" && problem && <small id="provider-model-error" className={css.error} role="alert">{problem}</small>}
            {listError && <p id="provider-list-error" className={css.error} role="alert">
              {t("获取模型失败：", "Couldn’t fetch models: ")}{listError}
            </p>}
            {catalog && <>
              <button type="button" className={css.disclose} aria-expanded={browsing}
                onClick={() => { setQuery(""); setActive(Math.max(catalog.models.indexOf(model), 0)); setBrowsing(!browsing); }}>
                {catalog.truncated ? t("已载入前 ", "First ") : ""}{catalog.models.length}{t(" 个模型", catalog.models.length === 1 ? " model" : " models")}
                <ControlIcon name="expand" size={15} />
              </button>
              {browsing && <div className={css.catalog}>
                <input ref={filterField} type="search" role="combobox" autoComplete="off" autoCapitalize="off"
                  placeholder={t("搜索模型", "Filter models")} aria-label={t("搜索模型", "Filter models")}
                  aria-controls="provider-models" aria-expanded aria-autocomplete="list"
                  aria-activedescendant={chosen ? "suggested-model-" + active : undefined}
                  value={query} onChange={e => { setQuery(e.target.value); setActive(0); }} onKeyDown={e => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (chosen) chooseModel(chosen, true);
                    }
                    if (e.key === "Escape") {
                      e.preventDefault();
                      if (query) { setQuery(""); setActive(Math.max(catalog.models.indexOf(model), 0)); return; }
                      setBrowsing(false);
                      document.getElementById("provider-model")?.focus();
                    }
                    if (matched.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                      e.preventDefault();
                      setActive((active + matched.length + (e.key === "ArrowDown" ? 1 : -1)) % matched.length);
                    }
                  }} />
                <div id="provider-models" role="listbox" aria-label={t("模型列表", "Available models")}>
                  {matched.map((id, i) => <button type="button" role="option" tabIndex={-1} key={id}
                    id={"suggested-model-" + i} aria-selected={id === model} data-active={active === i}
                    onPointerMove={event => { if (event.pointerType === "mouse" && (event.movementX || event.movementY)) setActive(i); }}
                    onClick={() => chooseModel(id, true)}><span>{id}</span>{id === model && <ControlIcon name="check" size={16} />}</button>)}
                </div>
                {!matched.length && <p className={s.tip}>{t("没有匹配项，可手动输入。", "No match. Enter an ID manually.")}</p>}
              </div>}
            </>}
          </div>

          <p id="model-test-cost" className={css.charge}>{charge}</p>
          <div className={css.actions}>
            <button type="button" ref={testButton} className={s.secondary} aria-busy={busy === "test"}
              aria-describedby="model-test-cost" onClick={() => void run("test")}>
              <ControlIcon name="connect" size={17} />
              {busy === "test" ? t("测试中…", "Testing…") : t("测试连接", "Test connection")}
            </button>
            <button className={s.primary} type="submit" aria-keyshortcuts="Control+s Meta+s" disabled={!dirty && saved.enabled}>
              <ControlIcon name="check" size={17}/>
              {busy === "save" ? t("保存中…", "Saving…") : saved.enabled ? t("保存修改", "Save changes") : t("保存并启用", "Save and enable")}
            </button>
          </div>
          {!invalid && problem ? <p ref={reportBox} tabIndex={-1} role="alert" className={css.error + " " + css.feedback}>
            <strong>{failedAction === "save" ? t("保存失败", "Could not save") :
              failedAction === "clear" ? t("未能清除配置", "Could not disconnect") : t("测试未通过","Test unsuccessful")}</strong>
            {problem}
          </p>
            : (notice || saved.unreadable) && <p ref={reportBox} tabIndex={-1} role="status" className={s.tip}>{notice ||
              t("密钥无法解密，请重新配置或清除。", "Could not read credentials. Reconnect or remove them.")}</p>}
        </fieldset>
      </form>
      {confirmation === "clear" && <ConfirmDialog
        title={t("停用并清除模型配置？", "Disconnect this model?")}
        description={t("已保存的密钥和当前配置将被清除。自动填写仍可使用网页信息。", "This removes the saved key and model settings. Autofill will still use page details.")}
        confirmLabel={busy === "clear" ? t("清除中…", "Removing…") : t("停用并清除", "Disconnect and clear")}
        cancelLabel={t("取消", "Cancel")} onConfirm={() => void run("clear")} onCancel={() => setConfirmation(null)}
        destructive busy={!!busy} />}
      {confirmation === "reset" && <ConfirmDialog
        title={t("撤销模型设置的修改？", "Discard model edits?")}
        description={keyEntered ? t("本次输入的密钥会被清空，已保存的配置不变。", "Your new key will be cleared. Saved settings will stay in place.")
          : t("模型设置将恢复到上次保存的内容。", "Model settings will return to their last saved values.")}
        confirmLabel={t("撤销修改", "Discard edits")} cancelLabel={t("继续编辑", "Keep editing")}
        onConfirm={discardChanges} onCancel={() => setConfirmation(null)} destructive />}
      <aside className={css.notes}>
        <header>
          <h2>{t("当前配置", "Current setup")}</h2>
          <span className={css.status} data-on={saved.enabled}>{state}</span>
        </header>
        {saved.enabled && <p className={css.activeModel}>
          <strong>{saved.model}</strong>
          <span>{protocols[saved.protocol].label} · {new URL(saved.baseUrl).host}</span>
        </p>}
        {dirty && <p className={css.unsaved}>{t("修改尚未保存", "Unsaved changes")}</p>}
        <div ref={resultBox} className={css.result} aria-live="polite" data-passed={test?.ok}>
          <div className={css.row}>
            <h2>{t("试写预览", "Writing test")}</h2>
            <span>{status}{test && <small> · {test.elapsedMs} ms</small>}</span>
          </div>
          {test && !test.ok && !invalid && <p role="alert">{modelMessage(test.reason, en)}</p>}
          {test?.ok ?
          <div className={css.sample}>
            <div><strong>Paper Atlas</strong>
              <span><AtlasArt category="地图" url="https://example.org" title="Paper Atlas" illustration="terrain" /></span>
            </div>
            <p lang="zh-CN">{test.description}</p>
            <p lang="en">{test.descriptionEn}</p>
          </div>
          :
          <div className={css.proof} data-busy={busy === "test"} aria-hidden="true">
            <div>
              <strong>Paper Atlas</strong>
              <i/><i/>
            </div>
            <span><AtlasArt category="地图" url="https://example.org" title="Paper Atlas" illustration="terrain" /></span>
          </div>}
        </div>
        <details>
        <summary>{t("请求地址", "Request URLs")}</summary>
        {base ? <dl className={css.endpoints}>
          <dt>{t("获取模型", "Model list")}</dt>
          <dd><code>{base}/models</code><CopyControl compact read={() => base + "/models"} en={en} label={t("复制模型列表地址", "Copy model list URL")} /></dd>
          <dt>{t("生成简介", "Generate copy")}</dt>
          <dd><code>{base + previewPath}</code><CopyControl compact read={() => base + previewPath} en={en} label={t("复制生成地址", "Copy generation URL")} /></dd>
        </dl> : <p>{t("填入服务商的 Base URL 后，可以在这里核对实际请求路径。", "Enter a base URL to see the request paths.")}</p>}
        </details>
        <details>
        <summary id="copy-limits">{t("AI 文案上限", "AI writing limits")}</summary>
        <table aria-labelledby="copy-limits" className={css.limits}>
          <thead><tr>
            <th scope="col">{t("用途", "Field")}</th>
            <th scope="col">{t("中文 · 字", "ZH · chars")}</th>
            <th scope="col">{t("英文 · 词", "EN · words")}</th>
          </tr></thead>
          <tbody>{([
            [t("站点简介", "Site summary"), descriptionLimits],
            [t("分类说明", "Category"), summaryLimits.category],
            [t("网站介绍", "Homepage"), summaryLimits.homepage],
            [t("专题标题", "Guide title"), guideLimits.title],
            [t("专题简介", "Introduction"), guideLimits.intro],
            [t("推荐理由", "Recommendation"), guideLimits.reason]
          ] as const).map(([label, limit]) => <tr key={label}>
            <th scope="row">{label}</th><td>{limit.zh}</td><td>{limit.words}</td>
          </tr>)}</tbody>
        </table>
        <p className={css.rules}>{t("站点简介只写一句。格式不合格时自动重试一次。", "Site summaries use one sentence. Invalid copy is retried once.")}</p>
        </details>
        <details>
          <summary>{t("什么时候调用模型？", "When does the model run?")}</summary>
          <p>{t("自动填写只补空白项，推荐已有分类。单独生成简介时，可对比后替换。模型收到域名、站名、网页标题和简介，推荐分类时还会收到分类名称。",
            "Autofill fills blanks and suggests a category. Generate copy previews replacements. The provider receives the domain, name, page title, description and, for suggestions, category names.")}</p>
          <p>{t("手动起草专题时会发送专题文案、所选站点名称、用途和顺序。分类说明使用分类名及部分站点资料；网站介绍使用站名与分类名。生成建议需确认后才填入。",
            "Drafting a guide sends its copy and the names, uses and order of selected sites. Category and homepage suggestions use sample sites or category names. Review suggestions before applying.")}</p>
        </details>
        {(saved.enabled || saved.unreadable) && <button className={css.disconnect} type="button" disabled={!!busy}
          onClick={() => { setShowKey(false); setConfirmation("clear"); }}>
          {t("停用并清除配置", "Disconnect and clear settings")}</button>}
      </aside>
    </section>
  );
}
