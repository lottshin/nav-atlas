import type { Ref } from "react";
import type { Holiday } from "./air-mail";
import styles from "./PaperPilot.module.css";

type CabinProps = {
  season?: Holiday;
  eyes?: Ref<SVGGElement>;
  pupils?: Ref<SVGGElement>;
};

export function CatPlane({ eyes, pupils, season }: CabinProps) {
  return (
    <svg viewBox="0 0 154 112" fill="none" stroke="#13161a" strokeWidth="2.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* Scarf tails trail behind the pilot, not across its face. */}
      <path className={styles.scarf} fill="#4773ff" d="M44 55C31 62 18 47 4 53L12 58 6 65Q25 62 38 68Z"/>
      <g transform="rotate(-5 62 40)">
        <path fill="#fffef9" d="M29 31Q26 19 28 9Q29 5 33 7Q42 10 49 17Q62 13 75 17Q84 9 93 7Q97 6 97 11L95 32C104 55 90 69 62 69C35 69 19 55 29 31Z"/>
        <path fill="#16191e" stroke="none" d="M29 10Q29 7 32 8Q40 11 48 18L30 30Z"/>
        <path fill="#ffc3aa" stroke="none" d="M81 19 92 13 91 27Z"/>
        <g ref={eyes} className={styles.eyes} fill="#13161a" stroke="none">
          <g ref={pupils}>
            <ellipse cx="52" cy="37" rx="4.8" ry="6.1"/>
            <ellipse cx="79" cy="37" rx="4.8" ry="6.1"/>
            <g fill="white">
              <circle cx="53.5" cy="34.8" r="1.65"/>
              <circle cx="80.5" cy="34.8" r="1.65"/>
            </g>
          </g>
        </g>
        <path d="M63 43h5l-2.5 2.5Z" fill="#13161a" strokeWidth="1.5"/>
        <path d="M65.5 45Q62 52 58 47M65.5 45Q69 52 73 47" strokeWidth="2"/>
        <path d="M35 41 20 38M35 47 21 50M91 40 104 35M91 46 105 46" strokeWidth="1.9"/>
        <path d="M39 45h6M85 45h4" stroke="#ffab91" strokeWidth="4"/>
      </g>
      {season && <g strokeWidth="2.2" transform="rotate(8 61 17)">
        {season === "pumpkin" ? <>
          <path fill="#323048" d="M43 19 57 0l19 5-12 3 8 11Z"/>
          <path fill="#fc993f" d="M44 16h26l3 5H42Z"/>
          <path d="M34 21q25-2 47 1" />
        </> : <>
          <path fill="#f2544e" d="M44 18Q49-8 79 9L70 12 74 19Z"/>
          <path fill="#fffef9" d="M42 17Q53 12 75 17L76 23Q60 19 42 23Z"/>
          <circle fill={season === "winter" ? "#fffef9" : "#ffcf50"} cx="80" cy="10" r="5"/>
        </>}
      </g>}
      {/* The folded wing and both paws share a single sloping edge. */}
      <path d="M5 78 150 43 93 106 65 89 42 103 44 86Z" fill="var(--atlas-poster)"/>
      <path d="M42 103 44 86 150 43 56 84Z" fill="#fffef9" strokeWidth="2"/>
      <path d="M42 103 56 84 65 89Z" fill="#13161a" strokeWidth="2"/>
      <path d="M56 84 93 106" strokeWidth="2"/>
      <g transform="rotate(-13.6 63 64)" fill="#fffef9" strokeWidth="2.4">
        <g className={styles.paw}>
          <path d="M31 65C31 51 50 51 50 65C50 74 31 74 31 65Z"/>
          <path d="M37.5 67v4m6-4v4" strokeWidth="1.5"/>
        </g>
        <path d="M78 65C78 51 97 51 97 65C97 74 78 74 78 65Z"/>
        <path d="M84.5 67v4m6-4v4" strokeWidth="1.5"/>
      </g>
    </svg>
  );
}
