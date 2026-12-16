import { PilotFace, PilotPaw as Paw, PilotWing, pilotInk } from "@/components/directory/Pilot";
import type { GuideArt } from "@/lib/guide-art";

const ink = pilotInk.stroke;
const lime = "#bbf554";
const blue = "#4773ff";
const paper = "#fffef9";
const apricot = "#ffaf89";

function Cat({ x = 17, y = 0, tilt = 0 }: { x?: number; y?: number; tilt?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${tilt} 63 51)`}><PilotFace/></g>;
}

function Games() {
  return <>
    <path strokeWidth="4" d="M52 102C-19 112 5 38 25 52S-10 119 77 120Q109 121 119 104"/>
    <Cat tilt={8}/>
    <g transform="rotate(-7 81 82)">
      <path fill={lime} d="M48 60H111Q129 59 136 82L142 102C147 122 129 127 119 116L104 99H56L41 115C28 128 12 118 18 101L26 78Q32 60 48 60Z"/>
      <path fill={paper} d="M46 59H114A21 21 0 0 1 114 101L46 101A21 21 0 0 1 46 59Z"/>
      <path fill={ink} d="M42 69h8v7h7v8h-7v7h-8v-7h-7v-8h7Z"/>
      <circle cx="108" cy="84" r="5.6" fill={blue}/><circle cx="121" cy="76" r="5.6" fill={lime}/>
      <path d="M71 88h5m7 0h5" strokeWidth="4"/>
      <Paw x={57} y={61}/><Paw x={101} y={61}/>
    </g>
    <path d="M126 27l8-10m-4 19 14-4" stroke={paper} strokeWidth="3.5"/>
  </>;
}

function Cinema() {
  return <>
    <Cat x={39} y={4} tilt={5}/>
    <g transform="rotate(5 80 85)">
      <rect x="21" y="63" width="117" height="54" rx="4" fill={ink}/>
      <rect x="21" y="63" width="117" height="14" fill={paper}/>
      <path fill={lime} d="M21 77V63H36L24 77ZM47 77l12-14h14L61 77ZM85 77l12-14h14L99 77ZM123 77l12-14h3v14Z"/>
      <g transform="rotate(-57 24 65)">
        <rect x="21" y="49" width="61" height="16" rx="2" fill={paper}/>
        <path fill={ink} d="M22 64V50h12l12 14ZM49 50h14l12 14H61Z"/>
      </g>
      <path d="M32 90H126M32 104H126M62 90V112M98 90V112" stroke={paper} strokeWidth="1.6"/>
      <circle cx="28" cy="68" r="4.5" fill={apricot}/>
      <Paw x={66} y={64}/><Paw x={115} y={64}/>
    </g>
    <path d="M18 39l-9-5m17-5-4-13" stroke={lime} strokeWidth="3.4"/>
  </>;
}

function Vinyl() {
  return <>
    <Cat x={9} y={0} tilt={-3}/>
    <g transform="rotate(-9 80 85)">
      <ellipse cx="80" cy="89" rx="74" ry="31" fill={blue}/>
      <ellipse cx="80" cy="85" rx="74" ry="30" fill={ink}/>
      <path stroke={paper} strokeWidth="1.6" d="M22 92Q12 77 53 68M30 93Q20 79 57 71M101 104Q142 97 139 81M97 101Q132 95 131 83"/>
      <ellipse cx="80" cy="85" rx="26" ry="12" fill={lime}/>
      <ellipse cx="80" cy="85" rx="5" ry="2.4" fill={paper}/>
      <Paw x={49} y={65} angle={12}/><Paw x={98} y={68} angle={-10}/>
    </g>
    <g fill={lime} strokeWidth="2.2" transform="rotate(8 134 32)">
      <path d="M122 46V19l23-9v28l-4-1V20l-15 6v20Z"/>
      <ellipse cx="120" cy="46" rx="7" ry="5"/><ellipse cx="139" cy="38" rx="7" ry="5"/>
    </g>
  </>;
}

function Book() {
  return <>
    <Cat x={17} y={-1} tilt={12}/>
    <path fill={paper} d="M11 67L18 52Q61 50 80 68Q99 50 142 52L149 67 81 112Z"/>
    <path d="M16 60Q44 59 67 68M144 60Q116 59 93 68" strokeWidth="1.6"/>
    <path fill={lime} d="M7 64Q47 61 80 79Q113 61 153 64L145 108Q107 108 87 121H73Q53 108 15 108Z"/>
    <path d="M73 76V120H87V76Q80 73 73 76Z" fill={blue}/>
    <path d="M28 78l26 5M30 86l16 3M77 85h6m-6 24h6" strokeWidth="2"/>
    <path fill={apricot} d="M119 67l-1 25 8-7 6 5 1-25Z"/>
    <Paw x={51} y={66} angle={11}/><Paw x={109} y={66} angle={-11}/>
  </>;
}

function Camera() {
  return <>
    <path d="M131 72C138 45 157 61 151 87Q146 103 123 105" strokeWidth="4"/>
    <Cat x={12} tilt={-6}/>
    <g transform="rotate(-6 80 88)">
      <rect x="19" y="59" width="116" height="55" rx="9" fill={paper}/>
      <path fill={ink} d="M19 76H135V105H19Z"/>
      <rect x="108" y="63" width="19" height="9" rx="2" fill={lime}/>
      <path d="M29 83v14m6-14v14m6-14v14" stroke={paper} strokeWidth="1.6"/>
      <circle cx="79" cy="92" r="28" fill={paper}/>
      <circle cx="79" cy="92" r="22" fill={blue}/>
      <circle cx="79" cy="92" r="14" fill={ink}/>
      <path d="M65 91q1-12 14-13" stroke={paper} strokeWidth="4"/>
      <circle cx="87" cy="99" r="3" fill={paper} stroke="none"/>
      <Paw x={45} y={63}/><Paw x={96} y={61}/>
    </g>
    <path d="M132 15Q133 29 145 30Q133 31 132 45Q130 31 119 30Q130 29 132 15Z" fill={lime} strokeWidth="2"/>
  </>;
}

function Maps() {
  return <>
    <Cat x={24} tilt={-4}/>
    <path fill={paper} d="M22 59L56 69 98 57 136 65 155 116 103 106 52 122 5 109Z"/>
    <path fill={lime} d="M31 77L55 85 73 79 82 94 50 105 23 98Z" stroke="none"/>
    <path d="M127 110Q95 84 127 83L140 82" stroke={blue} strokeWidth="6" strokeLinecap="butt"/>
    <path d="M55 69L52 121M98 57L103 106" strokeWidth="1.8"/>
    <path d="M28 95C44 98 81 65 89 79S58 107 111 94" strokeDasharray="3 5"/>
    <path d="M107 90l9 8m-1-9-7 10"/>
    <path fill={apricot} d="M26 91C20 79 9 68 11 56C14 37 42 39 43 57C44 68 35 79 26 91Z"/>
    <circle fill={paper} cx="27" cy="58" r="6"/>
    <Paw x={62} y={68} angle={-9}/><Paw x={116} y={62} angle={10}/>
  </>;
}

function Nature() {
  return <>
    <path d="M79 61Q50 77 64 106L119 102Q132 74 111 58" fill={paper}/>
    <path d="M77 60Q96 70 115 60L112 74Q98 82 74 73Z" fill={blue}/>
    <Cat x={35} tilt={12}/>
    <g transform="rotate(-10 46 69)">
      <path fill={ink} d="M65 84L102 109Q107 116 98 120L57 91Z"/>
      <circle cx="45" cy="65" r="35" fill={blue}/>
      <circle cx="45" cy="65" r="29" fill={paper}/>
      <path fill={lime} d="M58 48C32 46 23 63 39 78Q60 81 58 48Z"/>
      <path d="M33 86l18-29m-9 14-3-9m5 4 7-1" strokeWidth="2"/>
      <path d="M17 39l-8-6m18-5-4-9" stroke={lime} strokeWidth="3"/>
    </g>
    <Paw x={85} y={96} angle={34}/><Paw x={118} y={99} angle={-9}/>
    <path fill={lime} d="M21 118q-1-15 15-15-2 15-15 15Zm2-1Q8 118 7 105Q21 102 23 117Z"/>
  </>;
}

function Pixel() {
  return <>
    <rect x="21" y="5" width="115" height="114" rx="11" fill={blue}/>
    <rect x="14" y="5" width="113" height="114" rx="11" fill={paper}/>
    <rect x="23" y="14" width="95" height="72" rx="9" fill="#b9d1fc"/>
    <path d="M21 111H115M94 99h19" strokeWidth="3"/>
    <rect x="25" y="95" width="9" height="8" rx="1.5" fill={lime}/>
    <g transform="translate(10 21) scale(.98)">
      <PilotFace/>
      <Paw x={42} y={67}/><Paw x={86} y={66} angle={-8}/>
    </g>
    <path d="M94 118Q112 131 137 111"/>
    <g transform="rotate(-29 139 104)">
      <rect x="128" y="89" width="21" height="32" rx="10" fill={lime}/>
      <path d="M138 99v-7M129 101h18" strokeWidth="2"/>
    </g>
  </>;
}

function Design() {
  return <>
    <path fill={paper} d="M55 60H106L119 101H38Z"/>
    <Cat x={17} tilt={-3}/>
    <path fill={lime} d="M6 108L43 58 73 108Z"/>
    <path fill={paper} d="M48 81L75 69 104 80V110L75 123 48 111Z"/>
    <path fill={blue} d="M75 93L104 80V110L75 123Z"/>
    <path d="M48 81L75 93"/>
    <circle cx="114" cy="89" r="26" fill={apricot}/>
    <path d="M98 85q2-9 11-11" stroke={paper} strokeWidth="4"/>
    <Paw x={45} y={65} angle={-18}/><Paw x={108} y={66} angle={-11}/>
    <path d="M136 49l-4 24 8-4 6 10 6-4-7-10 8-4Z" fill={paper}/>
  </>;
}

function Pen() {
  return <>
    <path fill={paper} d="M58 58C42 66 43 101 54 105H105Q119 87 104 58"/>
    <path d="M53 62Q77 68 106 60L108 72Q81 89 50 73Z" fill={blue}/>
    <Cat x={17} y={2} tilt={10}/>
    <path d="M15 112C36 121 80 99 87 109S59 124 85 122Q114 119 149 108" stroke={paper} strokeWidth="3.5"/>
    <g transform="rotate(-24 83 81)">
      <path fill={lime} d="M31 68H143V94H31L8 81Z"/>
      <path fill={paper} d="M31 68Q26 73 31 81Q26 88 31 94L8 81Z"/>
      <path fill={ink} d="M17 76L8 81 17 86Z"/>
      <path fill={apricot} d="M130 68H146Q156 68 156 81Q156 94 146 94H130Z"/>
      <path strokeWidth="2" d="M31 81H126M124 68V94M130 68V94"/>
      <Paw x={63} y={71} angle={9}/><Paw x={107} y={71} angle={13}/>
    </g>
  </>;
}

function Tools() {
  return <>
    <path fill={paper} d="M79 59Q64 70 73 102H126Q135 79 119 57"/>
    <path d="M77 59Q99 69 123 58L124 71Q105 81 75 71Z" fill={blue}/>
    <Cat x={38} tilt={10}/>
    <g transform="translate(48 80) rotate(10)">
      <path fill={blue} d="M-9-40H9L10-30 15-28 24-34 36-21 29-14 31-9 41-8V9L31 10 29 15 35 23 23 35 15 29 10 31 8 41H-9L-10 31-15 29-24 35-36 23-29 15-31 10-41 8V-9L-31-10-29-15-35-23-23-35-15-29-10-31Z"/>
      <circle r="22" fill={paper}/><circle r="11" fill={ink}/>
    </g>
    <path d="M127 77Q126 66 139 61L137 73 145 76 153 65Q160 84 142 88L114 119C107 127 96 116 103 108Z" fill={lime}/>
    <circle cx="110" cy="113" r="2" fill={ink}/>
    <Paw x={82} y={69} angle={-30}/><Paw x={124} y={93} angle={38}/>
    <path d="M23 34l-7-9m17 3-1-13" strokeWidth="3.5" stroke={lime}/>
  </>;
}

function Flight() {
  return <g transform="translate(3 8)">
    <PilotFace/>
    <PilotWing color={lime}/>
  </g>;
}

const scenes = {
  games: Games, cinema: Cinema, vinyl: Vinyl, book: Book, camera: Camera, maps: Maps,
  nature: Nature, pixel: Pixel, design: Design, pen: Pen, tools: Tools, flight: Flight
};

export function GuidePrintArt({ cover }: { cover: NonNullable<GuideArt["cover"]> }) {
  const Scene = scenes[cover];
  return <svg xmlns="http://www.w3.org/2000/svg" width="800" height="640" viewBox="0 0 160 128" {...pilotInk}>
    <Scene/>
  </svg>;
}
