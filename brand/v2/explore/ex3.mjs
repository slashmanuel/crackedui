import { writeFileSync } from 'node:fs';
import { shell, wrap } from './ex2.mjs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const base={n:5,G:2.2,turns:2.25,ch:0.30};
const V=[];
for(const [lab,rot] of [['rot 0',0],['rot 90',Math.PI/2],['rot 180',Math.PI],['rot 270',-Math.PI/2],['rot 45',Math.PI/4],['rot 225',Math.PI*1.25]]) for(const m of [1,-1]) V.push([`${lab}${m<0?' mirror':''}`,{...base,rot},m]);
writeFileSync('ex3.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.c{height:130px;border-radius:12px;display:grid;place-items:center;background:${PEARL};position:relative}.c b{position:absolute;top:6px;left:8px}.c svg{width:62%;height:62%}</style><div class=g>${V.map(([n,o,m])=>`<div class=c><b>${n}</b>${wrap(shell(o),INK).replace('<svg',`<svg style="transform:scaleX(${m})"`)}</div>`).join('')}</div>`);
