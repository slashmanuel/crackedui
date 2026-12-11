// Builds board.html (the brand sheet) from the same geometry as build.mjs.
import { writeFileSync, readFileSync } from 'node:fs';
import { C, markPath, wordPath } from './build.mjs';
const lum = h => { const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const ratio = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return ((x+.05)/(y+.05)).toFixed(1); };
const svgFile = n => readFileSync(new URL(`./svg/${n}`, import.meta.url), 'utf8').replace(/<title[^<]*<\/title>/,'').replace('aria-labelledby="t"','aria-label="Moodshell logo"');
const M = (fill, h) => `<svg viewBox="0 0 13 8" height="${h}" aria-hidden="true"><path d="${markPath()}" fill="${fill}"/></svg>`;
const moods = [['Study','#2563eb','#f4f6fb','#1d4ed8'],['Gaming','#5fe3cf','#070b16','#5fe3cf'],['Cozy','#f2a541','#2a1c14','#f2a541'],['Anime','#e8457f','#fff1f6','#a3224f']];
// construction: Fibonacci squares + golden spiral over the mark
const sq = [[0,0,8,8],[8,0,5,5],[10,5,3,3],[8,5,2,3]];
const constr = `<svg viewBox="-0.6 -0.6 14.2 9.2" style="width:min(520px,100%);height:auto" aria-hidden="true"><path d="${markPath()}" fill="${C.blue}" opacity=".16"/>
${sq.map(([x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${C.ink}" stroke-width=".03"/><text x="${x+w/2}" y="${y+h/2+.18}" font-size="${Math.max(.4,w/9)}" text-anchor="middle" fill="${C.ink}" opacity=".7">${w===h?w:w+'×'+h}</text>`).join('')}
<path d="M0 8A8 8 0 0 1 8 0A5 5 0 0 1 13 5A3 3 0 0 1 10 8A2 2 0 0 1 8 6A1 1 0 0 1 9 5" fill="none" stroke="#e8457f" stroke-width=".06"/></svg>`;
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Moodshell logo</title><style>
:root{--ink:${C.ink};--blue:${C.blue}}*{box-sizing:border-box}body{margin:0;background:#e9edf4;color:var(--ink);font:14px/1.45 -apple-system,"Segoe UI",system-ui,sans-serif}
main{max-width:1180px;margin:0 auto;padding:48px 32px 80px;display:grid;gap:22px}
.card{background:#fff;border-radius:20px;padding:32px}.dark{background:var(--ink);color:#fff}
h1{font-size:15px;margin:0 0 4px;font-weight:600}p{margin:0;color:rgba(11,27,58,.62);max-width:62ch}.dark p{color:rgba(255,255,255,.6)}
.label{font-size:12px;letter-spacing:.02em;color:rgba(11,27,58,.55);margin-top:12px}.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}.grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}img,svg{max-width:100%}
.stage{display:grid;place-items:center;min-height:220px}.row{display:flex;gap:28px;align-items:flex-end;flex-wrap:wrap}
.px img{image-rendering:pixelated}.mood{border-radius:16px;padding:22px;display:grid;gap:14px;justify-items:start}
.sw{display:flex;gap:12px}.sw div{flex:1;border-radius:14px;padding:14px;color:#fff;font:12px ui-monospace,Consolas,monospace;min-height:90px;display:flex;align-items:flex-end}
.idea{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:32px;align-items:center}.clear{position:relative;display:inline-block;padding:30px;outline:1px dashed rgba(232,69,127,.7)}
@media(max-width:760px){.grid2,.grid4,.idea{grid-template-columns:minmax(0,1fr)}.card{padding:22px}.sw{flex-wrap:wrap}main{padding:20px 14px}}
</style><main>
<section class="card stage" style="min-height:260px"><img src="svg/moodshell-logo-horizontal.svg" alt="Moodshell logo" style="width:min(720px,100%)"></section>
<section class="card idea"><div><h1>The idea</h1><p>Four window tiles in the Fibonacci layout that tiling window managers call "spiral" or "dwindle". The outer corner of each tile rounds along the golden spiral, so together the windows draw a shell. Windows, a shell, and a mood that changes colour.</p>
</div><div>${constr}<div class="label">Construction: squares of 8, 5 and 3 units, then the 2 and two 1 squares merge into one 2×3 tile. Gaps 0.55 units. Window corners 0.85 units. Each spiral corner equals the tile size minus a window corner.</div></section>
<div class="grid2"><section class="card stage"><img src="svg/moodshell-logo-stacked.svg" alt="Moodshell stacked logo" style="width:260px"></section>
<section class="card stage dark"><div style="color:#fff;width:min(440px,100%)">${svgFile('moodshell-logo-horizontal-mono.svg').replace('<svg','<svg style="width:100%;height:auto"')}</div></section></div>
<section class="card"><h1>App icon and small sizes</h1><div class="row" style="margin-top:18px">
<img src="svg/moodshell-app-icon.svg" alt="App icon, blue" width="180"><img src="svg/moodshell-app-icon-dark.svg" alt="App icon, dark" width="180">
<div class="row px"><img src="png/app-icon-48.png" alt="App icon at 48 pixels" width="48"><img src="png/app-icon-32.png" alt="App icon at 32 pixels" width="32"><img src="png/favicon-32.png" alt="Favicon at 32 pixels" width="32"><img src="png/favicon-16.png" alt="Favicon at 16 pixels" width="16"></div>
<div class="row px"><img src="png/favicon-16.png" alt="Favicon at 16 pixels, zoomed" width="96"><img src="png/app-icon-32.png" alt="App icon at 32 pixels, zoomed" width="96"></div></div>
<div class="label">Real pixels on the left, the same PNGs zoomed 6× and 3× on the right. At 16 px the favicon drops to three tiles so it stays crisp.</div></section>
<section class="card"><h1>One colour</h1><div class="grid4" style="margin-top:18px">
<div class="stage" style="min-height:140px;background:#fff;border:1px solid #e3e7ef;border-radius:16px">${M('#000',60)}</div><div class="stage" style="min-height:140px;background:#000;border-radius:16px">${M('#fff',60)}</div>
<div class="stage" style="min-height:140px;background:var(--blue);border-radius:16px">${M('#fff',60)}</div><div class="stage" style="min-height:140px;background:url(../assets/tpl-lofi-room.jpg) center/cover;border-radius:16px">${M('#fff',60)}</div></div></section>
<section class="card"><h1>The mark wears the mood</h1><p>The shape never changes. Each template recolours it, so the logo matches whatever mood the user is in.</p><div class="grid4" style="margin-top:18px">
${moods.map(([n,fg,bg,tx])=>`<div class="mood" style="background:${bg};color:${tx}">${M(fg,52)}<b style="font-size:13px">${n}</b><span style="font:12px ui-monospace,Consolas,monospace">Mark ${fg} on ${bg}: ${ratio(fg,bg)}:1</span></div>`).join('')}</div></section>
<div class="grid2"><section class="card"><h1>Clear space and minimum size</h1><div style="margin-top:18px"><span class="clear" style="max-width:100%;padding:${(84*3/8*360/601.5).toFixed(1)}px"><img src="svg/moodshell-logo-horizontal.svg" alt="Moodshell logo with its clear space marked" style="height:auto;width:360px;max-width:100%"></span></div>
<div class="label">Keep free space around the logo equal to the 3-unit tile (3/8 of the mark's height). Smallest sizes: horizontal logo 24 px tall, full mark 24 px wide. Below that, use the three-tile favicon (favicon-16.svg), which is drawn on the pixel grid for 16 px.</div></section>
<section class="card"><h1>Colour</h1><div class="sw" style="margin-top:18px"><div style="background:${C.blue}">Blue ${C.blue}</div><div style="background:${C.ink}">Ink ${C.ink}</div><div style="background:${C.teal};color:${C.ink}">Teal ${C.teal}</div></div>
<div class="label">Blue on white ${ratio(C.blue,'#ffffff')}:1 · Ink on white ${ratio(C.ink,'#ffffff')}:1 · Teal on ink ${ratio(C.teal,C.ink)}:1</div></section></div>
</main></html>`;
writeFileSync(new URL('./board.html', import.meta.url), html);
console.log('board ok');
