'use strict';

/* ---- change these two when the name and the invite are final ---- */
const BRAND = 'CrackedUI'; // the product name; empty = an open slot is shown wherever the name goes
const DISCORD_URL = ''; // e.g. https://discord.gg/xxxx ; empty = buttons say the invite is coming

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- brand + Discord ---------- */
$$('[data-brand]').forEach((el) => {
  el.textContent = BRAND || 'Name';
  el.classList.toggle('name-slot', !BRAND);
  if (!BRAND) el.title = 'Name to be decided';
});
document.title = BRAND ? `${BRAND}: describe your desktop` : 'Describe your desktop';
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

/* ---------- themes ---------- */
const THEMES = {
  tide: { name: 'Tide', accent: '#5fe3cf', on: '#06211d', g: ['#145e6a', '#23317a', '#0d7a69'], base: '#050d12', win: '#0f131a', text: '#eef1f6' },
  dusk: { name: 'Dusk', accent: '#ff9bbd', on: '#2b0716', g: ['#5a2a8a', '#b8406a', '#2b1f6b'], base: '#0f0816', win: '#120d17', text: '#eef1f6' },
  moss: { name: 'Moss', accent: '#b2e872', on: '#142106', g: ['#1f5634', '#5e7f22', '#0f4241'], base: '#060d09', win: '#0c120e', text: '#eef1f6' },
  graphite: { name: 'Graphite', accent: '#c6d0ff', on: '#10142b', g: ['#2c323e', '#3a3550', '#1d2430'], base: '#0a0b0e', win: '#111318', text: '#eef1f6' },
  paper: { name: 'Paper', accent: '#2f6bff', on: '#ffffff', g: ['#ffffff', '#dde5f0', '#d6e0ee'], base: '#e9ecef', win: '#fbfbfc', text: '#14171c', light: true },
};
const root = document.documentElement.style;
const preview = $('#preview');
let current = 'tide';
function applyTheme(t, label) {
  root.setProperty('--accent', t.accent);
  root.setProperty('--on-accent', t.on);
  ['--g1', '--g2', '--g3'].forEach((k, i) => root.setProperty(k, t.g[i]));
  root.setProperty('--base', t.base);
  root.setProperty('--pv-win', t.win);
  root.setProperty('--pv-text', t.text);
  preview.classList.toggle('light', !!t.light);
  $('#pv-chip').textContent = label || t.name;
}
function syncRadios(id) { // id = null when the AI made a custom theme
  if (id) current = id;
  $$('.theme').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.id === id)); b.tabIndex = b.dataset.id === current ? 0 : -1; });
}
function pickTheme(id) {
  applyTheme(THEMES[id]);
  syncRadios(id);
}
const themesEl = $('.themes');
themesEl.innerHTML = Object.entries(THEMES).map(([id, t]) => `
  <button class="theme" role="radio" data-id="${id}" aria-checked="false" tabindex="-1"
    style="--win:${t.win};--dot:${t.accent}">
    <span class="sw" style="background:radial-gradient(60% 80% at 20% 20%, ${t.g[0]}, transparent 65%), radial-gradient(60% 80% at 85% 30%, ${t.g[1]}, transparent 65%), radial-gradient(70% 70% at 50% 110%, ${t.g[2]}, transparent 60%), ${t.base}"></span>
    <span class="meta">${t.name}<i aria-hidden="true"></i></span>
  </button>`).join('');
themesEl.addEventListener('click', (e) => { const b = e.target.closest('.theme'); if (b) pickTheme(b.dataset.id); });
themesEl.addEventListener('keydown', (e) => {
  const ids = Object.keys(THEMES), i = ids.indexOf(current);
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  const next = e.key === 'Home' ? ids[0] : e.key === 'End' ? ids.at(-1) : ids[(i + d + ids.length) % ids.length];
  pickTheme(next);
  $(`.theme[data-id="${next}"]`).focus();
});

/* ---------- preview window layouts (percent of the preview) ---------- */
const A = { x: 1.2, y: 8.6, w: 97.6, h: 77, g: 1.2 };
const LAYOUTS = {
  dwindle: (o) => { const w = (A.w - A.g) / 2, h = (A.h - A.g) / 2; return { [o[0]]: [A.x, A.y, w, A.h], [o[1]]: [A.x + w + A.g, A.y, w, h], [o[2]]: [A.x + w + A.g, A.y + h + A.g, w, h] }; },
  columns: (o) => { const w = (A.w - 2 * A.g) / 3; return Object.fromEntries(o.map((id, i) => [id, [A.x + i * (w + A.g), A.y, w, A.h]])); },
  monocle: (o) => Object.fromEntries(o.map((id) => [id, [A.x, A.y, A.w, A.h]])),
  float: (o) => ({ [o[0]]: [6, 13, 52, 52], [o[1]]: [48, 20, 40, 44], [o[2]]: [24, 46, 46, 34] }),
};
let layout = 'dwindle', order = ['terminal', 'notes', 'music'];
function placeWindows() {
  const rects = LAYOUTS[layout](order);
  order.forEach((id, i) => {
    const el = $(`.pv-win[data-app="${id}"]`), [x, y, w, h] = rects[id];
    Object.assign(el.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, zIndex: layout === 'monocle' ? (i === 0 ? 3 : 1) : 2 + i });
    el.classList.toggle('focused', i === 0);
    el.style.opacity = layout === 'monocle' && i !== 0 ? '0' : '1';
  });
  $('.pv-title').textContent = { terminal: 'Terminal', notes: 'Notes', music: 'Music' }[order[0]];
}

/* ---------- AI chat demo (scripted) ---------- */
const W = (words) => new RegExp(`\\b(?:${words})(?:s|es|y)?\\b`); // whole words: “lighthouse” is not “light”
const PALETTES = [
  [W('rain|storm|fog|mist|grey|gray'), { name: 'Rainy Night', accent: '#8fb8ff', on: '#0b1630', g: ['#1c2a44', '#2b3c5a', '#3a4a66'], base: '#05080d', win: '#0b0f15', text: '#eef1f6' }],
  [W('ocean|sea|wave|beach|blue'), { name: 'Deep Ocean', accent: '#4cc9f0', on: '#04202b', g: ['#0b4f7a', '#1d7fa8', '#13a3a0'], base: '#03101c', win: '#0a1420', text: '#eef1f6' }],
  [W('sunset|warm|orange|golden|autumn'), { name: 'Golden Hour', accent: '#ffb347', on: '#2b1700', g: ['#c2541f', '#8f2d56', '#e07a24'], base: '#170b07', win: '#140c09', text: '#eef1f6' }],
  [W('forest|green|nature|moss|jungle'), THEMES.moss],
  [W('neon|cyber|city|synth|night club'), { name: 'Neon Grid', accent: '#ff2bd6', on: '#2a0022', g: ['#5b12c9', '#c3179f', '#0089a8'], base: '#07020f', win: '#0a0612', text: '#eef1f6' }],
  [W('minimal|clean|white|bright|light|paper'), THEMES.paper],
  [W('pink|rose|blossom|pastel|candy'), THEMES.dusk],
  [W('coffee|cozy|cosy|cafe|wood'), { name: 'Late Café', accent: '#e0a96d', on: '#2a1606', g: ['#5a3420', '#8a5a36', '#a8743f'], base: '#140c07', win: '#140d08', text: '#eef1f6' }],
  [W('space|galaxy|star|nebula|dark|midnight'), { name: 'Nebula', accent: '#b49cff', on: '#1a1040', g: ['#2a1a5e', '#5b2a86', '#7a3fa0'], base: '#04030b', win: '#09080f', text: '#eef1f6' }],
];
function hueTheme(text) {
  let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360, hsl = (dh, s, l) => `hsl(${(hue + dh + 360) % 360} ${s}% ${l}%)`;
  const name = text.replace(/[^\p{L} ]/gu, '').split(/\s+/).filter((w) => w.length > 3 && !/^(make|feel|like|with|that|this|want|look|style|theme|desktop|please|give|some|more|focus|notes|music|quiet)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Custom';
  return { name, accent: hsl(0, 85, 66), on: '#0b0d10', g: [hsl(0, 60, 28), hsl(40, 55, 32), hsl(-50, 50, 22)], base: hsl(0, 40, 5), win: hsl(0, 22, 7), text: '#eef1f6' };
}
function plan(text) {
  const p = text.toLowerCase(), done = [];
  const pal = PALETTES.find(([re]) => re.test(p));
  const asksLayoutOrApp = /column|side by side|focus|monocle|zen|one window|full ?screen|float|free|tile|tiling|spiral|music|song|lofi|note|writ|cod|terminal|dev/.test(p);
  // a demo: any description that is not only a layout or an app becomes a theme
  const wantsTheme = pal || /theme|look|style|colou?r|vibe|feel|mood|aesthetic/.test(p) || !asksLayoutOrApp;
  if (wantsTheme) {
    const t = pal ? pal[1] : hueTheme(text);
    applyTheme(t);
    syncRadios(Object.keys(THEMES).find((k) => THEMES[k] === t) || null);
    done.push(`theme “${t.name}”`);
  }
  const next = /column|side by side/.test(p) ? 'columns' : /focus|monocle|zen|one window|full ?screen/.test(p) ? 'monocle' : /float|free/.test(p) ? 'float' : /tile|tiling|spiral/.test(p) ? 'dwindle' : null;
  if (next) { layout = next; done.push(`${next} layout`); }
  const app = /music|song|lofi/.test(p) ? 'music' : /note|writ/.test(p) ? 'notes' : /cod|terminal|dev/.test(p) ? 'terminal' : null;
  if (app) { order = [app, ...order.filter((a) => a !== app)]; done.push(`${app} in front`); }
  placeWindows();
  if (!done.length) return { text: 'I can change the look, the layout or which app is in front. Try “warm sunset, columns”.', done };
  const list = done.length > 1 ? `${done.slice(0, -1).join(', ')} and ${done.at(-1)}` : done[0];
  return { text: `Done: ${list}. Look at the preview at the top.`, done };
}
const log = $('#chat-log');
function addMsg(role, html) {
  const li = document.createElement('li');
  li.className = `msg ${role}`;
  li.innerHTML = html;
  log.append(li);
  log.scrollTop = log.scrollHeight;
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
  }, RM() ? 150 : 750);
}
addMsg('ai', 'Hi. Describe the desktop you want and I will build it in the preview above.');
const CHIPS = ['Cozy rainy night', 'Bright and minimal', 'Neon city in columns', 'Forest, focus on music'];
$('#chips').innerHTML = CHIPS.map((c) => `<button type="button">${c}</button>`).join('');
$('#chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) send(b.textContent); });
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#chat-input'); send(i.value); i.value = ''; });


/* ---------- toast ---------- */
let toastEl, toastTimer;
function makeToast() {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.setAttribute('role', 'status');
    Object.assign(toastEl.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 200, padding: '12px 18px', borderRadius: '14px', background: 'rgba(14,17,23,0.92)', border: '1px solid rgba(255,255,255,0.12)', color: '#eef1f6', font: '600 15px var(--font)', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', transition: 'opacity 200ms ease-out', opacity: '0' });
    document.body.append(toastEl);
  }
}
makeToast(); // the live region must exist before its text changes
function toast(text) {
  toastEl.textContent = text;
  toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2200);
}

/* ---------- reveal on scroll ---------- */
const io = new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
}, { rootMargin: '0px 0px -10% 0px' });
$$('.section > *, .preview, .final h2').forEach((el) => { el.classList.add('reveal'); io.observe(el); });

/* ---------- clock in the preview ---------- */
$('.pv-clock').textContent = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

$$('.pv-win').forEach((w) => w.setAttribute('aria-hidden', 'true')); // decorative mock; the caption names the theme
pickTheme('tide');
placeWindows();
