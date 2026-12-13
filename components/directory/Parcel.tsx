import styles from "./Delivery.module.css";

// The lid and base move independently when the parcel opens.
export function Parcel() {
  return (
    <svg viewBox="0 0 340 315" fill="none" stroke="#101522" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <g className={styles.base}>
        <path d="M54 121 221 148 289 110V245L221 287 54 256Z" fill="#bdff51"/>
        <path d="M221 148 289 110V245L221 287Z" fill="#89cb2e"/>
        <path d="M113 141 151 148V274L113 267Z" fill="#436cff"/>
        <path d="M244 141 262 131V261L244 273Z" fill="#2545c4"/>
        <path d="M55 132 221 161 288 123V147L221 185 55 155Z" stroke="none" fill="#14251b" opacity=".16"/>
        <g transform="translate(165 200) skewY(10)" strokeWidth="2">
          <rect width="43" height="51" rx="3" fill="#fffef4"/>
          <path d="M8 26Q4 17 10 12L11 5 18 9H25L32 5 33 13Q39 19 34 26Q27 34 16 31Q10 30 8 26" />
          <path d="M16 19v1M27 19v1" strokeWidth="4"/>
          <path d="M20 25h3M6 38v7m4-7v7m3-7v7m6-7v7m4-7v7m4-7v7m6-7v7m3-7v7" />
        </g>
        <path d="M70 230v16m-6-9 6-7 6 9m13-4v14m-6-9 6-5 6 8" strokeWidth="2.6"/>
      </g>
      <g className={styles.lid}>
        <path d="M43 94 116 58 299 83 223 125Z" fill="#ddff92"/>
        <path d="M43 94 223 125 222 166 43 133Z" fill="#c4ff5b"/>
        <path d="M223 125 299 83 299 124 222 166Z" fill="#9ade35"/>
        <path d="M43 95 223 126 299 84" stroke="#fffcd3" strokeWidth="2" transform="translate(0 3)"/>
        <path d="M68 82 93 70 269 99 244 113Z" fill="#5275ff"/>
        <path d="M244 113 269 99V141L244 154Z" fill="#2443c3"/>
        <path d="M108 105 183 67 224 73 152 113Z" fill="#6f8eff"/>
        <path d="M108 105 152 113V153L108 145Z" fill="#436cff"/>
        <path d="M171 92Q107 96 98 67C89 37 113 20 131 34Q157 50 171 92Z" fill="#4b70ff"/>
        <path d="M163 87Q119 51 105 62Q104 82 163 87Z" fill="#2338a4"/>
        <path d="M172 88Q215 -5 242 41Q272 88 172 88Z" fill="#5775ff"/>
        <path d="M184 82Q216 54 243 54Q242 79 184 82Z" fill="#1b33a2"/>
        <path d="M170 87Q147 95 131 124L119 108 101 110Q119 85 170 82ZM171 88Q204 88 217 128L198 119 185 137Q189 107 166 91Z" fill="#4267f5"/>
        <path d="M156 79Q158 69 179 72Q193 76 185 95Q181 102 161 96Q152 95 156 79Z" fill="#7391ff"/>
        <path d="M111 42Q122 32 136 49M202 49Q221 27 233 41M162 80Q164 75 175 78" stroke="#acbaff" strokeWidth="3"/>
      </g>
    </svg>
  );
}
