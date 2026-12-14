"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Keep client-side links and the keyboard switcher on the same exit path.
// The browser controls the prompt on reload or closing the tab.
export function useUnsavedNavigation(block: boolean) {
  const [destination, setDestination] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    if (!block) { setDestination(null); return; }
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function check(event: Event, href: string) {
      const url = new URL(href, window.location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith("/admin")) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      event.preventDefault();
      setDestination(url.pathname + url.search + url.hash);
    }
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      check(event, link.href);
    }
    function shortcut(event: Event) {
      if (event instanceof CustomEvent && typeof event.detail === "string") check(event, event.detail);
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", click, true);
    window.addEventListener("studio:navigate", shortcut);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", click, true);
      window.removeEventListener("studio:navigate", shortcut);
    };
  }, [block]);

  const stay = () => setDestination(null);
  const leave = block && destination ? () => {
    setDestination(null);
    router.push(destination);
  } : null;
  return { leave, stay };
}
