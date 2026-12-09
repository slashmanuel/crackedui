/* Moodshell crab, drawing v2: one pearl shell silhouette with crisp seams, mother-of-pearl rim, glowing eyes, pincers, jointed legs.
   crabSVG(mood, {tile, glow}) returns an <svg> string in a 1024 box. */
const MOODS = {
  study:  { s: ['#ffffff', '#e2ecff', '#9fbcf2'], shade: '#1c46c9', glow: '#3b82ff' },
  gaming: { s: ['#eafffb', '#80f0dc', '#1fa38d'], shade: '#0b5e52', glow: '#2fe0c4' },
  cozy:   { s: ['#fff3df', '#ffc46b', '#d27a17'], shade: '#874710', glow: '#ffa935' },
  anime:  { s: ['#fff1f7', '#ff9fc4', '#de4a83'], shade: '#8f1f4b', glow: '#ff5c9d' },
};
// shell whorls back to front: [cx, cy, rx, ry, rotate]
const WH = [[847, 230, 30, 24, 40], [818, 266, 64, 44, 40], [770, 324, 112, 74, 40], [700, 410, 178, 112, 40], [540, 600, 300, 258, -14]];
const ell = ([cx, cy, rx, ry, r], extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${cx} ${cy})" ${extra}/>`;
const HOLE = [424, 652, 162, 152, -12];
const CLAW = 'M-40 30C-56 2-46-36-10-46C12-52 32-62 54-72C62-76 68-66 61-59C46-45 32-35 16-27L20-19C40-24 60-27 72-23C81-20 80-10 72-6C52 7 22 41-10 47C-28 51-38 43-40 30Z';
const rad = (d) => d * Math.PI / 180;
function arc(cx, cy, rx, ry, rot, a0, a1) {
  const p = (a) => { const x = rx * Math.cos(rad(a)), y = ry * Math.sin(rad(a)), r = rad(rot);
    return `${(cx + x * Math.cos(r) - y * Math.sin(r)).toFixed(1)} ${(cy + x * Math.sin(r) + y * Math.cos(r)).toFixed(1)}`; };
  return `M${p(a0)}A${rx} ${ry} ${rot} ${a1 - a0 > 180 ? 1 : 0} 1 ${p(a1)}`;
}
let crabN = 0;
function crabSVG(mood = 'study', { tile = false, glow = true } = {}) {
  const u = 'm' + (++crabN), m = MOODS[mood];
  const legsBack = '<path d="M286 742L216 758L184 830"/><path d="M572 758L642 768L678 834"/><path d="M300 770L236 798L210 872"/><path d="M552 788L612 808L638 872"/>';
  const legsFront = '<path d="M322 800L276 842L266 896"/><path d="M522 812L562 852L566 900"/>';
  const crab = `
${glow ? `<ellipse cx="548" cy="900" rx="320" ry="60" fill="${m.glow}" opacity=".55" filter="url(#${u}b40)"/>` : ''}
<ellipse cx="548" cy="902" rx="280" ry="26" fill="#000" opacity="${tile ? .18 : .5}" filter="url(#${u}b14)"/>
<g fill="none" stroke="#163aa6" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">${legsBack}</g>
<g fill="url(#${u}s)">${WH.map((w) => ell(w)).join('')}</g>
<g clip-path="url(#${u}sc)">
  ${ell([700, 800, 320, 180, -10], `fill="${m.shade}" opacity=".42" filter="url(#${u}b40)"`)}
  ${ell([880, 330, 110, 170, 0], `fill="${m.shade}" opacity=".28" filter="url(#${u}b40)"`)}
  ${ell([440, 420, 220, 110, -25], `fill="#fff" opacity=".9" filter="url(#${u}b40)"`)}
  ${ell([690, 310, 90, 34, -50], `fill="#fff" opacity=".75" filter="url(#${u}b14)"`)}
  <path d="${arc(540, 600, 236, 198, -14, -80, 70)}" fill="none" stroke="${m.shade}" stroke-opacity=".16" stroke-width="12" stroke-linecap="round"/>
</g>
${[0, 1, 2, 3].map((k) => `<g clip-path="url(#${u}w${k})">${ell(WH[k + 1], `fill="none" stroke="${m.shade}" stroke-opacity=".55" stroke-width="7"`)}</g>`).join('')}
${ell([424, 652, 190, 180, -12], `fill="url(#${u}n)"`)}
${ell(HOLE, `fill="url(#${u}h)"`)}
<g clip-path="url(#${u}hc)">${ell([424, 586, 190, 110, -12], `fill="#000" opacity=".45" filter="url(#${u}b14)"`)}</g>
<g clip-path="url(#${u}hc)">
  ${ell([432, 790, 158, 100, -6], `fill="url(#${u}c)"`)}
  ${ell([400, 742, 70, 26, -12], `fill="#fff" opacity=".28" filter="url(#${u}b8)"`)}
</g>
<g fill="none" stroke="#4d8dff" stroke-width="9" stroke-linecap="round"><path d="M424 714C418 600 352 470 228 404"/><path d="M440 714C446 600 506 458 610 358"/></g>
<g fill="#4d8dff"><circle cx="228" cy="404" r="11"/><circle cx="610" cy="358" r="11"/></g>
<g fill="#3a7bff"><rect x="368" y="640" width="24" height="110" rx="12"/><rect x="470" y="640" width="24" height="110" rx="12"/></g>
<g fill="#7cc0ff" opacity=".6" filter="url(#${u}b14)"><rect x="350" y="556" width="58" height="114" rx="29"/><rect x="452" y="556" width="58" height="114" rx="29"/></g>
<g fill="url(#${u}e)"><rect x="350" y="556" width="58" height="114" rx="29"/><rect x="452" y="556" width="58" height="114" rx="29"/></g>
<g fill="none" stroke="#2f6df0" stroke-width="24" stroke-linecap="round" stroke-linejoin="round">${legsFront}</g>
<g fill="url(#${u}c)" stroke="url(#${u}c)" stroke-width="6" stroke-linejoin="round">
  <path d="${CLAW}" transform="translate(300 800) scale(-1.22 1.22) rotate(-18)"/>
  <path d="${CLAW}" transform="translate(552 806) scale(1.22) rotate(-18)"/>
</g>
<g fill="#fff" opacity=".35" filter="url(#${u}b8)"><ellipse cx="286" cy="782" rx="22" ry="12" transform="rotate(34 286 782)"/><ellipse cx="566" cy="788" rx="22" ry="12" transform="rotate(-34 566 788)"/></g>`;
  const defs = `
<linearGradient id="${u}s" gradientUnits="userSpaceOnUse" x1="330" y1="250" x2="820" y2="860"><stop offset="0" stop-color="${m.s[0]}"/><stop offset=".5" stop-color="${m.s[1]}"/><stop offset="1" stop-color="${m.s[2]}"/></linearGradient>
<linearGradient id="${u}n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7fb"/><stop offset=".35" stop-color="#ffd6ea"/><stop offset=".68" stop-color="#dde2ff"/><stop offset="1" stop-color="#c6f4ec"/></linearGradient>
<radialGradient id="${u}h" cx=".6" cy=".32" r=".9"><stop offset="0" stop-color="#253d82"/><stop offset=".55" stop-color="#0e1a45"/><stop offset="1" stop-color="#050a1c"/></radialGradient>
<linearGradient id="${u}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bfe0ff"/></linearGradient>
<linearGradient id="${u}c" x1=".1" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#7db2ff"/><stop offset=".45" stop-color="#3a7bff"/><stop offset="1" stop-color="#1846c8"/></linearGradient>
<clipPath id="${u}sc">${WH.map((w) => ell(w)).join('')}</clipPath>
<clipPath id="${u}hc">${ell(HOLE)}</clipPath>
${[0, 1, 2, 3].map((k) => `<clipPath id="${u}w${k}">${ell(WH[k])}</clipPath>`).join('')}
<filter id="${u}b40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
<filter id="${u}b14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="${u}b8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
${tile ? `<linearGradient id="${u}bg" x1=".2" y1="1" x2=".8" y2="0"><stop offset="0" stop-color="#1E6BFF"/><stop offset="1" stop-color="#7AD7FF"/></linearGradient>
<radialGradient id="${u}sp" cx=".78" cy=".18" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="${u}t"><rect width="1024" height="1024" rx="230"/></clipPath>` : ''}`;
  const body = tile
    ? `<g clip-path="url(#${u}t)"><rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sp)"/><g transform="translate(512 520) scale(.84) translate(-552 -560)">${crab}</g></g>`
    : `<g transform="translate(512 512) scale(.96) translate(-558 -556)">${crab}</g>`;
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible"><defs>${defs}</defs>${body}</svg>`;
}
// map a point in the crab's drawing space to the element's own pixel box (for callout lines)
const crabPoint = (x, y, size) => [(512 + 0.96 * (x - 558)) * size / 1024, (512 + 0.96 * (y - 556)) * size / 1024];
