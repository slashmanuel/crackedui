/* copy of the CrackedUI cloud from landing.js (lines 25-55), for side-by-side comparison on the board */
const PUFFS = '<rect x="262" y="520" width="500" height="250" rx="125"/><circle cx="382" cy="530" r="132"/><circle cx="522" cy="452" r="170"/><circle cx="664" cy="530" r="134"/><circle cx="304" cy="640" r="112"/><circle cx="728" cy="644" r="108"/>';
let cloudN = 0;
function cloudSVG(kind) {
  const u = `cl${++cloudN}`, tile = kind === 'tile';
  // small tiles get bigger eyes so they still read at 28-30 px
  const eyes = tile
    ? '<rect x="418" y="500" width="70" height="140" rx="35"/><rect x="536" y="500" width="70" height="140" rx="35"/>'
    : '<rect x="432" y="510" width="48" height="112" rx="24"/><rect x="546" y="510" width="48" height="112" rx="24"/>';
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true" focusable="false"><defs>
${tile ? `<linearGradient id="${u}bg" x1=".2" y1="1" x2=".8" y2="0"><stop offset="0" stop-color="#1E6BFF"/><stop offset="1" stop-color="#7AD7FF"/></linearGradient>
<radialGradient id="${u}sp" cx=".78" cy=".18" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="${u}t"><rect width="1024" height="1024" rx="230"/></clipPath>` : ''}
<linearGradient id="${u}b" x1=".2" y1=".1" x2=".85" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfe0ff"/></linearGradient>
<mask id="${u}m"><rect width="1024" height="1024" fill="#fff"/>${tile ? `<g class="eyes" fill="#000">${eyes}</g>` : ''}</mask>
<filter id="${u}f" x="-20%" y="-20%" width="140%" height="140%">
<feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
<feGaussianBlur in="inv" stdDeviation="20" result="invb"/>
<feOffset in="invb" dx="-16" dy="-22" result="sh"/><feComposite in="sh" in2="SourceAlpha" operator="in" result="shIn"/>
<feFlood flood-color="#1c46c9" flood-opacity=".42"/><feComposite in2="shIn" operator="in" result="shade"/>
<feOffset in="invb" dx="12" dy="16" result="hl"/><feComposite in="hl" in2="SourceAlpha" operator="in" result="hlIn"/>
<feFlood flood-color="#fff" flood-opacity=".95"/><feComposite in2="hlIn" operator="in" result="hilite"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="hilite"/></feMerge></filter>
<filter id="${u}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="28"/></filter>
</defs><g${tile ? ` clip-path="url(#${u}t)"` : ''}>
${tile ? `<rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sp)"/>` : ''}
<g fill="#fff" opacity=".38" filter="url(#${u}g)">${PUFFS}</g>
<g opacity=".95"><g filter="url(#${u}f)"><g mask="url(#${u}m)" fill="url(#${u}b)">${PUFFS}</g></g></g>
</g></svg>${tile ? '' : `<svg class="cloud-eyes" viewBox="0 0 1024 1024" aria-hidden="true" focusable="false"><defs>
<linearGradient id="${u}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc0ff"/><stop offset="1" stop-color="#3a7bff"/></linearGradient></defs>
<g class="eyes" fill="url(#${u}e)">${eyes}</g></svg>`}`; // eyes in their own layer: moving them never re-runs the body's blur filters
}
