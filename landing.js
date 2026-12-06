'use strict';

/* ---- change these two when the name and the invite are final ---- */
const BRAND = 'CrackedUI';
const DISCORD_URL = ''; // e.g. https://discord.gg/xxxx ; empty = buttons say the invite is coming

document.documentElement.classList.add('js');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- brand + Discord ---------- */
$$('[data-brand]').forEach((el) => { el.textContent = BRAND; });
$$('[data-discord]').forEach((a) => {
  if (DISCORD_URL) { a.href = DISCORD_URL; a.target = '_blank'; a.rel = 'noopener'; return; }
  a.addEventListener('click', (e) => { e.preventDefault(); toast('The Discord invite is coming soon.'); });
});

/* ---------- spring easing for CSS (damping 1, response 0.42) ---------- */
(() => {
  if (!CSS.supports('transition-timing-function', 'linear(0, 1)')) return;
  const k = (2 * Math.PI / 0.42) ** 2, c = 4 * Math.PI / 0.42, h = 1 / 240, pts = [];
  let x = 0, v = 0;
  for (let i = 0; i <= 168; i++) { const a = -k * (x - 1) - c * v; v += a * h; x += v * h; if (i % 12 === 0) pts.push(x.toFixed(3)); }
  document.documentElement.style.setProperty('--spring', `linear(0, ${pts.join(', ')}, 1)`);
})();

/* ---------- the cloud (same drawing as the app icon: frosted puffs, pill eyes cut out) ---------- */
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
<linearGradient id="${u}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc0ff"/><stop offset="1" stop-color="#3a7bff"/></linearGradient>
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
${tile ? '' : `<g class="eyes" fill="url(#${u}e)">${eyes}</g>`}
</g></svg>`;
}
$$('.cloud[data-cloud]').forEach((el) => { el.innerHTML = cloudSVG(el.dataset.cloud); });

/* ---------- eyes that follow the pointer, with a blink ----------
   One rAF loop that runs only while something is still moving, and only for clouds on screen. */
(() => {
  const watchers = $$('.cloud[data-eyes]').map((el) => ({ el, g: $('.eyes', el), x: -14, y: 6, tx: -14, ty: 6, s: 1, blinkAt: 0, visible: false }));
  if (!watchers.length) return;
  const paint = (w) => w.g.setAttribute('transform', `translate(${w.x.toFixed(2)} ${w.y.toFixed(2)}) translate(513 566) scale(1 ${w.s.toFixed(3)}) translate(-513 -566)`);
  watchers.forEach(paint);
  if (RM()) return; // reduced motion: eyes stay still, no blinking

  const io = new IntersectionObserver((es) => es.forEach((e) => { const w = watchers.find((v) => v.el === e.target); if (w) w.visible = e.isIntersecting; }));
  watchers.forEach((w) => io.observe(w.el));

  let px = null, py = null, raf = 0;
  const now = () => performance.now();
  const schedule = (w) => { w.blinkAt = now() + 2600 + Math.random() * 3900; };
  watchers.forEach(schedule);

  function aim() {
    if (px === null) return;
    for (const w of watchers) {
      if (!w.visible) continue;
      const r = w.el.getBoundingClientRect();
      const dx = px - (r.left + r.width * 0.5), dy = py - (r.top + r.height * 0.553);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(120, r.width * 0.9));
      w.tx = (dx / d) * 34 * k; w.ty = (dy / d) * 24 * k;
    }
  }
  function frame(t) {
    let busy = false;
    for (const w of watchers) {
      if (!w.visible) continue;
      w.x += (w.tx - w.x) * 0.18; w.y += (w.ty - w.y) * 0.18;
      if (Math.abs(w.tx - w.x) > 0.05 || Math.abs(w.ty - w.y) > 0.05) busy = true;
      const p = (t - w.blinkAt) / 180; // 0..1 while blinking
      if (p >= 0 && p <= 1) { w.s = 1 - 0.9 * Math.sin(Math.PI * p); busy = true; }
      else if (p > 1) { w.s = 1; schedule(w); }
      paint(w);
    }
    raf = busy ? requestAnimationFrame(frame) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; aim(); kick(); }, { passive: true });
  addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; aim(); kick(); }, { passive: true });
  // blinks need a tick even when the pointer is still; one cheap timer, no loop while idle
  setInterval(() => { if (!document.hidden && watchers.some((w) => w.visible && now() >= w.blinkAt)) kick(); }, 500);
})();

/* ---------- themes (free templates) ---------- */
const THEMES = {
  // each free template is a whole riced desktop: its own wallpaper, bar, widget, layout and app up front
  city: { name: 'Midnight City', use: 'For coding', wall: '/assets/tpl-midnight-city.svg', bar: 'pill', widget: 'stats', layout: 'code', order: ['terminal', 'notes', 'music'], accent: '#5cd2ff', on: '#04202e', g: ['#0b2a4a', '#1a2f6b', '#0a3a52'], base: '#060a14', win: '#0b111d', text: '#e6efff' },
  cloud: { name: 'Cloud Nine', use: 'For writing', wall: '/assets/tpl-cloud-nine.svg', bar: 'pill', widget: 'clock', layout: 'center', order: ['notes', 'music', 'terminal'], accent: '#ff6fb5', on: '#3a0d26', g: ['#e9c7ff', '#ffc9e0', '#cdb8ff'], base: '#f4dcef', win: '#fff7fb', text: '#3a2546', light: true },
  lofi: { name: 'Lo-fi Room', use: 'For music and chill', wall: '/assets/tpl-lofi-room.svg', bar: 'full', widget: 'music', layout: 'float', order: ['music', 'notes', 'terminal'], accent: '#ffb35c', on: '#2b1500', g: ['#7a3a12', '#c26a1f', '#4a220c'], base: '#2a1408', win: '#1f140d', text: '#ffeedd' },
  ink: { name: 'Ink & Paper', use: 'For deep focus', wall: '/assets/tpl-ink-paper.svg', bar: 'minimal', widget: 'thin', layout: 'half', order: ['notes', 'terminal', 'music'], accent: '#d9473a', on: '#ffffff', g: ['#f5f2ec', '#e8e4dc', '#ddd8cf'], base: '#f3f0ea', win: '#fbfaf7', text: '#1c1c1e', light: true },
};
const PAPER = { name: 'Paper', accent: '#2f6bff', on: '#ffffff', g: ['#ffffff', '#dde5f0', '#d6e0ee'], base: '#e9ecef', win: '#fbfbfc', text: '#14171c', light: true };
const STOCK = { name: 'Stock', accent: '#8a93a6', on: '#0b0d10', g: ['#262a33', '#24282f', '#1b1f26'], base: '#0b0c0f', win: '#14161b', text: '#e6e8ec' };
// a mini desktop that draws the template's own setup: wallpaper art, layout, apps
const THUMB_RECTS = { // x, y, w, h in percent of the thumbnail, in the template's app order
  dwindle: [[4, 15, 54, 64], [60, 15, 36, 31], [60, 48, 36, 31]],
  monocle: [[16, 15, 68, 64]],
  center: [[26, 40, 48, 42]],
  code: [[4, 30, 54, 50], [61, 46, 35, 34]],
  half: [[4, 15, 44, 64]],
  float: [[8, 22, 50, 48], [46, 14, 42, 36], [34, 48, 38, 30]],
  columns: [[4, 15, 29.3, 64], [35.3, 15, 29.3, 64], [66.7, 15, 29.3, 64]],
};
const APP_BODY = {
  terminal: '<i class="t-acc"></i><i></i><i class="short"></i><i></i>',
  notes: '<i class="h"></i><i></i><i></i><i class="short"></i>',
  music: '<span class="art-sq"></span><i></i><i class="short"></i>',
};
const thumb = (t) => {
  const rects = THUMB_RECTS[t.layout] || THUMB_RECTS.dwindle;
  const wins = rects.map((r, i) => { const app = (t.order || ['terminal', 'notes', 'music'])[i];
    return `<span class="w app-${app}${i === 0 ? ' w1' : ''}" style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%">${APP_BODY[app]}</span>`; }).join('');
  const bg = t.wall ? `url(${t.wall}) center / cover` : swatch(t);
  const widget = { clock: '<span class="wg wg-clock">21:40<small>Sunday 6 December</small></span>', thin: '<span class="wg wg-thin">21:40</span>',
    music: '<span class="wg wg-music"><span class="art-sq"></span><span class="bars"><b></b><b></b><b></b><b></b><b></b><b></b></span></span>', stats: '<span class="wg wg-stats">cpu 12% · rain 14°</span>' }[t.widget] || '';
  return `<span class="sw${t.light ? ' light' : ''}" data-bar="${t.bar || 'full'}" style="background:${bg};--win:${t.win};--acc:${t.accent};--txt:${t.text}">
  <span class="tb"><b></b><b></b><b></b></span>${widget}${wins}
  <span class="dk"><b></b><b></b><b></b><b></b><b></b></span></span>`;
};
const swatch = (t) => `radial-gradient(60% 80% at 20% 20%, ${t.g[0]}, transparent 65%), radial-gradient(60% 80% at 85% 30%, ${t.g[1]}, transparent 65%), radial-gradient(70% 70% at 50% 110%, ${t.g[2]}, transparent 60%), ${t.base}`;

const preview = $('#preview');
let current = 'city';
function applyTheme(t, label) { // theme colours live on the preview only; the page keeps its own palette
  const s = preview.style;
  s.setProperty('--accent', t.accent); s.setProperty('--on-accent', t.on);
  ['--g1', '--g2', '--g3'].forEach((k, i) => s.setProperty(k, t.g[i]));
  s.setProperty('--base', t.base); s.setProperty('--pv-win', t.win); s.setProperty('--pv-text', t.text);
  preview.classList.toggle('light', !!t.light);
  preview.dataset.art = t.art || '';
  preview.dataset.bar = t.bar || 'full';
  preview.style.setProperty('--wall', t.wall ? `url(${t.wall})` : 'none');
  const wg = $('.pv-widgets'), time = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const day = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  wg.dataset.kind = t.widget || '';
  wg.innerHTML = { clock: `<div class="w-clock">${time}<small>${day}</small></div>`, thin: `<div class="w-thin">${time}<small>${day}</small></div>`,
    music: '<div class="w-music"><span class="art-sq"></span><span><b>Golden Hour</b><small>lo-fi radio</small></span><span class="bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>',
    stats: '<div class="w-stats"><span>cpu 12%</span><span>ram 41%</span><span>rain 14°</span></div>' }[t.widget] || '';
  $('#pv-chip').textContent = label || (t.use ? `${t.name} · ${t.use.toLowerCase()}` : t.name);
}
function syncRadios(id) { // id = null when the agent made a custom theme
  if (id) current = id;
  $$('.theme').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.id === id)); b.tabIndex = b.dataset.id === current ? 0 : -1; });
}
function pickTheme(id) { const t = THEMES[id]; applyTheme(t); syncRadios(id); layout = t.layout; order = [...t.order]; placeWindows(); }

const themesEl = $('.themes');
themesEl.innerHTML = Object.entries(THEMES).map(([id, t]) => `
  <button class="theme" role="radio" data-id="${id}" aria-checked="false" tabindex="-1" style="--acc:${t.accent}">
    ${thumb(t)}
    <span class="meta"><span class="nm"><i class="dot"></i>${t.name}<em>${t.use}</em></span><small>Free</small></span>
  </button>`).join('');
themesEl.addEventListener('click', (e) => { const b = e.target.closest('.theme'); if (b) { pickTheme(b.dataset.id); story.touched.template = true; } });
themesEl.addEventListener('keydown', (e) => {
  const ids = Object.keys(THEMES), i = ids.indexOf(current);
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  const next = e.key === 'Home' ? ids[0] : e.key === 'End' ? ids.at(-1) : ids[(i + d + ids.length) % ids.length];
  pickTheme(next); story.touched.template = true;
  $(`.theme[data-id="${next}"]`).focus();
});

/* fanned template cards in the "Free modern templates" card */
const fan = $('.fan');
if (fan) {
  const spots = [[6, 46, -8], [26, 36, -3], [45, 36, 3], [63, 46, 8]];
  fan.innerHTML = Object.values(THEMES).map((t, i) => { const [l, top, r] = spots[i]; return `<i style="left:${l}%;top:${top}px;--r:${r}deg;z-index:${i === 1 || i === 2 ? 5 : 3}">${thumb(t)}</i>`; }).join('');
}

/* ---------- preview window layouts (percent of the preview) ---------- */
const A = { x: 1.2, y: 8.6, w: 97.6, h: 77, g: 1.2 };
const LAYOUTS = {
  code: (o) => ({ [o[0]]: [A.x, 24, 56, 62], [o[1]]: [59.5, 42, 39, 44], [o[2]]: [59.5, 42, 39, 44] }),
  center: (o) => ({ [o[0]]: [25, 40, 50, 44], [o[1]]: [25, 40, 50, 44], [o[2]]: [25, 40, 50, 44] }),
  half: (o) => ({ [o[0]]: [A.x, A.y, 45, A.h], [o[1]]: [A.x, A.y, 45, A.h], [o[2]]: [A.x, A.y, 45, A.h] }),
  dwindle: (o) => { const w = (A.w - A.g) / 2, h = (A.h - A.g) / 2; return { [o[0]]: [A.x, A.y, w, A.h], [o[1]]: [A.x + w + A.g, A.y, w, h], [o[2]]: [A.x + w + A.g, A.y + h + A.g, w, h] }; },
  columns: (o) => { const w = (A.w - 2 * A.g) / 3; return Object.fromEntries(o.map((id, i) => [id, [A.x + i * (w + A.g), A.y, w, A.h]])); },
  monocle: (o) => Object.fromEntries(o.map((id) => [id, [A.x, A.y, A.w, A.h]])),
  float: (o) => ({ [o[0]]: [6, 13, 52, 52], [o[1]]: [48, 20, 40, 44], [o[2]]: [24, 46, 46, 34] }),
};
let layout = 'float', order = ['terminal', 'notes', 'music'];
function placeWindows() {
  const rects = LAYOUTS[layout](order);
  order.forEach((id, i) => {
    const el = $(`.pv-win[data-app="${id}"]`), [x, y, w, h] = rects[id];
    Object.assign(el.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, zIndex: ['monocle', 'center', 'half'].includes(layout) ? (i === 0 ? 3 : 1) : 2 + i });
    el.classList.toggle('focused', i === 0);
    el.style.opacity = ((layout === 'monocle' || layout === 'center' || layout === 'half') && i !== 0) || (layout === 'code' && i === 2) ? '0' : '1';
  });
  $('.pv-title').textContent = { terminal: 'Terminal', notes: 'Notes', music: 'Music' }[order[0]];
}

/* ---------- AI agent chat demo (scripted) ---------- */
const W = (words) => new RegExp(`\\b(?:${words})(?:s|es|y)?\\b`); // whole words: “lighthouse” is not “light”
const PALETTES = [
  [W('rain|storm|fog|mist|grey|gray'), { name: 'Rainy Night', accent: '#8fb8ff', on: '#0b1630', g: ['#1c2a44', '#2b3c5a', '#3a4a66'], base: '#05080d', win: '#0b0f15', text: '#eef1f6' }],
  [W('ocean|sea|wave|beach|blue'), { name: 'Deep Ocean', accent: '#4cc9f0', on: '#04202b', g: ['#0b4f7a', '#1d7fa8', '#13a3a0'], base: '#03101c', win: '#0a1420', text: '#eef1f6' }],
  [W('sunset|warm|orange|golden|autumn'), { name: 'Golden Hour', accent: '#ffb347', on: '#2b1700', g: ['#c2541f', '#8f2d56', '#e07a24'], base: '#170b07', win: '#140c09', text: '#eef1f6' }],
  [W('forest|green|nature|moss|jungle'), { name: 'Forest', accent: '#b2e872', on: '#142106', g: ['#1f5634', '#5e7f22', '#0f4241'], base: '#060d09', win: '#0c120e', text: '#eef1f6' }],
  [W('neon|cyber|city|synth|night club'), { name: 'Neon Grid', accent: '#ff2bd6', on: '#2a0022', g: ['#5b12c9', '#c3179f', '#0089a8'], base: '#07020f', win: '#0a0612', text: '#eef1f6' }],
  [W('minimal|clean|white|bright|light|paper'), PAPER],
  [W('pink|rose|blossom|pastel|candy'), THEMES.cloud],
  [W('coffee|cozy|cosy|cafe|wood'), { name: 'Late Café', accent: '#e0a96d', on: '#2a1606', g: ['#5a3420', '#8a5a36', '#a8743f'], base: '#140c07', win: '#140d08', text: '#eef1f6' }],
  [W('space|galaxy|star|nebula|dark|midnight'), { name: 'Nebula', accent: '#b49cff', on: '#1a1040', g: ['#2a1a5e', '#5b2a86', '#7a3fa0'], base: '#04030b', win: '#09080f', text: '#eef1f6' }],
];
function hueTheme(text) {
  let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360, hsl = (dh, s, l) => `hsl(${(hue + dh + 360) % 360} ${s}% ${l}%)`;
  const name = text.replace(/[^\p{L} ]/gu, '').split(/\s+/).filter((w) => w.length > 3 && !/^(make|feel|like|with|that|this|want|look|style|theme|desktop|please|give|some|more|focus|notes|music|quiet)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Custom';
  return { name, accent: hsl(0, 85, 66), on: '#0b0d10', g: [hsl(0, 60, 28), hsl(40, 55, 32), hsl(-50, 50, 22)], base: hsl(0, 40, 5), win: hsl(0, 22, 7), text: '#eef1f6' };
}
let agentLook = null; // what the agent last built, restored when the reader scrolls back to step 3
function plan(text) {
  const p = text.toLowerCase(), done = [];
  const pal = PALETTES.find(([re]) => re.test(p));
  const asksLayoutOrApp = /column|side by side|focus|monocle|\bzen\b|one window|full ?screen|\bfloat|\bfreeform\b|\btil(e|ed|ing)\b|spiral|music|\bsong|lofi|\bnotes?\b|\bwrit(e|ing)\b|\bcod(e|ing)\b|terminal|\bdev\b/.test(p);
  const wantsTheme = pal || /theme|look|style|colou?r|vibe|feel|mood|aesthetic/.test(p) || !asksLayoutOrApp;
  let theme = agentLook ? agentLook.theme : THEMES[current];
  if (wantsTheme) {
    theme = pal ? pal[1] : hueTheme(text);
    applyTheme(theme);
    syncRadios(Object.keys(THEMES).find((k) => THEMES[k] === theme) || null);
    done.push(`theme “${theme.name}”`);
  }
  const next = /column|side by side/.test(p) ? 'columns' : /focus|monocle|zen|one window|full ?screen/.test(p) ? 'monocle' : /\bfloat|\bfreeform\b/.test(p) ? 'float' : /\btil(e|ed|ing)\b|spiral/.test(p) ? 'dwindle' : null;
  if (next) { layout = next; done.push(`${next} layout`); }
  const app = /music|\bsong|lofi/.test(p) ? 'music' : /\bnotes?\b|\bwrit(e|ing)\b/.test(p) ? 'notes' : /\bcod(e|ing)\b|terminal|\bdev\b/.test(p) ? 'terminal' : null;
  if (app) { order = [app, ...order.filter((a) => a !== app)]; done.push(`${app} in front`); }
  placeWindows();
  if (done.length) agentLook = { theme, layout, order: [...order] };
  if (!done.length) return { text: 'I can change the look, the layout or which app is in front. Try “warm sunset, columns”.', done };
  const list = done.length > 1 ? `${done.slice(0, -1).join(', ')} and ${done.at(-1)}` : done[0];
  return { text: `Done: ${list}. Look at the preview.`, done };
}
const log = $('#chat-log');
function addMsg(role, html) {
  const li = document.createElement('li');
  li.className = `msg ${role}`; li.innerHTML = html;
  log.append(li); log.scrollTop = log.scrollHeight;
  return li;
}
let busy = false;
function send(text) {
  text = text.trim().slice(0, 200);
  if (!text || busy) return;
  busy = true;
  addMsg('user', esc(text));
  const typing = addMsg('ai typing', '<i></i><i></i><i></i><span class="sr">Typing…</span>');
  setTimeout(() => {
    typing.remove();
    const r = plan(text);
    addMsg('ai', `${esc(r.text)}${r.done.length ? '<small>Demo reply, scripted</small>' : ''}`);
    busy = false;
    if (story.step && story.step !== 'agent') { const s = story.step; story.step = null; showStep(s); } // reader moved on: keep the preview on their step
  }, RM() ? 150 : 750);
}
addMsg('ai', 'Hi. Describe the desktop you want and I will build it in the preview.');
const CHIPS = ['Cozy rainy night', 'Bright and minimal', 'Neon city in columns', 'Forest, focus on music'];
$('#chips').innerHTML = CHIPS.map((c) => `<button type="button">${c}</button>`).join('');
$('#chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { story.touched.agent = true; send(b.textContent); } });
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#chat-input'); story.touched.agent = true; send(i.value); i.value = ''; });

/* ---------- story: each step sets the pinned preview (stock, template, agent) ---------- */
const story = { touched: { template: false, agent: false }, step: null };
const STEPS = ['stock', 'template', 'agent'];
function showStep(name) {
  if (story.step === name) return;
  story.step = name;
  $$('.step').forEach((s) => s.classList.toggle('active', s.dataset.step === name));
  $$('.stage-steps li').forEach((li) => li.classList.toggle('on', li.dataset.for === name));
  $('.stage-progress i').style.setProperty('--p', String((STEPS.indexOf(name) + 1) / STEPS.length));
  if (name === 'stock') { applyTheme(STOCK); syncRadios(null); layout = 'float'; order = ['terminal', 'notes', 'music']; placeWindows(); }
  if (name === 'template') { pickTheme(current); }
  if (name === 'agent') {
    if (agentLook) { applyTheme(agentLook.theme); layout = agentLook.layout; order = [...agentLook.order]; placeWindows(); syncRadios(Object.keys(THEMES).find((k) => THEMES[k] === agentLook.theme) || null); }
    else if (!story.touched.agent) { // first visit: show the agent at work once, if the reader stays on this step
      setTimeout(() => { if (story.step === 'agent' && !story.touched.agent && !agentLook) { story.touched.agent = true; send('Warm sunset in columns, music in front'); } }, 600);
    }
  }
}
const stepIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) showStep(e.target.dataset.step); }), { rootMargin: '-45% 0px -45% 0px' });
$$('.step').forEach((s) => stepIO.observe(s));

/* ---------- toast ---------- */
let toastEl, toastTimer;
(function makeToast() {
  toastEl = document.createElement('div');
  toastEl.setAttribute('role', 'status');
  Object.assign(toastEl.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 200, padding: '12px 18px', borderRadius: '999px', background: 'rgba(10,22,51,0.92)', color: '#fff', font: '600 15px var(--font)', boxShadow: '0 20px 50px rgba(10,30,110,0.35)', transition: 'opacity 200ms ease-out', opacity: '0', pointerEvents: 'none' });
  document.body.append(toastEl); // the live region must exist before its text changes
})();
function toast(text) {
  toastEl.textContent = text; toastEl.style.opacity = '1';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2200);
}

/* ---------- reveal fallback where scroll-driven animation is unsupported ---------- */
if (!CSS.supports('animation-timeline: view()')) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }, { rootMargin: '0px 0px -10% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));
} else {
  $$('.reveal').forEach((el) => el.classList.add('in'));
}

/* ---------- start ---------- */
$('.pv-clock').textContent = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
$$('.pv-win').forEach((w) => w.setAttribute('aria-hidden', 'true')); // decorative mock; the caption names the theme
applyTheme(STOCK); syncRadios(null); placeWindows();
