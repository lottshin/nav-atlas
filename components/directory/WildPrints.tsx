import css from "./wild-prints.module.css";

const ink = "currentColor";
const paper = "var(--atlas-poster)";
const sides = [-1, 1];

function Owl() {
  return (
    <>
      <path d="M53 202L307 185" stroke={ink} strokeWidth="12" />
      <path d="M85 14L143 40Q180 31 217 40L275 14L262 78C298 229 62 229 98 78Z" />
      <g className={css.blink} fill={paper}>
        {[141, 219].map(x => <g key={x}>
          <circle cx={x} cy="85" r="33" />
          <circle cx={x} cy="85" r="18" fill={ink} />
          <circle cx={x + 7} cy="78" r="6" />
        </g>)}
      </g>
      <path fill={paper} d="M170 114H190L180 133ZM144 134Q154 147 164 134Q154 164 144 134M196 134Q206 147 216 134Q206 164 196 134M170 151Q180 164 190 151Q180 181 170 151" />
      <path stroke={ink} strokeWidth="9" d="M135 180V212M151 180V212M209 180V208M225 180V208" />
    </>
  );
}

function Fox() {
  return (
    <>
      <path d="M104 159Q104 67 213 56C333 43 354 214 194 214Q113 215 62 175Z" />
      <path d="M55 23L107 57Q137 49 168 62L219 22L201 106Q192 148 130 167Q56 147 55 23" stroke={paper} strokeWidth="7" />
      <path d="M68 94Q108 101 126 140Q153 98 199 103L136 167H117Z" fill={paper} />
      <path d="M85 78Q97 89 111 84Q94 107 85 78M152 84Q169 91 180 77Q173 107 152 84" fill={paper} />
      <circle cx="127" cy="141" r="9" />
      <g className={css.sway}>
        <path d="M306 121C237 237 108 111 35 157Q128 224 223 207Q293 197 306 121" stroke={paper} strokeWidth="6" />
        <path d="M49 157Q96 153 135 168L112 170L128 187Q78 176 49 157" fill={paper} />
      </g>
    </>
  );
}

function Snail() {
  return (
    <g className={css.slide}>
      <path d="M28 196Q87 175 137 173Q258 174 255 116Q279 71 302 112C306 179 289 197 251 197Z" />
      <circle cx="141" cy="112" r="84" stroke={paper} strokeWidth="7" />
      <path d="M204 109A61 61 0 1 0 141 174A46 46 0 1 0 94 130A31 31 0 0 0 155 130A17 17 0 0 0 121 130"
        stroke={paper} strokeWidth="10" fill="none" />
      <path d="M280 119L245 47M278 123L310 63" stroke={ink} strokeWidth="10" />
      <circle cx="245" cy="47" r="15" /><circle cx="310" cy="63" r="15" />
      <circle cx="286" cy="123" r="6" fill={paper} />
    </g>
  );
}

function Bee() {
  return (
    <g transform="translate(180 115) rotate(-8)">
      <g className={css.flap}>
        <path d="M-17 4C-142-95-27-142-17 4Q6-122 55-80Q89-38-17 4" />
      </g>
      <path d="M68 18Q53-17 79-40M83 22Q96-14 132-16" stroke={ink} strokeWidth="8" fill="none" />
      <circle cx="79" cy="-40" r="10" /><circle cx="132" cy="-16" r="10" />
      <path d="M-154 38L-121 21C-85-43 45-31 54 35Q42 120-117 51Z" stroke={paper} strokeWidth="6" />
      <path d="M-72-11Q-105 28-68 72M-25-17Q-58 32-20 78M24-8Q-9 36 20 71" stroke={paper} strokeWidth="15" fill="none" />
      <circle cx="76" cy="36" r="47" stroke={paper} strokeWidth="6" />
      <circle cx="92" cy="29" r="9" fill={paper} />
    </g>
  );
}

function Koi() {
  return (
    <g className={css.bob}>
      <path d="M70 103Q61 67 35 31Q96 30 114 81Q135 25 211 44L229 74Q315 97 325 145Q239 201 173 170L126 208Q106 186 117 149L92 124Q72 166 28 175Z" />
      <path d="M226 73Q183 124 211 183M142 87Q122 118 149 142M174 84Q152 119 179 149M114 81Q179 57 225 74" stroke={paper} strokeWidth="9" fill="none" />
      <circle cx="268" cy="127" r="13" fill={paper} />
      <path d="M311 151Q276 145 260 159Q291 153 301 168" fill={paper} />
    </g>
  );
}

function Jelly() {
  return (
    <>
      <g className={css.ripple} stroke={ink} strokeWidth="14" fill="none">
        {[94, 134, 174, 214, 254].map((x, i) => (
          <path key={x} d={`M${x} 99c-38 43 39 44 0 ${i % 2 ? 86 : 111}`} />
        ))}
      </g>
      <path d="M64 118C67-22 293-22 296 118Q267 144 238 118Q209 144 180 118Q151 144 122 118Q93 144 64 118Z" stroke={paper} strokeWidth="7" />
      <path d="M101 89Q110 59 149 48" fill="none" stroke={paper} strokeWidth="11" />
      <circle cx="171" cy="44" r="6" fill={paper} />
    </>
  );
}

function Penguin() {
  return (
    <g className={css.waddle}>
      <path d="M118 93Q116 8 180 13Q244 12 242 93Q289 120 299 178Q271 176 248 149Q244 179 221 193L263 216H98L137 194Q114 178 111 151Q93 174 61 178Q73 123 118 93" />
      <path d="M180 67C148 6 112 78 150 100C67 222 293 222 210 100C248 78 212 6 180 67" fill={paper} />
      <circle cx="156" cy="76" r="8" /><circle cx="204" cy="76" r="8" />
      <path d="M162 94L180 86L198 94L180 111Z" />
    </g>
  );
}

function Cactus() {
  return (
    <>
      <circle cx="267" cy="51" r="35" />
      <path d="M155 198V54A26 26 0 0 1 207 54V198M177 146Q74 157 74 94V72A20 20 0 0 1 114 72V92Q114 114 177 105M191 170Q274 187 282 125A19 19 0 0 0 244 120Q244 136 191 132" />
      <path d="M180 48V180M94 68V98Q94 126 142 126M262 120Q262 155 221 151" stroke={paper} strokeWidth="7" fill="none" strokeDasharray="12 8" />
      <path d="M46 208Q149 172 314 208Z" />
      <g className={css.grow}><path d="M155 54Q120 58 111 29L131 34L130 13Q160 18 155 54" /></g>
    </>
  );
}

function Cone() {
  return (
    <g transform="translate(171 120) rotate(29)">
      <path d="M-11-60V-112H11V-60" />
      <g className={css.bloom}>
        {[2, 3, 4, 3, 2, 1].map((count, i) => (
          <g key={i}>{Array.from({ length: count }, (_, n) => (
            <path key={n} transform={`translate(${(2 * n - count + 1) * 24} ${i * 28 - 67})`}
              d="M-27-6Q-19-24 0-16Q19-24 27-6Q22 20 0 31Q-22 20-27-6Z" stroke={paper} strokeWidth="6" />
          ))}</g>
        ))}
      </g>
    </g>
  );
}

function Wheat() {
  return (
    <g className={css.sway}>
      {[-39, 0, 39].map((angle, i) => (
        <g key={angle} transform={`translate(${145 + 35 * i} 214) rotate(${angle})`}>
          <path d="M-5 0V-150H5V0" />
          <path d="M0-147Q-25-171 0-202Q25-171 0-147" />
          {sides.map(side => <g key={side} transform={`scale(${side} 1)`}>
            {[0, 1, 2].map(y => <path key={y} transform={`translate(0 ${y * 34})`} d="M4-123Q40-132 36-170Q4-160 4-123" />)}
          </g>)}
        </g>
      ))}
    </g>
  );
}

function Moon() {
  return (
    <g transform="translate(180 115) rotate(-22)">
      <circle r="61" />
      <g className={css.phase}>
        {sides.map(side => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M116-37A37 37 0 1 0 116 37Q72 0 116-37M160-27A27 27 0 1 0 160 27Q124 0 160-27" />
          </g>
        ))}
      </g>
      <g fill={paper}>
        <circle cx="-22" cy="15" r="16" /><circle cx="-20" cy="-19" r="9" /><circle cx="10" cy="34" r="8" />
      </g>
    </g>
  );
}

function Comet() {
  return (
    <g className={css.fly}>
      <path d="M64 85L216 19L170 74L328 21L208 122L294 105L128 202Z" />
      <circle cx="106" cy="148" r="69" stroke={paper} strokeWidth="8" />
      <path d="M62 151Q66 116 99 110" fill="none" stroke={paper} strokeWidth="10" />
      <circle cx="223" cy="185" r="11" /><circle cx="258" cy="161" r="7" />
    </g>
  );
}

function Eclipse({ variant }: { variant: number }) {
  const amount = variant % 2 ? 24 : 28;
  return (
    <g transform="translate(180 115)">
      <g className={css.spin}>
        {Array.from({ length: amount }, (_, i) => (
          <path key={i} transform={`rotate(${i * 360 / amount})`} d={`M-7-74L0-${i % 2 ? 90 : 105}L7-74Z`} />
        ))}
      </g>
      <circle r="75" /><circle cx="8" cy="-6" r="65" stroke={paper} strokeWidth="9" />
    </g>
  );
}

function Astronaut() {
  return (
    <g className={css.bob}>
      <path d="M91 81L66 84V147H91M267 81L294 84V147H267M54 217Q56 170 137 168H223Q304 170 306 217" />
      <ellipse cx="180" cy="107" rx="103" ry="97" stroke={paper} strokeWidth="7" />
      <rect x="97" y="49" width="166" height="113" rx="54" fill={paper} />
      <rect x="107" y="59" width="146" height="93" rx="44" />
      <path d="M125 104Q133 76 163 76" fill="none" stroke={paper} strokeWidth="9" />
      <g data-part="stars" fill={paper}><path d="M206 83Q207 110 232 111Q208 113 206 139Q203 114 180 111Q204 107 206 83" /></g>
      <path d="M147 176H213" stroke={paper} strokeWidth="7" />
    </g>
  );
}

function Galaxy() {
  return (
    <g transform="translate(180 115) rotate(-19) scale(1 .59)">
      <g className={css.turn}>
        {[0, 120, 240].map(a => (
          <path key={a} transform={`rotate(${a})`} d="M39 24C117-66-8-177-135-72C-3-235 192-32 39 24" />
        ))}
        <circle r="39" /><circle cx="97" cy="-99" r="13" /><circle cx="-131" cy="55" r="9" />
      </g>
    </g>
  );
}

function Volcano() {
  return (
    <>
      <path d="M29 211Q119 147 141 86H219Q254 161 332 211Z" />
      <path d="M154 85L150 123L130 164L172 135L192 172L201 125L232 144L202 86Z" fill={paper} />
      <g className={css.flare}>
        <path d="M146 75L83 37L136 52L119 18L178 75ZM180 64L177 12L206 21ZM199 75L242 21L237 47L280 39L217 75Z" />
        <circle cx="86" cy="94" r="11" /><circle cx="273" cy="81" r="8" />
      </g>
    </>
  );
}

function Desert() {
  return (
    <>
      <circle className={css.grow} cx="119" cy="81" r="63" />
      <g stroke={paper} strokeWidth="8">
        <path d="M24 194Q95 75 209 109L322 159V214H24Z" />
        <path d="M25 183C105 209 192 40 337 60Q284 100 332 210H25Z" />
        <path d="M32 214Q219 102 335 181V214Z" />
      </g>
      <path d="M167 203Q242 154 315 185Q235 174 167 203" fill={paper} />
    </>
  );
}

function Falls() {
  return (
    <>
      <path d="M39 166V22H289V166H228V44H114V166Z" />
      <path d="M95 45H266C228 65 283 113 279 170H72C119 125 86 74 95 45Z" fill={paper} />
      <g className={css.cascade} stroke={ink} fill="none" strokeWidth="13">
        <path d="M132 42C122 80 150 123 102 164M167 42Q159 130 156 170M204 42Q200 121 224 167M235 42Q225 96 259 146" />
      </g>
      <path d="M35 192A29 29 0 0 1 85 171A43 43 0 0 1 160 163Q187 139 209 165A35 35 0 0 1 276 174A28 28 0 0 1 329 192Z" stroke={paper} strokeWidth="7" />
      <path d="M70 208H286" stroke={ink} strokeWidth="9" />
    </>
  );
}

function Crystal() {
  return (
    <g className={css.bloom}>
      {[0, -36, 36].map(a => (
        <g key={a} transform={`translate(${180 + a} ${a ? 197 : 206}) rotate(${a}) scale(${a ? .76 : .94})`}>
          <path d="M-45 0V-148L0-199L45-148V0Z" stroke={paper} strokeWidth="7" />
          <path d="M-43-147L0-119L43-147M0-119V0M0-193V-117" stroke={paper} fill="none" strokeWidth="7" />
          <path d="M8-107L33-124V-85L8-68" fill={paper} />
        </g>
      ))}
    </g>
  );
}

function Tent() {
  return (
    <>
      <path d="M46 112L90 27L134 112H115L147 165H31L64 112M82 149H98V199H82" />
      <path d="M58 204L161 32H240L336 204Z" stroke={paper} strokeWidth="7" />
      <path d="M161 29L261 206M161 74L103 211H221Z" fill={paper} stroke={paper} strokeWidth="8" />
      <path d="M161 116L183 201H119Z" />
      <g className={css.sway}><path d="M156 38V10L212 20L164 35V38Z" /></g>
    </>
  );
}

function Fire() {
  return (
    <>
      <path d="M74 173L286 212M74 212L286 173" stroke={ink} strokeWidth="18" />
      <g className={css.flare}>
        <path d="M166 177Q81 163 116 69Q122 103 147 108Q125 66 188 16Q182 52 213 79Q229 96 221 121Q248 99 245 72Q282 163 195 177Q221 143 184 111Q180 145 157 147Z" />
        <path d="M87 127Q53 115 69 79Q92 98 87 127M273 86Q257 59 294 47Z" />
      </g>
    </>
  );
}

function Pack() {
  return (
    <g className={css.waddle}>
      <rect x="151" y="21" width="58" height="46" rx="15" stroke={ink} strokeWidth="15" fill="none" />
      <rect x="93" y="41" width="174" height="171" rx="29" />
      <path d="M85 116H53V193H85M275 116H307V193H275" />
      <path d="M92 95Q180 133 268 95M118 202V166Q118 145 139 145H221Q242 145 242 166V202" stroke={paper} strokeWidth="7" fill="none" />
      <path d="M130 90V127M230 90V127M146 164H214" stroke={paper} strokeWidth="13" />
    </g>
  );
}

function Bike() {
  return (
    <>
      {[94, 266].map(x => (
        <g key={x} transform={`translate(${x} 144)`}>
          <circle r="57" fill="none" stroke={ink} strokeWidth="17" />
          <g className={css.spin} stroke={ink} strokeWidth="5">
            <path d="M0-54V54M-54 0H54M-38-38L38 38M-38 38L38-38" />
          </g>
        </g>
      ))}
      <path d="M266 144L226 28H267M235 61H149L94 144H181L235 61M181 144L135 42M106 42H166" stroke={ink} strokeWidth="14" fill="none" />
      <circle cx="181" cy="144" r="16" />
    </>
  );
}

function Cable() {
  return (
    <>
      <path d="M31 73L326 15" stroke={ink} strokeWidth="9" />
      <g className={css.ride}>
        <path d="M142 48L212 34L217 52L191 57V80H171V61L146 66Z" />
        <path d="M66 148Q66 75 110 75H250Q294 75 294 148Q294 213 255 213H105Q66 213 66 148" />
        <path d="M89 151Q89 94 115 94H137V151ZM151 94H209V151H151ZM223 94H245Q271 94 271 151H223Z" fill={paper} />
        <path d="M111 180H249" stroke={paper} strokeWidth="7" />
      </g>
    </>
  );
}

function Camper() {
  return (
    <g className={css.slide}>
      <path d="M42 179V79Q42 55 65 55H235Q272 55 282 87L317 137V179Z" />
      <path d="M66 76H120V120H66ZM134 76H188V120H134ZM228 76H259L289 120H228Z" fill={paper} />
      <path d="M41 146H320M209 64V176" stroke={paper} strokeWidth="7" />
      {[100, 261].map(x => <g key={x}>
        <circle cx={x} cy="181" r="32" stroke={paper} strokeWidth="7" />
        <circle cx={x} cy="181" r="10" fill={paper} />
      </g>)}
      <rect x="84" y="24" width="122" height="24" rx="9" />
    </g>
  );
}

function Kite() {
  return (
    <g className={css.bob}>
      <path d="M185 150C155 127 133 206 91 164S18 164 43 197Q76 221 124 207" stroke={ink} fill="none" strokeWidth="8" />
      <path d="M78 142L99 181L128 139L94 147ZM40 135L45 172L83 138Z" />
      <path d="M179 169L141 46L283 22L318 125Z" />
      <path d="M179 169L283 22M141 46L318 125" stroke={paper} strokeWidth="9" />
    </g>
  );
}

function Ski() {
  return (
    <g className={css.sway}>
      {sides.map(side => (
        <g key={side} transform={`translate(180 115) scale(${side * .93} .93) rotate(31)`}>
          <path d="M-21 114V-78Q-21-104 0-118Q21-104 21-78V114Z" stroke={paper} strokeWidth="7" />
          <path d="M-18-66H18M-18-46H18M-18 88H18" stroke={paper} strokeWidth="8" />
          <path d="M112-81V41M94 22H130" stroke={ink} strokeWidth="8" />
          <path d="M112-87V-51" stroke={ink} strokeWidth="18" />
        </g>
      ))}
    </g>
  );
}

function Dive() {
  return (
    <>
      <path d="M271 52Q271 26 301 26Q326 26 326 53V140Q326 184 280 184H243" stroke={ink} strokeWidth="16" fill="none" />
      <path d="M235 163V203H215V163Z" />
      <path d="M35 92Q35 46 103 55Q154 66 205 55Q287 46 287 108T220 170Q182 170 160 136Q139 183 79 166Q35 161 35 92" />
      <path d="M54 95Q52 65 103 75L146 80Q134 159 83 144Q55 141 54 95M174 80L215 75Q269 62 266 108Q260 145 221 145Q183 146 174 80" fill={paper} />
      <path d="M84 122L106 90M211 122L233 90" stroke={ink} strokeWidth="8" />
      <g data-part="typing">
        <circle cx="56" cy="35" r="14" /><circle cx="99" cy="24" r="7" />
      </g>
    </>
  );
}

export const wildPrints = {
  wildOwl: Owl, wildFox: Fox, wildSnail: Snail, wildBee: Bee, wildKoi: Koi, wildJelly: Jelly,
  wildPenguin: Penguin, wildCactus: Cactus, wildCone: Cone, wildWheat: Wheat, wildMoon: Moon,
  wildComet: Comet, wildEclipse: Eclipse, wildAstronaut: Astronaut, wildGalaxy: Galaxy,
  wildVolcano: Volcano, wildDesert: Desert, wildFalls: Falls, wildCrystal: Crystal,
  wildTent: Tent, wildFire: Fire, wildPack: Pack, wildBike: Bike, wildCable: Cable,
  wildCamper: Camper, wildKite: Kite, wildSki: Ski, wildDive: Dive
};
