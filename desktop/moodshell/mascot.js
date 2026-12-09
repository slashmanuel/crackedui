/* Copied from crackedui/brand/v7/spiral.js (the Moodshell mascot). Keep the two in step. */
/* Moodshell mascot: a round spiral shell in the CrackedUI cloud's style (frosted white, same inner-shadow filter,
   blue eyes). The spiral groove and the shell's opening take the mood color. spiralSVG(opts) returns an <svg> string
   in a 1024 box. */
const MOOD = { study: '#4d8dff', gaming: '#2fe0c4', cozy: '#ffa935', anime: '#ff5c9d' };
const TAU = Math.PI * 2;
const f = (v) => v.toFixed(1);

// log spiral that grows by g per turn. The opening sits on the ray at angle rot; the shell is mirrored so the lip
// is at the lower left (a lower-right tail reads as a magnifier or a Q).
function spiralGeo({ cx = 512, cy = 446, R = 430, g = 2.45, rot = Math.PI / 4, turns = 1.85, skip = 0 } = {}) {
  const rad = (t) => R * Math.pow(g, t / TAU);
  const at = (r, a) => [cx - r * Math.cos(a), cy + r * Math.sin(a)];
  const P = (t) => at(rad(t), rot - t);
  let out = '', groove = '';
  for (let t = -TAU; t <= 0.001; t += 0.03) { const [x, y] = P(t); out += (out ? 'L' : 'M') + f(x) + ' ' + f(y); }
  for (let t = -TAU - skip; t >= -TAU * (1 + turns); t -= 0.03) { const [x, y] = P(t); groove += (groove ? 'L' : 'M') + f(x) + ' ' + f(y); }
  // growth ribs across the back of the outer whorl, away from the face; each bends a little like a nautilus line
  let ribs = '';
  for (let i = 0; i < 6; i++) {
    const t = -TAU * 0.8 + i * TAU * 0.075, a = rot - t, ri = rad(t - TAU) * 1.12, ro = rad(t) * 0.93;
    const [x0, y0] = at(ri, a), [x1, y1] = at(ro, a), [qx, qy] = at((ri + ro) / 2, a - 0.07);
    ribs += `M${f(x0)} ${f(y0)}Q${f(qx)} ${f(qy)} ${f(x1)} ${f(y1)}`;
  }
  // lip: a small rounded flare over the opening, centered on the ray between the inner and outer whorl
  const r0 = R / g, mid = (R + r0) / 2, [lx, ly] = at(mid, rot);
  const lip = { cx: lx, cy: ly, rx: (R - r0) / 2 + 4, ry: (R - r0) * 0.24, deg: 180 - (rot * 180) / Math.PI };
  // eyes sit in the widest part of the outer whorl, a quarter turn back from the opening
  const te = -Math.PI / 4.4, ro = rad(te), re = (ro + ro / g) / 2;
  return { out: out + 'Z', groove, ribs, lip, eye: at(re, rot - te) };
}

let spiralN = 0;
/* tile: the app icon.  small: the 32 px drawing (shorter swirl, bigger eyes).  tiny: the 16 px drawing (no face,
   just the shell and a bold swirl, because two dots under a swirl read as a lock).  dark: dark-mode tile.
   eyes: pill | happy | closed.  look: [dx, dy] eye offset for pointer following. */
function spiralSVG({ mood = 'study', tile = false, small = false, tiny = false, dark = false, eyes = 'pill', look = [0, 0], part = 'all' } = {}) {
  const u = `sp${++spiralN}`, glow = MOOD[mood], lite = small || tiny;
  const G = spiralGeo(tiny ? { turns: 0.9, skip: 0.4 } : small ? { turns: 1.25, skip: 1.6 } : {});
  // short ovals with a sparkle, not tall bars: two equal bars read as a pause button
  const ew = small ? 124 : tile ? 76 : 64, eh = small ? 150 : tile ? 100 : 88, gap = small ? 44 : eyes === 'pill' ? 44 : 66;
  const [ex, ey] = [G.eye[0] + 18 + look[0], G.eye[1] + (small ? 10 : -4) + look[1]];
  const xs = [ex - gap / 2 - ew, ex + gap / 2];
  const pills = xs.map((x) => `<rect x="${f(x)}" y="${f(ey - eh / 2)}" width="${ew}" height="${eh}" rx="${ew / 2}"/>`).join('');
  const sparks = xs.map((x) => `<circle cx="${f(x + ew * .64)}" cy="${f(ey - eh * .2)}" r="${f(ew * .2)}"/>`).join('');
  const blush = xs.map((x, i) => `<ellipse cx="${f(i ? x + ew + 32 : x - 32)}" cy="${f(ey + eh * .5)}" rx="38" ry="20"/>`).join('');
  const arcs = (dir) => xs.map((x) => `<path d="M${f(x - 10)} ${f(ey + 6)}Q${f(x + ew / 2)} ${f(ey + 6 + dir)} ${f(x + ew + 10)} ${f(ey + 6)}"/>`).join('');
  const eyeArt = tiny ? '' : (small ? '' : `<g fill="#ff8fb3" opacity=".38" filter="url(#${u}s)">${blush}</g>`) + (eyes === 'pill' ? `<g fill="url(#${u}e)">${pills}</g><g fill="#fff">${sparks}</g>`
    : `<g fill="none" stroke="url(#${u}e)" stroke-width="${small ? 40 : 30}" stroke-linecap="round">${arcs(eyes === 'happy' ? -50 : 36)}</g>`);
  const L = G.lip, rotL = `transform="rotate(${f(L.deg)} ${f(L.cx)} ${f(L.cy)})"`;
  const bodyShape = `<path d="${G.out}"/><ellipse cx="${f(L.cx)}" cy="${f(L.cy)}" rx="${f(L.rx)}" ry="${f(L.ry)}" ${rotL}/>`;
  // the opening: a recess inside the lip, lit in the mood color (a tail with no hole reads as a ghost)
  const mouth = tiny ? '' : `<ellipse cx="${f(L.cx)}" cy="${f(L.cy)}" rx="${f(L.rx * .6)}" ry="${f(L.ry * .4)}" ${rotL} fill="url(#${u}o)"/>`;
  const gw = tiny ? 116 : small ? 60 : 34;

  const defs = `
<linearGradient id="${u}b" gradientUnits="userSpaceOnUse" x1="260" y1="120" x2="760" y2="900"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfe0ff"/></linearGradient>
<linearGradient id="${u}e" x1="0" y1="0" x2="0" y2="1">${tile ? '<stop offset="0" stop-color="#3f7dff"/><stop offset="1" stop-color="#1640c4"/>' : '<stop offset="0" stop-color="#7cc0ff"/><stop offset="1" stop-color="#3a7bff"/>'}</linearGradient>
<radialGradient id="${u}o" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="${glow}" stop-opacity=".8"/><stop offset=".7" stop-color="${glow}" stop-opacity=".4"/><stop offset="1" stop-color="#b3c8f3"/></radialGradient>
<clipPath id="${u}c">${bodyShape}</clipPath>
<filter id="${u}f" x="-20%" y="-20%" width="140%" height="140%">
<feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
<feGaussianBlur in="inv" stdDeviation="20" result="invb"/>
<feOffset in="invb" dx="-16" dy="-22" result="sh"/><feComposite in="sh" in2="SourceAlpha" operator="in" result="shIn"/>
<feFlood flood-color="#1c46c9" flood-opacity=".42"/><feComposite in2="shIn" operator="in" result="shade"/>
<feOffset in="invb" dx="12" dy="16" result="hl"/><feComposite in="hl" in2="SourceAlpha" operator="in" result="hlIn"/>
<feFlood flood-color="#fff" flood-opacity=".95"/><feComposite in2="hlIn" operator="in" result="hilite"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="hilite"/></feMerge></filter>
<filter id="${u}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="28"/></filter>
<filter id="${u}s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="${u}h" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3"/></filter>
${tile ? `<linearGradient id="${u}bg" x1=".2" y1="1" x2=".8" y2="0">${dark ? '<stop offset="0" stop-color="#0b1b3a"/><stop offset="1" stop-color="#1d3f86"/>' : '<stop offset="0" stop-color="#1E6BFF"/><stop offset="1" stop-color="#7AD7FF"/>'}</linearGradient>
<radialGradient id="${u}sp" cx=".78" cy=".18" r=".6"><stop offset="0" stop-color="#fff" stop-opacity="${dark ? .16 : .2}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="${u}t"><rect width="1024" height="1024" rx="230"/></clipPath>` : ''}`;

  // groove and ribs: soft shaded channels with a white rim on the lower-right edge; the groove carries the mood color
  const groove = `<g clip-path="url(#${u}c)"><g class="spin" fill="none" stroke-linecap="round">
${lite ? '' : `<path d="${G.ribs}" stroke="#1c46c9" stroke-opacity=".13" stroke-width="16" filter="url(#${u}s)"/><path d="${G.ribs}" transform="translate(6 8)" stroke="#fff" stroke-opacity=".9" stroke-width="7" filter="url(#${u}h)"/>`}
<path d="${G.groove}" stroke="${tiny ? '#5b8ef5' : glow}" stroke-opacity="${lite ? 1 : .75}" stroke-width="${gw}"${lite ? '' : ` filter="url(#${u}s)"`}/>
${lite ? '' : `<path d="${G.groove}" transform="translate(9 11)" stroke="#fff" stroke-width="12" filter="url(#${u}h)"/>`}</g></g>`;
  const character = `
<g fill="#fff" opacity="${dark ? .14 : .38}" filter="url(#${u}g)">${bodyShape}</g>
<g opacity=".97"><g filter="url(#${u}f)" fill="url(#${u}b)">${bodyShape}</g></g>
${mouth}
${groove}
${part === 'body' ? '' : eyeArt}`;

  const body = tile
    ? `<g clip-path="url(#${u}t)"><rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sp)"/><g transform="translate(512 512) scale(${tiny ? 1.06 : small ? 1.2 : 1}) translate(-506 -512)">${character}</g></g>`
    : character;
  // part "eyes": only the face, for a layer on top of the body, so moving the eyes never re-runs the body's blur filters
  const content = part === 'eyes' ? eyeArt : body;
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible"><defs>${defs}</defs>${content}</svg>`;
}

export { MOOD, spiralGeo, spiralSVG };
