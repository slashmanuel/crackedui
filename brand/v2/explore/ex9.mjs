import { writeFileSync } from 'node:fs';
import { markPath, C } from '../build.mjs';
const P=Math.PI;
const V=[['now (step top)',{}],['step right',{rot:0}],['step left',{rot:P}],['step bottom',{rot:-P/2}],['top, cap .45 G2.8',{cap:0.45,G:2.8}],['right, cap .45 G2.8',{rot:0,cap:0.45,G:2.8}],['left, cap .45 G2.8',{rot:P,cap:0.45,G:2.8}],['right, cap .35 G2.6 t2.6',{rot:0,cap:0.35,G:2.6,turns:2.6}]];
const svg=(d,c,sz)=>`<svg viewBox="-112 -112 224 224" width="${sz}" height="${sz}"><path d="${d}" fill="${c}"/></svg>`;
writeFileSync(new URL('./ex9.html',import.meta.url),`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.v{background:${C.paper};border-radius:12px;padding:8px;display:flex;gap:10px;align-items:center}.t{background:${C.ink};border-radius:22px;width:96px;height:96px;display:grid;place-items:center;flex:none}</style><div class=g>${V.map(([n,o])=>{const d=markPath(o);return `<div class=v><div><b>${n}</b><br>${svg(d,C.ink,110)}</div><div class=t>${svg(d,C.conch,64)}</div><div>${svg(d,C.ink,32)}<br>${svg(d,C.ink,16)}</div></div>`}).join('')}</div>`);
