"use client";

import { useEffect, useState } from "react";
import { descriptionModelEnabledAction } from "@/app/admin/description-actions";
import { ArrowUpRightIcon } from "@/components/icons";
import css from "./writing-model.module.css";

const channelName = "nav-atlas:model-settings";

export function notifyModelChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage("changed");
  channel.close();
}

// Settings can be opened in another tab while an editor holds unsaved work.
// Refresh just the flag when returning; never remount the editor or fetch a key.
export function useWritingModel(active = true, initial?: boolean) {
  const [enabled, setEnabled] = useState(initial);
  useEffect(() => {
    if (!active) { setEnabled(undefined); return; }
    let latest = 0;
    function check() {
      const ticket = ++latest;
      descriptionModelEnabledAction().then(value => {
        if (ticket === latest) setEnabled(value);
      }).catch(() => { /* Keep the last known state if temporarily offline. */ });
    }
    function visible() {
      if (document.visibilityState === "visible") check();
    }
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(channelName);
    if (channel) channel.onmessage = check;
    check();
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", visible);
    return () => {
      latest++;
      channel?.close();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", visible);
    };
  }, [active]);
  return enabled;
}

export function ModelSetup({ en, detail, settings }: { en: boolean; detail?: boolean; settings?: boolean }) {
  const text = en ? "AI is off" : "AI 未启用";
  const hint = en ? "Save an API key and model to draft or rewrite copy." : "保存 API Key 和模型后，即可生成或改写文案。";
  return <span className={detail ? css.note : css.compact}>
    <span>{text}{detail && (en ? ". " : "，")}{detail && hint}</span>
    <a href={settings ? "#description-model" : "/admin/settings#description-model"}
      target={settings ? undefined : "_blank"} rel={settings ? undefined : "noopener noreferrer"}
      title={hint}>
      {en ? "Set up AI" : "去设置"}
      {!settings && <ArrowUpRightIcon width={15} height={15} />}
    </a>
  </span>;
}
