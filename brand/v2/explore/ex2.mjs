import { writeFileSync } from 'node:fs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const f=n=>+n.toFixed(3);
const se=(t,r,n)=>{const c=Math.cos(t),s=Math.sin(t);return [r*Math.sign(c)*Math.abs(c)**(2/n), r*Math.sign(s)*Math.abs(s)**(2/n)];};
// band between outer turn r(t) and inner wall r(t-2pi)+channel; core turn closes at centre
export function shell({n=4.5,G=2.0,turns=2.5,ch=0.32,rot=0,step=0.02}){
  const k=Math.log(G)/(2*Math.PI), T1=turns*2*Math.PI, out=[], inn=[];
  for(let t=0;t<=T1+1e-9;t+=step){
    const ro=Math.exp(k*t);
    const ri= t>=2*Math.PI ? Math.exp(k*(t-2*Math.PI))*(1+ch) : 0;
    out.push(se(t+rot,ro,n)); inn.push(se(t+rot,Math.min(ri,ro*0.999),n));
  }
  return 'M'+[...out,...inn.reverse()].map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
}
const bbox=d=>{const v=d.match(/-?[\d.]+/g).map(Number),x=v.filter((_,i)=>!(i%2)),y=v.filter((_,i)=>i%2);return [Math.min(...x),Math.min(...y),Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)];};
export const wrap=(d,fill,pad=0.08)=>{const [x,y,w,h]=bbox(d),s=Math.max(w,h),p=s*pad;return `<svg viewBox="${f(x-p-(s-w)/2)} ${f(y-p-(s-h)/2)} ${f(s+2*p)} ${f(s+2*p)}"><path d="${d}" fill="${fill}"/></svg>`;};
const V=[
 ['A n4.5 G2.0 t2.5 ch.32',{n:4.5,G:2.0,turns:2.5,ch:0.32,rot:0}],
 ['B n4.5 G1.8 t3.0 ch.34',{n:4.5,G:1.8,turns:3.0,ch:0.34,rot:Math.PI/2}],
 ['C n5 G2.2 t2.25 ch.30',{n:5,G:2.2,turns:2.25,ch:0.30,rot:Math.PI}],
 ['D n4 G1.9 t2.75 ch.36',{n:4,G:1.9,turns:2.75,ch:0.36,rot:-Math.PI/2}],
 ['E n6 G2.0 t2.5 ch.30',{n:6,G:2.0,turns:2.5,ch:0.30,rot:Math.PI*0.5}],
 ['F n4.5 G2.4 t2.0 ch.28',{n:4.5,G:2.4,turns:2.0,ch:0.28,rot:Math.PI}],
];
writeFileSync('ex2.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:18px;background:#ddd;font:12px system-ui}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.v{background:#fff;border-radius:14px;padding:10px}.cs{display:flex;gap:8px;align-items:end}.c{width:120px;height:120px;border-radius:12px;display:grid;place-items:center;background:${PEARL}}.d{background:${INK}}.c svg{width:66%;height:66%}</style><div class=g>${V.map(([n,o])=>{const d=shell(o);return `<div class=v><b>${n}</b><div class=cs><div class=c>${wrap(d,INK)}</div><div class="c d">${wrap(d,CONCH)}</div><div>${wrap(d,INK).replace('<svg','<svg width=32 height=32')}<br>${wrap(d,INK).replace('<svg','<svg width=16 height=16')}</div></div></div>`}).join('')}</div>`);
