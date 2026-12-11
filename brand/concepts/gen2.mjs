import { writeFileSync } from 'node:fs';
const INK='#0b1b3a', BLUE='#2563eb';
const f=n=>+n.toFixed(2);
function rounded(pts, rf){ // rf: corner radius per corner index
  let d=`M${pts[0][0]} ${pts[0][1]}`;
  for(let i=1;i<pts.length-1;i++){const [px,py]=pts[i-1],[cx,cy]=pts[i],[nx,ny]=pts[i+1];
    const a=Math.hypot(cx-px,cy-py),b=Math.hypot(nx-cx,ny-cy),r=Math.min(rf[i-1]??rf.at(-1),a/2,b/2);
    const ux=(cx-px)/a,uy=(cy-py)/a,vx=(nx-cx)/b,vy=(ny-cy)/b;
    d+=` L${f(cx-ux*r)} ${f(cy-uy*r)} Q${cx} ${cy} ${f(cx+vx*r)} ${f(cy+vy*r)}`;}
  const L=pts.at(-1); return d+` L${L[0]} ${L[1]}`;
}
// A2: window outline curling inward (opening at top-left)
const A2pts=[[0,8],[0,0],[24,0],[24,24],[0,24],[0,8.6],[0,8.6]];
const A2=(sw,c)=>{ const p=[[7.5,0],[24,0],[24,24],[0,24],[0,8],[16,8],[16,16],[8.5,16],[8.5,12.5]];
  return `<svg viewBox="${-sw} ${-sw} ${24+2*sw} ${24+2*sw}"><path d="${rounded(p,[7,7,7,5,4.5,3.2,2.2])}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/></svg>`;};
// A3: same idea, opening on the top bar like a window title bar
const A3=(sw,c)=>{ const p=[[0,6.5],[0,0],[24,0],[24,24],[0,24],[0,13],[15.5,13],[15.5,18.5]];
  return `<svg viewBox="${-sw} ${-sw} ${24+2*sw} ${24+2*sw}"><path d="${rounded(p,[7,7,7,7,4,3.5])}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/></svg>`;};
// B2: 4 tiles (8,5,3, and 2x3) + arc, cut width = gap
const g=0.5, rr=1.1;
const tiles=[[0,0,8,8],[8,0,5,5],[10,5,3,3],[8,5,2,3]];
const arc='M0 8 A8 8 0 0 1 8 0 A5 5 0 0 1 13 5 A3 3 0 0 1 10 8 A2 2 0 0 1 8 6 A1 1 0 0 1 9 5';
const B2=(c,cut)=>`<svg viewBox="-0.4 -0.4 13.8 8.8">${tiles.map(([x,y,w,h])=>`<rect x="${x+g/2}" y="${y+g/2}" width="${w-g}" height="${h-g}" rx="${Math.min(rr,(Math.min(w,h)-g)/2.6)}" fill="${c}"/>`).join('')}<path d="${arc}" fill="none" stroke="${cut}" stroke-width="${g}" stroke-linecap="round"/></svg>`;
// B3: tiles only, the curve implied by rounding each tile's outer corner on the spiral side
const B3=(c)=>{const R=(x,y,w,h,tl,tr,br,bl)=>{x+=g/2;y+=g/2;w-=g;h-=g;return `<path d="M${x+tl} ${y} H${x+w-tr} A${tr} ${tr} 0 0 1 ${x+w} ${y+tr} V${y+h-br} A${br} ${br} 0 0 1 ${x+w-br} ${y+h} H${x+bl} A${bl} ${bl} 0 0 1 ${x} ${y+h-bl} V${y+tl} A${tl} ${tl} 0 0 1 ${x+tl} ${y}Z" fill="${c}"/>`;};
  const s=0.7; return `<svg viewBox="-0.4 -0.4 13.8 8.8">${R(0,0,8,8,7.75,s,s,s)}${R(8,0,5,5,s,4.75,s,s)}${R(10,5,3,3,s,s,2.75,s)}${R(8,5,2,3,s,s,s,1.75)}</svg>`;};
const rows=[['A2 · window curls in',A2(2.8,INK),A2(2.8,'#fff')],['A3 · title-bar opening',A3(2.8,INK),A3(2.8,'#fff')],['B2 · 4 tiles + cut',B2(BLUE,'#fff'),B2('#fff',INK)],['B3 · tiles, curve implied',B3(BLUE),B3('#fff')]];
const html=`<!doctype html><meta charset=utf-8><style>body{margin:0;font:14px -apple-system,"Segoe UI",sans-serif;background:#eef1f6;color:${INK};padding:24px}
.row{display:grid;grid-template-columns:180px 170px 170px 90px 1fr;gap:18px;align-items:center;margin-bottom:16px}
.cell{height:150px;border-radius:16px;display:grid;place-items:center;background:#fff}.dark{background:${INK}}.cell svg{width:52%;height:52%}
.sm{display:flex;gap:12px;align-items:end}.word{font:600 42px ui-rounded,"SF Pro Rounded","Segoe UI Variable Display","Segoe UI",sans-serif;letter-spacing:-.03em;display:flex;gap:14px;align-items:center}.word svg{height:40px;width:auto}h2{margin:0;font-size:15px}</style>
${rows.map(([n,l,d])=>`<div class=row><h2>${n}</h2><div class=cell>${l}</div><div class="cell dark">${d}</div><div class=sm>${l.replace('<svg','<svg width=32 height=32')}${l.replace('<svg','<svg width=16 height=16')}</div><div class=word>${l}moodshell</div></div>`).join('')}`;
writeFileSync('concepts2.html',html);
