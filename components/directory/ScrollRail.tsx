import { useEffect, useRef, type PointerEvent } from "react";
import styles from "./desk.module.css";

// Keep document scrolling native. Only the overlay thumb is drawn by the site.
export function ScrollRail() {
  const rail = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    const track = rail.current!;
    const handle = thumb.current!;
    const page = document.documentElement;
    let timeout = 0;
    function measure() {
      const range = page.scrollHeight - page.clientHeight;
      track.hidden = range < 1;
      if (track.hidden) return;
      const height = Math.min(88, track.clientHeight * .16, Math.max(32, track.clientHeight * page.clientHeight / page.scrollHeight));
      const fraction = Math.min(1, Math.max(0, page.scrollTop / range));
      handle.style.height = height + "px";
      handle.style.transform = "translateY(" + (track.clientHeight - height) * fraction + "px)";
    }
    function reveal() {
      measure();
      track.dataset.visible = "true";
      clearTimeout(timeout);
      timeout = window.setTimeout(() => { delete track.dataset.visible; }, 800);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    observer.observe(page);
    window.addEventListener("scroll", reveal, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      clearTimeout(timeout);
      window.removeEventListener("scroll", reveal);
      window.removeEventListener("resize", measure);
    };
  }, []);

  function move(event: PointerEvent<HTMLDivElement>) {
    if (drag.current === null) return;
    const track = event.currentTarget;
    const room = track.clientHeight - thumb.current!.offsetHeight;
    if (room <= 0) return;
    const ratio = (event.clientY - track.getBoundingClientRect().top - drag.current) / room;
    const page = document.documentElement;
    window.scrollTo({ top: (page.scrollHeight - page.clientHeight) * Math.max(0, Math.min(1, ratio)), behavior: "instant" });
  }

  return (
    <div ref={rail} hidden className={styles.rail} aria-hidden="true"
      onPointerDown={event => {
        if (event.button !== 0) return;
        const box = thumb.current!.getBoundingClientRect();
        drag.current = event.target === thumb.current ? event.clientY - box.top : box.height / 2;
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={move}
      onLostPointerCapture={() => { drag.current = null; }}>
      <span ref={thumb} />
    </div>
  );
}
