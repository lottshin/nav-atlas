import { useLayoutEffect, useRef, type MouseEvent } from "react";

type Departure = {
  destination: string;
  scroll: number;
  left: number;
  width: number;
  at: number;
};

// A category opens a new page segment, so the underline on the old link is
// unmounted. Keep only its last measured position across that navigation.
let departure: Departure | undefined;

export function useCategorySlide(slug: string, english: boolean) {
  const tabs = useRef<HTMLElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLElement>(null);

  function leave(event: MouseEvent<HTMLAnchorElement>, destination: string) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    if (!tabs.current || !line.current || destination === slug) return;
    const { left, width } = line.current.getBoundingClientRect();
    departure = { destination, scroll: tabs.current.scrollLeft, left, width, at: performance.now() };
  }

  useLayoutEffect(() => {
    const nav = tabs.current;
    const marker = line.current;
    const active = marker?.parentElement;
    const origin = departure;
    departure = undefined;
    if (!nav || !marker || !active) return;

    const center = active.offsetLeft - (nav.clientWidth - active.clientWidth) / 2;
    if (!origin || origin.destination !== slug || performance.now() - origin.at > 4500 ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches || !marker.animate) {
      nav.scrollLeft = center;
      return;
    }

    nav.scrollLeft = origin.scroll;
    const end = marker.getBoundingClientRect();
    const dx = origin.left - end.left;
    const enter = content.current?.animate([
      { opacity:.56, transform:"translateX(" + (dx > 0 ? -15 : 15) + "px)" },
      { opacity:1, transform:"none" }
    ], {duration:270, easing:"cubic-bezier(.19,.76,.19,1)"});
    const width = origin.width / Math.max(1, end.width);
    const stretch = Math.min(.38, Math.abs(dx) / (end.width * 8));
    const slide = marker.animate([
      { transform: `translateX(${dx}px) scaleX(${width})` },
      { transform: `translateX(${dx * .36 - end.width * stretch / 2}px) scaleX(${1 + stretch})`, offset: .58 },
      { transform: "none" }
    ], { duration: 420, easing: "cubic-bezier(.3, .04, .2, 1)" });
    nav.scrollTo({ left: center, behavior: "smooth" });
    return () => { slide.cancel(); enter?.cancel(); };
  }, [english, slug]);

  return { tabs, line, leave, content };
}
