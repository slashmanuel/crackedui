import { writeFileSync } from 'node:fs';
import { shell } from './ex2.mjs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const base={n:4,G:2.0,turns:2.0,ch:0.34,step:0.006};
const V=[['lip bottom-right',{...base,rot:Math.PI/4},1],['lip bottom-left',{...base,rot:Math.PI*0.75},1],['lip bottom-right, mirror',{...base,rot:Math.PI*0.75},-1],['lip bottom-left, mirror',{...base,rot:Math.PI/4},-1]];
const bb=d=>{const v=d.match(/-?[\d.]+/g).map(Number),x=v.filter((_,i)=>!(i%2)),y=v.filter((_,i)=>i%2);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
const svg=(d,c,sz,m)=>{const [a,b,c2,d2]=bb(d),s=Math.max(c2-a,d2-b)*1.1,cx=(a+c2)/2,cy=(b+d2)/2;return `<svg viewBox="${cx-s/2} ${cy-s/2} ${s} ${s}" width="${sz}" height="${sz}" style="transform:scaleX(${m})"><path d="${d}" fill="${c}"/></svg>`;};
writeFileSync('ex7.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.v{background:${PEARL};border-radius:12px;padding:10px;display:grid;gap:8px;justify-items:center}.t{background:${INK};border-radius:28px;width:130px;height:130px;display:grid;place-items:center}</style><div class=g>${V.map(([n,o,m])=>{const d=shell(o);return `<div class=v><b>${n}</b>${svg(d,INK,190,m)}<div class=t>${svg(d,CONCH,84,m)}</div><div>${svg(d,INK,32,m)} ${svg(d,INK,16,m)}</div></div>`}).join('')}</div>`);
