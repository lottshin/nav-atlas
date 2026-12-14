"use client";

import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { normalizeCoverUrl } from "@/lib/link-editor";
import { resolveIllustration, type IllustrationId } from "@/lib/illustrations";
import styles from "./atlas-art.module.css";
import { wildPrints } from "./WildPrints";
import { labPrints } from "./LabPrints";
import { cityPrints } from "./CityPrints";
import { studioPrints } from "./StudioPrints";
import { fieldPrints } from "./FieldPrints";
import { deskPrints } from "./DeskPrints";

type ArtProps = {
  title: string;
  url: string;
  category: string;
  motion?: boolean;
  coverUrl?: string | null;
  description?: string | null;
  illustration?: string | null;
  onCoverError?: () => void;
};

type DrawingProps = { variant: number };

const paper = 'var(--atlas-poster)';
const ink = 'currentColor';
const series = (count: number, draw: (n: number) => React.ReactElement) =>
  Array.from({ length: count }, (_, i) => draw(i));

// Keep the perforations on the curve, including when the artwork scales down.
function Film() {
  const strip = 'M129 201 C207 213 246 180 258 124 S292 39 340 55';
  return (
    <>
      <circle cx="127" cy="112" r="104" />
      <g data-part="reel" fill={paper}>
        {series(5, i => (
          <circle key={i} cx="127" cy="50" r="26" transform={`rotate(${i * 72 + 13} 127 112)`} />
        ))}
        <circle cx="127" cy="112" r="15" />
      </g>
      <circle cx="127" cy="112" r="7" />
      <g fill="none" stroke={ink}>
        <path d={strip} strokeWidth="28" />
        <path data-part="strip" d={strip} stroke={paper} strokeWidth="22" strokeDasharray="5 6" />
        <path d={strip} strokeWidth="13" />
      </g>
    </>
  );
}

function Motion({ variant }: DrawingProps) {
  const loops = 12 - variant % 4;
  return (
    <g data-part="coil" fill="none" stroke={ink} strokeWidth="5">
      {series(loops, i => {
        const t = i / (loops - 1);
        const x = 64 + 231 * t;
        return <ellipse key={i} cx={x} cy="115" rx="40" ry="100"
          transform={`rotate(${66 * t - 33} ${x} 115)`} />;
      })}
    </g>
  );
}

function Blossom() {
  return (
    <g transform="translate(180 115) scale(1.17 1)">
      <g data-part="petals">
        {series(16, i => (
          <path key={i} d="M0 0Q-32-109 0-109T0 0" transform={`rotate(${i * 22.5})`} />
        ))}
      </g>
      <circle r="34" fill={paper} />
      <circle r="22" />
    </g>
  );
}

function Book({ variant }: DrawingProps) {
  const leaf = 'M0 0 Q65-26 157-14 L157-114 Q51-123 0-69Z';
  const pages = 7 - variant % 3;
  return (
    <g transform="translate(180 213)" stroke={paper} strokeWidth="3">
      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          {series(pages, i => (
            <path key={i} d={leaf}
              transform={`rotate(${-48.6 * i / (pages - 1)})`} />
          ))}
        </g>
      ))}
      <g data-part="pages" opacity="0">
        <path d={leaf} />
        <path d={leaf} />
      </g>
    </g>
  );
}

function Globe() {
  return (
    <g transform="translate(180 115) rotate(-17)">
      <circle r="104" />
      <g fill="none" stroke={paper} strokeWidth="3.5">
        {/* Each meridian advances one position. The edge copies meet behind the sphere. */}
        {[-102, -88, -58, -28, 28, 58, 88].map((from, i, arcs) => (
          <path key={i} data-part="meridian" d="M0 -102A102 102 0 0 1 0 102"
            opacity={i === 0 ? 0 : 1} transform={`scale(${from / 102} 1)`}
            style={{ "--to": (arcs[i + 1] ?? 102) / 102, "--end": i === arcs.length - 1 ? 0 : 1 } as CSSProperties} />
        ))}
        {series(7, i => {
          const y = (i - 3) * 27;
          const x = Math.sqrt(104 ** 2 - y ** 2);
          return <path key={i} d={`M-${x} ${y} q${x} ${y * 0.16} ${2 * x} 0`} />;
        })}
        <path d="M-99-24 C-286 5 -65 49 104 24 S119-23 99-24" stroke={ink} strokeWidth="10" />
        <path d="M-95 21 Q-1 41 102 24" strokeWidth="7" />
      </g>
    </g>
  );
}

function Peaks() {
  return (
    <>
      <circle data-part="sun" cx="255" cy="56" r="48" />
      <g stroke={paper} strokeWidth="4">
        {series(7, i => (
          <path key={i} transform={`translate(${i * 18} ${i * 8})`} d="M10 174L124 6L232 174Z" />
        ))}
      </g>
    </>
  );
}

function Aperture() {
  return (
    <g transform="translate(180 115)">
      <g data-part="iris">
        {series(8, i => (
          <path key={i} d="M-15-37L101-37A108 108 0 0 0 45-98Z" stroke={paper} strokeWidth="4"
            transform={`rotate(${45 * i})`} />
        ))}
      </g>
    </g>
  );
}

function Echo({ variant }: DrawingProps) {
  const rings = 3 + variant % 3;
  return (
    <g data-part="echo" fill="none" stroke={ink} strokeWidth="12" transform="translate(180 115) skewX(-18)">
      {series(rings, i => <circle key={i} cx={134 * i / (rings - 1) - 67} r="88" />)}
    </g>
  );
}

function Sprint() {
  return (
    <g data-part="sprint" transform="translate(180 115) rotate(-44)">
      <path d="M-104 0A104 104 0 0 1 104 0Z" />
      {series(6, i => {
        const y = i * 16 + 7;
        const x = Math.sqrt(104 ** 2 - y ** 2);
        return <rect key={i} x={-x} y={y} width={2 * x} height={13 - i} />;
      })}
    </g>
  );
}

function Code() {
  return (
    <g data-part="code" fill="none" stroke={ink} strokeWidth="34">
      <path d="M114 46L35 115L114 184" />
      <path d="M246 46L325 115L246 184" />
      <path d="M216 10L144 220" />
    </g>
  );
}

function Frames({ variant }: DrawingProps) {
  const count = 5 - variant % 3;
  return (
    <g data-part="frames" transform="translate(114 130) rotate(-12)" stroke={paper} strokeWidth="4">
      {series(count, i => (
        <g key={i} transform={`translate(${i * 132 / (count - 1)} 0)`}>
          <rect x="-88" y="-77" width="176" height="154" rx="15" />
          <path fill={paper} d="M-19-34L35 0L-19 34Z" />
        </g>
      ))}
    </g>
  );
}

function Stack({ variant }: DrawingProps) {
  const layers = 5 - variant % 3;
  return (
    <g data-part="stack" transform="translate(180 178)" stroke={paper} strokeWidth="4">
      {series(layers, i => <path key={i} transform={`translate(0 ${i * -124 / (layers - 1)})`} d="M-147 0L0-51L147 0L0 51Z" />)}
    </g>
  );
}

function Dialogue() {
  return (
    <g stroke={paper} strokeWidth="5" strokeLinejoin="round">
      <path d="M69 144L23 175L33 112A91 73 0 1 1 69 144" />
      <path d="M268 186L332 214L313 152A100 79 0 1 0 268 186" />
      <g data-part="typing" fill={paper}>{series(3, i => <circle key={i} cx={184 + 36 * i} cy="120" r="10" />)}</g>
    </g>
  );
}

function Swatches() {
  return (
    <g data-part="fan" transform="translate(182 183)" stroke={paper} strokeWidth="4">
      {series(7, i => (
        <g key={i} transform={`rotate(${(i - 3) * 27})`}>
          <rect x="-32" y="-175" width="64" height="211" rx="10" />
          <path d="M-32-114H32M-32-54H32" />
          <circle r="8" fill={paper} />
        </g>
      ))}
    </g>
  );
}

function Orbit() {
  return (
    <g transform="translate(180 115) rotate(-15)" stroke={ink} fill="none" strokeWidth="7">
      <circle r="95" />
      <ellipse rx="45" ry="95" />
      <ellipse rx="95" ry="35" />
      <ellipse rx="160" ry="21" transform="rotate(-15)" />
      <g data-part="satellite">
        <circle cx="-136" cy="46" r="14" fill={ink} />
      </g>
    </g>
  );
}

function Library() {
  return (
    <g data-part="library" transform="translate(47 212)">
      {series(5, i => {
        const h = [170, 202, 158, 180, 185][i];
        return (
          <g key={i} transform={`translate(${i * 45} 0) rotate(${i === 4 ? 19 : 0})`}>
            <rect y={-h} width="40" height={h} rx="4" />
            <rect x="4" y={14 - h} width="32" height="7" fill={paper} />
            <circle cx="20" cy="-25" r="8" fill={paper} />
          </g>
        );
      })}
    </g>
  );
}

function Atom() {
  return (
    <g data-part="atom" transform="translate(180 115) scale(1.34 1)" stroke={ink} strokeWidth="6">
      <circle r="16" />
      {series(3, i => (
        <g key={i} transform={`rotate(${i * 60})`}>
          <ellipse rx="110" ry="40" fill="none" />
          <circle cx={i === 1 ? -92 : 92} cy="-22" r="9" />
        </g>
      ))}
    </g>
  );
}

function Spark() {
  return (
    <g data-part="stars">
      {[145, 252, 68].map((x, i) => (
        <path key={i} transform={`translate(${x} ${[115, 75, 171][i]}) rotate(10) scale(${[1, .65, .42][i]})`}
          d="M0-110Q12-10 110 0Q10 12 0 110Q-12 10-110 0Q-10-12 0-110Z" stroke={paper} strokeWidth="6" />
      ))}
    </g>
  );
}

function Mockup() {
  return (
    <g transform="translate(180 114) rotate(-8)">
      <rect x="-127" y="-90" width="254" height="180" rx="14" />
      <g stroke={paper} strokeWidth="5" fill="none">
        <path data-part="wireframe" pathLength="1" d="M-109-41H109V72H-109Z M-109-41L109 72M109-41L-109 72" />
        {series(3, i => <circle key={i} cx={i * 21 - 104} cy="-65" r="4" />)}
      </g>
    </g>
  );
}

function Wave({ variant }: DrawingProps) {
  const strands = 12 - variant % 4;
  return (
    <g data-part="wave" fill="none" stroke={ink}>
      {series(strands, i => (
        <path key={i} d="M27 78C122 185 238-101 333 33" strokeWidth={i + 2}
          transform={`translate(0 ${i * 121 / (strands - 1)})`} />
      ))}
    </g>
  );
}

function Company() {
  return (
    <g data-part="heads" stroke={paper} strokeWidth="5">
      {[85, 275, 180].map((x, i) => (
        <g key={i} transform={`translate(${x} 214) scale(${i < 2 ? .72 : 1})`}>
          <circle cy="-158" r="48" />
          <path d="M-98 0A98 104 0 0 1 98 0Z" />
        </g>
      ))}
    </g>
  );
}

function Leaf() {
  return (
    <g transform="translate(180 115) rotate(25)">
      <path d="M0-113Q-146 12 0 110Q146 12 0-113" />
      <g data-part="veins" stroke={paper} strokeWidth="6">
        <path d="M0 114V-115" />
        {series(4, i => <path key={i} d="M-79-51L0 0L79-51" transform={`translate(0 ${83 - i * 36})`} />)}
      </g>
    </g>
  );
}

function Nib() {
  return (
    <g transform="translate(180 110) rotate(46) scale(.95)">
      <path d="M-80 38L0 154L80 38L42-59H-42Z M-70-70V-134H70V-70Z" />
      <circle r="19" fill={paper} />
      <path data-part="ink" d="M0 0V154" stroke={paper} strokeWidth="5" />
    </g>
  );
}

function Hourglass() {
  return (
    <g data-part="sand" transform="translate(180 115) rotate(11)">
      <path d="M-94-92H94C94-8-77 25-77 91H77C77 26-94-7-94-92Z" />
      <path d="M-50 74L0 37L50 74Z" fill={paper} />
    </g>
  );
}

function Download() {
  return (
    <g data-part="download" transform="translate(180 6) scale(1 .97)">
      {series(3, i => <path key={i} d="M-131 0L0 72L131 0V46L0 118L-131 46Z" transform={`translate(0 ${i * 52})`} />)}
    </g>
  );
}

function Clapper() {
  return (
    <g transform="translate(68 94)">
      <rect width="224" height="118" rx="9" />
      <path d="M0 32H224" stroke={paper} strokeWidth="5" />
      {[0, -14].map(angle => (
        <g key={angle} data-part={angle ? "clap" : undefined} transform={`rotate(${angle})`}>
          <rect y="-34" width="224" height="31" />
          {series(5, i => <path key={i} d="M10-34L30-3" stroke={paper} strokeWidth="14"
            transform={`translate(${i * 45} 0)`} />)}
        </g>
      ))}
      <path d="M90 47L142 75L90 103Z" fill={paper} />
    </g>
  );
}

function Block() {
  return (
    <g data-part="block" stroke={paper} strokeWidth="5">
      <path d="M180 2L308 56V174L180 228L52 174V56Z M180 228V110L308 56 M180 110L52 56" />
      {series(4, i => <path key={i} transform={`translate(0 ${23 * i})`} d="M52 78L180 132" />)}
    </g>
  );
}

function Citrus() {
  return (
    <g data-part="orange" transform="translate(145 124) rotate(15)">
      <circle r="99" />
      <circle r="88" fill={paper} />
      {series(8, i => <path key={i} transform={`rotate(${45 * i})`} d="M0-14L-27-75Q0-88 27-75Z" />)}
      <path d="M39-101Q51-182 134-139Q95-70 39-101Z" transform="rotate(19)" />
    </g>
  );
}

function Palette() {
  return (
    <g data-part="palette" transform="translate(180 115) rotate(-20) scale(.92)">
      {series(5, i => <ellipse key={i} cx={(i - 2) * 45} rx="59" ry="91" stroke={paper} strokeWidth="4" />)}
    </g>
  );
}

function Locator() {
  return (
    <>
      <ellipse data-part="shadow" cx="180" cy="192" rx="104" ry="24" fill="none" stroke={ink} strokeWidth="8" />
      <g data-part="pin">
        <path d="M180 203Q104 137 104 85A76 76 0 1 1 256 85Q256 137 180 203Z" stroke={paper} strokeWidth="5" />
        <circle cx="180" cy="84" r="31" fill={paper} />
      </g>
    </>
  );
}

function Scroll({ variant }: DrawingProps) {
  const columns = 7 + variant % 4;
  return (
    <g transform="translate(180 115) rotate(-7)">
      <rect x="-110" y="-80" width="220" height="160" />
      <g data-part="scroll" fill={paper}>
        {series(columns, i => (
          <rect key={i} x={85 - i * (178 / (columns - 1))} y="-57" width="7" height={i % 3 === 0 ? 72 : 112} />
        ))}
      </g>
      {[-1, 1].map(side => <g key={side} transform={`translate(${side * 131} 0)`}>
        <rect x="-15" y="-91" width="30" height="182" rx="6" />
        <rect x="-8" y="-98" width="16" height="196" rx="3" />
      </g>)}
    </g>
  );
}

function Slides() {
  return (
    <g data-part="slides" stroke={paper} strokeWidth="5" transform="translate(180 117)">
      {[-18, -4, 10].map(angle => (
        <g key={angle} transform={`rotate(${angle})`}>
          <rect x="-126" y="-77" width="252" height="154" rx="7" />
          <circle cx="-58" r="43" fill={paper} />
          <path d="M-58 0L-58-46L-17-27Z" stroke="none" />
          <path d="M8-29H100M8-1H100M8 27H65" strokeWidth="12" />
        </g>
      ))}
    </g>
  );
}

function Chart({ variant }: DrawingProps) {
  const arc = 30 + variant % 23;
  return (
    <g transform="translate(180 115) scale(1.5 1)" stroke={paper} strokeWidth="5">
      <path d="M-98 0V31A98 73 0 0 0 98 31V0Z" />
      <ellipse rx="98" ry="73" />
      <g data-part="wedge" transform={`rotate(${arc - 45})`}>
        <path d="M0 0V-74A98 73 0 0 1 98 0Z" fill={paper} />
        <path d="M11-11V-85A98 73 0 0 1 109-11V17H11Z" />
        <path d="M11-11V-85A98 73 0 0 1 109-11Z" />
      </g>
    </g>
  );
}

function Browser() {
  return (
    <g transform="translate(180 115) rotate(-6)">
      <rect x="-132" y="-92" width="264" height="184" rx="12" />
      <g fill={paper}>
        {series(3, i => <circle key={i} cx={-112 + i * 19} cy="-74" r="5" />)}
        <path d="M-128-60H128V-55H-128Z M-59-32L-29-14Q0-21 29-14L59-32V27C59 83-59 83-59 27Z" />
      </g>
      <g data-part="eyes">
        {[-1, 1].map(side => <ellipse key={side} cx={side * 27} cy="20" rx="7" ry="13" />)}
      </g>
      <path d="M-7 33H7L0 41Z" />
    </g>
  );
}

function Terrain({ variant }: DrawingProps) {
  const layers = 7 + variant % 3;
  return (
    <g transform="translate(180 112)" data-part="terrain" fill="none" stroke={ink}>
      {series(layers, i => {
        const r = 1 - .8 * i / (layers - 1);
        return <path key={i} transform={`translate(${i * 4} ${i * -2}) scale(${r})`}
          strokeWidth={7 / r} d="M-149 22C-185-40-89-35-70-78S-4-76 34-87S114-64 120-27S177 2 155 52S72 59 35 86S-27 110-48 83S-113 89-149 22Z" />;
      })}
    </g>
  );
}

function Gears() {
  return (
    <>
      {[0, 1].map(index => (
        <g key={index} transform={index ? "translate(259 86) scale(.75)" : "translate(109 131)"}>
          <g data-part={index ? "pinion" : "gear"}>
            {series(12, i => <rect key={i} x="-12" y="-98" width="24" height="35" rx="3" transform={`rotate(${i * 30})`} />)}
            <circle r="81" />
            <circle r="57" fill={paper} />
            {series(3, i => <path key={i} d="M-8-72H8V72H-8Z" transform={`rotate(${i * 60})`} />)}
            <circle r="24" /><circle r="12" fill={paper} />
          </g>
        </g>
      ))}
    </>
  );
}

function Carton() {
  return (
    <g stroke={paper} strokeWidth="5" strokeLinejoin="round">
      <path d="M180 22L290 62V171L180 219L70 171V62Z M70 62L180 106L290 62 M180 106V219" />
      <g data-part="flaps">
        <path d="M70 62L13 110L121 155L180 106Z" />
        <path d="M290 62L347 110L239 155L180 106Z" />
      </g>
      <path d="M211 31Q233 30 236 6Q238 30 261 31Q238 34 236 56Q233 34 211 31Z" />
    </g>
  );
}

function Exchange() {
  return (
    <g data-part="exchange" transform="translate(180 115) rotate(-8)">
      {series(2, i => (
        <g key={i} transform={`rotate(${i * 180})`}>
          <path d="M-113-18H57V10L157-47L57-103V-75H-113Z" />
          <path d="M-96-16V-77 M-72-16V-77" stroke={paper} strokeWidth="8" />
        </g>
      ))}
    </g>
  );
}

function Synth({ variant }: DrawingProps) {
  const bars = 15 + 2 * (variant % 3);
  return (
    <g data-part="synth" transform="translate(180 115)">
      {series(bars, i => {
        const height = 13 + Math.round(88 * Math.abs(Math.sin(i * .71)) * Math.sin(i / (bars - 1) * Math.PI));
        return <rect key={i} x={(i - bars / 2) * 320 / bars} y={-height} width={223 / bars} height={height * 2}
          rx="5" style={{ "--i": i } as CSSProperties} />;
      })}
    </g>
  );
}

function Record({ variant }: DrawingProps) {
  return (
    <g transform="translate(180 115) scale(1.28 1)">
      <g data-part="vinyl">
        <circle r="108" />
        <g fill="none" stroke={paper} strokeWidth="3">
          {series(6 + variant % 3, i => <circle key={i} r={48 + i * 7} strokeDasharray="36 50" strokeDashoffset={i * 4} />)}
        </g>
        <circle r="37" fill={paper} />
        <circle r="9" />
      </g>
    </g>
  );
}

function Arcade() {
  return (
    <g transform="translate(180 115)">
      <path d="M-147 53L-93-16H93L147 53V98H-147Z" />
      <path d="M-147 53H147" stroke={paper} strokeWidth="6" />
      <ellipse cx="-33" cy="16" rx="43" ry="15" fill={paper} />
      <g data-part="stick" transform="translate(-33 16)">
        <path d="M0 0L-34-81" stroke={ink} strokeWidth="21" strokeLinecap="round" />
        <circle cx="-34" cy="-81" r="40" />
        <circle cx="-45" cy="-93" r="8" fill={paper} />
      </g>
      <ellipse data-part="press" cx="64" cy="9" rx="24" ry="12" fill={paper} />
    </g>
  );
}

const drawings: Record<IllustrationId, (props: DrawingProps) => React.ReactElement> = {
  ...wildPrints, ...labPrints, ...cityPrints,
  ...studioPrints,
  ...fieldPrints,
  ...deskPrints,
  book: Book,
  library: Library,
  scroll: Scroll,
  slides: Slides,
  chart: Chart,
  mockup: Mockup,
  browser: Browser,
  code: Code,
  dialogue: Dialogue,
  globe: Globe,
  locator: Locator,
  terrain: Terrain,
  peaks: Peaks,
  atom: Atom,
  gears: Gears,
  hourglass: Hourglass,
  carton: Carton,
  block: Block,
  stack: Stack,
  exchange: Exchange,
  download: Download,
  film: Film,
  frames: Frames,
  clapper: Clapper,
  synth: Synth,
  record: Record,
  arcade: Arcade,
  nib: Nib,
  aperture: Aperture,
  palette: Palette,
  swatches: Swatches,
  blossom: Blossom,
  leaf: Leaf,
  citrus: Citrus,
  company: Company,
  spark: Spark,
  orbit: Orbit,
  sprint: Sprint,
  wave: Wave,
  echo: Echo,
  motion: Motion
};

type Artwork = { id: IllustrationId; variant: number };

function Drawing({ id, variant }: Artwork) {
  const Shape = drawings[id];
  if (!variant) return <Shape variant={0} />;
  // Keep the angle-dependent margins within the 360 × 230 view box.
  const angle = ((variant >>> 8) % 11) - 5;
  const scale = 1 - .013 * Math.abs(angle);
  const dx = ((variant >>> 16) % 17) - 8;
  return (
    <g transform={`translate(${180 + dx} 115) rotate(${angle}) scale(${scale}) translate(-180 -115)`}>
      <Shape variant={variant} />
    </g>
  );
}

function PosterArt({ id, variant }: Artwork) {
  const art = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = art.current;
    const surface = svg?.closest<HTMLElement>("a, article") ?? svg?.parentElement;
    if (!svg?.getAnimations || !surface) return;
    if (variant) {
      const speed = .9 + ((variant >>> 24) % 23) / 100;
      for (const animation of svg.getAnimations({ subtree: true })) animation.playbackRate = speed;
    }
    function replay() {
      if (!svg || !svg.getClientRects().length) return;
      const parts = svg.getAnimations({ subtree: true });
      if (parts.every(part => part.playState === "finished")) {
        for (const part of parts) part.play();
      }
    }
    surface.addEventListener("pointerenter", replay);
    surface.addEventListener("focusin", replay);
    return () => {
      surface.removeEventListener("pointerenter", replay);
      surface.removeEventListener("focusin", replay);
    };
  }, [variant]);

  return (
    <svg ref={art} data-live="" className={styles.live} viewBox="0 0 360 230" width="100%" height="100%"
      aria-hidden="true" fill="currentColor">
      <Drawing id={id} variant={variant} />
    </svg>
  );
}

function Cover({ src, onError, children }: { src: string; onError?: () => void; children: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // An SSR image can fail before React attaches the error handler.
    if (image.current?.complete && !image.current.naturalWidth) setFailed(true);
  }, []);
  const reported = useRef(false);
  useEffect(() => {
    if (failed && !reported.current) {
      reported.current = true;
      onError?.();
    }
  }, [failed, onError]);

  if (failed) return children;
  return <img ref={image} className={styles.cover} src={src} alt="" decoding="async" draggable={false}
    referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

export const AtlasArt = memo(function AtlasArt(props: ArtProps) {
  const { motion, coverUrl, onCoverError } = props;
  const artwork = resolveIllustration(props);
  const cover = coverUrl && normalizeCoverUrl(coverUrl);
  // The same drawings double as favicon placeholders. Only full-size posters
  // subscribe to pointer/focus events or receive animation styles.
  const fallback = motion ? <PosterArt key={artwork.id} {...artwork} /> : (
    <svg viewBox="0 0 360 230" width="100%" height="100%" aria-hidden="true"
      fill="currentColor" style={{ display: "block" }}>
      <Drawing {...artwork} />
    </svg>
  );
  return cover ? <Cover key={cover} src={cover} onError={onCoverError}>{fallback}</Cover> : fallback;
});
