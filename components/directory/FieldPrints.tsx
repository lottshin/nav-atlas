import css from "./field-prints.module.css";

const ink = "currentColor";
const paper = "var(--atlas-poster)";
type Print = { variant: number };

function Stars() {
  return (
    <g data-part="stars">
      <path d="M0-23Q2-3 20 0Q2 3 0 23Q-2 3-20 0Q-2-3 0-23" />
      <path d="M29 5Q31 17 42 18Q31 20 29 31Q27 20 16 18Q27 17 29 5" />
    </g>
  );
}

function Telescope() {
  return (
    <>
      <g transform="translate(89 47)"><Stars /></g>
      <path d="M273 113A40 40 0 1 1 235 173A46 46 0 0 0 273 113" />
      <path d="M108 218L166 102H183L241 218H220L182 138V218H166V138L128 218" />
      <g transform="translate(174 103) rotate(-20)">
        <g className={css.sight}>
          <path d="M-133-11H-98V11H-133Z M-142-17H-133V17H-142Z M-101-24H-61V24H-101Z M-56-33H-6V33H-56Z M0-42H108V42H0Z M114-49H132V49H114Z" />
          <path d="M12-28H95" stroke={paper} strokeWidth="6" />
        </g>
      </g>
      <circle cx="174" cy="112" r="16" stroke={paper} strokeWidth="5" />
    </>
  );
}

function Microscope() {
  return (
    <>
      <path d="M218 43A86 86 0 0 0 106 166L83 214H280L254 184H152A55 55 0 0 1 204 72Z" />
      <g transform="translate(198 64) rotate(31)">
        <g className={css.focus}>
          <path d="M-19-52H19V-41H-19Z M-11-41H11V-20H-11Z" />
          <path d="M-28-24H28V46H-28Z M-14 46H14V69H-14Z" stroke={paper} strokeWidth="5" />
          <path d="M-16 25H16" stroke={paper} strokeWidth="6" />
        </g>
      </g>
      <circle cx="115" cy="117" r="25" stroke={paper} strokeWidth="6" />
      <circle cx="115" cy="117" r="9" fill={paper} />
      <path d="M168 146H270V160H231V177H204V160H168Z" />
      <g transform="translate(254 105) scale(.68)"><Stars /></g>
    </>
  );
}

function Flask() {
  return (
    <>
      <path d="M140 17H220V33H207V78L281 185Q301 216 261 216H99Q59 216 79 185L153 78V33H140Z" />
      <path d="M166 33H194V82L223 124Q204 139 180 126T131 134L166 82Z" fill={paper} />
      <g data-part="typing" fill={paper}>
        <circle cx="136" cy="173" r="14" /><circle cx="164" cy="153" r="8" /><circle cx="208" cy="184" r="10" />
      </g>
      <g data-part="typing">
        <circle cx="247" cy="72" r="11" /><circle cx="271" cy="47" r="6" />
      </g>
      <g transform="translate(98 76) scale(.85)"><Stars /></g>
    </>
  );
}

function Dna() {
  const ribbon = "M-144-57C-72-57-72 57 0 57S72-57 144-57";
  return (
    <g transform="translate(180 115) rotate(-15)" fill="none" stroke={ink}>
      <g className={css.rungs} strokeWidth="8">
        {[-144, 0, 144].map((x, i) => (
          <path key={x} transform={`translate(${x} 0) scale(${i === 2 ? -1 : 1} 1)`}
            d={`M8-53V53 M28-47V47 M48-31V31 ${i === 1 ? "M-12-53V53 M-32-45V45 M-52-26V26" : ""}`} />
        ))}
      </g>
      <path d={ribbon} transform="scale(1 -1)" strokeWidth="21" />
      <path d={ribbon} stroke={paper} strokeWidth="33" />
      <path d={ribbon} strokeWidth="21" />
    </g>
  );
}

function Magnet() {
  return (
    <g transform="translate(149 126) rotate(-17) scale(.93)">
      <path d="M43-88H0A88 88 0 0 0 0 88H43V40H0A40 40 0 0 1 0-40H43ZM50-88H94V-40H50ZM50 40H94V88H50Z" />
      <g className={css.sparks}>
        <path d="M146-48L90-2H125L96 37L164-13H130Z" />
        <path d="M146-60L114-52L144-74Z M156 64L118 52L148 81Z" />
      </g>
    </g>
  );
}

function Compass({ variant }: Print) {
  return (
    <g transform="translate(180 115)">
      <circle r="105" />
      <circle r="88" stroke={paper} strokeDasharray="5.76 5.76" strokeWidth="11" />
      <circle r="74" fill={paper} />
      {[0, 90, 180, 270].map(a => (
        <path key={a} d="M-10-75L0-49L10-75" transform={`rotate(${a})`} />
      ))}
      <g transform={`rotate(${variant % 2 ? -33 : 37})`}>
        <g className={css.needle}>
          <path d="M0-93L27 0L0 93L-27 0Z" stroke={paper} strokeWidth="5" />
          <path d="M-17-4L0-64V-4Z M17 5L0 64V5Z" fill={paper} />
          <circle r="11" stroke={paper} strokeWidth="5" />
        </g>
      </g>
    </g>
  );
}

function Waves() {
  return (
    <g className={css.waves}>
      {[0, 18].map(y => (
        <path key={y} transform={`translate(0 ${y})`} fill="none" stroke={ink} strokeWidth="9"
          d="M36 190q18 15 36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0" />
      ))}
    </g>
  );
}

function Lighthouse() {
  return (
    <>
      <g className={css.beams}>
        <path d="M142 58L37 25V105L142 69Z M218 58L323 25V105L218 69Z" />
      </g>
      <path d="M143 43L180 13L217 43Z M151 49H163V77H197V49H209V77H227V89H133V77H151Z M151 94H209L220 171H140Z" />
      <path d="M147 121L210 96L213 119L143 147Z" fill={paper} />
      <circle cx="180" cy="62" r="9" />
      <Waves />
    </>
  );
}

function Balloon() {
  return (
    <>
      <path d="M25 161a18 18 0 0 1 22-17a24 24 0 0 1 47 5a12 12 0 0 1 16 12Z M270 70a13 13 0 0 1 14-12a20 20 0 0 1 39 0a12 12 0 0 1 13 12Z" />
      <g className={css.float}>
        <path d="M180 14C88 14 60 105 154 170H206C300 105 272 14 180 14 M155 177H205L200 211H160Z" />
        {[-1, 1].map(side => (
          <path key={side} transform={`translate(180 14) scale(${side} 1)`}
            d="M0 0Q-85 37-14 156H-6Q-35 42 0 0" fill={paper} />
        ))}
      </g>
    </>
  );
}

function Sail() {
  return (
    <>
      <circle cx="96" cy="69" r="37" />
      <g className={css.float}>
        <path d="M198 12Q189 72 211 146H80Q164 74 198 12Z M214 38Q264 75 282 146H222Q211 87 214 38Z M63 155H301L274 175H85Z" />
      </g>
      <Waves />
    </>
  );
}

function Train({ variant }: Print) {
  return (
    <g transform="translate(177 118) rotate(-7)">
      <g data-part="sprint">
        <rect x="-135" y="-86" width="119" height="8" />
        <rect x="-154" y="-68" width="179" height="7" />
        <rect x="-147" y="70" width="302" height="9" />
      </g>
      <path d="M-136-51H8C55-51 92-30 141 18Q179 55 112 55H-136Z" />
      <g fill={paper}>
        <path d="M52-34Q88-21 117 10H82Z M-137 27H139L102 36H-137Z" />
        {Array.from({ length: 4 + variant % 2 }, (_, i) => (
          <rect key={i} x={-121 + i * 36} y="-25" width="26" height="31" rx="6" />
        ))}
      </g>
    </g>
  );
}

function Cloud() {
  return (
    <>
      <path d="M85 145A44 44 0 0 1 89 57A70 70 0 0 1 217 66A42 42 0 0 1 288 91A27 27 0 0 1 288 145Z" />
      <path d="M88 111Q92 84 117 86Q128 53 162 57" fill="none" stroke={paper} strokeWidth="8" />
      <g data-part="download">
        {[100, 142, 184, 226, 268].map((x, i) => (
          <path key={x} transform={`translate(${x} 156)`} d={`M-6 0H9L${i % 2 ? "-14 46H-29" : "-5 28H-20"}Z`} />
        ))}
      </g>
    </>
  );
}

function Mushroom() {
  return (
    <>
      <path d="M64 210Q56 180 31 164Q64 164 77 196Q79 165 103 154Q89 190 95 210Z M253 210Q255 175 237 148Q265 162 270 193Q285 171 313 172Q286 186 281 210Z" />
      <path d="M157 107H203C203 169 254 210 180 210S157 169 157 107Z" />
      <g className={css.cap}>
        <path d="M61 112Q52 90 109 47Q180-13 251 47Q308 90 299 112Q180 145 61 112" stroke={paper} strokeWidth="6" />
        <g fill={paper}>
          <ellipse cx="114" cy="83" rx="21" ry="12" transform="rotate(-38 114 83)" />
          <ellipse cx="179" cy="47" rx="24" ry="13" />
          <circle cx="190" cy="93" r="15" />
          <ellipse cx="244" cy="81" rx="17" ry="10" transform="rotate(36 244 81)" />
        </g>
      </g>
    </>
  );
}

function Butterfly() {
  return (
    <g transform="translate(180 115)">
      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g className={css.wing}>
            <path d="M9-4C51-69 165-146 149-65Q144-16 84 3C155 39 79 166 9 46Z" />
            <path d="M25-4Q87-75 123-73Q93-25 25-4 M32 12Q87-3 89 34Q65 16 32 12" fill={paper} />
            <circle cx="58" cy="52" r="17" fill={paper} /><circle cx="58" cy="52" r="9" />
            <circle cx="111" cy="-32" r="7" fill={paper} />
          </g>
          <path d="M0-16Q6-55 32-68" stroke={ink} strokeWidth="5" fill="none" />
          <circle cx="32" cy="-68" r="6" />
        </g>
      ))}
      <ellipse rx="8" ry="47" cy="13" />
    </g>
  );
}

function Whale() {
  return (
    <>
      <g className={css.float}>
        <path d="M35 151C35 59 127 63 199 115Q268 164 294 94L305 96C309 201 169 241 72 189Q35 172 35 151" />
        <path d="M300 111Q254 99 239 53Q278 51 298 78Q294 46 327 28Q342 69 300 111" />
        <circle cx="101" cy="131" r="9" fill={paper} />
        <path d="M34 149Q66 173 98 157 M147 153Q155 185 192 177" stroke={paper} strokeWidth="7" fill="none" />
      </g>
      <g data-part="typing">
        <circle cx="153" cy="41" r="7" /><circle cx="89" cy="38" r="8" />
      </g>
      <g className={css.sparks}>
        <path d="M119 70Q109 10 134 22Q145 30 119 70M107 71Q72 67 90 54Q100 49 107 71M132 71Q140 45 154 57Q160 68 132 71" />
      </g>
    </>
  );
}

function Coffee() {
  return (
    <>
      <g className={css.steam}>
        {[117, 165, 213].map(x => (
          <path key={x} transform={`translate(${x} 16)`} d="M6 0C-9 29 36 30-6 61C11 34-38 29 6 0" />
        ))}
      </g>
      <path d="M238 91H267A41 41 0 0 1 267 173H211V155H267A23 23 0 0 0 267 109H238Z" />
      <path d="M67 87H263Q263 157 211 185H119Q67 157 67 87 M36 193H324L286 212H74Z" />
      <path d="M92 106Q98 146 135 162" stroke={paper} strokeWidth="8" fill="none" />
    </>
  );
}

export const fieldPrints = {
  telescope: Telescope, microscope: Microscope, flask: Flask, dna: Dna, magnet: Magnet,
  compass: Compass, lighthouse: Lighthouse, balloon: Balloon, sail: Sail, train: Train,
  cloud: Cloud, mushroom: Mushroom, butterfly: Butterfly, whale: Whale, coffee: Coffee
};
