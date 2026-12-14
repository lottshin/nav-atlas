import css from "./lab-prints.module.css";

type PrintProps = { variant: number };
const ink = "currentColor";
const paper = "var(--atlas-poster)";
const repeat = (count: number, draw: (index: number) => React.ReactElement) =>
  Array.from({ length: count }, (_, i) => draw(i));

function Bot() {
  return (
    <g transform="translate(180 135)">
      <path d="M0-110V-60" stroke={ink} strokeWidth="13" />
      <circle cy="-108" r="19" className={css.flash} />
      <rect x="-147" y="-33" width="294" height="67" rx="17" />
      <rect x="-116" y="-80" width="232" height="156" rx="44" stroke={paper} strokeWidth="7" />
      <rect x="-87" y="-52" width="174" height="70" rx="35" fill={paper} />
      <g className={css.blink}>
        <ellipse cx="-42" cy="-17" rx="13" ry="23" />
        <ellipse cx="42" cy="-17" rx="13" ry="23" />
      </g>
      <path d="M-31 44H37" stroke={paper} strokeWidth="15" strokeDasharray="9 9" />
    </g>
  );
}

function Neural() {
  return (
    <g transform="translate(180 115)">
      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M5-70C5-114 72-114 76-76Q128-79 123-27C157-3 143 47 113 51C111 76 93 81 80 78C63 118 5 106 5 70Z" />
          <path d="M4-46H56V-65M4-8H74L94-28M4 32H48L65 15H103M4 64H53" stroke={paper} fill="none" strokeWidth="8" />
          <g fill={paper} data-part="echo">
            <circle cx="56" cy="-65" r="11" /><circle cx="94" cy="-28" r="11" />
            <circle cx="103" cy="15" r="11" /><circle cx="53" cy="64" r="11" />
          </g>
        </g>
      ))}
    </g>
  );
}

function Vision() {
  return (
    <g transform="translate(180 115)">
      {[-1, 1].map(side => (
        <path key={side} d="M-90-88H-141V-41M-90 88H-141V41" transform={`scale(${side} 1)`}
          fill="none" stroke={ink} strokeWidth="15" />
      ))}
      <path d="M-135 0Q0-153 135 0Q0 153-135 0Z" />
      <g className={css.look}>
        <circle r="59" fill={paper} />
        <circle r="44" />
        <circle cx="15" cy="-16" r="15" fill={paper} />
      </g>
    </g>
  );
}

function Storage() {
  return (
    <g transform="translate(180 108)">
      <path d="M-88 42C-161 42-158-51-90-52C-71-122 23-111 44-64C76-72 106-54 106-32C163-25 153 42 104 42Z" />
      <path d="M-103 55H103L123 87V107H-123V87Z" />
      <path d="M-121 85H121" stroke={paper} strokeWidth="6" />
      <path className={css.upload} d="M-17 43V-17H-53L0-76L53-17H17V43Z" fill={paper} />
    </g>
  );
}

function Database({ variant }: PrintProps) {
  return (
    <g transform="translate(180 112) rotate(-6)" stroke={paper} strokeWidth="8" data-part="stack">
      {[35, -13, -61].map(y => (
        <path key={y} transform={`translate(0 ${y})`} d="M-112 0H112V45C112 89-112 89-112 45Z" />
      ))}
      <ellipse cy="-61" rx="112" ry="37" />
      <path d="M-50-61H62" strokeWidth="14" strokeDasharray={variant % 2 ? "34 30" : "16 22"} />
    </g>
  );
}

function Server() {
  return (
    <g transform="translate(179 120) skewY(-6)">
      <path d="M74-80L137-96V62L74 86Z" />
      {repeat(3, i => (
        <g key={i} transform={`translate(-25 ${i * 54 - 52})`}>
          <rect x="-103" y="-27" width="206" height="54" rx="9" stroke={paper} strokeWidth="6" />
          <path d="M-80 0H6" stroke={paper} strokeWidth="22" strokeDasharray="8 11" />
          <circle className={css.flash} cx="66" r="12" fill={paper} />
        </g>
      ))}
    </g>
  );
}

function Wifi() {
  return (
    <g transform="translate(180 114)" stroke={ink}>
      <path d="M-111 40L-142-68M111 40L142-68" strokeWidth="14" strokeLinecap="round" />
      <path d="M-122 34H122L154 69V97H-154V69Z" />
      <path d="M-99 70H99" stroke={paper} strokeWidth="11" strokeDasharray="20 25" />
      <g fill="none" strokeWidth="18" strokeLinecap="round" className={css.signal}>
        <path d="M-24-9Q0-31 24-9" /><path d="M-52-36Q0-80 52-36" /><path d="M-80-63Q0-132 80-63" />
      </g>
    </g>
  );
}

function Link() {
  return (
    <g transform="translate(180 115) scale(.94) rotate(-27)" stroke={ink} strokeWidth="26" strokeLinecap="round" fill="none">
      <g className={css.pair}>
        {[0, 180].map(a => (
          <g key={a}>
            <path transform={`rotate(${a})`} d="M-15 3Q-15 49-60 49H-107A49 49 0 0 1-107-49H-60Q-36-49-24-33" />
          </g>
        ))}
      </g>
      <path d="M-67 0H67" stroke={paper} strokeWidth="46" />
      <path d="M-67 0H67" />
    </g>
  );
}

function Satellite() {
  return (
    <g transform="translate(180 112) scale(.95) rotate(-19)">
      <path d="M-119 0H119M0-6V72" stroke={ink} strokeWidth="19" />
      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M59-43H157V43H59Z" />
          <path d="M59 0H157M91-43V43M124-43V43" stroke={paper} strokeWidth="6" />
        </g>
      ))}
      <path d="M-39-53H39V54H-39ZM-56 90A56 22 0 0 1 56 90Z" />
      <circle cy="-68" r="20" /><path d="M-18-66H18" stroke={paper} strokeWidth="6" />
      <path className={css.flash} d="M-116-85Q-92-86-89-112Q-86-86-62-85Q-86-82-89-56Q-92-82-116-85Z" />
    </g>
  );
}

function Feed() {
  return (
    <g transform="translate(180 90)">
      <path d="M0 0L-67 123H-37L0 47L37 123H67Z" />
      <path d="M-50 92H50M-77 122H77" stroke={ink} strokeWidth="13" />
      <circle r="26" />
      {[-1, 1].map(side => (
        <g className={css.signal} key={side} transform={`scale(${side} 1)`} fill="none" stroke={ink} strokeWidth="16">
          {repeat(3, i => <path key={i} transform={`scale(${1 + i * .57})`} strokeWidth={16 / (1 + i * .57)} d="M40-34Q68 0 40 34" />)}
        </g>
      ))}
    </g>
  );
}

function Pencil() {
  return (
    <g transform="translate(174 121) scale(.94) rotate(-29)">
      <path d="M-169 0L-98-37H127V37H-98ZM136-37H154Q170-37 170-19V19Q170 37 154 37H136Z" />
      <path fill={paper} d="M-137 0L-98-22L-82 0L-98 22ZM-76-14H105V-6H-76ZM-76 6H105V14H-76Z" />
      <path className={css.line} pathLength="1" d="M-167 16L19 119" fill="none" stroke={ink} strokeWidth="9" />
    </g>
  );
}

function Eraser() {
  return (
    <g transform="translate(180 103)">
      <path d="M-149 99H144" stroke={ink} strokeWidth="9" />
      <g transform="scale(.89) rotate(-31)" stroke={paper} strokeWidth="6" className={css.erase}>
        <path d="M-121-12L-84-36H122V26L86 51H-121Z" />
        <path d="M-121-12H86L122-36M86-12V51M-54 51V-12L-16-36M38 51V-12L76-36" fill="none" />
        <path d="M-33 32L-9 6M-6 32L18 6" strokeWidth="10" />
      </g>
      <path d="M32 69L51 62M77 78L99 80M118 44L138 38" stroke={ink} strokeWidth="13" />
    </g>
  );
}

function Pin() {
  return (
    <g transform="translate(179 114) scale(.92) rotate(36)">
      <path d="M-12 19H12L0 137Z" />
      <g data-part="pin">
        <path d="M-57-68H57L70 3Q101 8 101 39H-101Q-101 8-70 3Z" />
        <rect x="-78" y="-94" width="156" height="39" rx="18" stroke={paper} strokeWidth="7" />
        <path d="M-35-40L-39-3" stroke={paper} strokeWidth="14" />
      </g>
    </g>
  );
}

function Clip() {
  return (
    <g transform="translate(184 122) rotate(-10)">
      <path d="M-113-24H113L86 76H-86Z" />
      <path d="M-31 49V4L-54-54C-76-126 76-126 54-54L31 4V49"
        fill="none" stroke={paper} strokeWidth="24" />
      <path className={css.bounce} d="M-31 49V4L-54-54C-76-126 76-126 54-54L31 4V49"
        fill="none" stroke={ink} strokeWidth="12" />
      <path d="M-106-26H106" stroke={paper} strokeWidth="8" />
      <path d="M-105-36H105" stroke={ink} strokeWidth="10" />
    </g>
  );
}

function Tape() {
  return (
    <g transform="translate(119 115)">
      <path d="M-3 96C113 96 150-103 212-71L185 8C144-15 143 96 57 96Z" />
      <circle cx="37" r="94" />
      <g className={css.roll}>
        <circle r="96" stroke={paper} strokeWidth="7" />
        <circle r="44" fill={paper} />
        <circle r="70" stroke={paper} strokeWidth="25" strokeDasharray="12 28" fill="none" />
      </g>
    </g>
  );
}

function Notebook({ variant }: PrintProps) {
  return (
    <g transform="translate(182 115) rotate(7)">
      <rect x="-101" y="-91" width="206" height="182" rx="13" />
      <path d="M89-91V91" stroke={paper} strokeWidth="6" />
      <g data-part="library">
        {repeat(6, i => <g key={i}><rect x="-129" y={i * 28 - 76} width="56" height="13" rx="6" stroke={paper} strokeWidth="5" /></g>)}
      </g>
      <path d="M-46-60H62V-2H-46Z" fill={paper} />
      <path d={variant % 2 ? "M-31-42H45M-31-22H9" : "M-31-42H28M-31-22H45"} stroke={ink} strokeWidth="8" />
      <path d="M17 61H53" stroke={paper} strokeWidth="9" />
    </g>
  );
}

function Seal() {
  return (
    <g transform="translate(177 124)">
      <ellipse cy="67" rx="128" ry="27" fill="none" stroke={ink} strokeWidth="9" />
      <g transform="rotate(-12)" className={css.stamp}>
        <path d="M-105 6Q-35 6-27-31C-113-134 113-134 27-31Q35 6 105 6V49H-105Z" stroke={paper} strokeWidth="6" />
        <path d="M-37-58Q-50-86-9-86M-99 32H99" strokeWidth="8" stroke={paper} fill="none" />
      </g>
    </g>
  );
}

function Printer() {
  return (
    <g transform="translate(180 117)">
      <path d="M-90-103H90V-30H-90Z" />
      <rect x="-137" y="-56" width="274" height="112" rx="20" stroke={paper} strokeWidth="8" />
      <circle cx="97" cy="-24" r="10" fill={paper} />
      <g className={css.print}>
        <path d="M-77 10H77L105 96H-105Z" stroke={paper} strokeWidth="8" />
        <path d="M-61 37H61M-68 65H30" stroke={paper} strokeWidth="10" />
      </g>
    </g>
  );
}

function Roller() {
  return (
    <g transform="translate(142 102) rotate(-12)">
      <path className={css.line} pathLength="1" d="M57-29H161" stroke={ink} strokeWidth="61" />
      <path d="M-88-27H104Q113-27 113-11V12Q113 26 98 26H17Q0 26 0 37V77" stroke={ink} strokeWidth="14" fill="none" />
      <rect x="-102" y="-66" width="190" height="78" rx="19" stroke={paper} strokeWidth="7" />
      <path d="M-76-66V12M61-66V12" stroke={paper} strokeWidth="7" />
      <rect x="-22" y="39" width="44" height="74" rx="13" />
    </g>
  );
}

function Handheld() {
  return (
    <g transform="translate(180 115) scale(.93) rotate(-12)">
      <rect x="-82" y="-94" width="164" height="188" rx="18" />
      <rect x="-64" y="-75" width="128" height="90" rx="10" fill={paper} />
      <path d="M-45-58H45V-3H-45Z" />
      <path d="M-40 31V75M-62 53H-18" stroke={paper} strokeWidth="15" />
      <g data-part="press" fill={paper}>
        <circle cx="24" cy="63" r="12" /><circle cx="54" cy="44" r="12" />
      </g>
      <path d="M-101-39L-145-64M-102-11L-149 1M105-46L142-74M104-9L154-2" stroke={ink} strokeWidth="10" />
    </g>
  );
}

function Cartridge() {
  return (
    <g transform="translate(181 115) skewX(-10)">
      <path d="M-126-85H126V59H99V92H-99V59H-126Z" />
      <path d="M-123-64H123M-99 59H99" stroke={paper} strokeWidth="6" />
      <g data-part="stars" fill={paper}>
        <path d="M0-47L16-18L49-12L25 12L29 41L0 27L-29 41L-25 12L-49-12L-16-18Z" />
      </g>
      <path d="M-91 78H91" stroke={paper} strokeWidth="18" strokeDasharray="8 11" />
      {[-1, 1].map(side => <path key={side} transform={`scale(${side} 1)`} d="M80-41V31M99-41V31" stroke={paper} strokeWidth="7" />)}
    </g>
  );
}

function Puzzle() {
  return (
    <g transform="translate(171 118) scale(.91) rotate(-12)">
      <path d="M-137-68H-81C-119-129-18-129-55-68H-7V-22C62-57 62 57-7 22V79H-137Z" />
      <path className={css.join} d="M12-68H145V79H100C129 5 24 5 60 79H12V45C77 50 77-50 12-45Z" />
    </g>
  );
}

function Cards() {
  return (
    <g transform="translate(179 119) scale(.95)">
      <g data-part="frames">
        {[-32, -12, 12, 32].map((angle, i) => (
          <g key={angle} transform={`translate(${(i - 1.5) * 53} 0) rotate(${angle})`}>
            <rect x="-58" y="-83" width="116" height="166" rx="11" stroke={paper} strokeWidth="7" />
            <path fill={paper} d={i % 2
              ? "M0 45C-96-33-19-59 0-24C19-59 96-33 0 45Z"
              : "M0-51L36 0L0 51L-36 0Z"} />
          </g>
        ))}
      </g>
    </g>
  );
}

function Domino() {
  return (
    <g transform="translate(180 113) scale(.91) rotate(9)" data-part="frames">
      {[-1, 1].map(side => (
        <g key={side} transform={`translate(${side * 60}) rotate(${side * 14})`}>
          <rect x="-49" y="-94" width="98" height="188" rx="14" stroke={paper} strokeWidth="7" />
          <path d="M-48 0H48" stroke={paper} strokeWidth="8" />
          <g fill={paper}>
            {(side === 1 ? [[0,-47],[-20,26],[20,67],[-20,67],[20,26],[0,47]] : [[-20,-67],[20,-26],[0,-47],[-20,26],[20,67]])
              .map(([x, y]) => <circle key={x + ":" + y} cx={x} cy={y} r="10" />)}
          </g>
        </g>
      ))}
    </g>
  );
}

function Guitar() {
  return (
    <g transform="translate(180 113) scale(.93) rotate(-27)">
      <path d="M-91-66C-177-87-185 87-91 66C-32 41-46 64-12 52C20 41 20-41-12-52C-46-64-32-41-91-66ZM-11-16H120L167-26V26L120 16H-11Z" />
      <circle cx="-57" r="26" fill={paper} />
      <path d="M-109-28V28" stroke={paper} strokeWidth="12" />
      <path className={css.strum} d="M-111-5H126M-111 5H126" stroke={paper} strokeWidth="5" />
      <path d="M141-33V33M158-38V38" stroke={ink} strokeWidth="12" />
    </g>
  );
}

function Drum() {
  return (
    <g transform="translate(180 101) scale(.94) rotate(7)" stroke={paper} strokeWidth="7">
      <path d="M-112 0V86C-108 121 108 121 112 86V0Z" />
      <path d="M-108 9L-80 92L-37 34L0 102L37 34L80 92L108 9" fill="none" strokeWidth="10" />
      <ellipse rx="112" ry="32" />
      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`} className={css.bounce}>
          <path d="M13 2L126-74L140-57L18 12Z" />
          <circle cx="17" cy="3" r="13" />
        </g>
      ))}
    </g>
  );
}

function Trumpet() {
  return (
    <g transform="translate(180 118) scale(.93) rotate(-14)">
      <path d="M-159-50H-143V-41H47Q107-41 141-75V36Q107-3 47-3H-143V6H-159Z" />
      <rect x="-107" y="5" width="196" height="62" rx="31" stroke={ink} strokeWidth="17" fill="none" />
      <g data-part="library">
        {repeat(3, i => <g key={i} transform={`translate(${i * 44 - 54})`}>
          <path d="M-16-78H16V-68H6V-54H13V54H-13V-54H-6V-68H-16Z" stroke={paper} strokeWidth="4" />
        </g>)}
      </g>
    </g>
  );
}

function Mask() {
  return (
    <g transform="translate(180 113) scale(.96)">
      <g data-part="frames">
        {[-1, 1].map(side => (
          <g key={side} transform={`translate(${side * 65} 0) rotate(${side * 17})`}>
            <path d="M-86-79Q0-61 86-79C93 169-93 169-86-79Z" stroke={paper} strokeWidth="7" />
            <g fill={paper}>
              <path d="M-61-23Q-40-47-11-6Q-40 7-61-23ZM61-23Q40-47 11-6Q40 7 61-23Z" />
              <path transform={`translate(0 39) scale(1 ${side})`} d="M-42-14Q0 3 42-14Q0 50-42-14Z" />
            </g>
          </g>
        ))}
      </g>
    </g>
  );
}

export const labPrints = {
  labBot: Bot,
  labNeural: Neural,
  labVision: Vision,
  labStorage: Storage,
  labDatabase: Database,
  labServer: Server,
  labWifi: Wifi,
  labLink: Link,
  labSatellite: Satellite,
  labFeed: Feed,
  labPencil: Pencil,
  labEraser: Eraser,
  labPin: Pin,
  labClip: Clip,
  labTape: Tape,
  labNotebook: Notebook,
  labSeal: Seal,
  labPrinter: Printer,
  labRoller: Roller,
  labHandheld: Handheld,
  labCartridge: Cartridge,
  labPuzzle: Puzzle,
  labCards: Cards,
  labDomino: Domino,
  labGuitar: Guitar,
  labDrum: Drum,
  labTrumpet: Trumpet,
  labMask: Mask
};
