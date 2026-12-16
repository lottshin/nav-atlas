import "server-only";
import { createHash } from "node:crypto";
import qr from "qrcode-generator";
import sharp from "sharp";
import { publicTitle } from "./site-brand";
import { guideArt, type GuideArt } from "./guide-art";

type Print = GuideArt & { title: string; intro: string; names: string[]; url: string; en: boolean; portrait: boolean };
const ink = "#111622";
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
  const { color, accent } = guideArt(input);
  const size = portrait ? 76 : 58;
  const field = portrait ? 946 : 662;
  const breaks = title.split(/(?<=[，：。？])/u).filter(Boolean);
  const heading = breaks.length === 2 && breaks.every(part => part.length >= 4 && part.length * size <= field)
    ? breaks : wrap(title, field/size-1,3);
  const y = portrait ? 211 : 205;
  const last = y + Math.round((heading.length-1)*size*1.17);
  const rows = names.slice(0,names.length === 4 ? 4 : 3).map((name,i) =>
    text(70,976+i*58,"0"+(i+1),23,true,color) + lines(143,976+i*58,name,34,841,1,true)).join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" font-family="Arial, Noto Sans CJK SC, Hiragino Sans GB, sans-serif" fill="' + ink + '">' +
    '<rect width="100%" height="100%" fill="' + color + '"/>' +
    '<path d="M68 111H' + (w-68) + '" stroke="white" stroke-opacity=".5" stroke-width="2"/>' +
    text(68,78,publicTitle(en),34,true,"white") + text(w-324,75,en ? "GUIDE   /   " + count : "专题精选   /   " + count,24,true,accent) +
    heading.map((row,i) => text(65,y+Math.round(i*size*1.17),row,size,true,"white")).join("") +
    (portrait
      ? '<path d="M-15 793C130 732 222 556 146 570S99 810 305 684M787 553Q937 502 1080 617" fill="none" stroke="' + accent + '" stroke-width="4" stroke-dasharray="12 14"/>' +
        '<rect y="895" width="1080" height="545" fill="#fbf9f2"/>' + rows +
        text(72,1152,names.length > 4 ? (en ? "+ " + (names.length-3) + " more" : "另有 " + (names.length-3) + " 个站点") : "",24,false,color) +
        '<path d="M0 1185H1080" stroke="' + color + '" stroke-width="2" stroke-dasharray="10 10"/>' +
        lines(70,1270,host,44,700,1,true) +
        text(72,1358,en ? "Scan to open the guide" : "扫码阅读完整专题",28,true,color) +
        '<g transform="translate(807 1211)">' + stamp(url) + '</g>'
      : lines(68, last+68, intro,26,618,3,false,"white") +
        lines(68,568,host,24,600,1,true,accent)) + '</svg>';
}

async function render(input: Print) {
  const { src } = guideArt(input);
  const box = input.portrait ? 455 : 384;
  const art = await sharp("public" + src).resize(box, box, {
    fit:"contain", background:"#00000000"
  }).png().toBuffer();
  return sharp(Buffer.from(artwork(input))).composite([{
    input:art, left:input.portrait ? 312 : 751, top:input.portrait ? 426 : 175
  }]).png().toBuffer();
}

// Cache only rendered bytes. The route rechecks publication and computes the
// content key on every request, even after a withdrawal or a site rename.
export function guidePrint(input: Print) {
  const key = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const hit = cache.get(key);
  if (hit) return hit;
  const bytes = render(input).catch(e => { cache.delete(key); throw e; });
  if (cache.size >= 16) cache.delete(cache.keys().next().value!);
  cache.set(key, bytes);
  return bytes;
}
