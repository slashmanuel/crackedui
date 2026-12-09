import { writeFileSync } from 'node:fs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const f=n=>+n.toFixed(3);
const se=(t,r,n)=>{const c=Math.cos(t),s=Math.sin(t);return [r*Math.sign(c)*Math.abs(c)**(2/n), r*Math.sign(s)*Math.abs(s)**(2/n)];};
// even-width seam: inner wall = previous turn + w. Outer wall capped at R=1 (exact squircle).
export function mark({n=5,G=2.6,w=0.085,rot=Math.PI,dt=0.004}){
  const k=Math.log(G)/(2*Math.PI);
  const Tend=4*Math.PI; const s=1/Math.exp(k*(Tend-2*Math.PI)); // scale so inner wall reaches ~R at Tend
  const rOut=t=>Math.min(1, s*Math.exp(k*t)), rIn=t=> t<2*Math.PI?0: s*Math.exp(k*(t-2*Math.PI))+w;
  let T=Tend; while(rIn(T)>1) T-=dt;           // band ends where seam meets the edge
  const out=[],inn=[];
  for(let t=0;t<=T;t+=dt){ out.push(se(t+rot,rOut(t),n)); inn.push(se(t+rot,Math.min(rIn(t),rOut(t)),n)); }
  out.push(se(T+rot,1,n)); inn.push(se(T+rot,1,n));
  return 'M'+[...out,...inn.reverse()].map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
}
const V=[['G2.6 w.085 exit left',{}],['G2.6 w.07',{w:0.07}],['G3.0 w.08',{G:3.0,w:0.08}],['G2.6 w.085 n4.2',{n:4.2}]];
const svg=(d,c,sz)=>`<svg viewBox="-1.12 -1.12 2.24 2.24" width="${sz}" height="${sz}"><path d="${d}" fill="${c}"/></svg>`;
writeFileSync('ex6.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:14px;background:#ddd;font:11px system-ui}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.v{background:${PEARL};border-radius:12px;padding:10px;display:grid;gap:8px;justify-items:center}.t{background:${INK};border-radius:28px;width:130px;height:130px;display:grid;place-items:center}</style><div class=g>${V.map(([n,o])=>{const d=mark(o);return `<div class=v><b>${n}</b>${svg(d,INK,200)}<div class=t>${svg(d,CONCH,80)}</div><div>${svg(d,INK,32)} ${svg(d,INK,16)}</div></div>`}).join('')}</div>`);
