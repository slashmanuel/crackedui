import { writeFileSync } from 'node:fs';
const INK='#0b1b3a', BLUE='#2563eb', TEAL='#5fe3cf';
const f=n=>+n.toFixed(2);
// Route A: square spiral, Fibonacci-growing segments, rounded corners
function squareSpiral(lens, r0=0.42){
  const dirs=[[1,0],[0,-1],[-1,0],[0,1]]; let x=0,y=0; const pts=[[0,0]];
  lens.forEach((L,i)=>{const [dx,dy]=dirs[i%4]; x+=dx*L; y+=dy*L; pts.push([x,y]);});
  let d=`M${f(pts[0][0])} ${f(pts[0][1])}`;
  for(let i=1;i<pts.length-1;i++){
    const [px,py]=pts[i-1],[cx,cy]=pts[i],[nx,ny]=pts[i+1];
    const a=Math.hypot(cx-px,cy-py), b=Math.hypot(nx-cx,ny-cy), r=Math.min(a,b)*r0;
    const ux=(cx-px)/a,uy=(cy-py)/a,vx=(nx-cx)/b,vy=(ny-cy)/b;
    d+=` L${f(cx-ux*r)} ${f(cy-uy*r)} Q${f(cx)} ${f(cy)} ${f(cx+vx*r)} ${f(cy+vy*r)}`;
  }
  const L=pts[pts.length-1]; d+=` L${f(L[0])} ${f(L[1])}`;
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]);
  return {d, box:[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)]};
}
const A=squareSpiral([1.5,1.5,3,4.5,7.5,12,19.5],0.45);
const markA=(c=INK,sw=2.6)=>{const [x,y,w,h]=A.box,p=sw;return `<svg viewBox="${f(x-p)} ${f(y-p)} ${f(w+2*p)} ${f(h+2*p)}"><path d="${A.d}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/></svg>`;};
// Route B: dwindle tiles (8,5,3,2,2x1) + golden arc
const g=0.32, rr=0.9;
const tiles=[[0,0,8,8],[8,0,5,5],[10,5,3,3],[8,6,2,2],[8,5,2,1]];
const arc='M0 8 A8 8 0 0 1 8 0 A5 5 0 0 1 13 5 A3 3 0 0 1 10 8 A2 2 0 0 1 8 6 A1 1 0 0 1 9 5';
const markB=(c=BLUE,cut='#fff',sw=0.55)=>`<svg viewBox="-0.3 -0.3 13.6 8.6">${tiles.map(([x,y,w,h])=>`<rect x="${x+g/2}" y="${y+g/2}" width="${w-g}" height="${h-g}" rx="${Math.min(rr,(Math.min(w,h)-g)/3)}" fill="${c}"/>`).join('')}<path d="${arc}" fill="none" stroke="${cut}" stroke-width="${sw}" stroke-linecap="round"/></svg>`;
// Route C: smooth log spiral in a squircle
let dC=''; for(let t=0;t<=4.2*Math.PI;t+=0.05){const r=1.2*Math.exp(0.19*t);const x=r*Math.cos(t),y=r*Math.sin(t);dC+=(dC?' L':'M')+f(x)+' '+f(y);}
const markC=(bg=INK,c='#fff')=>`<svg viewBox="-20 -20 40 40"><rect x="-20" y="-20" width="40" height="40" rx="9" fill="${bg}"/><path d="${dC}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" transform="rotate(200) scale(0.62) translate(-1 1)"/></svg>`;
const routes=[['A · Window spiral',markA(),markA('#fff')],['B · Dwindle tiles',markB(),markB('#fff',INK)],['C · Simple spiral',markC(),markC(BLUE)]];
const html=`<!doctype html><meta charset=utf-8><style>
body{margin:0;font:14px -apple-system,"Segoe UI",sans-serif;background:#eef1f6;color:${INK};padding:32px}
.row{display:grid;grid-template-columns:200px 220px 220px 120px 1fr;gap:20px;align-items:center;margin-bottom:28px}
.cell{height:180px;border-radius:18px;display:grid;place-items:center;background:#fff}.dark{background:${INK}}
.cell svg{width:58%;height:58%}.sm{display:flex;gap:14px;align-items:end}.sm svg{display:block}
.word{font:600 44px ui-rounded,"SF Pro Rounded","Segoe UI Variable Display","Segoe UI",sans-serif;letter-spacing:-.03em;display:flex;gap:14px;align-items:center}
.word svg{height:46px;width:auto}h2{margin:0;font-size:16px}</style>
${routes.map(([n,l,d])=>`<div class=row><h2>${n}</h2><div class=cell>${l}</div><div class="cell dark">${d}</div>
<div class=sm><span style="width:32px;height:32px;display:inline-block">${l.replace('<svg','<svg width=32 height=32')}</span><span style="width:16px;height:16px;display:inline-block">${l.replace('<svg','<svg width=16 height=16')}</span></div>
<div class=word>${l}moodshell</div></div>`).join('')}`;
writeFileSync('concepts.html',html);
