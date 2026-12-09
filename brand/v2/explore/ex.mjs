import { writeFileSync } from 'node:fs';
const INK='#141118', PEARL='#f4f0ea', CONCH='#ff5d7a';
const f=n=>+n.toFixed(2);
// superellipse point
const se=(t,r,n)=>{const c=Math.cos(t),s=Math.sin(t);return [r*Math.sign(c)*Math.abs(c)**(2/n), r*Math.sign(s)*Math.abs(s)**(2/n)];};
// 1. squircle log-spiral band (shell grown from the app-icon curve)
function spiralBand({n=4,G=2.3,turns=2.15,gap=0.08,a=1,rot=0}){
  const k=Math.log(G)/(2*Math.PI), T0=0, T1=turns*2*Math.PI, out=[], inn=[];
  for(let t=T0;t<=T1+1e-9;t+=0.02){
    const ro=a*Math.exp(k*t), ri=a*Math.exp(k*(t-2*Math.PI))*(1+gap)+ (t<2*Math.PI? 0:0);
    const p=se(t+rot,ro,n); out.push(p);
    const q=se(t+rot,Math.max(ri, t<2*Math.PI? a*0.0001: ri),n); inn.push(t<2*Math.PI? [p[0]*0.0+se(t+rot,a*Math.exp(k*t)*0.0001,n)[0], se(t+rot,a*Math.exp(k*t)*0.0001,n)[1]] : q);
  }
  const pts=[...out,...inn.reverse()];
  return 'M'+pts.map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
}
function bbox(d){const nums=d.match(/-?[\d.]+/g).map(Number);const xs=nums.filter((_,i)=>i%2==0),ys=nums.filter((_,i)=>i%2==1);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];}
const wrap=(d,fill,pad=0.06)=>{const [x,y,w,h]=bbox(d),s=Math.max(w,h),p=s*pad;return `<svg viewBox="${f(x-p-(s-w)/2)} ${f(y-p-(s-h)/2)} ${f(s+2*p)} ${f(s+2*p)}"><path d="${d}" fill="${fill}" fill-rule="nonzero"/></svg>`;};
const S1=spiralBand({n:4,G:2.25,turns:2.2,gap:0.1,rot:Math.PI*0.25});
const S2=spiralBand({n:3,G:2.6,turns:1.9,gap:0.12,rot:Math.PI*0.75});
const S3=spiralBand({n:5,G:2.0,turns:2.5,gap:0.12,rot:0});
// 2. growth rings: nested screens anchored at one corner (watch, phone, tablet, laptop)
function rings(c){const R=[[3,3,0.9],[5.6,5.6,1.5],[8.4,8.4,2.2],[11.5,11.5,3]];const sw=1.1;
  return `<svg viewBox="-1 -13 14 14">${R.map(([w,h,r],i)=>`<path d="M0 ${-0.0} V${f(-h+r)} Q0 ${-h} ${f(r)} ${-h} H${w} " fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" transform="translate(0 0)"/>`).join('')}<circle cx="0.4" cy="-0.4" r="0.9" fill="${c}"/></svg>`;}
// 3. m-monogram whose last leg coils into a shell
function mshell(c){const sw=2.4;return `<svg viewBox="-2 -14 26 18"><path d="M0 0V-6.5A4 4 0 0 1 8 -6.5V0M8 -6.5A4 4 0 0 1 16 -6.5V-1.2A2.6 2.6 0 0 1 13.4 1.4A1.6 1.6 0 0 1 11.8 -0.2A0.8 0.8 0 0 1 12.6 -1" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;}
const rows=[['1a squircle shell (n4)',wrap(S1,INK),wrap(S1,PEARL),wrap(S1,CONCH)],['1b squircle shell (n3)',wrap(S2,INK),wrap(S2,PEARL),wrap(S2,CONCH)],['1c squircle shell (n5)',wrap(S3,INK),wrap(S3,PEARL),wrap(S3,CONCH)],['2 growth rings',rings(INK),rings(PEARL),rings(CONCH)],['3 m-shell',mshell(INK),mshell(PEARL),mshell(CONCH)]];
writeFileSync('ex.html',`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:20px;background:#ddd;font:13px system-ui}.r{display:grid;grid-template-columns:150px repeat(3,150px) 60px 30px;gap:14px;align-items:center;margin-bottom:12px}.c{height:150px;border-radius:14px;display:grid;place-items:center;background:${PEARL}}.d{background:${INK}}.c svg{width:62%;height:62%}</style>${rows.map(([n,a,b,c])=>`<div class=r><b>${n}</b><div class=c>${a}</div><div class="c d">${b}</div><div class="c d">${c}</div><div>${a.replace('<svg','<svg width=32 height=32')}</div><div>${a.replace('<svg','<svg width=16 height=16')}</div></div>`).join('')}`);
