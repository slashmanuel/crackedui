import { writeFileSync } from 'node:fs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const f=n=>+n.toFixed(4);
const se=(t,r,n)=>{const c=Math.cos(t),s=Math.sin(t);return [r*Math.sign(c)*Math.abs(c)**(2/n), r*Math.sign(s)*Math.abs(s)**(2/n)];};
// log-spiral band, even seam w, outer wall capped to the unit squircle over the last `capTurn` of a turn
export function mark({n=5,G=2.8,w=0.065,turns=2.25,cap=0.25,rot=0,dt=0.003}){
  const k=Math.log(G)/(2*Math.PI), T=turns*2*Math.PI, s=1/Math.exp(k*(T-cap*2*Math.PI));
  const rOut=t=>Math.min(1,s*Math.exp(k*t)), rIn=t=>t<2*Math.PI?0:s*Math.exp(k*(t-2*Math.PI))+w;
  const out=[],inn=[];
  for(let t=0;t<=T+1e-9;t+=dt){out.push(se(t+rot,rOut(t),n));inn.push(se(t+rot,Math.min(rIn(t),rOut(t)),n));}
  return 'M'+[...out,...inn.reverse()].map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
}
const V=[['G2.8 notch left',{rot:Math.PI*0.5}],['G2.8 notch right',{rot:-Math.PI*0.5}],['G3.2 notch left',{G:3.2,rot:Math.PI*0.5}],['G2.8 notch bottom',{rot:Math.PI}],['G2.8 cap .4',{cap:0.4,rot:Math.PI*0.5}],['G2.4 t2.5',{G:2.4,turns:2.5,rot:Math.PI*0.5}]];
const svg=(d,c,sz)=>`<svg viewBox="-1.15 -1.15 2.3 2.3" width="${sz}" height="${sz}"><path d="${d}" fill="${c}"/></svg>`;
writeFileSync('ex8.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.v{background:${PEARL};border-radius:12px;padding:8px;display:grid;gap:6px;justify-items:center}.t{background:${INK};border-radius:24px;width:110px;height:110px;display:grid;place-items:center}</style><div class=g>${V.map(([n,o])=>{const d=mark(o);return `<div class=v><b>${n}</b>${svg(d,INK,140)}<div class=t>${svg(d,CONCH,70)}</div><div>${svg(d,INK,32)} ${svg(d,INK,16)}</div></div>`}).join('')}</div>`);
