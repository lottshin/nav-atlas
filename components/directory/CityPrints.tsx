import css from "./city-prints.module.css";
import type { cityLabels } from "@/lib/city-catalog";

const ink = "currentColor";
const paper = "var(--atlas-poster)";
const repeat = (count: number, draw: (i: number) => React.ReactElement) =>
  Array.from({ length: count }, (_, i) => draw(i));
const sides = [-1, 1];

function Noodles() {
  return (
    <>
      <path d="M42 108H295Q286 183 213 201V216H124V201Q52 180 42 108Z" />
      <path d="M37 126H307M43 142H293" stroke={paper} strokeWidth="6" />
      <g className={css.lift}>
        <path d="M115 53L325 12M129 63L332 34" stroke={ink} strokeWidth="8" />
        {repeat(4, i => <path key={i} d="M0 56C-24 73 18 82-3 116" transform={`translate(${136 + 16 * i} 0)`}
          stroke={ink} strokeWidth="9" fill="none" />)}
      </g>
      <path d="M49 102a35 35 0 0 1 70 0Z" />
      <circle cx="84" cy="93" r="15" fill={paper} />
      <path d="M209 101l14-36 9 36 15-29-2 29 34-16-23 16Z" />
    </>
  );
}

function Sushi() {
  return (
    <g transform="translate(180 116) rotate(-10)">
      <g data-part="library">
        {["translate(-49 -46)", "translate(41 45)"].map(transform => <g key={transform} transform={transform}>
          <rect x="-88" y="-11" width="176" height="64" rx="31" stroke={paper} strokeWidth="6" />
          <path d="M-114 17Q-110-40-59-40H59Q110-40 114 17Q0-9-114 17Z" stroke={paper} strokeWidth="6" />
          {repeat(5, i => <path key={i} d="M0-44L-23 9" transform={`translate(${i * 34 - 56} 0)`} stroke={paper} strokeWidth="7" />)}
        </g>)}
      </g>
    </g>
  );
}

function Bread() {
  return (
    <g transform="translate(179 118) rotate(-29) scale(.96)">
      <g data-part="library">
        {sides.map(side => <g key={side} transform={`translate(${side * 32} ${side * 37})`}>
          <rect x="-127" y="-33" width="254" height="66" rx="33" />
          {repeat(5, i => <path key={i} d="M0-36L-23 13Q-25 16-24 7L-18-36Z"
            fill={paper} transform={`translate(${-66 + 39 * i} 0)`} />)}
        </g>)}
      </g>
    </g>
  );
}

function Whisk() {
  return (
    <>
      <g transform="translate(198 110) rotate(51)">
        <g className={css.whisk}>
          <rect x="-15" y="-132" width="30" height="108" rx="13" />
          <circle cy="-116" r="6" fill={paper} />
          {[63, 26].map(r => <path key={r} d={`M0-39C${-r} 56 ${-r} 113 0 113C${r} 113 ${r} 56 0-39Z`}
            fill="none" stroke={ink} strokeWidth="10" />)}
        </g>
      </g>
      <path d="M49 141H291Q286 199 230 217H110Q54 199 49 141Z" stroke={paper} strokeWidth="6" />
      <g data-part="typing">
        <circle cx="80" cy="94" r="11" /><circle cx="114" cy="68" r="8" /><circle cx="100" cy="119" r="6" />
      </g>
    </>
  );
}

function Pan() {
  return (
    <g transform="translate(128 125) rotate(-24)">
      <path d="M82-13H125Q196-37 196 0Q196 37 125 13H82Z" />
      <circle cx="172" r="8" fill={paper} />
      <circle r="94" />
      <g className={css.fry}>
        <path d="M-36-54Q2-84 29-49C41-33 75-38 69-1S30 21 16 48C-1 78-67 65-58 29S-84-22-36-54Z" fill={paper} />
        <circle cx="2" cy="-7" r="28" />
      </g>
    </g>
  );
}

function Teapot() {
  return (
    <g transform="translate(180 133)">
      <path d="M68-29C170-99 179 44 77 51" stroke={ink} strokeWidth="18" fill="none" />
      <path d="M-72 35Q-117 20-140-41L-162-61H-120L-75-25Z" />
      <path d="M-58-48Q-160 46-53 80H55Q159 46 58-48Z" />
      <path d="M-62-55Q-55-87 0-87T62-55Z" />
      <circle cy="-99" r="18" />
      <g transform="translate(0 14)"><g data-part="petals">
        {repeat(8, i => <path key={i} d="M0-6Q-21-18 0-46Q21-18 0-6Z" transform={`rotate(${45 * i})`} fill={paper} />)}
      </g></g>
    </g>
  );
}

function Burger() {
  return (
    <g transform="translate(180 115)" data-part="library">
      <g>
        <path d="M-125-22Q-115-94 0-94T125-22Z" />
        {repeat(5, i => <ellipse key={i} rx="5" ry="10" fill={paper}
          transform={`translate(${(i - 2) * 34} ${i % 2 ? -67 : -48}) rotate(${i % 2 ? 30 : -35})`} />)}
      </g>
      <g><path d="M-132-7q22 16 44 0t44 0t44 0t44 0t44 0t44 0" fill="none" stroke={ink} strokeWidth="12" /></g>
      <g>
        <rect x="-127" y="18" width="254" height="35" rx="17" />
        <path d="M-92 15L-43 43L5 15Z" fill={paper} />
      </g>
      <g><path d="M-123 61H123Q119 98 80 98H-80Q-119 98-123 61Z" /></g>
    </g>
  );
}

function Cherry() {
  return (
    <g transform="translate(180 19)">
      <path d="M-71 135Q26 81 25 4Q41 53 63 135" stroke={ink} strokeWidth="9" fill="none" />
      <path d="M21 5Q-73-21-107 62Q-5 83 21 5Z" />
      <path d="M-105 62L12 9" stroke={paper} strokeWidth="5" />
      <g data-part="library">
        {sides.map(side => <g key={side} transform={`translate(${side * 65} ${side === 1 ? 149 : 129})`}>
          <circle r="56" />
          <path d="M-34 1Q-34-19-13-29" fill="none" stroke={paper} strokeWidth="9" strokeLinecap="round" />
        </g>)}
      </g>
    </g>
  );
}

function Cake() {
  return (
    <g transform="translate(180 124) rotate(-5) scale(.94)">
      <path d="M-125-18L37-77Q101-72 125-18ZM-125-10H125V15H-125ZM-125 24H125V44H-125ZM-125 53H125V77H-125Z" />
      <path d="M-98 1V31M-66 1V18M88 1V32" stroke={ink} strokeWidth="16" strokeLinecap="round" />
      <g data-part="pin">
        <circle cx="8" cy="-66" r="26" stroke={paper} strokeWidth="5" />
        <path d="M9-87Q10-105 36-109" stroke={ink} strokeWidth="7" fill="none" />
      </g>
      <path d="M-145 83H145L130 96H-130Z" />
    </g>
  );
}

function Cocktail() {
  return (
    <>
      <path d="M67 56H294L188 161V196L248 208V216H112V208L172 196V161Z" />
      <path d="M73 69H288" stroke={paper} strokeWidth="7" />
      <path d="M81 16L164 106" stroke={ink} strokeWidth="7" />
      <g data-part="pin">
        <ellipse cx="157" cy="97" rx="16" ry="20" fill={paper} transform="rotate(-38 157 97)" />
        <circle cx="153" cy="92" r="6" />
      </g>
      <path d="M202 50A50 50 0 1 1 261 108L313 50Z" />
    </>
  );
}

function Volley() {
  return (
    <g transform="translate(180 115) rotate(11)">
      <g className={css.spin}>
        <circle r="103" />
        {repeat(3, i => <path key={i} transform={`rotate(${120 * i})`} fill="none" stroke={paper} strokeWidth="7"
          d="M0 0Q-27-51 0-108M-39 36Q-68-39-42-97M-73 51Q-102-18-87-64" />)}
      </g>
    </g>
  );
}

function Basketball() {
  return (
    <>
      <path d="M112 143L139 211H227L254 143M143 142L185 211M223 142L181 211M171 142L133 196M195 142L233 196"
        stroke={ink} strokeWidth="7" strokeLinejoin="round" fill="none" />
      <g className={css.dunk}>
        <g transform="translate(183 79) rotate(-21)">
          <circle r="68" />
          <path d="M-71 0H71M0-71V71M-48-52Q-7 0-48 52M48-52Q7 0 48 52" stroke={paper} strokeWidth="6" fill="none" />
        </g>
      </g>
      <rect x="69" y="130" width="228" height="18" rx="9" stroke={paper} strokeWidth="5" />
    </>
  );
}

function Tennis() {
  return (
    <g transform="translate(210 100) rotate(-31) scale(.96)">
      <path d="M-70-48L-139-9V9L-70 48" fill="none" stroke={ink} strokeWidth="11" />
      <rect x="-193" y="-15" width="74" height="30" rx="5" />
      <ellipse rx="95" ry="73" stroke={ink} strokeWidth="14" fill={paper} />
      <g stroke={ink} strokeWidth="5">
        {repeat(9, i => {
          const d = i - 4, r = Math.sqrt(25 - d * d);
          return <path key={i} d={`M${19 * d} ${-14 * r}V${14 * r} M${-19 * r} ${14 * d}H${19 * r}`} />;
        })}
      </g>
      <g className={css.serve}>
        <circle cx="-105" cy="-102" r="34" />
        <path d="M-114-136Q-137-97-93-69M-73-112Q-108-103-90-132" stroke={paper} strokeWidth="5" fill="none" />
      </g>
    </g>
  );
}

function Swim() {
  return (
    <>
      <g data-part="library">
        <g><path d="M74 131L121 85L171 66L104 41L47 96L25 86L80 17Q90 7 111 12L195 38Q218 46 204 73L173 123Z" /></g>
        <g>
          <circle cx="244" cy="95" r="43" />
          <path d="M205 75L281 105" stroke={paper} strokeWidth="8" />
          <ellipse cx="262" cy="100" rx="16" ry="12" stroke={paper} strokeWidth="5" transform="rotate(21 262 100)" />
        </g>
      </g>
      <g fill="none">
        {repeat(3, i => <g data-part="wave" key={i} transform={`translate(0 ${131 + i * 30})`}>
          {[paper, ink].map((color, j) => <path key={color} d="M20 0q20-20 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0"
            stroke={color} strokeWidth={j ? 15 : 28} />)}
        </g>)}
      </g>
    </>
  );
}

function Skate() {
  return (
    <g transform="translate(180 115) rotate(-22) scale(.96)">
      <g className={css.board}>
        <path d="M-165-49L-100-19H100L165-49Q169-21 110 9H-110Q-169-21-165-49Z" />
        {sides.map(side => <g key={side} transform={`translate(${side * 92} 42)`}>
          <path d="M-29-34H29L11-8H-11Z" />
          <circle r="28" stroke={paper} strokeWidth="6" />
          <circle r="8" fill={paper} />
        </g>)}
      </g>
      <path d="M-124-90H-47M-85-66H28" stroke={ink} strokeWidth="8" />
    </g>
  );
}

function Running() {
  return (
    <g transform="translate(180 115) rotate(13)">
      <g data-part="pin">
        <path d="M-131-66Q-115-88-89-65Q-59-44-21-89L65-17Q139-20 146 31Q69 32-33 29L-138 24Z" />
        <path d="M-142 32Q15 46 155 37Q130 82-13 62L-137 57Z" />
        {repeat(3, i => <path key={i} d="M-100 12L-70-29M-11-83L-38-49" stroke={paper} strokeWidth="11" transform={`translate(${i * 25} ${i * 4})`} />)}
      </g>
    </g>
  );
}

function Weights() {
  return (
    <g transform="translate(180 115) rotate(-21)">
      <g className={css.lift}>
        <rect x="-154" y="-15" width="308" height="30" />
        {sides.map(side => <g key={side} transform={`scale(${side} 1)`} stroke={paper} strokeWidth="6">
          <rect x="59" y="-76" width="43" height="152" rx="11" />
          <rect x="102" y="-52" width="34" height="104" rx="9" />
        </g>)}
        {repeat(6, i => <path key={i} d="M8-15L-8 15" stroke={paper} strokeWidth="5" transform={`translate(${i * 15 - 38} 0)`} />)}
      </g>
    </g>
  );
}

function Badminton() {
  return (
    <g transform="translate(123 154) rotate(-26) scale(.91)">
      <g className={css.serve}>
        <path d="M-11-43A43 43 0 0 0-11 43ZM-4-43H16V43H-4Z" />
        {repeat(5, i => <g key={i} transform={`rotate(${(i - 2) * 11} -65 0)`}>
          <path d="M23-7L169-22Q212 0 169 22L23 7Z" stroke={paper} strokeWidth="4" />
        </g>)}
        <path d="M69-60V60M134-80V80" stroke={paper} strokeWidth="6" />
      </g>
    </g>
  );
}

function Soccer() {
  return (
    <g transform="translate(180 115) rotate(9)">
      <g className={css.spin}>
        <circle r="98" fill="none" stroke={ink} strokeWidth="11" />
        <path d="M0-42L40-13L25 34H-25L-40-13Z" />
        {repeat(5, i => <g key={i} transform={`rotate(${72 * i})`}>
          <path d="M-4-34H4V-81H-4ZM-34-95L-23-67H23L34-95Q0-105-34-95Z" />
          <path d="M-22-68L-58-42" stroke={ink} fill="none" strokeWidth="7" />
        </g>)}
      </g>
    </g>
  );
}

function Skyline({ variant }: { variant: number }) {
  return (
    <>
      <circle cx="232" cy="88" r="67" />
      <g data-part="library" stroke={paper} strokeWidth="6">
        {[79, 118, 176, 97, 132, 60].map((height, i) => {
          const top = 211 - height + ((variant >> (i * 3)) & 7);
          return <g key={i} transform={`translate(${23 + i * 51} ${top})`}>
            <rect width="57" height={211 - top} />
            {i === 2 && <path d="M11 0V-12H24V-19H34V-12H46V0" stroke="none" />}
            {repeat(Math.floor((height - 9) / 22), j => <path key={j} d={i % 2 ? "M13 0H42" : "M14 0H23M33 0H42"}
              transform={`translate(0 ${16 + j * 22})`} strokeWidth="9" />)}
          </g>;
        })}
      </g>
    </>
  );
}

function Bridge() {
  return (
    <>
      <path d="M85 192V27H107V192ZM253 192V27H275V192ZM17 150H343V165H17Z" />
      <path d="M15 137Q78 95 96 29Q180 215 264 29Q282 95 345 137" fill="none" stroke={ink} strokeWidth="8" strokeLinejoin="round" />
      {sides.map(side => <path key={side} transform={`translate(180 0) scale(${side} 1)`}
        d="M11 118V155M35 102V155M59 76V155M107 83V155M132 111V155" stroke={ink} strokeWidth="6" />)}
      <g data-part="wave" stroke={ink} strokeWidth="7">
        <path d="M46 208H132M153 208H201M220 208H309" />
        <path d="M134 182H225" />
      </g>
    </>
  );
}

function Museum() {
  return (
    <>
      <path fillRule="evenodd" d="M27 83L180 11L333 83ZM95 68H265L180 32ZM61 89H299V105H61ZM47 185H313V199H47ZM34 205H326V218H34Z" />
      <g data-part="library">
        {repeat(5, i => <g key={i} transform={`translate(${84 + 48 * i} 111)`}>
          <path d="M-18 0H18V10H12L15 68H-15L-12 10H-18Z" />
          <path d="M0 11V68" stroke={paper} strokeWidth="5" />
        </g>)}
      </g>
    </>
  );
}

function Wheel() {
  return (
    <g transform="translate(180 105)">
      <g className={css.turn}>
        <circle r="79" fill="none" stroke={ink} strokeWidth="7" />
        {repeat(10, i => <g key={i} transform={`rotate(${36 * i})`}>
          <path d="M0 0V-79" stroke={ink} strokeWidth="5" />
          <circle cy="-85" r="16" stroke={paper} strokeWidth="4" />
        </g>)}
      </g>
      <path d="M-73 113L0-17L73 113H50L0 26L-50 113Z" stroke={paper} strokeWidth="5" />
      <circle r="18" /><circle r="7" fill={paper} />
      <path d="M-97 109H97" stroke={ink} strokeWidth="11" />
    </g>
  );
}

function House() {
  return (
    <g data-part="library">
      {repeat(3, i => <g key={i} transform={`translate(${79 + i * 101} 209)`}>
        <path d={i === 1 ? "M-47 0V-142H-34V-161H-21V-179H-9V-193H9V-179H21V-161H34V-142H47V0Z" :
          "M-47 0V-121L0-162L47-121V0Z"} />
        <circle cy="-127" r="11" fill={paper} />
        {[0, 1, 2].map(j => <path key={j} transform={`translate(${j * 26 - 26} 0)`}
          d={j === 1 ? "M-9-95H9V-64H-9ZM-9 0V-40H9V0Z" : "M-9-95H9V-64H-9ZM-9-48H9V-17H-9Z"} fill={paper} />)}
      </g>)}
    </g>
  );
}

function Pagoda() {
  return (
    <g transform="translate(180 0)">
      <path d="M-5 40L0 9L5 40ZM-94 205H94V217H-94Z" />
      <circle cy="26" r="8" />
      <g data-part="library">
        {repeat(3, i => <g key={i} transform={`translate(0 ${37 + i * 55}) scale(${.65 + .17 * i} 1)`}>
          <path d="M-131 7Q-76 32 0 0Q76 32 131 7Q110 34 66 34V53H-66V34Q-110 34-131 7Z" />
          <path d="M-39 34V55M-13 34V55M13 34V55M39 34V55" stroke={paper} strokeWidth="8" />
        </g>)}
      </g>
    </g>
  );
}

function Clock() {
  return (
    <g transform="translate(180 123)">
      <path d="M-84-52L0-113L84-52ZM-72-46H72V71H-72ZM-84 78H84V95H-84Z" />
      <circle cy="12" r="49" fill={paper} />
      <path d="M-23-9L0 12" stroke={ink} strokeWidth="10" />
      <g transform="translate(0 12)"><path className={css.minute} d="M-4 0L-3-44H3L4 0Z" /><circle r="8" /></g>
      {sides.map(side => <path key={side} transform={`scale(${side} 1)`} stroke={ink} strokeWidth="8" fill="none"
        d="M100-72Q117-56 110-29M119-90Q147-63 138-24" />)}
    </g>
  );
}

function Shop() {
  return (
    <>
      <path fillRule="evenodd" d="M56 89H304V211H56ZM77 119V184H193V119ZM214 119V211H280V119Z" />
      <path d="M221 125H273V209H221ZM87 129H143L87 176ZM96 175L155 129H176L117 175Z" />
      <circle cx="230" cy="167" r="5" fill={paper} />
      <rect x="62" y="19" width="236" height="15" />
      <g data-part="library">
        {repeat(7, i => <g key={i} transform={`translate(${54 + i * 42} 85)`}>
          <path d={`M-21 0L${-17 + (3 - i) * 8}-46H${17 + (3 - i) * 8}L21 0a21 21 0 0 1-42 0Z`} stroke={paper} strokeWidth="5" />
        </g>)}
      </g>
    </>
  );
}

function Windmill() {
  return (
    <g transform="translate(180 107) scale(.92)">
      <path d="M-52-8L0-63L52-8L74 119H-74Z" />
      <path d="M-10 119V85A10 10 0 0 1 10 85V119Z" fill={paper} />
      <g transform="rotate(39)" stroke={paper} strokeWidth="5">
        <g className={css.rotor}>
          {repeat(4, i => <path key={i} d="M-7 0V-105H23V-37H9V0Z" transform={`rotate(${i * 90})`} />)}
          <circle r="15" />
        </g>
      </g>
      <path d="M-151 99L-95 80V99ZM-132 119L-89 105V119ZM151 99L95 80V99ZM132 119L89 105V119Z" />
    </g>
  );
}

export const cityPrints = {
  cityNoodles: Noodles, citySushi: Sushi, cityBread: Bread, cityWhisk: Whisk, cityPan: Pan,
  cityTeapot: Teapot, cityBurger: Burger, cityCherry: Cherry, cityCake: Cake, cityCocktail: Cocktail,
  cityVolley: Volley, cityBasketball: Basketball, cityTennis: Tennis, citySwim: Swim, citySkate: Skate,
  cityRunning: Running, cityWeights: Weights, cityBadminton: Badminton, citySoccer: Soccer,
  citySkyline: Skyline, cityBridge: Bridge, cityMuseum: Museum, cityWheel: Wheel, cityHouse: House,
  cityPagoda: Pagoda, cityClock: Clock, cityShop: Shop, cityWindmill: Windmill
} satisfies Record<keyof typeof cityLabels, (props: { variant: number }) => React.ReactElement>;
