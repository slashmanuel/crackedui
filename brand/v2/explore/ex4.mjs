import { writeFileSync } from 'node:fs';
import { shell, wrap } from './ex2.mjs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const V=[
 ['t2.00 G2.4 rot-45',{n:5,G:2.4,turns:2.0,ch:0.30,rot:-Math.PI/4}],
 ['t2.00 G2.4 rot135',{n:5,G:2.4,turns:2.0,ch:0.30,rot:Math.PI*0.75}],
 ['t2.12 G2.3 rot0',{n:5,G:2.3,turns:2.12,ch:0.30,rot:0}],
 ['t2.25 G2.5 rot-90',{n:5,G:2.5,turns:2.25,ch:0.28,rot:-Math.PI/2}],
 ['t1.75 G2.8 rot0',{n:5,G:2.8,turns:1.75,ch:0.26,rot:0}],
 ['t2.00 G2.0 n4 rot-45',{n:4,G:2.0,turns:2.0,ch:0.34,rot:-Math.PI/4}],
];
writeFileSync('ex4.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.v{background:#fff;border-radius:12px;padding:8px;display:flex;gap:8px;align-items:end}.v b{position:absolute}.c{width:110px;height:110px;border-radius:12px;display:grid;place-items:center;background:${PEARL}}.d{background:${INK}}.c svg{width:64%;height:64%}.t{width:110px;height:110px;border-radius:25px;display:grid;place-items:center;background:${INK}}.t svg{width:60%;height:60%}</style><div class=g>${V.map(([n,o])=>{const d=shell(o);return `<div class=v><div><b style="position:static">${n}</b><div class=c>${wrap(d,INK)}</div></div><div class=t>${wrap(d,CONCH)}</div><div>${wrap(d,INK).replace('<svg','<svg width=32 height=32')}<br>${wrap(d,INK).replace('<svg','<svg width=16 height=16')}</div></div>`}).join('')}</div>`);
