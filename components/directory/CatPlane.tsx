import type { Ref } from "react";
import type { Holiday } from "./air-mail";
import styles from "./PaperPilot.module.css";
import { PilotFace, PilotWing, pilotInk } from "./Pilot";

type CabinProps = {
  season?: Holiday;
  eyes?: Ref<SVGGElement>;
  pupils?: Ref<SVGGElement>;
};

export function CatPlane({ eyes, pupils, season }: CabinProps) {
  return (
    <svg viewBox="0 0 154 112" {...pilotInk} aria-hidden="true">
      <PilotFace eyes={eyes} pupils={pupils} eyesClass={styles.eyes} scarfClass={styles.scarf}/>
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
      <PilotWing pawClass={styles.paw}/>
    </svg>
  );
}
