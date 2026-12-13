"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicDirectoryLink } from "@/lib/types";
import { CatPlane } from "./CatPlane";
import { Delivery } from "./Delivery";
import styles from "./PaperPilot.module.css";

export function PaperPilot({ sites, english }: { sites: PublicDirectoryLink[]; english: boolean }) {
  const label = english ? "Send me a surprise" : "收一份神秘礼物";
  const eyes = useRef<SVGGElement>(null);
  const pupils = useRef<SVGGElement>(null);
  const [delivery, setDelivery] = useState<{ site: PublicDirectoryLink; x: number; y: number; width: number } | null>(null);
  const plane = useRef<HTMLSpanElement>(null);
  const bag = useRef<string[]>([]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function reset() {
      cancelAnimationFrame(frame);
      pupils.current?.removeAttribute("transform");
    }
    function look({ clientX, clientY }: PointerEvent) {
      if (motion.matches) return;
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
  }, []);

  function send() {
    if (!sites.length || !plane.current) return;
    const unvisited = sites.filter(site => !bag.current.includes(site.id));
    if (!unvisited.length) bag.current = [];
    const choices = unvisited.length ? unvisited : sites.filter(site => site.id !== delivery?.site.id);
    const site = choices[Math.floor(Math.random() * choices.length)] ?? sites[0];
    bag.current.push(site.id);
    const rect = plane.current.getBoundingClientRect();
    setDelivery({ site, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, width: rect.width });
  }

  return (
    <>
      <button className={styles.pilot} type="button" aria-label={label} title={label}
        disabled={!sites.length} aria-haspopup="dialog" onClick={send} data-away={!!delivery}>
        <svg className={styles.trail} viewBox="0 0 60 38" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M2 33C11 21 31 19 30 28C29 37 14 31 25 19Q36 8 57 7"/>
        </svg>
        <span className={styles.aircraft} ref={plane}><CatPlane eyes={eyes} pupils={pupils} /></span>
      </button>
      {delivery && <Delivery {...delivery} more={sites.length > 1} english={english}
        onAgain={send} onDismiss={() => setDelivery(null)} />}
    </>
  );
}
