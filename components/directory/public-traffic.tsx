"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { searchLabel, type Source, type TrafficEvent } from "@/lib/traffic-events";

function send(event: TrafficEvent) {
  if (navigator.doNotTrack === "1" || ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)) return;
  void fetch("/api/traffic", {
    method: "POST", headers: { "content-type": "application/json", "x-atlas-event": "1" },
    body: JSON.stringify(event), credentials: "omit", referrerPolicy: "no-referrer", keepalive: true
  }).catch(() => undefined);
}

export function trackVisit(id: string, source: Source) {
  send({ kind: "click", id, source });
}

// Mount only on rendered directory and guide pages. Prefetches, command lookups
// and the admin guide preview never mount this listener.
export function PublicTraffic() {
  const counted = useRef(false);
  useEffect(() => {
    function view() {
      if (!counted.current && document.visibilityState === "visible") {
        counted.current = true;
        send({ kind: "view" });
      }
    }
    function visit(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== (e.type === "auxclick" ? 1 : 0)) return;
      const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>("a[data-visit]");
      if (link && link.dataset.visit && link.dataset.source && /^https?:/.test(link.protocol))
        trackVisit(link.dataset.visit, link.dataset.source as Source);
    }
    view();
    document.addEventListener("visibilitychange", view);
    document.addEventListener("click", visit);
    document.addEventListener("auxclick", visit);
    return () => {
      document.removeEventListener("visibilitychange", view);
      document.removeEventListener("click", visit);
      document.removeEventListener("auxclick", visit);
    };
  }, []);
  return null;
}

// Only count a search started here, once its matching result set has settled.
// Do not count URL restores, prefilled saved views, retries or pagination.
export function useSearchTraffic(term: string, total: number | undefined, scoped: boolean) {
  const [composing, setComposing] = useState(false);
  const typed = useRef("");
  const type = useCallback((value: string) => { typed.current = value.trim(); }, []);
  const sent = useRef("");
  useLayoutEffect(() => {
    if (!term) sent.current = "";
    const label = searchLabel(term);
    if (composing || total === undefined || !label || typed.current !== term || sent.current === label) return;
    function commit() {
      if (sent.current === label || typed.current !== term || document.visibilityState !== "visible") return;
      sent.current = label;
      send({ kind: "search", term: label, empty: total === 0, scoped });
    }
    const timer = window.setTimeout(commit, 950);
    function open(e: MouseEvent) {
      if (!e.defaultPrevented && e.button <= 1 && e.target instanceof Element && e.target.closest('a[data-source="search"]')) commit();
    }
    function enter(e: KeyboardEvent) {
      if (e.key === "Enter" && !e.isComposing && e.target instanceof HTMLInputElement && e.target.name === "q") commit();
    }
    document.addEventListener("click", open);
    document.addEventListener("auxclick", open);
    document.addEventListener("keydown", enter);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", open);
      document.removeEventListener("auxclick", open);
      document.removeEventListener("keydown", enter);
    };
  }, [term, total, composing, scoped]);
  return {
    type,
    start: () => setComposing(true),
    end: () => setComposing(false)
  };
}
