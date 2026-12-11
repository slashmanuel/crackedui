import { writeFileSync } from 'node:fs';
import { wrap } from './ex2.mjs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const f=n=>+n.toFixed(3);
const se=(t,r,n)=>{const c=Math.cos(t),s=Math.sin(t);return [r*Math.sign(c)*Math.abs(c)**(2/n), r*Math.sign(s)*Math.abs(s)**(2/n)];};
// shell trimmed to a squircle: outer wall capped at R, band ends where the inner wall meets R
export function capped({n=5,G=2.3,ch=0.3,rot=0,extra=0.0,notch=0}){
  const k=Math.log(G)/(2*Math.PI);
  // choose R = outer radius after `turns`; band ends when inner wall reaches R
  const Tend = 2*Math.PI*2 + extra;           // inner wall hits R here
  const R = Math.exp(k*(Tend-2*Math.PI))*(1+ch);
  const out=[], inn=[];
  for(let t=0;t<=Tend+1e-9;t+=0.015){
    const ro=Math.min(Math.exp(k*t), R*(1-notch*(t>Tend-0.6?1:0)));
    const ri= t>=2*Math.PI ? Math.exp(k*(t-2*Math.PI))*(1+ch) : 0;
    out.push(se(t+rot,ro,n)); inn.push(se(t+rot,Math.min(ri,ro),n));
  }
  return 'M'+[...out,...inn.reverse()].map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
}
const V=[['exit top',{rot:-Math.PI/2}],['exit right',{rot:0}],['exit bottom-right',{rot:Math.PI/4}],['exit top, G2.0',{rot:-Math.PI/2,G:2.0,ch:0.34}],['exit left, G2.6',{rot:Math.PI,G:2.6,ch:0.28}],['exit top-left, n4',{rot:-Math.PI*0.75,n:4,G:2.3}]];
writeFileSync('ex5.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.v{background:#fff;border-radius:12px;padding:8px;display:flex;gap:8px;align-items:end}.c{width:110px;height:110px;border-radius:12px;display:grid;place-items:center;background:${PEARL}}.c svg{width:64%;height:64%}.t{width:110px;height:110px;border-radius:25px;display:grid;place-items:center;background:${INK}}.t svg{width:60%;height:60%}</style><div class=g>${V.map(([n,o])=>{const d=capped(o);return `<div class=v><div><b>${n}</b><div class=c>${wrap(d,INK)}</div></div><div class=t>${wrap(d,CONCH)}</div><div>${wrap(d,INK).replace('<svg','<svg width=32 height=32')}<br>${wrap(d,INK).replace('<svg','<svg width=16 height=16')}</div></div>`}).join('')}</div>`);
