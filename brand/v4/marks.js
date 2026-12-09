/* Moodshell logo exploration: six simple marks on the same tile, drawn in a 1024 box. */
const MOOD = {
  study:  { a: '#5aa2ff', b: '#1d4fd6' },
  gaming: { a: '#1b2440', b: '#0a0f1d' },
  cozy:   { a: '#ffc06a', b: '#e2661f' },
  anime:  { a: '#ff9ccb', b: '#e2407f' },
};
function squircle(s = 1024, n = 5) { // iOS-like superellipse
  const h = s / 2, pts = [];
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
    pts.push(`${(h + Math.sign(c) * Math.abs(c) ** (2 / n) * h).toFixed(1)} ${(h + Math.sign(sn) * Math.abs(sn) ** (2 / n) * h).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}
const TILE = squircle();
const W = '#ffffff', NAVY = '#0b1b3a';
let markN = 0;

// each glyph takes the mood, so the mark can change with it
const GLINT = (x, y, r = 12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
const GLYPHS = {
  // the screen has a face; the eyes change with the mood
  look: (mood) => {
    const L = 427, R = 603, top = 356, pill = (cx) => `<rect x="${cx - 75}" y="${top}" width="150" height="300" rx="75"/>`;
    if (mood === 'cozy') return `<g fill="none" stroke="${W}" stroke-width="60" stroke-linecap="round"><path d="M377 560Q427 400 477 560"/><path d="M553 560Q603 400 653 560"/></g>`;
    const eyes = mood === 'gaming'
      ? `<clipPath id="lgl"><polygon points="330,330 520,420 520,700 330,700"/></clipPath><clipPath id="lgr"><polygon points="510,420 700,330 700,700 510,700"/></clipPath><g fill="${W}"><g clip-path="url(#lgl)">${pill(L)}</g><g clip-path="url(#lgr)">${pill(R)}</g></g>`
      : `<g fill="${W}">${pill(L)}${pill(R)}</g>`;
    const [dx, dy, r] = { study: [22, -74, 42], gaming: [10, 0, 40], anime: [0, -20, 66] }[mood];
    const pupils = `<g fill="${NAVY}"><circle cx="${L + dx}" cy="${506 + dy}" r="${r}"/><circle cx="${R + dx}" cy="${506 + dy}" r="${r}"/></g>`;
    const glints = mood === 'anime' ? GLINT(L - 18, 506 + dy - 20, 18) + GLINT(R - 18, 506 + dy - 20, 18) + GLINT(L + 20, 506 + dy + 18, 8) + GLINT(R + 20, 506 + dy + 18, 8) : GLINT(L + dx + 13, 506 + dy - 13) + GLINT(R + dx + 13, 506 + dy - 13);
    return eyes + pupils + glints;
  },
  // the m of mood; its two arches are eyelids with pupils under them
  meyes: (mood) => {
    const m = `<path d="M300 690V470A106 106 0 0 1 512 470V690M512 470A106 106 0 0 1 724 470V690" fill="none" stroke="${W}" stroke-width="96" stroke-linecap="round" stroke-linejoin="round"/>`;
    const C = [406, 618];
    if (mood === 'cozy') // closed, content
      return m + `<g fill="none" stroke="${W}" stroke-width="36" stroke-linecap="round">${C.map((x) => `<path d="M${x - 40} 520Q${x} 572 ${x + 40} 520"/>`).join('')}</g>`;
    if (mood === 'gaming') // focused: lids come down flat
      return m + `<g fill="${W}">${C.map((x) => `<path d="M${x - 50} 512A50 50 0 0 0 ${x + 50} 512Z"/>`).join('')}</g>`;
    if (mood === 'anime') // big shiny eyes
      return m + C.map((x) => `<circle cx="${x}" cy="528" r="54" fill="${W}"/><circle cx="${x + 4}" cy="534" r="36" fill="${NAVY}"/>${GLINT(x - 8, 518, 13)}${GLINT(x + 16, 548, 6)}`).join('');
    return m + `<g fill="${W}">${C.map((x) => `<circle cx="${x + 12}" cy="506" r="48"/>`).join('')}</g>`; // study: a glance up and right
  },
  // explored and dropped: kept so the board can show them small
  peek: () => `<g fill="${W}"><rect x="342" y="560" width="156" height="560" rx="78"/><rect x="526" y="560" width="156" height="560" rx="78"/></g><g fill="${NAVY}"><circle cx="434" cy="636" r="44"/><circle cx="618" cy="636" r="44"/></g>`,
  dome: () => `<path d="M212 560A300 300 0 0 1 812 560Z" fill="${W}" stroke="${W}" stroke-width="40" stroke-linejoin="round"/><g fill="${W}"><path d="M402 616H494V706A46 46 0 0 1 402 706Z"/><path d="M530 616H622V706A46 46 0 0 1 530 706Z"/></g><g fill="${NAVY}"><circle cx="456" cy="690" r="26"/><circle cx="584" cy="690" r="26"/></g>`,
  // an m whose second arch is bigger, the way a shell grows
  grow: () => `<path d="M290 700V540A88 88 0 0 1 466 540V700M466 700V460A140 140 0 0 1 746 460V700" fill="none" stroke="${W}" stroke-width="92" stroke-linecap="round" stroke-linejoin="round"/>`,
  // turn the dial to change the mood: the knob sits at a different angle for each one
  dial: (mood) => {
    const a = { study: -45, gaming: 0, cozy: 135, anime: -135 }[mood] * Math.PI / 180;
    return `<circle cx="512" cy="512" r="250" fill="none" stroke="${W}" stroke-width="84"/><circle cx="${(512 + 132 * Math.cos(a)).toFixed(1)}" cy="${(512 + 132 * Math.sin(a)).toFixed(1)}" r="52" fill="${W}"/>`;
  },
};

function mark(kind, mood = 'study') {
  const u = 'k' + (++markN), m = MOOD[mood];
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible"><defs>
<linearGradient id="${u}g" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${m.a}"/><stop offset="1" stop-color="${m.b}"/></linearGradient>
<linearGradient id="${u}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="${u}d" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000" flood-opacity=".2"/></filter>
<clipPath id="${u}c"><path d="${TILE}"/></clipPath></defs>
<path d="${TILE}" fill="url(#${u}g)"/><path d="${TILE}" fill="url(#${u}sh)"/>
<path d="${TILE}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="6"/>
<g clip-path="url(#${u}c)"><g filter="url(#${u}d)">${GLYPHS[kind](mood).replace(/id="(lg[lr])"/g, `id="${u}$1"`).replace(/url\(#(lg[lr])\)/g, `url(#${u}$1)`)}</g></g></svg>`;
}

// agent for direction A: the m itself, free-standing, walking on its three legs
function agentM() {
  const u = 'g' + (++markN);
  return `<svg viewBox="200 300 624 520" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible"><defs>
<linearGradient id="${u}b" gradientUnits="userSpaceOnUse" x1="300" y1="360" x2="720" y2="740"><stop offset="0" stop-color="#7db8ff"/><stop offset="1" stop-color="#1d4fd6"/></linearGradient>
<filter id="${u}s" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter></defs>
<ellipse cx="512" cy="760" rx="250" ry="22" fill="#000" opacity=".5" filter="url(#${u}s)"/>
<path d="M300 690V470A106 106 0 0 1 512 470V690M512 470A106 106 0 0 1 724 470V690" fill="none" stroke="url(#${u}b)" stroke-width="96" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="#fff"><circle cx="418" cy="506" r="48"/><circle cx="630" cy="506" r="48"/></g></svg>`;
}
