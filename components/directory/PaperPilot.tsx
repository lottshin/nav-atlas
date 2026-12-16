"use client";

import { useEffect, useRef, useState } from "react";
import type { SiteCard } from "@/lib/directory-window";
import { CatPlane } from "./CatPlane";
import { Delivery } from "./Delivery";
import { drawIndex, holiday, openedToday, type Edition, type Holiday } from "./air-mail";
import { usePatrol } from "./use-patrol";
import styles from "./PaperPilot.module.css";

type Letter = {
  number: number;
  site: SiteCard;
  edition: Edition;
  season: Holiday;
  x: number;
  y: number;
  width: number;
};

export function PaperPilot({ count, getGift, english, patrol, scope }: {
  count: number;
  getGift: (index: number) => Promise<SiteCard | undefined>;
  english: boolean;
  patrol: boolean;
  scope: string;
}) {
  const label = english ? "Send me a surprise" : "收一份神秘礼物";
  const eyes = useRef<SVGGElement>(null);
  const pupils = useRef<SVGGElement>(null);
  const [delivery, setDelivery] = useState<Letter | null>(null);
  const [season, setSeason] = useState<Holiday>(null);
  const plane = useRef<HTMLSpanElement>(null);
  const pull = useRef<{ pointer: number; x: number; dragged: boolean } | null>(null);
  const pilot = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const skipTap = useRef(0);
  function release() {
    pull.current = null;
    if (!plane.current) return;
    delete plane.current.dataset.pull;
    plane.current.style.removeProperty("--pull-x");
    plane.current.style.removeProperty("--pull-y");
    plane.current.style.removeProperty("--pull-roll");
    pilot.current?.style.removeProperty("--tension");
  }
  const bag = useRef<number[]>([]);
  const sequence = useRef(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const stop = usePatrol(plane, patrol && !delivery && !busy);

  useEffect(() => {
    if (delivery || !returning.current) return;
    returning.current = false;
    pilot.current?.focus({preventScroll:true});
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      plane.current?.animate?.([
        { transform:"translate(-32%, 12%) rotate(9deg) scale(.75)", opacity:0 },
        { transform:"translate(4%, -6%) rotate(-7deg) scale(1.035)", opacity:1, offset:.68 },
        { transform:"none" }
      ], {duration:490, easing:"cubic-bezier(.2,.68,.32,1)"});
    }
  }, [delivery]);

  useEffect(() => {
    const today = () => setSeason(holiday(new Date()));
    today();
    window.addEventListener("focus", today);
    return () => window.removeEventListener("focus", today);
  }, []);

  useEffect(() => {
    bag.current = [];
    setBusy(false);
    setFailed(false);
    sequence.current++;
  }, [count, scope]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function reset() {
      cancelAnimationFrame(frame);
      pupils.current?.removeAttribute("transform");
    }
    function look({ clientX, clientY }: PointerEvent) {
      if (motion.matches || delivery) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!eyes.current || !pupils.current) return;
        const { left, top, width, height } = eyes.current.getBoundingClientRect();
        const x = clientX - left - width / 2;
        const y = clientY - top - height / 2;
        const k = 3.1 / Math.max(65, Math.hypot(x, y));
        pupils.current.setAttribute("transform", `translate(${x * k - 1.1} ${y * k * .75})`);
      });
    }
    window.addEventListener("pointermove", look);
    window.addEventListener("pointerdown", look);
    window.addEventListener("blur", reset);
    motion.addEventListener("change", reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", look);
      window.removeEventListener("pointerdown", look);
      window.removeEventListener("blur", reset);
      motion.removeEventListener("change", reset);
    };
  }, [delivery]);

  async function send(station?: HTMLAnchorElement | null) {
    if (!count || busy || !plane.current) return;
    const rect = plane.current.getBoundingClientRect();
    setBusy(true);
    setFailed(false);
    const id = ++sequence.current;
    if (bag.current.length >= count) bag.current = [];
    const now = new Date();
    const daily = !openedToday(now);
    const index = station?.isConnected ? Number(station.dataset.index) : drawIndex(count, bag.current, now, daily);
    const edition = daily ? "daily" : Math.random() < 1 / 12 ? "rare" : "regular";
    try {
      const site = await getGift(index);
      if (id !== sequence.current || !plane.current) return;
      if (!site) throw new Error("Site unavailable");
      if (!bag.current.includes(index)) {
        bag.current.push(index);
        bag.current.sort((a, b) => a - b);
      }
      setDelivery({ number: id, site, edition, season: holiday(now),
        x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: rect.width });
    } catch {
      if (id === sequence.current) setFailed(true);
    } finally {
      if (id === sequence.current) setBusy(false);
    }
  }

  return (
    <>
      <button ref={pilot} className={styles.pilot} type="button" aria-label={label}
        title={english ? "Tap or pull and release to send" : "点击，或拉动后松手派送"}
        onPointerDown={e => {
          if (busy || !e.isPrimary || e.button !== 0 || plane.current?.dataset.flight || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          pull.current = { pointer: e.pointerId, x: e.clientX, dragged:false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!plane.current || e.pointerId !== pull.current?.pointer) return;
          const dx = e.clientX - pull.current.x;
          if (Math.abs(dx) < 4 && !pull.current.dragged) return;
          pull.current.dragged = true;
          const distance = Math.tanh(dx / 70);
          e.currentTarget.style.setProperty("--tension",String(Math.min(1,Math.abs(dx)/28)));
          plane.current.dataset.pull = Math.abs(dx) >= 28 ? "ready" : "start";
          plane.current.style.setProperty("--pull-x", distance * 32 + "px");
          plane.current.style.setProperty("--pull-y", Math.abs(distance) * -11 + "px");
          plane.current.style.setProperty("--pull-roll", distance * 13 + "deg");
        }}
        onPointerCancel={release} onLostPointerCapture={release}
        onPointerUp={e => {
          if (pull.current?.pointer !== e.pointerId) return;
          const ready = Math.abs(e.clientX - pull.current.x) >= 28;
          if (ready || pull.current.dragged) {
            skipTap.current = performance.now() + 450;
            if (ready) void send();
          }
          release();
        }}
        disabled={!count} aria-busy={busy} aria-haspopup="dialog" onClick={event => {
          if (event.detail && performance.now() < skipTap.current) return;
          void send(plane.current?.contains(event.target as Node) ? stop.current : null);
        }} data-away={!!delivery}>
        <svg className={styles.trail} viewBox="0 0 60 38" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M2 33C11 21 31 19 30 28C29 37 14 31 25 19Q36 8 57 7"/>
        </svg>
        <span className={styles.aircraft} ref={plane}><CatPlane eyes={eyes} pupils={pupils} season={season} /></span>
        <span className={styles.launch} aria-hidden="true"><span>{english ? "Release to send" : "松手派送"}</span></span>
      </button>
      {failed && !delivery && <span role="status">{english ? "Please retry" : "请重试"}</span>}
      {delivery && <Delivery key={delivery.number} {...delivery} more={count > 1} english={english}
        failed={failed} busy={busy} onAgain={() => void send()} onDismiss={() => {
          returning.current = true;
          sequence.current++;
          setBusy(false);
          setFailed(false);
          setDelivery(null);
        }} />}
    </>
  );
}
