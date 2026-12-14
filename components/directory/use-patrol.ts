import { useEffect, useRef, type RefObject } from "react";

const idleMs = 25_000;
const desktop = "(min-width: 1041px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

// Perch in a gutter, never over the site's hit area. Resize/scroll invalidates
// the measurements and sends the pilot home.
function chooseStop() {
  const rows = Array.from(document.querySelectorAll<HTMLAnchorElement>("#main-content a[data-index]"))
    .map(row => ({ row, rect: row.getBoundingClientRect() }));
  const stops = rows.flatMap(({ row, rect }) => {
    if (rect.top < 0 || rect.bottom > window.innerHeight) return [];
    const prev = rows.find(item => Math.abs(item.rect.top - rect.top) < 2 && item.rect.left < rect.left &&
      item.rect.right + 90 > rect.left);
    const width = Math.min(66, rect.left - (prev?.rect.right ?? 0) - 4);
    if (width < 37) return [];
    return [{ row, width, x: rect.left - width / 2 - 2, y: rect.top + rect.height / 2 }];
  });
  return stops[Math.floor(Math.random() * stops.length)];
}

export function usePatrol(plane: RefObject<HTMLSpanElement | null>, enabled: boolean) {
  const stop = useRef<HTMLAnchorElement | null>(null);
  const flown = useRef(false);

  useEffect(() => {
    const node = plane.current;
    if (!enabled || flown.current || !node?.animate) return;
    const media = matchMedia(desktop);
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    let timer = 0;
    let motion: Animation | undefined;

    function reset() {
      clearTimeout(timer);
      motion?.cancel();
      stop.current = null;
      node?.removeAttribute("data-flight");
      listeners.abort();
    }

    function returnHome() {
      if (!node || !motion || !media.matches || document.hidden) return reset();
      listeners.abort();
      clearTimeout(timer);
      stop.current = null;
      node.dataset.flight = "return";
      const from = getComputedStyle(node).transform;
      motion.cancel();
      motion = node.animate([{ transform: from }, { transform: "none" }],
        { duration: 690, easing: "cubic-bezier(.35,.02,.22,1)" });
      motion.onfinish = reset;
    }

    function takeOff() {
      if (!node || !media.matches || document.hidden || !document.hasFocus() ||
          document.querySelector("dialog[open], [aria-modal=true], input:focus, textarea:focus") ||
          node.parentElement?.matches(":hover,:focus-visible")) return;
      const start = node.getBoundingClientRect();
      if (start.top < 0 || start.width === 0) return;
      const dest = chooseStop();
      if (!dest) return;

      flown.current = true;
      const x = start.left + start.width / 2;
      const y = start.top + start.height / 2;
      const reach = innerWidth - x - start.width;
      const dx = dest.x - x, dy = dest.y - y;
      const scale = dest.width / start.width;
      const pose = (a: number, b: number, tilt: number, size: number, face = 1) =>
        ({ transform: `translate(${a}px,${b}px) rotate(${tilt}deg) scale(${size * face},${size})` });
      node.dataset.flight = "out";
      // A broad swoop, banking at the outer edge, followed by a soft landing.
      motion = node.animate([
        pose(0, 0, 0, 1),
        pose(reach * .43, -24, -6, 1.08),
        pose(reach * .8, dy * .08, 13, 1),
        pose(reach * .96, dy * .31, 25, .91, .3),
        pose(reach * .86 + dx * .14, dy * .68, -21, .81, -1),
        pose(reach * .5 + dx * .5, dy * .82, -4, .72, -1),
        pose(dx + 23, dy - 25, -10, scale, -.9),
        pose(dx, dy, 0, scale)
      ], { duration: 2540, easing: "cubic-bezier(.42,.02,.34,1)", fill: "forwards" });
      motion.onfinish = () => {
        node.dataset.flight = "parked";
        stop.current = dest.row;
        timer = window.setTimeout(returnHome, 12_000);
      };
    }

    function activity(event?: Event) {
      clearTimeout(timer);
      if (!motion) {
        if (media.matches && !document.hidden) timer = window.setTimeout(takeOff, idleMs);
        return;
      }
      // Leave a small window to approach the cat and click it without chasing it.
      if (event?.type === "pointermove") {
        if (node?.matches(":hover") && stop.current) return;
        timer = window.setTimeout(returnHome, stop.current ? 1250 : 250);
      } else if (event?.target instanceof Node && node?.contains(event.target) && stop.current) {
        return;
      } else {
        returnHome();
      }
    }

    for (const event of ["pointermove", "pointerdown", "keydown", "scroll", "resize", "focus", "blur"]) {
      window.addEventListener(event, activity, options);
    }
    media.addEventListener("change", activity, options);
    document.addEventListener("visibilitychange", activity, options);
    activity();
    return reset;
  }, [enabled, plane]);
  return stop;
}
