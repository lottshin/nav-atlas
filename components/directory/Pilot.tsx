import type { Ref } from "react";

// The animated pilot and the guide prints use the very same drawing.
export const pilotInk = {
  fill: "none", stroke: "#13161a", strokeWidth: 2.6,
  strokeLinecap: "round", strokeLinejoin: "round"
} as const;

type FaceProps = {
  eyes?: Ref<SVGGElement>;
  pupils?: Ref<SVGGElement>;
  eyesClass?: string;
  scarfClass?: string;
};

export function PilotFace({ eyes, pupils, eyesClass, scarfClass }: FaceProps) {
  return <>
    {/* Scarf tails trail behind the pilot, not across its face. */}
    <path className={scarfClass} fill="#4773ff" d="M44 55C31 62 18 47 4 53L12 58 6 65Q25 62 38 68Z"/>
    <g transform="rotate(-5 62 40)">
      <path fill="#fffef9" d="M29 31Q26 19 28 9Q29 5 33 7Q42 10 49 17Q62 13 75 17Q84 9 93 7Q97 6 97 11L95 32C104 55 90 69 62 69C35 69 19 55 29 31Z"/>
      <path fill="#16191e" stroke="none" d="M29 10Q29 7 32 8Q40 11 48 18L30 30Z"/>
      <path fill="#ffc3aa" stroke="none" d="M81 19 92 13 91 27Z"/>
      <g ref={eyes} className={eyesClass} fill="#13161a" stroke="none">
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
  </>;
}

// Centered at the paw's grip so props can be angled independently.
export function PilotPaw({ x, y, angle = 0, className }: {
  x: number; y: number; angle?: number; className?: string;
}) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`} fill="#fffef9" strokeWidth="2.4">
    <g className={className}>
      <path d="M-9.5 0c0-14 19-14 19 0 0 9-19 9-19 0Z"/>
      <path d="M-3 2v4m6-4v4" strokeWidth="1.5"/>
    </g>
  </g>;
}

export function PilotWing({ pawClass, color = "var(--atlas-poster)" }: { pawClass?: string; color?: string }) {
  return <>
    {/* The folded wing and both paws share a single sloping edge. */}
    <path d="M5 78 150 43 93 106 65 89 42 103 44 86Z" fill={color}/>
    <path d="M42 103 44 86 150 43 56 84Z" fill="#fffef9" strokeWidth="2"/>
    <path d="M42 103 56 84 65 89Z" fill="#13161a" strokeWidth="2"/>
    <path d="M56 84 93 106" strokeWidth="2"/>
    <g transform="rotate(-13.6 63 64)">
      <PilotPaw x={40.5} y={65} className={pawClass}/>
      <PilotPaw x={87.5} y={65}/>
    </g>
  </>;
}
