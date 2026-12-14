import css from "./desk-prints.module.css";

type DrawingProps = { variant: number };
const ink = "currentColor";
const paper = "var(--atlas-poster)";
const series = (size: number, paint: (i: number) => React.ReactElement) =>
  Array.from({ length: size }, (_, i) => paint(i));

function Terminal() {
  return (
    <g transform="translate(33 10)">
      <path d="M40 169L73 148H191L227 164V207H40Z" />
      <path d="M44 178H225M143 191H201" stroke={paper} strokeWidth="6" />
      <path d="M19 26L73 4H236L287 32V136L222 169H19Z" />
      <path d="M243 57L273 44M243 72L273 59M243 87L273 74M243 102L273 89"
        stroke={paper} strokeWidth="6" />
      <rect x="4" y="19" width="224" height="150" rx="23" stroke={paper} strokeWidth="6" />
      <rect x="20" y="35" width="192" height="116" rx="23" fill="none" stroke={paper} strokeWidth="7" />
      <path d="M53 56L99 94L53 131V109L72 94L53 79Z" fill={paper} />
      <path className={css.blink} d="M107 112H166V130H107Z" fill={paper} />
    </g>
  );
}

function Chip() {
  return (
    <g transform="translate(180 115) scale(1 .63) rotate(45)">
      {series(4, i => (
        <path key={i} transform={`rotate(${90 * i})`} d="M-72-123H77"
          stroke={ink} strokeWidth="60" strokeDasharray="13 13" />
      ))}
      <rect x="-100" y="-100" width="200" height="200" rx="13" />
      <rect x="-73" y="-73" width="146" height="146" rx="8" fill={paper} />
      <circle cx="-86" cy="-86" r="7" fill={paper} />
      <g className={css.clock}>
        <path d="M-60-60H-10V-18H-60ZM-60 0H-10V60H-60ZM8-60H60V16H8ZM8 33H60V60H8Z" />
      </g>
    </g>
  );
}

function Floppy() {
  return (
    <g transform="translate(180 116)" stroke={paper} strokeWidth="6" strokeLinejoin="round">
      <g data-part="frames">
        {[0, 1, 2].map(i => (
          <g key={i} transform={`translate(${(i - 1) * 62} 0) rotate(${(i - 1) * 8}) scale(${i ? 1 : .9})`}>
            <path d="M-90-91H64L90-65V91H-90Z" />
            <path fill={paper} d="M-54-75H46V-27H-54ZM-66 75V1H66V75Z" />
            <path d="M10-69H34V-33H10Z" stroke="none" />
            <path d="M-50 19H50M-50 37H50M-50 55H18" stroke={ink} strokeWidth="7" />
            <path d="M-82 75H-73M73 75H82" strokeWidth="9" />
          </g>
        ))}
      </g>
    </g>
  );
}

function Keyboard() {
  return (
    <g transform="translate(179 139) scale(.95) rotate(-9) skewX(-15)">
      <path d="M-37-52C-37-146-124-100-89-76C-55-55-52-170-165-116"
        stroke={ink} strokeWidth="10" fill="none" />
      <rect x="-150" y="-58" width="300" height="120" rx="13" />
      <g fill={paper}>
        {series(3, i => (
          <path key={i} d={`M-133 ${i * 25 - 34}h${i ? 270 : 240}`} stroke={paper}
            strokeWidth="17" strokeDasharray="19 8" />
        ))}
        <path d="M-133 34H-92V50H-133ZM-84 34H84V50H-84ZM92 34H133V50H92Z" />
      </g>
      <g className={css.key} transform="translate(112 -86) rotate(9)">
        <rect x="-31" y="-25" width="62" height="50" rx="7" stroke={paper} strokeWidth="4" />
        <path d="M-17 0H17M0-17V17" stroke={paper} strokeWidth="9" />
      </g>
    </g>
  );
}

function Network() {
  return (
    <g stroke={paper} strokeWidth="6">
      <path d="M43 141L115 40L187 120L280 56L310 162L137 185ZM115 40L137 185L187 120L310 162"
        fill="none" stroke={ink} strokeWidth="10" />
      <g data-part="echo">
        <circle cx="43" cy="141" r="30" />
        <circle cx="115" cy="40" r="34" />
        <circle cx="137" cy="185" r="26" />
        <circle cx="310" cy="162" r="35" />
        <circle cx="280" cy="56" r="41" />
        <circle cx="187" cy="120" r="46" />
      </g>
      <circle cx="187" cy="120" r="19" fill={paper} />
      <circle cx="280" cy="56" r="13" fill={paper} />
    </g>
  );
}

function Lock() {
  return (
    <g transform="translate(180 115) rotate(-13)">
      <path d="M-153 10H153M-126 32H126M-145 54H145" stroke={ink} strokeWidth="10" />
      <path className={css.shackle} d="M-53-2V-43a53 48 0 0 1 106 0V-2"
        fill="none" stroke={ink} strokeWidth="24" />
      <rect x="-87" y="-20" width="174" height="113" rx="20" stroke={paper} strokeWidth="7" />
      <circle cy="22" r="22" fill={paper} />
      <path d="M-9 25H9L16 67H-16Z" fill={paper} />
    </g>
  );
}

function Cursor() {
  return (
    <g transform="translate(146 46)">
      <g data-part="stars">
        <path d="M-27 13L-95-2L-87-28Z" />
        <path d="M-25 38L-110 75L-120 49Z" />
        <path d="M-26 66L-65 130L-86 110Z" />
        <path d="M37-10L106-33L109-7Z" />
      </g>
      <path d="M0 0H30V15H60V30H90V45H120V60H150V75H90V90H105V105H120V120H135V135H120V150H90V135H75V120H60V105H45V120H30V135H15V150H0Z" />
    </g>
  );
}

function Calculator({ variant }: DrawingProps) {
  return (
    <g transform="translate(147 115) rotate(10)">
      <g transform="translate(76 -60) rotate(-23)" stroke={ink} strokeWidth="8">
        <path d="M-60 0H82V140L66 128L50 140L34 128L18 140L2 128L-14 140H-60Z" />
        <path d="M8 26H55M8 48H55M8 70H42M8 103H55" stroke={paper} />
      </g>
      <rect x="-91" y="-97" width="182" height="194" rx="19" stroke={paper} strokeWidth="6" />
      <rect x="-70" y="-74" width="140" height="47" rx="4" fill={paper} />
      <g className={css.blink} stroke={ink} strokeWidth="7" fill="none">
        {series(2 + variant % 2, i => <path key={i} d={`M${39 - i * 30}-64h16v27h-16ZM${39 - i * 30}-51h16`} />)}
      </g>
      <g fill="none" stroke={paper}>
        {series(3, i => <path key={i} d={`M-69 ${i * 32}h105`} strokeWidth="21" strokeDasharray="24 13" />)}
        <path d="M43 0H71M57 22V72M35 47H79" strokeWidth="10" />
      </g>
    </g>
  );
}

function Calendar() {
  return (
    <g transform="translate(180 122) skewX(-10)">
      <rect x="-113" y="-82" width="226" height="173" rx="9" />
      <path d="M-104-32H104V36L48 81H-104Z" fill={paper} />
      <path d="M60 80L104 46V80Z" fill={paper} />
      <g data-part="library">
        {series(4, i => (
          <g key={i} transform={`translate(${i * 52 - 78} -98)`}>
            <rect x="-10" y="0" width="20" height="46" rx="10" stroke={paper} strokeWidth="5" />
          </g>
        ))}
      </g>
      <path d="M-64 2L-34-20H-14V66H-38V9L-53 22ZM0-19H66V-4L32 66H5L39 1H0Z" />
    </g>
  );
}

function Folder({ variant }: DrawingProps) {
  return (
    <g transform="translate(181 116)">
      <path d="M-150-70H-60L-40-48H104V90H-125Z" />
      <g data-part="frames">
        {series(3, i => (
          <g key={i} transform={`translate(0 ${i ? 0 : 12}) rotate(${i * 17 - 19 + variant % 4} 0 65)`}>
            <path d="M-73-80H73V59H-73Z" stroke={paper} strokeWidth="7" />
            <path d="M-55-59H53M-55-43H18" stroke={paper} strokeWidth="7" />
          </g>
        ))}
      </g>
      <path d="M-126 93L-95-24H154L122 93Z" stroke={paper} strokeWidth="6" />
      <path d="M-76-1H5L-1 21H-82Z" fill={paper} />
    </g>
  );
}

function Mail() {
  return (
    <g transform="translate(207 108) rotate(-13)">
      <g data-part="sprint">
        {series(4, i => <rect key={i} x={-164 - (i % 2) * 19} y={-49 + 28 * i} width="110" height="12" />)}
      </g>
      <g stroke={paper} strokeWidth="7" strokeLinejoin="round">
        <rect x="-107" y="-75" width="224" height="150" />
        <path d="M-107 75L5-14L117 75Z" />
        <path d="M-107-75L5 24L117-75Z" />
      </g>
      <path d="M-50 59H100" stroke={paper} strokeWidth="11" strokeDasharray="14 20" transform="skewX(-18)" />
    </g>
  );
}

function Magnifier({ variant }: DrawingProps) {
  return (
    <g transform="translate(147 101) scale(.94)">
      <g stroke={ink} strokeWidth="10" strokeDasharray="9 12">
        {series(7, i => <path key={i} d={`M-127 ${i * 21 - 57}h250`} />)}
      </g>
      <g className={css.lens}>
        <path d="M56 44L155 111" stroke={ink} strokeWidth="34" strokeLinecap="round" />
        <circle r="88" stroke={ink} strokeWidth="18" fill={paper} />
        <g transform={`rotate(${variant % 25 - 12})`}>
          {series(9, i => <circle key={i} r={19 - Math.abs(i - 4)} cx={i % 3 * 41 - 41} cy={Math.floor(i / 3) * 41 - 41} />)}
        </g>
      </g>
    </g>
  );
}

export const deskPrints = {
  terminal: Terminal,
  chip: Chip,
  floppy: Floppy,
  keyboard: Keyboard,
  network: Network,
  lock: Lock,
  cursor: Cursor,
  calculator: Calculator,
  calendar: Calendar,
  folder: Folder,
  mail: Mail,
  magnifier: Magnifier
};
