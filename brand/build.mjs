// Moodshell logo system. Run: node brand/build.mjs  (writes SVGs + board.html next to this file)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = dirname(fileURLToPath(import.meta.url));
const f = n => +(+n).toFixed(2);
export const C = { ink:'#0b1b3a', blue:'#2563eb', teal:'#5fe3cf', paper:'#f4f6fb' };

// ---- Mark: Fibonacci "dwindle" tiling (8,5,3, 2x3). Each tile's outer corner follows the golden spiral.
function tile(x,y,w,h,[tl,tr,br,bl],g){ x+=g/2; y+=g/2; w-=g; h-=g;
  return `M${f(x+tl)} ${f(y)}H${f(x+w-tr)}A${f(tr)} ${f(tr)} 0 0 1 ${f(x+w)} ${f(y+tr)}V${f(y+h-br)}A${f(br)} ${f(br)} 0 0 1 ${f(x+w-br)} ${f(y+h)}H${f(x+bl)}A${f(bl)} ${f(bl)} 0 0 1 ${f(x)} ${f(y+h-bl)}V${f(y+tl)}A${f(tl)} ${f(tl)} 0 0 1 ${f(x+tl)} ${f(y)}Z`; }
export function markPath(g=0.55, s=0.85){
  return [ tile(0,0,8,8,[8-g-s,s,s,s],g), tile(8,0,5,5,[s,5-g-s,s,s],g),
           tile(10,5,3,3,[s,s,3-g-s,s],g), tile(8,5,2,3,[s,s,s,2-g-s],g) ].join('');
}
const MARK_VB = '0 0 13 8';
const mark = (fill='currentColor', g, s) => `<path d="${markPath(g,s)}" fill="${fill}"/>`;

// ---- Wordmark: monoline rounded geometry, stroke 10, x-height 50, ascender 72, overshoot 1.5%
const W = 10, R = 20.75, CY = -25;
const arc = (rx,ry,large,sweep,x,y)=>`A${f(rx)} ${f(ry)} 0 ${large} ${sweep} ${f(x)} ${f(y)}`;
const glyph = {
  m:x=>{const r=14,t=-45+r,a=x+5;return `M${a} -5V${t}${arc(r,r,0,1,a+2*r,t)}V-5M${a+2*r} ${t}${arc(r,r,0,1,a+4*r,t)}V-5`;},
  o:x=>{const c=x+25.75;return `M${f(c-R)} ${CY}${arc(R,R,1,1,c+R,CY)}${arc(R,R,1,1,c-R,CY)}`;},
  d:x=>{const c=x+25.75;return glyph.o(x)+`M${f(c+R)} -67V-5`;},
  s:x=>{const c=x+20,rx=15,ry=10.375,yu=-35.375,yl=-14.625,k=Math.PI/180*38;
        return `M${f(c+rx*Math.cos(k))} ${f(yu-ry*Math.sin(k))}${arc(rx,ry,1,0,c,yu+ry)}${arc(rx,ry,1,1,c-rx*Math.cos(k),yl+ry*Math.sin(k))}`;},
  h:x=>{const a=x+5,r=17,t=-45+r;return `M${a} -67V-5M${a} ${t}${arc(r,r,0,1,a+2*r,t)}V-5`;},
  e:x=>{const c=x+25.75,k=Math.PI/180*40;return `M${f(c-R)} ${CY}H${f(c+R)}${arc(R,R,1,0,c+R*Math.cos(k),CY+R*Math.sin(k))}`;},
  l:x=>`M${x+5} -67V-5`,
};
// outer left edge of each letter; gaps tuned by shape (straight|round)
const LAYOUT = [['m',0],['o',73],['o',129.5],['d',186],['s',244.5],['h',291.5],['e',342.5],['l',401],['l',419]];
const WORD_W = 429, WORD_TOP = -72.8, WORD_H = 73.6;
export const wordPath = () => LAYOUT.map(([g,x])=>glyph[g](x)).join('');
const word = (c='currentColor') => `<path d="${wordPath()}" fill="none" stroke="${c}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"/>`;

// ---- Files
const svg = (vb, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-labelledby="t"><title id="t">${title}</title>${body}</svg>\n`;
const MK_H = 84, MK_W = MK_H*13/8, GAP = 36;       // horizontal lockup: mark height ~ ascender
const horiz = (cm='currentColor', cw='currentColor') => {
  const s = MK_H/8, wy = (MK_H - 72.8)/2 + 72.8; // baseline so x-height centres on the mark
  return [`0 0 ${f(MK_W+GAP+WORD_W)} ${MK_H}`, `<g transform="scale(${s})">${mark(cm)}</g><g transform="translate(${f(MK_W+GAP)} ${f(wy+ -0)})">${word(cw)}</g>`]; };
const stacked = (cm='currentColor', cw='currentColor') => {
  const mw = 210, s = mw/13, mh = 8*s, gap = 46, wy = mh + gap + 72.8;
  return [`0 0 ${WORD_W} ${f(wy+1)}`, `<g transform="translate(${f((WORD_W-mw)/2)} 0) scale(${f(s)})">${mark(cm)}</g><g transform="translate(0 ${f(wy)})">${word(cw)}</g>`]; };
const icon = (bg, fg, size=1024) => { const mw = size*0.62, s = mw/13, mh = 8*s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-labelledby="t"><title id="t">Moodshell</title><rect width="${size}" height="${size}" rx="${size*0.225}" fill="${bg}"/><g transform="translate(${f((size-mw)/2)} ${f((size-mh)/2 + size*0.01)}) scale(${f(s)})">${mark(fg)}</g></svg>\n`; };
// favicon: wider gaps, smaller corners so the tiles survive at 16px
const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.3 -2.8 13.6 13.6" role="img" aria-labelledby="t"><title id="t">Moodshell</title><path d="${markPath(0.95,0.45)}" fill="${C.blue}"/></svg>\n`;

// 16px favicon: three tiles drawn on the pixel grid (the 3 and 2x3 tiles merge), so edges land on whole pixels
const fav16 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" role="img" aria-labelledby="t"><title id="t">Moodshell</title><g fill="${C.blue}"><path d="M0 12V11A8 8 0 0 1 8 3H9V12Z"/><path d="M10 3H11A5 5 0 0 1 16 8V8H10Z"/><path d="M10 9H16A3 3 0 0 1 13 12H10Z"/></g></svg>
`;
const files = {
  'favicon-16.svg': fav16,
  'moodshell-mark.svg': svg(MARK_VB, mark(), 'Moodshell'),
  'moodshell-wordmark.svg': svg(`0 ${WORD_TOP} ${WORD_W} ${WORD_H}`, word(), 'Moodshell'),
  'moodshell-logo-horizontal.svg': svg(...horiz(C.blue, C.ink), 'Moodshell'),
  'moodshell-logo-horizontal-mono.svg': svg(...horiz(), 'Moodshell'),
  'moodshell-logo-stacked.svg': svg(...stacked(C.blue, C.ink), 'Moodshell'),
  'moodshell-app-icon.svg': icon(C.blue, '#fff'),
  'moodshell-app-icon-dark.svg': icon(C.ink, C.teal),
  'favicon.svg': fav,
};
mkdirSync(join(OUT,'svg'), { recursive:true });
for (const [n,c] of Object.entries(files)) writeFileSync(join(OUT,'svg',n), c);
export { files, horiz, stacked, icon, mark, word, MARK_VB };
console.log('wrote', Object.keys(files).length, 'SVGs');
