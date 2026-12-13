import { memo } from "react";

type ArtProps = { title: string; url: string; category: string };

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
      <g fill={paper}>
        {series(5, i => (
          <circle key={i} cx="127" cy="50" r="26" transform={`rotate(${i * 72 + 13} 127 112)`} />
        ))}
        <circle cx="127" cy="112" r="15" />
      </g>
      <circle cx="127" cy="112" r="7" />
      <g fill="none" stroke={ink}>
        <path d={strip} strokeWidth="28" />
        <path d={strip} stroke={paper} strokeWidth="22" strokeDasharray="5 6" />
        <path d={strip} strokeWidth="13" />
      </g>
    </>
  );
}

function Motion() {
  return (
    <g fill="none" stroke={ink} strokeWidth="5">
      {series(12, i => (
        <ellipse key={i} cx={64 + 21 * i} cy="115" rx="40" ry="100"
          transform={`rotate(${(i - 5.5) * 6} ${64 + 21 * i} 115)`} />
      ))}
    </g>
  );
}

function Blossom() {
  return (
    <g transform="translate(180 115) scale(1.17 1)">
      {series(16, i => (
        <path key={i} d="M0 0Q-32-109 0-109T0 0" transform={`rotate(${i * 22.5})`} />
      ))}
      <circle r="34" fill={paper} />
      <circle r="22" />
    </g>
  );
}

function Book() {
  return (
    <g transform="translate(180 213)" stroke={paper} strokeWidth="3">
      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          {series(7, i => (
            <path key={i} d="M0 0 Q65-26 157-14 L157-114 Q51-123 0-69Z"
              transform={`rotate(${-8.1 * i})`} />
          ))}
        </g>
      ))}
    </g>
  );
}

function Globe() {
  return (
    <g transform="translate(180 115) rotate(-17)">
      <circle r="104" />
      <g fill="none" stroke={paper} strokeWidth="3.5">
        {series(3, i => <ellipse key={i} ry="102" rx={28 + i * 30} />)}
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
      <circle cx="255" cy="56" r="48" />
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
      {series(8, i => (
        <path key={i} d="M-15-37L101-37A108 108 0 0 0 45-98Z" stroke={paper} strokeWidth="4"
          transform={`rotate(${45 * i})`} />
      ))}
    </g>
  );
}

function Echo() {
  return (
    <g fill="none" stroke={ink} strokeWidth="12" transform="translate(180 115) skewX(-18)">
      {series(3, i => <circle key={i} cx={(i - 1) * 67} r="88" />)}
    </g>
  );
}

function Sprint() {
  return (
    <g transform="translate(180 115) rotate(-44)">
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
    <path fill="none" stroke={ink} strokeWidth="34" d="M114 46L35 115L114 184 M246 46L325 115L246 184 M216 10L144 220" />
  );
}

function Frames() {
  return (
    <g transform="translate(114 130) rotate(-12)" stroke={paper} strokeWidth="4">
      {series(5, i => (
        <g key={i} transform={`translate(${i * 33} 0)`}>
          <rect x="-88" y="-77" width="176" height="154" rx="15" />
          <path fill={paper} d="M-19-34L35 0L-19 34Z" />
        </g>
      ))}
    </g>
  );
}

function Stack() {
  return (
    <g transform="translate(180 178)" stroke={paper} strokeWidth="4">
      {series(5, i => <path key={i} transform={`translate(0 ${i * -31})`} d="M-147 0L0-51L147 0L0 51Z" />)}
    </g>
  );
}

function Dialogue() {
  return (
    <g stroke={paper} strokeWidth="5" strokeLinejoin="round">
      <path d="M69 144L23 175L33 112A91 73 0 1 1 69 144" />
      <path d="M268 186L332 214L313 152A100 79 0 1 0 268 186" />
      <g fill={paper}>{series(3, i => <circle key={i} cx={184 + 36 * i} cy="120" r="10" />)}</g>
    </g>
  );
}

function Swatches() {
  return (
    <g transform="translate(182 183)" stroke={paper} strokeWidth="4">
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
      <circle cx="-136" cy="46" r="14" fill={ink} />
    </g>
  );
}

function Library() {
  return (
    <g transform="translate(47 212)">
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
    <g transform="translate(180 115) scale(1.34 1)" stroke={ink} strokeWidth="6">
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
    <>
      {[145, 252, 68].map((x, i) => (
        <path key={i} transform={`translate(${x} ${[115, 75, 171][i]}) rotate(10) scale(${[1, .65, .42][i]})`}
          d="M0-110Q12-10 110 0Q10 12 0 110Q-12 10-110 0Q-10-12 0-110Z" stroke={paper} strokeWidth="6" />
      ))}
    </>
  );
}

function Mockup() {
  return (
    <g transform="translate(180 114) rotate(-8)">
      <rect x="-127" y="-90" width="254" height="180" rx="14" />
      <g stroke={paper} strokeWidth="5" fill="none">
        <path d="M-109-41H109V72H-109Z M-109-41L109 72M109-41L-109 72" />
        {series(3, i => <circle key={i} cx={i * 21 - 104} cy="-65" r="4" />)}
      </g>
    </g>
  );
}

function Wave() {
  return (
    <g fill="none" stroke={ink}>
      {series(12, i => (
        <path key={i} d="M27 78C122 185 238-101 333 33" strokeWidth={i + 2}
          transform={`translate(0 ${i * 11})`} />
      ))}
    </g>
  );
}

function Company() {
  return (
    <g stroke={paper} strokeWidth="5">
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
      <g stroke={paper} strokeWidth="6">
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
      <path d="M0 0V154" stroke={paper} strokeWidth="5" />
    </g>
  );
}

function Hourglass() {
  return (
    <g transform="translate(180 115) rotate(11)">
      <path d="M-94-92H94C94-8-77 25-77 91H77C77 26-94-7-94-92Z" />
      <path d="M-50 74L0 37L50 74Z" fill={paper} />
    </g>
  );
}

function Download() {
  return (
    <g transform="translate(180 6) scale(1 .97)">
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
        <g key={angle} transform={`rotate(${angle})`}>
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
    <g stroke={paper} strokeWidth="5">
      <path d="M180 2L308 56V174L180 228L52 174V56Z M180 228V110L308 56 M180 110L52 56" />
      {series(4, i => <path key={i} transform={`translate(0 ${23 * i})`} d="M52 78L180 132" />)}
    </g>
  );
}

function Citrus() {
  return (
    <g transform="translate(145 124) rotate(15)">
      <circle r="99" />
      <circle r="88" fill={paper} />
      {series(8, i => <path key={i} transform={`rotate(${45 * i})`} d="M0-14L-27-75Q0-88 27-75Z" />)}
      <path d="M39-101Q51-182 134-139Q95-70 39-101Z" transform="rotate(19)" />
    </g>
  );
}

function Palette() {
  return (
    <g transform="translate(180 115) rotate(-20) scale(.92)">
      {series(5, i => <ellipse key={i} cx={(i - 2) * 45} rx="59" ry="91" stroke={paper} strokeWidth="4" />)}
    </g>
  );
}

function Locator() {
  return (
    <>
      <ellipse cx="180" cy="192" rx="104" ry="24" fill="none" stroke={ink} strokeWidth="8" />
      <path d="M180 203Q104 137 104 85A76 76 0 1 1 256 85Q256 137 180 203Z" stroke={paper} strokeWidth="5" />
      <circle cx="180" cy="84" r="31" fill={paper} />
    </>
  );
}

const motives: [RegExp, () => React.ReactElement][] = [
  [/letterboxd/i, Film],
  [/runway/i, Motion],
  [/zhongguose|中国色/i, Blossom],
  [/notion/i, Book],
  [/yandex/i, Globe],
  [/vercel/i, Peaks],
  [/pexels/i, Aperture],
  [/linear/i, Sprint],
  [/similarsites/i, Echo],
  [/douban|豆瓣/i, Frames],
  [/mozilla|mdn/i, Code],
  [/color ?hunt/i, Swatches],
  [/chatgpt|openai/i, Dialogue],
  [/stack ?overflow/i, Stack],
  [/dribbble/i, Orbit],
  [/behance/i, Block],
  [/meow ?vps/i, Locator],
  [/anna.?s[ -]archive/i, Library],
  [/sci-hub/i, Atom],
  [/free ?illustrations/i, Spark],
  [/mockup/i, Mockup],
  [/grabient/i, Wave],
  [/humaaans/i, Company],
  [/storyset/i, Leaf],
  [/undraw/i, Nib],
  [/tokawa-sakiko|age verification/i, Hourglass],
  [/kukutool/i, Download],
  [/themoviedb|TMDb/i, Clapper],
  [/foodiesfeed/i, Citrus],
  [/colorhub/i, Palette],
];

const themes: [RegExp, () => React.ReactElement][] = [
  [/搜索|search/i, Globe],
  [/AI/i, Motion],
  [/设计|design/i, Blossom],
  [/影视|video/i, Film],
  [/开发|developer/i, Code],
  [/效率|productivity/i, Stack],
];

export const AtlasArt = memo(function AtlasArt({ title, url, category }: ArtProps) {
  const Illustration = motives.find(([key]) => key.test(`${url} ${title}`))?.[1]
    ?? themes.find(([key]) => key.test(category))?.[1]
    ?? Orbit;

  return (
    <svg viewBox="0 0 360 230" width="100%" height="100%" aria-hidden="true"
      fill="currentColor" style={{ display: 'block' }}>
      <Illustration />
    </svg>
  );
});
