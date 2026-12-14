import "server-only";
import { createHash } from "node:crypto";
import qr from "qrcode-generator";
import sharp from "sharp";
import { publicTitle } from "./site-brand";

type Print = { title: string; intro: string; names: string[]; url: string; en: boolean; portrait: boolean };
const ink = "#111622";
const lime = "#bbf554";
const blue = "#304fd1";
const cache = new Map<string, Promise<Buffer>>();

const escapeText = (text: string) => text.replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const weight = (letter: string) => /[MW@]/.test(letter) ? 1 : /[A-Z0-9]/.test(letter) ? .76 :
  /[iIl.,' !:]/.test(letter) ? .37 : /[\x20-\x7e]/.test(letter) ? .62 : 1.03;

function wrap(value: string, limit: number, max: number) {
  const rows: string[] = [];
  let line = "", length = 0;
  const tokens = value.trim().replace(/\s+/g," ").match(/[a-zA-Z0-9'-]+|./gu) ?? [];
  for (const token of tokens) {
    const width = [...token].reduce((n,c) => n + weight(c), 0);
    if (line && length + width > limit && width <= limit && !/^[，。？！：、,.!?]$/.test(token)) {
      rows.push(line.trim());
      line = ""; length = 0;
    }
    for (const c of token) {
      if (length + weight(c) > limit + .96) {
        rows.push(line.trim());
        line = ""; length = 0;
      }
      if (!line && c === " ") continue;
      line += c;
      length += weight(c);
    }
  }
  if (line) rows.push(line.trim());
  if (rows.length > max) rows[max-1] = [...rows[max-1]].slice(0,-1).join("") + "…";
  return rows.slice(0,max);
}

function stamp(url: string) {
  const code = qr(0, "M");
  code.addData(url);
  code.make();
  const n = code.getModuleCount();
  const scale = Math.floor(204 / (n + 8));
  const start = Math.floor((204 - n * scale) / 2);
  let path = "";
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    if (code.isDark(y,x)) path += "M" + x + " " + y + "h1v1h-1Z";
  }
  return '<rect width="204" height="204" fill="white" rx="8"/><path transform="translate(' + start + ' ' + start + ') scale(' + scale + ')" d="' + path + '"/>';
}

function artwork(input: Print) {
  const { en, portrait, title, intro, url, names } = input;
  const w = portrait ? 1080 : 1200, h = portrait ? 1440 : 630;
  const text = (x: number, y: number, value: string, size: number, bold = false, color = ink) =>
    '<text x="' + x + '" y="' + y + '" fill="' + color + '" font-size="' + size + '" font-weight="' +
      (bold ? 700 : 400) + '">' + escapeText(value) + '</text>';
  const lines = (x: number, y: number, value: string, size: number, width: number, max: number, bold = false, color = ink) =>
    wrap(value, width / size - 1, max).map((line,i) => text(x,y+i*size*(bold ? 1.2 : 1.5),line,size,bold,color)).join("");
  const count = names.length + (en ? names.length === 1 ? " site" : " sites" : " 个站点");
  const host = new URL(url).host;
  const seed = createHash("sha256").update(url).digest()[0];
  const motif = Array.from({length: 22}, (_,i) =>
    '<ellipse cx="0" cy="0" rx="207" ry="74" transform="rotate(' + (i*6.7 + seed%80) + ')"/>').join("");
  const plane = '<path fill="white" stroke="' + ink + '" stroke-width="5" stroke-linejoin="round" d="M-145 -44L154 -106 4 110-21 7Z M4 110L19 34 154-106 101 88 19 34Z"/>' +
    '<path d="M-21 7L154-106 19 34 4 110Z"/><path fill="' + blue + '" stroke="' + ink + '" stroke-width="4" d="M4 110L19 34 50 54Z"/>';
  const rows = names.slice(0,names.length === 4 ? 4 : 3).map((name,i) => text(74,965+i*58,"0"+(i+1),23,false,"#b9caff") +
    lines(138,965+i*58,name,34,842,1,true,"#fff")).join("");
  const size = portrait ? 76 : 62;
  const field = portrait ? 930 : 690;
  const breaks = title.split(/(?<=[，：。？])/u).filter(Boolean);
  const heading = breaks.length === 2 && breaks.every(part => part.length >= 4 && part.length * size <= field)
    ? breaks : wrap(title, field/size-1,3);
  const y = portrait ? 224 : 202;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" font-family="Arial, Noto Sans CJK SC, Hiragino Sans GB, sans-serif" fill="' + ink + '">' +
    '<rect width="100%" height="100%" fill="' + lime + '"/>' +
    '<path d="M68 111H' + (w-68) + '" stroke="' + ink + '" stroke-width="2"/>' +
    text(68,78,publicTitle(en),34,true) + text(w-320,75,en ? "GUIDE   /   " + count : "专题精选   /   " + count,24,true) +
    (portrait ? '<path d="M-5 716C360 478 288 842 175 725S331 507 534 648" stroke="' + ink + '" stroke-width="4" stroke-dasharray="10 10" fill="none"/>' : '') +
    '<g transform="' + (portrait ? "translate(645 705) scale(1.3)" : "translate(935 365) scale(.97)") + '">' +
    '<g fill="none" stroke="' + ink + '" stroke-width="2.1">' + motif + '</g>' + plane + '</g>' +
    heading.map((row,i) => text(65,y+Math.round(i*size*1.2),row,size,true)).join("") +
    (portrait
      ? '<rect y="880" width="1080" height="560" fill="' + blue + '"/>' + rows +
        text(72,1152,names.length > 4 ? (en ? "+ " + (names.length-3) + " more" : "另有 " + (names.length-3) + " 个站点") : "",24,false,"white") +
        '<path d="M0 1185H1080" stroke="white" stroke-opacity=".7" stroke-width="2" stroke-dasharray="10 10"/>' +
        lines(70,1270,host,44,700,1,true,"white") +
        text(72,1358,en ? "Scan to open the guide  ↗" : "扫码阅读完整专题  ↗",28,false,lime) +
        '<g transform="translate(807 1211)">' + stamp(url) + '</g>'
      : lines(68, y+Math.round((heading.length-1)*size*1.2)+68, intro,26,618,3) +
        lines(68,568,host,24,600,1,true)) + '</svg>';
}

// Cache only rendered bytes. The route rechecks publication and computes the
// content key on every request, even after a withdrawal or a site rename.
export function guidePrint(input: Print) {
  const key = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const hit = cache.get(key);
  if (hit) return hit;
  const bytes = sharp(Buffer.from(artwork(input))).png().toBuffer().catch(e => { cache.delete(key); throw e; });
  if (cache.size >= 16) cache.delete(cache.keys().next().value!);
  cache.set(key, bytes);
  return bytes;
}
