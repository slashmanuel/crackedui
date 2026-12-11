/* Moodshell mascot: the CrackedUI cloud's exact style (frosted white, same inner-shadow filter, blue pill eyes),
   reshaped as a clam. Two halves that meet at the corners; the almond opening between them is lit by the pearl,
   and the inside takes the mood color. shellSVG(opts) returns an <svg> string in a 1024 box. */
const MOOD = { // pearl glow, inside of the shell (dark, light)
  study:  { glow: '#4d8dff', in: ['#0b2a8a', '#2f6bf2'] },
  gaming: { glow: '#2fe0c4', in: ['#063f3b', '#14a58f'] },
  cozy:   { glow: '#ffa935', in: ['#5c2c06', '#d07414'] },
  anime:  { glow: '#ff5c9d', in: ['#5c1036', '#d13a7b'] },
};
const C = 650, XL = 232, XR = 792; // the halves meet at (XL, C) and (XR, C)
const deg = (a) => (a * Math.PI) / 180;
// top half: a fan with 7 even, shallow scallops (deep round bumps read as a cloud)
const SCALLOPS = [15, 40, 65, 90, 115, 140, 165];
const TOP = `<circle cx="512" cy="${C}" r="280"/>` + SCALLOPS.map((a) => `<circle cx="${(512 + 270 * Math.cos(deg(a))).toFixed(1)}" cy="${(C - 270 * Math.sin(deg(a))).toFixed(1)}" r="66"/>`).join('');
const BOT = `<ellipse cx="512" cy="${C}" rx="280" ry="196"/>`;
// ribs: radial grooves that end in the notches between scallops (notch radius 294); a mask fades them out before the face
const RIBS = [27.5, 52.5, 77.5, 102.5, 127.5, 152.5].map((a) => {
  const p = (r) => `${(512 + r * Math.cos(deg(a))).toFixed(1)} ${(C - r * Math.sin(deg(a))).toFixed(1)}`;
  return `M${p(96)}L${p(296)}`;
}).join('');

let shellN = 0;
/* open: 0 closed, .2 resting (a sliver of pearl), 1 talking.  eyes: pill | happy | closed.
   tile: the app icon.  small: icon drawing for 32 px and below (no ribs, no opening).  dark: dark-mode tile. */
function shellSVG({ mood = 'study', tile = false, small = false, dark = false, open = 0.2, eyes = 'pill', look = [0, 0] } = {}) {
  const u = `sh${++shellN}`, m = MOOD[mood], o = small ? 0 : open;
  // talking: the top half lifts and stretches (squash and stretch) while staying joined at the corners;
  // it opens far more than the bottom drops, like a real clam (a symmetric almond reads as an eye)
  const L = 56 * o, up = 100 * o, dn = 20 * o;
  const [lx, ly] = look, big = tile;
  const ex = big ? [402, 548] : [420, 552], ey = big ? 440 : 452, ew = big ? 74 : 52, eh = big ? 128 : 110;
  const pills = ex.map((x) => `<rect x="${x + lx}" y="${ey + ly}" width="${ew}" height="${eh}" rx="${ew / 2}"/>`).join('');
  const arcs = (dir) => `<g fill="none" stroke-width="${big ? 34 : 24}" stroke-linecap="round" STROKE>${ex.map((x) =>
    `<path d="M${x - 14} ${ey + eh / 2 + 10}Q${x + ew / 2} ${ey + eh / 2 + 10 + dir} ${x + ew + 14} ${ey + eh / 2 + 10}"/>`).join('')}</g>`;
  const eyeArt = (paint) => eyes === 'pill' ? `<g fill="${paint}">${pills}</g>` : arcs(eyes === 'happy' ? -50 : 36).replace('STROKE', `stroke="${paint}"`);
  const lens = `M${XL} ${C}Q512 ${C - 2 * up} ${XR} ${C}Q512 ${C + 2 * dn} ${XL} ${C}Z`;
  const pr = 40 + 16 * o, py = C + dn - pr * 0.05; // the pearl sits low in the bowl: its round top half shows
  const pearlFits = up + dn >= pr * 1.05 + 12; // a pearl cut flat by a narrow opening reads as a tooth

  const defs = `
<linearGradient id="${u}b" gradientUnits="userSpaceOnUse" x1="300" y1="320" x2="740" y2="880"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfe0ff"/></linearGradient>
<linearGradient id="${u}e" x1="0" y1="0" x2="0" y2="1">${big ? '<stop offset="0" stop-color="#3f7dff"/><stop offset="1" stop-color="#1640c4"/>' : '<stop offset="0" stop-color="#7cc0ff"/><stop offset="1" stop-color="#3a7bff"/>'}</linearGradient>
<linearGradient id="${u}in" gradientUnits="userSpaceOnUse" x1="0" y1="${C - up}" x2="0" y2="${C + dn}"><stop offset="0" stop-color="${m.in[0]}"/><stop offset="1" stop-color="${m.in[1]}"/></linearGradient>
<radialGradient id="${u}p" cx=".38" cy=".32" r=".78"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fbfdff"/><stop offset=".8" stop-color="${m.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${m.glow}"/></radialGradient>
<clipPath id="${u}tc"><path d="M-10 -10H1034V${C}H${XR}Q512 ${C - 2 * up} ${XL} ${C}H-10Z"/></clipPath>
<clipPath id="${u}bc"><path d="M-10 ${C}H${XL}Q512 ${C + 2 * dn} ${XR} ${C}H1034V1034H-10Z"/></clipPath>
<clipPath id="${u}lc"><path d="${lens}"/></clipPath>
<clipPath id="${u}sc">${TOP}</clipPath>
<radialGradient id="${u}rg" gradientUnits="userSpaceOnUse" cx="512" cy="${C}" r="300"><stop offset=".6" stop-color="#000"/><stop offset=".86" stop-color="#fff"/></radialGradient>
<mask id="${u}rm"><rect x="-10" y="-10" width="1044" height="1044" fill="url(#${u}rg)"/></mask>
<filter id="${u}f" x="-20%" y="-20%" width="140%" height="140%">
<feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
<feGaussianBlur in="inv" stdDeviation="20" result="invb"/>
<feOffset in="invb" dx="-16" dy="-22" result="sh"/><feComposite in="sh" in2="SourceAlpha" operator="in" result="shIn"/>
<feFlood flood-color="#1c46c9" flood-opacity=".42"/><feComposite in2="shIn" operator="in" result="shade"/>
<feOffset in="invb" dx="12" dy="16" result="hl"/><feComposite in="hl" in2="SourceAlpha" operator="in" result="hlIn"/>
<feFlood flood-color="#fff" flood-opacity=".95"/><feComposite in2="hlIn" operator="in" result="hilite"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="hilite"/></feMerge></filter>
<filter id="${u}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="28"/></filter>
<filter id="${u}pg" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="26"/></filter>
<filter id="${u}r" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="${u}rb" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="6"/></filter>
${tile ? `<linearGradient id="${u}bg" x1=".2" y1="1" x2=".8" y2="0">${dark ? '<stop offset="0" stop-color="#0b1b3a"/><stop offset="1" stop-color="#1d3f86"/>' : '<stop offset="0" stop-color="#1E6BFF"/><stop offset="1" stop-color="#7AD7FF"/>'}</linearGradient>
<radialGradient id="${u}sp" cx=".78" cy=".18" r=".6"><stop offset="0" stop-color="#fff" stop-opacity="${dark ? .16 : .35}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="${u}t"><rect width="1024" height="1024" rx="230"/></clipPath>` : ''}`;

  const top = `<g clip-path="url(#${u}tc)">${TOP}<g transform="translate(0 ${-L})">${TOP}</g></g>`, bot = `<g clip-path="url(#${u}bc)">${BOT}</g>`;
  const ribs = small ? '' : `<g clip-path="url(#${u}tc)"><g transform="translate(0 ${-L})"><g clip-path="url(#${u}sc)" mask="url(#${u}rm)" fill="none" stroke-linecap="round">
<path d="${RIBS}" stroke="#1c46c9" stroke-opacity=".2" stroke-width="22" filter="url(#${u}rb)"/>
<path d="${RIBS}" transform="translate(8 8)" stroke="#fff" stroke-width="10" filter="url(#${u}r)"/></g></g></g>`;
  const inside = o > 0 ? `<path d="${lens}" fill="url(#${u}in)"/>
<g clip-path="url(#${u}lc)"><circle cx="512" cy="${py}" r="${pr * 2.2}" fill="${m.glow}" opacity=".85" filter="url(#${u}pg)"/>
<ellipse cx="512" cy="${C - up}" rx="300" ry="${10 + up * 0.25}" fill="#000" opacity=".28" filter="url(#${u}r)"/>
${pearlFits ? `<circle cx="512" cy="${py}" r="${pr}" fill="url(#${u}p)"/><circle cx="${512 - pr * 0.34}" cy="${py - pr * 0.36}" r="${pr * 0.2}" fill="#fff"/>` : ''}</g>` : '';
  const character = `
<g fill="#fff" opacity="${dark ? .14 : .38}" filter="url(#${u}g)">${top}${bot}</g>
${inside}
<g opacity=".97"><g filter="url(#${u}f)" fill="url(#${u}b)">${bot}</g></g>
<g opacity=".97"><g filter="url(#${u}f)" fill="url(#${u}b)">${top}</g></g>
${ribs}
<g transform="translate(0 ${-L})">${eyeArt(`url(#${u}e)`)}</g>`;

  const body = tile
    ? `<g clip-path="url(#${u}t)"><rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sp)"/><g transform="translate(512 520) scale(${small ? 1.16 : 1.06}) translate(-512 -588)">${character}</g></g>`
    : `<g transform="translate(0 -76)">${character}</g>`;
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible"><defs>${defs}</defs>${body}</svg>`;
}
