// Moodshell logo v2. Run: node brand/v2/build.mjs  -> svg/*.svg
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = dirname(fileURLToPath(import.meta.url));
const f = n => +(+n).toFixed(2);
export const C = { ink:'#141118', paper:'#f4f0ea', conch:'#ff5d7a', conchDeep:'#d93a5a' };

// superellipse point: the same curve family as app icons (n≈5 ~ iOS squircle)
const se = (t, rx, ry, n) => { const c=Math.cos(t), s=Math.sin(t); return [rx*Math.sign(c)*Math.abs(c)**(2/n), ry*Math.sign(s)*Math.abs(s)**(2/n)]; };

// ---- Mark: a log-spiral shell drawn on squircle turns. Each turn is 2.8x the last, seam width 0.068,
// outer wall capped to the unit squircle for its last 0.45 turn so the silhouette stays an app icon.
export function markPath({ n=5, G=2.8, w=0.068, turns=2.5, cap=0.45, rot=Math.PI/2, dt=0.004, S=100 } = {}){
  const k=Math.log(G)/(2*Math.PI), T=turns*2*Math.PI, s=1/Math.exp(k*(T-cap*2*Math.PI));
  const rOut=t=>Math.min(1,s*Math.exp(k*t)), rIn=t=>t<2*Math.PI?0:s*Math.exp(k*(t-2*Math.PI))+w;
  const o=[], i=[];
  for(let t=0;t<=T+1e-9;t+=dt){ const a=se(t+rot,rOut(t),rOut(t),n), b=se(t+rot,Math.min(rIn(t),rOut(t)),Math.min(rIn(t),rOut(t)),n); o.push(a); i.push(b); }
  const pts=[...o,...i.reverse()].map(([x,y])=>[x*S,y*S]);
  // drop points closer than 0.35 units to keep the file small without visible change
  const keep=[pts[0]]; for(const p of pts){ const q=keep[keep.length-1]; if(Math.hypot(p[0]-q[0],p[1]-q[1])>0.35) keep.push(p); }
  return 'M'+keep.map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
}

// ---- Wordmark: x-height 50, ascender 72, stroke 11, flat (butt) terminals, bowls on a squircle (n=4)
const SW=11, N=4, XH=50, ASC=72;
const poly = pts => pts.map((p,j)=>(j?'L':'M')+f(p[0])+' '+f(p[1])).join('');
const arcPts = (cx,cy,rx,ry,t0,t1,n=N,step=0.04)=>{ const out=[]; const d=t1>t0?step:-step; for(let t=t0; d>0?t<=t1:t>=t1; t+=d) { const [x,y]=se(t,rx,ry,n); out.push([cx+x,cy+y]); } const [x,y]=se(t1,rx,ry,n); out.push([cx+x,cy+y]); return out; };
const BOWL = { rx:(53-SW)/2, ry:(51-SW)/2 };  // outer 53 x 51 (0.5 overshoot top and bottom)
const P = Math.PI;
const G = {
  o: x => { const cx=x+26.5, cy=-25; return { d: poly(arcPts(cx,cy,BOWL.rx,BOWL.ry,0,2*P))+'Z', w:53 }; },
  d: x => { const cx=x+26.5, cy=-25, sx=cx+BOWL.rx; return { d: poly(arcPts(cx,cy,BOWL.rx,BOWL.ry,0,2*P))+'Z'+`M${f(sx)} ${-ASC}V0`, w:53 }; },
  m: x => { const r=14.5, a=x+SW/2, top=-XH+SW/2, cy=top+18; // two arches on squircle tops
    return { d: `M${f(a)} 0V${f(top)}` + poly(arcPts(a+r,cy,r,18,P,2*P)).replace('M','L')+`V0`+`M${f(a+2*r)} ${f(cy)}`+poly(arcPts(a+3*r,cy,r,18,P,2*P)).replace('M','L')+'V0', w:4*r+SW }; },
  h: x => { const r=17, a=x+SW/2, cy=-XH+SW/2+18; return { d:`M${f(a)} ${-ASC}V0M${f(a)} ${f(cy)}`+poly(arcPts(a+r,cy,r,18,P,2*P)).replace('M','L')+'V0', w:2*r+SW }; },
  e: x => { const cx=x+26.5, cy=-25; const pts=arcPts(cx,cy,BOWL.rx,BOWL.ry,0,-2*P+0.62); return { d:`M${f(cx-BOWL.rx)} ${cy}H${f(cx+BOWL.rx)}`+poly(pts).replace('M','L'), w:53 }; },
  s: x => { const rx=15.5, ry=(51-SW)/4, cx=x+SW/2+rx, yu=-25.5+0.5-ry+0, yl=-25+ry-0.5+0.5;
    const up=arcPts(cx,-25-ry,rx,ry,-0.62,-P*1.5,N), lo=arcPts(cx,-25+ry,rx,ry,-P/2,P-0.62,N);
    return { d: poly(up)+poly(lo).replace('M','L'), w:2*rx+SW }; },
  l: x => ({ d:`M${f(x+SW/2)} ${-ASC}V0`, w:SW }),
};
// spacing between outer edges, by edge shape: straight|round
const KIND = { m:['s','s'], o:['r','r'], d:['r','s'], s:['r','r'], h:['s','s'], e:['r','r'], l:['s','s'] };
const GAP = { ss:9.5, sr:7.5, rs:7.5, rr:6 };
export function wordPath(){
  let x=0, prev=null, d='';
  for(const ch of 'moodshell'){ if(prev) x+=GAP[KIND[prev][1]+KIND[ch][0]]; const g=G[ch](x); d+=g.d; x+=g.w; prev=ch; }
  return { d, w:x };
}
const WORD = wordPath();
export const word = (c='currentColor') => `<path d="${WORD.d}" fill="none" stroke="${c}" stroke-width="${SW}" stroke-linejoin="round" stroke-linecap="butt"/>`;
export const mark = (c='currentColor') => `<path d="${markPath()}" fill="${c}"/>`;

const svg = (vb, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-labelledby="t"><title id="t">Moodshell</title>${body}</svg>\n`;
// lockups: mark is 100x100 units around 0,0
const MH=78, GAPM=30;   // mark height in word units; sits from ascender (-72) to baseline + 6
export const horiz = (cm='currentColor', cw='currentColor') => { const sc=MH/200, my=-ASC+ (ASC+6-MH)/2 + MH/2;
  return [`0 ${-ASC-4} ${f(MH+GAPM+WORD.w)} ${ASC+12}`, `<g transform="translate(${MH/2} ${f(my)}) scale(${sc})">${mark(cm)}</g><g transform="translate(${MH+GAPM} 0)">${word(cw)}</g>`]; };
export const stacked = (cm='currentColor', cw='currentColor') => { const mh=200, sc=mh/200, top=-ASC-30-mh;
  return [`0 ${top} ${f(WORD.w)} ${-top+2}`, `<g transform="translate(${f(WORD.w/2)} ${top+mh/2}) scale(${sc})">${mark(cm)}</g>${word(cw)}`]; };
export const icon = (bg, fg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-labelledby="t"><title id="t">Moodshell</title><rect width="1024" height="1024" rx="230" fill="${bg}"/><g transform="translate(512 512) scale(3.3)">${mark(fg)}</g></svg>\n`;
// 16px favicon: fewer turns and a wider seam so the coil survives
const fav16 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-108 -108 216 216" role="img" aria-labelledby="t"><title id="t">Moodshell</title><path d="${markPath({turns:2.25,G:3,w:0.16})}" fill="${C.conch}"/></svg>\n`;
const files = {
  'moodshell-mark.svg': svg('-104 -104 208 208', mark()),
  'moodshell-wordmark.svg': svg(`-1 ${-ASC-1} ${f(WORD.w+2)} ${ASC+2}`, word()),
  'moodshell-logo-horizontal.svg': svg(...horiz(C.conch, C.ink)),
  'moodshell-logo-horizontal-light.svg': svg(...horiz(C.conch, C.paper)),
  'moodshell-logo-horizontal-mono.svg': svg(...horiz()),
  'moodshell-logo-stacked.svg': svg(...stacked(C.conchDeep, C.ink)),
  'moodshell-app-icon.svg': icon(C.ink, C.conch),
  'moodshell-app-icon-conch.svg': icon(C.conch, C.ink),
  'favicon.svg': svg('-108 -108 216 216', mark(C.conch)),
  'favicon-16.svg': fav16,
};
mkdirSync(join(OUT,'svg'), { recursive:true });
for (const [n,c] of Object.entries(files)) writeFileSync(join(OUT,'svg',n), c);
console.log('wrote', Object.keys(files).length, 'files; word width', f(WORD.w));
