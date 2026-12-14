import css from "./studio-prints.module.css";

const ink = "currentColor";
const paper = "var(--atlas-poster)";
const sides = [-1, 1];
const repeat = (count: number, draw: (i: number) => React.ReactElement) =>
  Array.from({ length: count }, (_, i) => draw(i));

function Cassette() {
  return (
    <g transform="translate(180 115) rotate(-8)">
      <rect x="-136" y="-85" width="272" height="170" rx="12" />
      <rect x="-120" y="-69" width="240" height="112" rx="6" fill={paper} />
      <path d="M-120-59H120V-52H-120ZM-120-46H120V-37H-120ZM-120-31H120V-18H-120Z" />
      <rect x="-93" y="-29" width="186" height="64" rx="32" stroke={paper} strokeWidth="7" />
      <path d="M-32-6H32V12H-32Z" fill={paper} />
      <path d="M-93 86L-80 55H80L93 86" fill="none" stroke={paper} strokeWidth="5" />
      {sides.map(side => <g key={side} transform={`translate(${side * 60} 3)`}>
        <circle r="20" fill={paper} />
        <g data-part="vinyl">
          {repeat(3, i => <path key={i} d="M0-21V-14M0 14V21" stroke={ink} strokeWidth="6" transform={`rotate(${i * 60})`} />)}
        </g>
        <circle cy="67" r="6" fill={paper} />
      </g>)}
    </g>
  );
}

function Headphones() {
  return (
    <g transform="translate(180 116) scale(.96)">
      <path d="M-109 23C-136-139 136-139 109 23" fill="none" stroke={ink} strokeWidth="17" />
      <path d="M-83-39C-53-93 53-93 83-39" fill="none" stroke={ink} strokeWidth="8" />
      {sides.map(side => <g key={side} transform={`scale(${side} 1) rotate(-13 100 44)`}>
        <path d="M90-7A51 51 0 0 1 90 95Z" stroke={paper} strokeWidth="4" />
        <rect x="55" y="-13" width="28" height="114" rx="13" />
      </g>)}
      <g data-part="synth">
        {[13, 33, 52, 24, 12].map((r, i) => <rect key={i} x={i * 15 - 35} y={19 - r} width="10" height={2 * r} rx="5" />)}
      </g>
    </g>
  );
}

function Microphone() {
  return (
    <g transform="translate(180 95)">
      <path d="M-73-13V3A73 73 0 0 0 73 3V-13M0 73V111" fill="none" stroke={ink} strokeWidth="14" />
      <path d="M-62 123Q-62 102 0 102T62 123Z" />
      <g transform="rotate(12)">
        <rect x="-54" y="-84" width="108" height="140" rx="51" />
        {repeat(4, i => <path key={i} d="M-56 0H-15M15 0H56" stroke={paper} strokeWidth="8"
          transform={`translate(0 ${i * 18 - 51})`} />)}
      </g>
      {sides.map(side => <g key={side} transform={`scale(${side} 1) translate(109 -16)`} data-part="synth">
        {repeat(3, i => <rect key={i} x={19 * i - 6} y={-47 + 12 * i} width="11" height={94 - i * 24} rx="5" />)}
      </g>)}
    </g>
  );
}

function Piano({ variant }: { variant: number }) {
  return (
    <g data-part="library" transform="translate(180 115) rotate(-7)">
      {repeat(8, i => {
        const dy = Math.round(15 * Math.cos(i * .88 + variant % 4));
        return (
          <g key={i} transform={`translate(${(i - 4) * 37} ${dy})`}>
            <rect width="34" height="128" y="-64" rx="3" />
            {![0, 3, 7].includes(i) && <rect x="-1" y="-65" width="10" height="78" fill={paper} />}
            {![2, 6, 7].includes(i) && <rect x="25" y="-65" width="10" height="78" fill={paper} />}
          </g>
        );
      })}
    </g>
  );
}

function Camera() {
  return (
    <g transform="translate(180 130)">
      <rect x="-133" y="-68" width="266" height="151" rx="13" />
      <path d="M-61-66L-43-105H43L61-66ZM-115-70V-86H-76V-70Z" />
      <path d="M-133-25H133M-133 52H133" stroke={paper} strokeWidth="6" />
      <rect x="81" y="-56" width="34" height="16" fill={paper} />
      <circle r="73" stroke={paper} strokeWidth="6" />
      <circle r="55" fill={paper} />
      <circle r="44" />
      <g data-part="iris">
        <path d="M-27-27Q-5-23-5-50Q-1-26 19-27Q-1-24-5-3Q-7-24-27-27Z" fill={paper} />
        <circle cx="22" cy="13" r="7" fill={paper} />
      </g>
    </g>
  );
}

function Ticket() {
  return (
    <g transform="translate(180 115) rotate(-14)">
      <path d="M-144-69H63a11 11 0 0 0 22 0H144V-22a22 22 0 0 0 0 44V69H85a11 11 0 0 0-22 0H-144V22a22 22 0 0 0 0-44Z" />
      <path d="M74-49V51" stroke={paper} strokeDasharray="13 8" strokeWidth="6" />
      <g fill={paper} data-part="stars">
        <path d="M-34-52L-19-18L19-15L-10 10L-1 47L-34 27L-67 47L-58 10L-87-15L-49-18Z" />
        <path d="M-104-48H-59L-69-40H-104ZM-104 40H-73L-79 48H-104ZM35-48H-10L0-40H35ZM35 40H4L10 48H35Z" />
      </g>
      <path d="M94-49H121M94-38H121M94-20H113M94 8H111M94 34H120M94 48H120" stroke={paper} strokeWidth="6" />
      <path d="M94-6H111M94 20H114" stroke={paper} strokeWidth="10" />
    </g>
  );
}

function Gamepad() {
  return (
    <g transform="translate(180 125) rotate(-5) scale(.94)">
      <path d="M0-49C-9-149 111-47 116-111" stroke={ink} strokeWidth="10" fill="none" />
      <path d="M-84-67H84C130-67 145-11 152 41C161 107 113 109 68 44H-68C-113 109-161 107-152 41C-145-11-130-67-84-67Z" />
      <g fill={paper}>
        <path d="M-94-45H-72V-24H-51V-2H-72V19H-94V-2H-115V-24H-94Z" />
        <path d="M-31 9H-7V18H-31ZM7 9H31V18H7Z" />
        <g className={css.buttons}>
          {repeat(4, i => <circle key={i} cx="85" cy="-38" r="11" transform={`rotate(${i * 90} 85 -13)`} />)}
        </g>
      </g>
    </g>
  );
}

function Dice() {
  // A pair of offset prints; each face uses a local 74 × 74 coordinate system.
  const faces = [
    ["matrix(1 .5 -1 .5 0 -74)", "M37 37h.1"],
    ["matrix(1 .5 0 1 -74 -37)", "M18 18h.1M56 18h.1M37 37h.1M18 56h.1M56 56h.1"],
    ["matrix(1 -.5 0 1 0 0)", "M18 18h.1M37 37h.1M56 56h.1"]
  ];
  return (
    <g data-part="library">
      {["translate(107 94) rotate(-12) scale(1.08 .99)", "translate(244 133) rotate(12) scale(1.17 1.09)"].map((transform, i) => (
        <g key={i} transform={transform}>
          {faces.map(([plane, spots], j) => (
            <g key={plane} transform={plane}>
              <rect width="74" height="74" rx="5" stroke={paper} strokeWidth="5" />
              <path fill="none" stroke={paper} strokeLinecap="round" strokeWidth="16"
                d={i && !j ? "M21 21h.1M53 53h.1" : spots} />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

function Chess() {
  return (
    <g data-part="library">
      <g>
        <circle cx="257" cy="99" r="35" />
        <path d="M225 136H289V149H280Q279 172 305 189H209Q235 172 234 149H225Z M203 196H311V214H203Z" />
      </g>
      <g stroke={paper} strokeWidth="5" strokeLinejoin="round">
        <path d="M77 189C78 145 147 143 140 94L108 105L78 135L40 112L96 48L95 15L126 31L153 11L157 39C243 79 200 142 221 189Z" />
        <path d="M57 197H230V217H57Z" />
        <path d="M156 38C209 81 164 139 188 177M72 111L53 123" strokeWidth="8" fill="none" />
        <circle cx="103" cy="64" r="6" fill={paper} stroke="none" />
      </g>
    </g>
  );
}

function Type() {
  return (
    <g transform="translate(181 115)">
      <path d="M-157-94H155M-157-21H-111M-19-21H27M123-21H155M-157 90H155" fill="none" stroke={ink} strokeWidth="3" strokeDasharray="11 8" />
      <g data-part="library" stroke={paper} strokeWidth="2" fillRule="evenodd">
        <g>
          <path d="M-155 80V69L-137 67L-77-85H-55L6 67L22 69V80H-71V69L-43 67L-56 33H-108L-119 65L-94 69V80Z M-103 19H-61L-83-37Z" />
        </g>
        <g>
          <path d="M25 9C19-28 127-44 127 10V58Q126 76 145 59L152 67Q126 96 90 74C18 113-18 21 86 19V6C86-11 65-13 55-5C80 20 26 32 25 9Z M86 31Q55 34 62 59Q67 74 86 63Z" />
        </g>
      </g>
    </g>
  );
}

function PenTool() {
  return (
    <>
      <path d="M55 50H294" stroke={ink} strokeWidth="5" />
      <path data-part="wireframe" pathLength="1" d="M37 175C37 109 55 50 173 50S320 109 320 175" fill="none" stroke={ink} strokeWidth="23" />
      <circle cx="55" cy="50" r="13" /><circle cx="294" cy="50" r="13" />
      <path d="M16 155H58V197H16ZM152 29H194V71H152ZM299 155H341V197H299Z" stroke={paper} strokeWidth="5" />
      <g className={css.cursor}>
        <path d="M160 75L270 125L217 141L199 194Z" stroke={paper} strokeWidth="6" />
      </g>
    </>
  );
}

function Brush() {
  return (
    <>
      <g fill="none" stroke={ink} strokeWidth="8" strokeLinecap="round">
        {repeat(5, i => <path data-part="wireframe" pathLength="1" key={i} transform={`translate(${i * 12} 0)`}
          d={`M50 ${i % 2 ? 43 : 33}C-29 161 159 80 111 202`} />)}
      </g>
      <g transform="translate(232 111) rotate(44)" stroke={paper} strokeWidth="6">
        <path d="M-30-8L-16-111A17 17 0 0 1 16-111L30-8Z M-31-9H31L36 31H-36Z" />
        <path d="M-36 31C-50 62-17 79-42 115C23 115 50 85 36 31Z" />
        <path d="M21 49Q23 74 5 88" fill="none" />
      </g>
    </>
  );
}

function Ruler() {
  return (
    <g transform="translate(180 111) rotate(-4)">
      <path fillRule="evenodd" d="M-125-99V88H150ZM-75-17V43H15Z" />
      <g stroke={paper} strokeWidth="5">
        {repeat(12, i => <path key={i} d={`M${i * 19 - 104} 88v${i % 3 === 0 ? -24 : -12}`} />)}
      </g>
      <g className={css.pencil} transform="translate(65 -29) rotate(-29)" stroke={paper} strokeWidth="5">
        <path d="M-122 0L-73-19H91V19H-73ZM-73-19V19M-97-9V9M62-19V19" />
      </g>
    </g>
  );
}

function Stamp() {
  return (
    <g transform="translate(148 115) rotate(-8)">
      <rect x="-102" y="-85" width="204" height="170" rx="6" />
      <path d="M-93-85H95M-93 85H95M-102-76V78M102-76V78" fill="none" stroke={paper}
        strokeWidth="12" strokeLinecap="round" strokeDasharray=".1 16.9" />
      <path d="M-85 66V-66H85V66ZM-85 42L-22-21L11 16L36-11L85 46" stroke={paper} strokeWidth="6" />
      <circle cx="-49" cy="-32" r="18" fill={paper} />
      <g transform="translate(108 23) rotate(16)" fill="none" stroke={paper} strokeWidth="12">
        {[paper, ink].map(color => <g key={color} stroke={color} strokeWidth={color === ink ? 6 : 12}>
          <circle r="47" /><circle r="33" />
          {repeat(3, i => <path data-part="wireframe" pathLength="1" key={i}
            d="M48 0C64-11 73 11 93 0" transform={`translate(0 ${(i - 1) * 17})`} />)}
        </g>)}
      </g>
    </g>
  );
}

function Scissors() {
  return (
    <g transform="translate(159 115)">
      <path d="M68 0H174" stroke={ink} strokeWidth="5" strokeDasharray="14 11" />
      {sides.map(side => <g key={side} transform={`scale(1 ${side})`}>
        <g className={css.blade}>
          <path d="M-88-25L161 72Q152 46 125 37L-74-46Z" />
          <ellipse cx="-86" cy="-53" rx="47" ry="33" fill={paper} stroke={ink} strokeWidth="19" transform="rotate(22 -86 -53)" />
        </g>
      </g>)}
      <circle r="20" /><circle r="8" fill={paper} />
    </g>
  );
}

function Halftone({ variant }: { variant: number }) {
  // Each column is one path; the line caps make round dots at a uniform scale.
  return (
    <g data-part="wave" fill="none" stroke={ink} strokeLinecap="round">
      {repeat(15, i => {
        const center = 112 + 40 * Math.sin(.4 * i + variant % 5);
        const size = 5 + 15 * Math.sin(i * Math.PI / 14);
        return <path key={i} d={`M${33 + i * 21} ${center - 51}v.1m0 25v.1m0 25v.1m0 25v.1m0 25v.1`} strokeWidth={size} />;
      })}
    </g>
  );
}

export const studioPrints = {
  cassette: Cassette, headphones: Headphones, mic: Microphone, piano: Piano,
  camera: Camera, ticket: Ticket, gamepad: Gamepad, dice: Dice, chess: Chess,
  type: Type, penTool: PenTool, brush: Brush, ruler: Ruler, stamp: Stamp,
  scissors: Scissors, halftone: Halftone
};
