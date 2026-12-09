// Builds board.html for the v2 logo from build.mjs geometry.
import { writeFileSync, readFileSync } from 'node:fs';
import { C, markPath } from './build.mjs';
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return ((x+.05)/(y+.05)).toFixed(1);};
const inl=n=>readFileSync(new URL(`./svg/${n}`,import.meta.url),'utf8').replace(/<title[^<]*<\/title>/,'').replace('aria-labelledby="t"','aria-label="Moodshell logo"');
const M=(c,h)=>`<svg viewBox="-112 -112 224 224" height="${h}" width="${h}" aria-hidden="true"><path d="${markPath()}" fill="${c}"/></svg>`;
// construction: unit squircle (app icon) and the coil inside it
const sq=(r)=>{let d='';for(let t=0;t<=2*Math.PI+1e-6;t+=0.02){const c=Math.cos(t),s=Math.sin(t);const x=100*r*Math.sign(c)*Math.abs(c)**0.4,y=100*r*Math.sign(s)*Math.abs(s)**0.4;d+=(d?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);}return d+'Z';};
const constr=`<svg viewBox="-125 -125 250 250" style="width:min(420px,100%);height:auto" aria-hidden="true"><path d="${markPath()}" fill="${C.conch}" opacity=".18"/>${[1,1/2.8,1/7.84].map(r=>`<path d="${sq(r)}" fill="none" stroke="${C.ink}" stroke-width=".8" stroke-dasharray="3 3"/>`).join('')}<path d="${markPath()}" fill="none" stroke="${C.ink}" stroke-width="1.2"/></svg>`;
const moods=[['Study','#2f5bd3','#eef1fb','#2a51bd'],['Gaming','#5fe3cf','#070b16','#5fe3cf'],['Cozy','#f2a541','#2a1c14','#f2a541'],['Anime','#e8457f','#fff1f6','#a3224f']];
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Moodshell logo</title><style>
*{box-sizing:border-box}body{margin:0;background:#e7e2da;color:${C.ink};font:15px/1.5 -apple-system,"Segoe UI",system-ui,sans-serif}
main{max-width:1180px;margin:0 auto;padding:44px 28px 64px;display:grid;gap:20px}.card{background:${C.paper};border-radius:22px;padding:34px}.dark{background:${C.ink};color:${C.paper}}
h1{font-size:15px;margin:0 0 6px;font-weight:650}p{margin:0;color:#4a4450;max-width:60ch}.dark p{color:#c9c2cc}.label{font-size:13px;color:#5b5560;margin-top:14px}
.g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}.g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:34px;align-items:center}
.stage{display:grid;place-items:center;min-height:230px}.row{display:flex;gap:26px;align-items:flex-end;flex-wrap:wrap}img,svg{max-width:100%}.px img{image-rendering:pixelated}
.mood{border-radius:18px;padding:22px;display:grid;gap:12px;justify-items:start}.sw{display:flex;gap:12px;flex-wrap:wrap}.sw div{flex:1;min-width:120px;border-radius:14px;padding:14px;font:12px ui-monospace,Consolas,monospace;min-height:96px;display:flex;align-items:flex-end}
.clear{display:inline-block;outline:1px dashed #d93a5a}
@media(max-width:760px){.g2,.g4,.split{grid-template-columns:minmax(0,1fr)}main{padding:18px 12px}.card{padding:22px}}
</style><main>
<section class="card stage" style="min-height:300px"><img src="svg/moodshell-logo-horizontal.svg" alt="Moodshell logo" style="width:min(700px,100%)"></section>
<section class="card split"><div><h1>The idea</h1><p>Every app icon on every screen shares one shape: the squircle, a square with smooth, continuous corners. Moodshell coils that shape into a shell. Each turn is 2.8 times bigger than the one before, the way a real shell grows. From across a room it reads as an app icon. Up close it's a shell.</p>
<p style="margin-top:12px">The wordmark's round letters are drawn on the same curve, and the strokes end in flat cuts, so the name feels as precise as the mark.</p></div>
<div style="display:grid;justify-items:center">${constr}<div class="label">Dashed: the squircle the shell grows into, then the same curve at 1/2.8 and 1/2.8² of its size. Solid: the shell's outline.</div></div></section>
<div class="g2"><section class="card stage"><img src="svg/moodshell-logo-stacked.svg" alt="Moodshell stacked logo" style="width:250px"></section>
<section class="card stage dark"><div style="width:min(460px,100%)">${inl('moodshell-logo-horizontal-light.svg').replace('<svg','<svg style="width:100%;height:auto"')}</div></section></div>
<section class="card"><h1>App icon and small sizes</h1><div class="row" style="margin-top:18px">
<img src="svg/moodshell-app-icon.svg" alt="App icon: pink shell on ink" width="180"><img src="svg/moodshell-app-icon-conch.svg" alt="App icon: ink shell on pink" width="180">
<div class="row px"><img src="png/app-icon-48.png" alt="App icon at 48 pixels" width="48"><img src="png/app-icon-32.png" alt="App icon at 32 pixels" width="32"><img src="png/favicon-32.png" alt="Favicon at 32 pixels" width="32"><img src="png/favicon-16.png" alt="Favicon at 16 pixels" width="16"></div>
<div class="row px"><img src="png/favicon-16.png" alt="Favicon at 16 pixels, zoomed" width="96"><img src="png/app-icon-32.png" alt="App icon at 32 pixels, zoomed" width="96"></div></div>
<div class="label">Real pixels on the left, the same PNGs zoomed on the right. At 16 px the favicon uses fewer turns and a wider seam so the coil survives.</div></section>
<section class="card"><h1>One colour</h1><div class="g4" style="margin-top:18px">
<div class="stage" style="min-height:150px;background:#fff;border-radius:16px">${M('#000',76)}</div><div class="stage" style="min-height:150px;background:#000;border-radius:16px">${M('#fff',76)}</div>
<div class="stage" style="min-height:150px;background:${C.conch};border-radius:16px">${M(C.ink,76)}</div><div class="stage" style="min-height:150px;background:url(../../assets/tpl-lofi-room.jpg) center/cover;border-radius:16px">${M('#fff',76)}</div></div></section>
<section class="card"><h1>The mark wears the mood</h1><p>The shape never changes. Each template recolours it, so the logo matches whatever mood the user picked.</p><div class="g4" style="margin-top:18px">
${moods.map(([n,fg,bg,tx])=>`<div class="mood" style="background:${bg};color:${tx}">${M(fg,64)}<b style="font-size:14px">${n}</b><span style="font:12px ui-monospace,Consolas,monospace">Mark ${fg} on ${bg}: ${ratio(fg,bg)}:1</span></div>`).join('')}</div></section>
<div class="g2"><section class="card"><h1>Clear space and minimum size</h1><div style="margin-top:18px"><span class="clear" style="padding:${(78*0.25*360/558).toFixed(1)}px"><img src="svg/moodshell-logo-horizontal.svg" alt="Moodshell logo with its clear space marked" style="width:360px;height:auto"></span></div>
<div class="label">Keep free space around the logo equal to a quarter of the mark's height. Smallest sizes: horizontal logo 24 px tall, mark 20 px. Below 20 px, use favicon-16.svg.</div></section>
<section class="card"><h1>Colour</h1><div class="sw" style="margin-top:18px"><div style="background:${C.conch};color:${C.ink}">Conch ${C.conch}</div><div style="background:${C.ink};color:${C.paper}">Ink ${C.ink}</div><div style="background:${C.paper};color:${C.ink};outline:1px solid #ddd5cb">Paper ${C.paper}</div></div>
<div class="label">Conch is the pink inside a conch shell, the only accent. On light backgrounds the mark uses Conch Deep ${C.conchDeep}. Conch on ink ${ratio(C.conch,C.ink)}:1 · Conch Deep on paper ${ratio(C.conchDeep,C.paper)}:1 · Ink on paper ${ratio(C.ink,C.paper)}:1</div></section></div>
</main></html>`;
writeFileSync(new URL('./board.html',import.meta.url),html); console.log('board ok');
