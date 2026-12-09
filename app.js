'use strict';

/* =========================================================
   A browser-simulated desktop shell (product name to be decided).
   Motion: every moving thing runs on an interruptible spring
   that starts from its live value and can take a velocity.
   ========================================================= */

const BRAND = 'CrackedUI'; // product name; empty = neutral labels
const AI_NAME = BRAND ? `${BRAND} AI` : 'AI';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const RM = () => mqReduce.matches;
// phones: one window at a time, the plain top bar + dock whatever the template
const mqPhone = matchMedia('(max-width: 700px)');
const phone = () => mqPhone.matches;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const isWin = /Win/.test(navigator.platform);
const ALT = isMac ? '⌥' : 'Alt';
const CTRL = isMac ? '⌃' : 'Ctrl';
// macOS keeps Ctrl+Space for switching input sources, so Mac shows Option+Space
const LAUNCH = isMac ? ALT : CTRL;
const TOPBAR_H = 40;      // 6px inset + 34px bar
const DOCK_H = 76;        // 10px inset + 66px dock
const ICON = 48;
// space the shell chrome takes on each side: the picked OS lays it out (Windows taskbar 48px, Mac menu bar 26px + dock)
const BAR_POS = { win: ['bottom', 'top', 'left', 'right'], mac: ['bottom', 'left', 'right'] };
function chrome() {
  const { os, barPos: p } = document.documentElement.dataset;
  if (phone() || !BAR_POS[os]) return phone() ? { t: 46, r: 0, b: 60, l: 0 } : { t: TOPBAR_H, r: 0, b: DOCK_H, l: 0 }; // phone: 6+40 bar, 8+52 dock
  const size = os === 'win' ? 48 : DOCK_H, side = (k) => (p === k ? size : 0);
  return { t: os === 'mac' ? 26 : side('top'), r: side('right'), b: side('bottom'), l: side('left') };
}
// the device decides the shell: Windows or macOS lay out the desktop; Android or iOS hand over to phone.js
const DEVICE_KEY = 'crackedui-os';
function detectDevice() {
  const ua = navigator.userAgent, p = navigator.userAgentData?.platform || navigator.platform || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/.test(ua) || (/mac/i.test(p) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/mac/i.test(p)) return 'macos';
  if (/win/i.test(p)) return 'windows';
  return null; // Linux, ChromeOS and the rest: the device picker asks
}
const device = () => { try { return localStorage.getItem(DEVICE_KEY); } catch { return null; } };
const phoneDevice = () => device() === 'android' || device() === 'ios';
try {
  if (!device() && detectDevice()) {
    localStorage.setItem(DEVICE_KEY, detectDevice());
    // a tablet or wide phone screen on its first visit: into the phone frame now, like index.html does on later visits
    if ((device() === 'android' || device() === 'ios') && innerWidth >= 700 && !new URLSearchParams(location.search).has('embed')) location.replace('/device.html' + location.search + location.hash);
  }
} catch { /* no storage: detected again next time */ }
const deviceOs = () => ({ windows: 'win', macos: 'mac' })[device()] || null;
const vertDock = () => !phone() && (document.documentElement.dataset.barPos === 'left' || document.documentElement.dataset.barPos === 'right');

/* ---------- icons (drawn for this project) ---------- */
const P = {
  terminal: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/><path d="m8 10 2.5 2L8 14M13 14h3"/>',
  notes: '<path d="M7.5 4h6.5l4 4v10.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5v-13A1.5 1.5 0 0 1 7.5 4z"/><path d="M14 4v4h4M9 12.5h6M9 16h4"/>',
  files: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  music: '<path d="M9 17.5v-11l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
  monitor: '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>',
  settings: '<path d="M4.5 7H14M18 7h1.5M4.5 17H6M10 17h9.5"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  mark: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="3.5"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  wifi: '<path d="M4.5 10a11 11 0 0 1 15 0M7.5 13.2a6.5 6.5 0 0 1 9 0"/><circle cx="12" cy="17" r="1.1" fill="currentColor" stroke="none"/>',
  volume: '<path d="M4 10v4h3.5l4.5 4V6L7.5 10z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7.5a7 7 0 0 1 0 9"/>',
  battery: '<rect x="3" y="8" width="16" height="8" rx="2.5"/><path d="M21 11v2"/><rect x="5" y="10" width="10" height="4" rx="1" fill="currentColor" stroke="none"/>',
  bluetooth: '<path d="m7 7.5 10 9-5 4.5V3l5 4.5-10 9"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
  sun: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  sunset: '<path d="M4 18h16M7 14.5a5 5 0 0 1 10 0M12 4v4M5 9l1.5 1.5M19 9l-1.5 1.5M9.5 7 12 4.5 14.5 7"/>',
  close: '<path d="M7 7l10 10M17 7 7 17"/>',
  minus: '<path d="M6 12h12"/>',
  float: '<rect x="8" y="8" width="11" height="11" rx="2.5"/><path d="M16 5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16"/>',
  chevL: '<path d="m14.5 6-6 6 6 6"/>',
  chevR: '<path d="m9.5 6 6 6-6 6"/>',
  bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  power: '<path d="M12 3.5V11"/><path d="M7.2 6.5a7 7 0 1 0 9.6 0"/>',
  bin: '<path d="M5 7h14M9.5 7V5h5v2M7 7l.9 11.2A2 2 0 0 0 9.9 20h4.2a2 2 0 0 0 2-1.8L17 7"/><path d="M10.5 11v5M13.5 11v5"/>',
  cc: '<rect x="3.5" y="5" width="17" height="6" rx="3"/><circle cx="16.5" cy="8" r="1.6" fill="currentColor" stroke="none"/><rect x="3.5" y="13" width="17" height="6" rx="3"/><circle cx="7.5" cy="16" r="1.6" fill="currentColor" stroke="none"/>',
  plane: '<path d="M10.5 4.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5v4.7l7 4.3v2l-7-2.2v4.2l2 1.5v1.5L12 19.6 8.5 20.5V19l2-1.5v-4.2l-7 2.2v-2l7-4.3z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<rect x="7" y="5.5" width="3.5" height="13" rx="1"/><rect x="13.5" y="5.5" width="3.5" height="13" rx="1"/>',
  prev: '<path d="M17 6.5v11L9.5 12zM7 6.5v11"/>',
  next: '<path d="M7 6.5v11l7.5-5.5zM17 6.5v11"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M10.5 10h.01M14 10h.01M17 10h.01M7.5 14h9"/>',
  layers: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 4 3.5 2.5-2 4.5 3.5"/>',
  doc: '<path d="M7.5 4h6.5l4 4v10.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5v-13A1.5 1.5 0 0 1 7.5 4z"/><path d="M14 4v4h4"/>',
  home: '<path d="M4.5 11 12 4.5l7.5 6.5V19a1 1 0 0 1-1 1h-4v-5.5h-5V20h-4a1 1 0 0 1-1-1z"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  lay_dwindle: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M12 4.5v15M12 12h8.5M16.2 12v7.5"/>',
  lay_columns: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.2 4.5v15M14.8 4.5v15"/>',
  lay_monocle: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><rect x="6.5" y="7.5" width="11" height="9" rx="1"/>',
  lay_float: '<rect x="3" y="6" width="11" height="9" rx="1.8"/><rect x="10" y="10" width="11" height="9" rx="1.8"/>',
  sparkle: '<path d="M12 3.5 13.8 9a2 2 0 0 0 1.2 1.2l5.5 1.8-5.5 1.8a2 2 0 0 0-1.2 1.2L12 20.5 10.2 15A2 2 0 0 0 9 13.8L3.5 12 9 10.2A2 2 0 0 0 10.2 9z"/><path d="M19 3v3.5M17.25 4.75h3.5"/>',
  focus: '<circle cx="12" cy="13" r="7.5"/><path class="d" d="M12 13V5.5a7.5 7.5 0 0 1 7.5 7.5z"/><path d="M12 13V9M10 2.75h4"/>',
  tasks: '<rect class="d" x="4" y="4.5" width="6" height="6" rx="1.8"/><rect x="4" y="13.5" width="6" height="6" rx="1.8"/><path d="m5.6 7.6 1.2 1.2 2-2.3M13 7.5h7M13 16.5h7"/>',
  study: '<path d="M12 6.5c-2-1.4-4.6-2-8-2v13c3.4 0 6 .6 8 2 2-1.4 4.6-2 8-2v-13c-3.4 0-6 .6-8 2z"/><path class="d" d="M12 6.5c2-1.4 4.6-2 8-2v13c-3.4 0-6 .6-8 2z"/><path d="M12 6.5v13"/>',
  reflex: '<circle cx="12" cy="12" r="7"/><circle class="d" cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  check: '<path d="m5.5 12.5 4 4 9-9"/>',
  workspace: '<rect x="3.5" y="5" width="7" height="6" rx="1.5"/><rect x="13.5" y="5" width="7" height="6" rx="1.5"/><rect x="3.5" y="13" width="7" height="6" rx="1.5"/><rect x="13.5" y="13" width="7" height="6" rx="1.5"/>',
};
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;

/* ---------- apps ---------- */
const APPS = [
  { id: 'hub', name: 'Studio', size: [880, 600], single: true, float: true, bg: 'linear-gradient(160deg,#5fe3cf,#127a84)', fg: '#03211f' },
  { id: 'terminal', name: 'Terminal', size: [760, 460], bg: 'linear-gradient(160deg,#323947,#0d1015)', fg: '#7ff0d8' },
  { id: 'notes', name: 'Notes', size: [620, 520], bg: 'linear-gradient(160deg,#ffd36e,#f0992b)', fg: '#3b2205' },
  { id: 'tasks', name: 'Tasks', size: [420, 480], bg: 'linear-gradient(160deg,#f6f2e9,#cbc3b2)', fg: '#23201a' },
  { id: 'study', name: 'Study', size: [660, 540], bg: 'linear-gradient(160deg,#7d8cff,#3a2f9e)', fg: '#ffffff' },
  { id: 'focus', name: 'Focus', size: [460, 360], bg: 'linear-gradient(160deg,#ff9a76,#d9443a)', fg: '#ffffff' },
  { id: 'files', name: 'Files', size: [720, 480], bg: 'linear-gradient(160deg,#6eacff,#2e5fe3)', fg: '#ffffff' },
  { id: 'music', name: 'Music', size: [560, 240], bg: 'linear-gradient(160deg,#ff7d9f,#cf2e66)', fg: '#ffffff' },
  { id: 'monitor', name: 'Monitor', size: [560, 420], bg: 'linear-gradient(160deg,#82e8a6,#1c965c)', fg: '#05301a' },
  { id: 'reflex', name: 'Reflex', size: [560, 440], bg: 'linear-gradient(160deg,#d4ff5c,#3f9b14)', fg: '#0d1a02' },
  { id: 'settings', name: 'Settings', size: [640, 560], bg: 'linear-gradient(160deg,#b4bed0,#596476)', fg: '#0d1117' },
];
const APP = Object.fromEntries(APPS.map((a) => [a.id, a]));

// the 8 free templates: 4 basic, then the 4 modern ones the landing page shows. A template sets the wallpaper, the
// glass theme, the widgets, the clock, the folder style and how its apps open; the taskbar or dock stays where the user put it
const WALLPAPERS = {
  clear: {
    name: 'Clear Sky', use: 'Basic, light', img: '/assets/tpl-taskbar.svg', base: '#c9defb', basic: true,
    bar: 'pill', layout: 'float', only: true, order: ['files', 'notes'], free: { files: [0.06, 0.06, 0.52, 0.66], notes: [0.5, 0.22, 0.42, 0.66] },
    widgets: ['weather'], clock: 'bar', folders: 'classic',
    theme: { scheme: 'light', accent: '#0067c0', ink: '#1b1f24', glass_tint: '#f3f6fb', glass_opacity: 0.72, blur: 30, radius: 8, window_bg: '#f9fbfe', font: 'system' },
  },
  rose: {
    name: 'Rose Hills', use: 'Basic, light', img: '/assets/tpl-menubar.svg', base: '#eda3b4', basic: true,
    bar: 'pill', layout: 'float', only: true, order: ['notes', 'files'], free: { notes: [0.46, 0.08, 0.44, 0.7], files: [0.08, 0.18, 0.52, 0.66] },
    widgets: ['calendar'], clock: 'bar', folders: 'flat',
    theme: { scheme: 'light', accent: '#2f6bff', ink: '#1d1d1f', glass_tint: '#fbf7f5', glass_opacity: 0.65, blur: 30, radius: 12, window_bg: '#fdfbfa', font: 'system' },
  },
  graphite: {
    name: 'Graphite', use: 'Basic, dark', bg: 'radial-gradient(120% 80% at 15% 0%, #3b414b 0%, transparent 55%), radial-gradient(90% 70% at 100% 100%, #1d2a3a 0%, transparent 60%), linear-gradient(165deg, #23262b, #0f1114)', base: '#15171a', basic: true,
    bar: 'pill', layout: 'float', only: true, order: ['files', 'terminal'], free: { files: [0.05, 0.08, 0.5, 0.64], terminal: [0.44, 0.26, 0.5, 0.62] },
    widgets: ['sys'], clock: 'bar', folders: 'outline',
    theme: { scheme: 'dark', accent: '#8ab4ff', glass_tint: '#16191e', glass_opacity: 0.66, blur: 26, radius: 10, window_bg: '#14171b', font: 'system' },
  },
  snow: {
    name: 'Snow', use: 'Basic, bright', bg: 'radial-gradient(100% 70% at 85% 10%, #ffffff 0%, transparent 60%), radial-gradient(90% 80% at 0% 100%, #d7e3ef 0%, transparent 65%), linear-gradient(170deg, #f4f6f9, #e2e7ee)', base: '#eef1f5', basic: true,
    bar: 'pill', layout: 'float', only: true, order: ['notes'], free: { notes: [0.2, 0.18, 0.5, 0.62] },
    widgets: ['weather', 'calendar'], clock: 'desktop', folders: 'glass',
    theme: { scheme: 'light', accent: '#3b6cf6', ink: '#1a1d22', glass_tint: '#ffffff', glass_opacity: 0.6, blur: 28, radius: 14, window_bg: '#fbfcfd', font: 'system' },
  },
  midnight: {
    name: 'Midnight City', use: 'For coding', img: '/assets/tpl-midnight-city.svg', live: 'midnight', base: '#070b14',
    bar: 'pill', layout: 'dwindle', ratio: 0.6, only: true, order: ['terminal', 'notes'],
    widgets: ['sys', 'weather'], clock: 'bar', folders: 'outline',
    theme: { scheme: 'dark', accent: '#5cd2ff', glass_tint: '#0b111d', glass_opacity: 0.6, blur: 26, radius: 14, window_bg: '#0b111d', font: 'system' },
  },
  cloud: {
    name: 'Cloud Nine', use: 'For writing', img: '/assets/tpl-cloud-nine.svg', live: 'cloud', base: '#f6eaf3',
    bar: 'pill', layout: 'float', only: true, order: ['notes'], free: { notes: [0.22, 0.32, 0.56, 0.64] },
    widgets: [], clock: 'desktop', folders: 'flat',
    theme: { scheme: 'light', accent: '#ff6fb5', ink: '#3a2546', glass_tint: '#fff7fb', glass_opacity: 0.62, blur: 28, radius: 20, window_bg: '#fff7fb', font: 'rounded' },
  },
  lofi: {
    name: 'Lo-fi Room', use: 'For music and chill', img: '/assets/tpl-lofi-room.svg', live: 'lofi', base: '#1a100b',
    bar: 'full', layout: 'float', order: ['music', 'notes', 'terminal'],
    free: { music: [0.36, 0.26, 0.34, 0.36], notes: [0.66, 0.05, 0.32, 0.5], terminal: [0.03, 0.04, 0.42, 0.5] },
    widgets: ['nowplaying'], clock: 'bar', folders: 'classic',
    theme: { scheme: 'dark', accent: '#ffb35c', glass_tint: '#1f140d', glass_opacity: 0.6, blur: 24, radius: 16, window_bg: '#1f140d', font: 'system' },
  },
  ink: {
    name: 'Ink & Paper', use: 'For deep focus', img: '/assets/tpl-ink-paper.svg', live: 'ink', base: '#f3f1ec',
    bar: 'minimal', layout: 'float', only: true, order: ['notes'], free: { notes: [0, 0, 0.5, 1] },
    widgets: [], clock: 'desktop', folders: 'outline',
    theme: { scheme: 'light', accent: '#d9473a', ink: '#1c1c1e', glass_tint: '#fbfaf7', glass_opacity: 0.55, blur: 20, radius: 10, window_bg: '#fbfaf7', font: 'serif' },
  },
  study: {
    name: 'Study OS', use: 'For studying', img: '/assets/tpl-study-dawn.jpg', live: 'dawn', base: '#060a16',
    bar: 'pill', layout: 'dwindle', ratio: 0.58, only: true, order: ['study', 'focus', 'tasks'],
    widgets: ['focus', 'calendar'], clock: 'bar', folders: 'glass',
    theme: { scheme: 'dark', accent: '#ffb38a', glass_tint: '#0a0f1e', glass_opacity: 0.58, blur: 26, radius: 16, window_bg: '#0b1020', font: 'system' },
    // the parts beyond the look; data only, checked against an allow-list in packs.js
    pack: {
      kind: 'Complete desktop setup', version: '1.0', by: 'CrackedUI',
      display: 'serif', cursor: { fill: '#ffe4d2', line: '#0b1020' }, dim: true, dock: 'focus-ring', cues: 'soft',
      keys: { KeyP: 'focus.toggle', KeyR: 'sound.rain', KeyK: 'study.cards' },
      launcher: ['focus.deep', 'study.today', 'study.cards', 'study.exams', 'sound.rain'],
    },
  },
  arena: {
    name: 'Arena', use: 'For gaming', img: '/assets/tpl-arena.jpg', live: 'arena', base: '#05060a',
    bar: 'full', layout: 'dwindle', ratio: 0.62, only: true, order: ['reflex', 'monitor', 'music'],
    widgets: ['hud'], clock: 'bar', folders: 'flat',
    theme: { scheme: 'dark', accent: '#b4ff39', glass_tint: '#07090d', glass_opacity: 0.72, blur: 18, radius: 6, window_bg: '#080a0e', font: 'tech' },
  },
};
for (const w of Object.values(WALLPAPERS)) { w.accent = w.theme.accent; w.sw = w.img ? `url(${w.img}) center / cover no-repeat, ${w.base}` : w.bg; }
const WIDGET_IDS = ['weather', 'calendar', 'sys', 'nowplaying', 'dial', 'focus', 'hud']; // the last three are drawn by desk.js and studio.js
const CLOCKS = ['bar', 'desktop', 'hidden'];
const FOLDER_STYLES = ['classic', 'flat', 'outline', 'glass'];
const LAYOUTS = ['dwindle', 'columns', 'monocle', 'float'];
const LAYOUT_NAME = { dwindle: 'Dwindle', columns: 'Columns', monocle: 'Monocle', float: 'Float' };

/* ---------- state ---------- */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode or sandbox */ } },
};
const saved = (() => { try { return JSON.parse(store.get('tessera') || '{}'); } catch { return {}; } })();
const state = {
  layout: LAYOUTS.includes(saved.layout) ? saved.layout : 'dwindle',
  lastTiled: 'dwindle',
  ratio: 0.5, // first dwindle split; Midnight City makes the terminal the bigger side
  gap: Number.isFinite(saved.gap) ? saved.gap : 10,
  custom: null,
  wallpaper: WALLPAPERS[saved.wallpaper] || saved.wallpaper === 'custom' ? saved.wallpaper : isMac ? 'rose' : 'clear',
  os: deviceOs() || (saved.os === 'win' || saved.os === 'mac' ? saved.os : null), // the device decides; null on a phone or an unknown computer
  wp: WALLPAPERS[saved.wp] ? saved.wp : null, // a wallpaper picked on its own; null = the template's
  barPos: ['bottom', 'top', 'left', 'right'].includes(saved.barPos) ? saved.barPos : 'bottom',
  clock: CLOCKS.includes(saved.clock) ? saved.clock : 'bar',
  widgets: Array.isArray(saved.widgets) ? saved.widgets.filter((w) => WIDGET_IDS.includes(w)) : ['weather'],
  folders: FOLDER_STYLES.includes(saved.folders) ? saved.folders : 'classic',
  studio: saved.studio !== false,
  solid: !!saved.solid,
  brightness: 100, volume: 60,
  wifi: true, bluetooth: false, airplane: false, focusMode: false, night: false,
  ws: 0,
};
/* ---------- custom themes (from the AI); every value is validated before it reaches CSS ---------- */
const HEX = /^#[0-9a-f]{6}$/i;
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hexOf = (rgb) => '#' + rgb.map((v) => Math.round(clampN(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, t) => { const A = rgbOf(a), B = rgbOf(b); return hexOf(A.map((v, i) => v + (B[i] - v) * t)); };
const lum = (h) => { const [r, g, b] = rgbOf(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// push a surface colour into the range where the scheme's text stays readable
function fitLum(h, scheme) {
  let c = h;
  for (let i = 0; i < 24; i++) {
    const L = lum(c);
    if (scheme === 'dark' ? L <= 0.03 : L >= 0.78) break;
    c = mixHex(c, scheme === 'dark' ? '#000000' : '#ffffff', 0.18);
  }
  return c;
}
const onAccentFor = (h) => (lum(h) > 0.3 ? '#0b0d10' : '#ffffff');
function sanitizeTheme(t) {
  if (!t || typeof t !== 'object') return null;
  const col = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  const num = (v, a, b, d) => (Number.isFinite(+v) ? clampN(+v, a, b) : d);
  const scheme = t.scheme === 'light' ? 'light' : 'dark';
  const blobs = (Array.isArray(t.blobs) ? t.blobs : []).slice(0, 5)
    .map((b) => ({ color: col(b?.color, '#334455'), x: Math.round(num(b?.x, 0, 100, 50)), y: Math.round(num(b?.y, 0, 100, 50)), size: Math.round(num(b?.size, 20, 90, 60)) }));
  while (blobs.length < 2) blobs.push({ color: col(t.accent, '#5fe3cf'), x: blobs.length ? 82 : 18, y: blobs.length ? 80 : 20, size: 55 });
  return {
    name: String(t.name || 'Custom').replace(/[^\p{L}\p{N} '&-]/gu, '').trim().slice(0, 28) || 'Custom',
    scheme,
    accent: col(t.accent, '#5fe3cf'),
    wallpaper_base: col(t.wallpaper_base, scheme === 'dark' ? '#07090d' : '#eef0f3'),
    blobs,
    glass_tint: col(t.glass_tint, scheme === 'dark' ? '#10131a' : '#ffffff'),
    glass_opacity: Math.round(num(t.glass_opacity, 0.2, 0.92, 0.56) * 100) / 100,
    blur: Math.round(num(t.blur, 0, 40, 28)),
    radius: Math.round(num(t.radius, 0, 24, 14)),
    window_bg: col(t.window_bg, scheme === 'dark' ? '#0f131a' : '#fbfbfc'),
    font: ['system', 'rounded', 'mono', 'serif'].includes(t.font) ? t.font : 'system',
  };
}
const FONTS = {
  rounded: 'ui-rounded, "SF Pro Rounded", Nunito, -apple-system, system-ui, sans-serif',
  tech: 'Bahnschrift, "DIN Alternate", "Barlow Semi Condensed", "Segoe UI", system-ui, sans-serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Code", Menlo, Consolas, monospace',
  serif: 'ui-serif, "New York", "Iowan Old Style", Georgia, serif',
};
const THEME_VARS = ['--text', '--text-2', '--text-3', '--fill', '--fill-2', '--hair', '--hair-strong', '--win-bg', '--win-bar', '--win-sunk', '--glass', '--glass-strong', '--solid-bg', '--blur', '--r-win', '--font'];
const customBackground = (t) => t.blobs.map((b) => `radial-gradient(${b.size}% ${Math.round(b.size * 1.15)}% at ${b.x}% ${b.y}%, ${b.color} 0%, transparent 62%)`).join(', ') + `, ${t.wallpaper_base}`;
const isCustom = () => state.wallpaper === 'custom' && !!state.custom;
const accentOf = () => window.CrackedStudio?.tweaks().accent || (isCustom() ? state.custom.accent : WALLPAPERS[state.wallpaper].accent);
const themeName = () => (isCustom() ? state.custom.name : WALLPAPERS[state.wallpaper].name);
function applyThemeVars() {
  const st = document.documentElement.style;
  THEME_VARS.forEach((v) => st.removeProperty(v));
  st.colorScheme = '';
  const t = isCustom() ? state.custom : WALLPAPERS[state.wallpaper]?.theme;
  if (!t) return;
  const dark = t.scheme === 'dark';
  const ink = t.ink && HEX.test(t.ink) ? rgbOf(t.ink).join(', ') : dark ? '238, 241, 246' : '20, 23, 28', shade = dark ? '255, 255, 255' : '0, 0, 0';
  const bg = fitLum(t.window_bg, t.scheme), [r, g, b] = rgbOf(fitLum(t.glass_tint, t.scheme));
  const vars = {
    '--text': `rgb(${ink})`, '--text-2': `rgba(${ink}, 0.7)`, '--text-3': `rgba(${ink}, 0.58)`,
    '--fill': `rgba(${shade}, ${dark ? 0.06 : 0.05})`, '--fill-2': `rgba(${shade}, ${dark ? 0.1 : 0.08})`,
    '--hair': `rgba(${shade}, ${dark ? 0.09 : 0.1})`, '--hair-strong': `rgba(${shade}, ${dark ? 0.16 : 0.18})`,
    '--win-bg': bg, '--win-bar': mixHex(bg, dark ? '#ffffff' : '#000000', 0.035), '--win-sunk': mixHex(bg, '#000000', dark ? 0.25 : 0.035),
    '--glass': `rgba(${r}, ${g}, ${b}, ${t.glass_opacity})`, '--glass-strong': `rgba(${r}, ${g}, ${b}, ${Math.min(0.94, t.glass_opacity + 0.25)})`,
    '--solid-bg': mixHex(bg, dark ? '#ffffff' : '#000000', 0.05), '--blur': `${t.blur}px`, '--r-win': `${t.radius}px`,
  };
  if (FONTS[t.font]) vars['--font'] = FONTS[t.font];
  for (const [k, v] of Object.entries(vars)) st.setProperty(k, v);
  st.colorScheme = t.scheme;
}
try { state.custom = sanitizeTheme(JSON.parse(store.get('tessera-theme') || 'null')); } catch { state.custom = null; }
if (state.wallpaper === 'custom' && !state.custom) state.wallpaper = 'midnight';

const save = () => store.set('tessera', JSON.stringify({ layout: state.layout, gap: state.gap, wallpaper: state.wallpaper, solid: state.solid,
  os: state.os, wp: state.wp, barPos: state.barPos, clock: state.clock, widgets: state.widgets, folders: state.folders, studio: state.studio }));

/* =========================================================
   Springs. response = seconds to reach target, damping 1 =
   no overshoot. An "owner" has .springs and .render().
   ========================================================= */
const live = new Set();
let raf = 0, last = 0;
function wake(owner) {
  live.add(owner);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}
function tick(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  for (const o of live) {
    for (let t = dt; t > 0; t -= 1 / 120) { const h = Math.min(t, 1 / 120); for (const s of o.springs) s.step(h); }
    o.render();
    if (o.springs.every((s) => s.rest)) { live.delete(o); o.settled?.(); }
  }
  raf = live.size ? requestAnimationFrame(tick) : 0;
}
class Spring {
  constructor(owner, value, response = 0.42, damping = 1, eps = 0.05) {
    Object.assign(this, { owner, value, target: value, vel: 0, eps, rest: true, r0: response, d0: damping });
    this.tune(response, damping);
  }
  tune(r, d) { this.k = (2 * Math.PI / r) ** 2; this.c = (4 * Math.PI * d) / r; }
  to(target, { velocity, r, d } = {}) {
    this.target = target;
    this.tune(r ?? this.r0, d ?? this.d0);
    if (velocity != null) this.vel = velocity;
    if (RM()) {
      this.value = target; this.vel = 0; this.rest = true;
      const o = this.owner;
      o.render();
      if (!o._q) { o._q = true; queueMicrotask(() => { o._q = false; if (o.springs.every((s) => s.rest)) o.settled?.(); }); }
      return;
    }
    this.rest = false;
    wake(this.owner);
  }
  jump(v) { this.value = this.target = v; this.vel = 0; this.rest = true; }
  step(h) {
    if (this.rest) return;
    const a = -this.k * (this.value - this.target) - this.c * this.vel;
    this.vel += a * h;
    this.value += this.vel * h;
    if (Math.abs(this.vel) < this.eps * 4 && Math.abs(this.value - this.target) < this.eps) {
      this.value = this.target; this.vel = 0; this.rest = true;
    }
  }
}
// Apple's momentum projection (scroll-style deceleration)
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// CSS easing from the same spring maths, for popovers (damping 1, response 0.36)
(function springEasing() {
  const k = (2 * Math.PI / 0.36) ** 2, c = 4 * Math.PI / 0.36;
  let x = 0, v = 0; const pts = []; const h = 1 / 240;
  for (let t = 0; t <= 0.6; t += h) { const a = -k * (x - 1) - c * v; v += a * h; x += v * h; if (Math.round(t * 240) % 12 === 0) pts.push(x.toFixed(3)); }
  pts.push('1');
  if (!CSS.supports('transition-timing-function', 'linear(0, 1)')) return;
  document.documentElement.style.setProperty('--ease-spring', `linear(0, ${pts.join(', ')})`);
  document.documentElement.style.setProperty('--spring-dur', '600ms');
})();

/* =========================================================
   Workspaces + windows
   ========================================================= */
const desktop = $('#desktop');
class Layer {
  constructor(i) {
    this.i = i;
    this.el = Object.assign(document.createElement('div'), { className: 'ws-layer' });
    this.el.setAttribute('aria-label', `Workspace ${i + 1}`);
    this.el.setAttribute('role', 'region');
    this.springs = [this.x = new Spring(this, 0, 0.48, 1, 0.5)];
    if (i !== 0) { this.el.hidden = true; this.el.inert = true; }
    desktop.append(this.el);
  }
  render() { this.el.style.transform = this.x.value ? `translate3d(${Math.round(this.x.value)}px,0,0)` : ''; }
  settled() { if (this.i !== state.ws) this.el.hidden = true; }
}
const workspaces = [0, 1, 2, 3].map((i) => ({ i, order: [], stack: [], focused: null, layer: new Layer(i) }));
const cur = () => workspaces[state.ws];

const STUDIO_W = 340;
const studioInset = () => (state.studio && state.os && !phone() ? STUDIO_W + 16 : 0);
function area() {
  const { t, r, b, l } = chrome();
  if (phone()) return { x: 6, y: t + 6, w: innerWidth - 12, h: innerHeight - t - b - 12 };
  const g = state.gap, right = r + studioInset();
  return { x: l + 8 + g, y: t + g, w: innerWidth - l - right - 16 - 2 * g, h: innerHeight - t - b - 2 * g };
}
function dwindle(n, a, g) {
  const out = []; let r = { ...a };
  for (let i = 0; i < n; i++) {
    if (i === n - 1) { out.push(r); break; }
    if (i % 2 === 0 ? r.w >= r.h * 0.6 : r.w >= r.h * 1.6) { // alternate the split: classic dwindle spiral
      const w1 = (r.w - g) * (i === 0 ? state.ratio : 0.5);
      out.push({ x: r.x, y: r.y, w: w1, h: r.h });
      r = { x: r.x + w1 + g, y: r.y, w: r.w - w1 - g, h: r.h };
    } else {
      const h1 = (r.h - g) * (i === 0 ? state.ratio : 0.5);
      out.push({ x: r.x, y: r.y, w: r.w, h: h1 });
      r = { x: r.x, y: r.y + h1 + g, w: r.w, h: r.h - h1 - g };
    }
  }
  return out;
}
const isTiled = (w) => state.layout !== 'float' && !w.floating;
function clampFree(f) {
  const w = Math.min(f.w, area().w), h = Math.min(f.h, area().h);
  const a = area();
  return { x: clamp(f.x, a.x, Math.max(a.x, a.x + a.w - w)), y: clamp(f.y, a.y, Math.max(a.y, a.y + a.h - h)), w, h };
}
function computeRects(ws) {
  const a = area(), g = state.gap, m = new Map();
  const vis = ws.order.filter((w) => !w.minimized && !w.closing);
  if (window.CrackedPhone?.on()) return window.CrackedPhone.rects(ws); // Android and iOS: one full-screen app at a time (phone.js)
  if (phone()) { for (const w of vis) m.set(w, { ...a }); return m; } // every window fills the screen; focus order picks the one in front
  const tiled = vis.filter(isTiled);
  let rects;
  if (state.layout === 'columns') {
    const cw = (a.w - g * (tiled.length - 1)) / tiled.length;
    rects = tiled.map((_, i) => ({ x: a.x + i * (cw + g), y: a.y, w: cw, h: a.h }));
  } else if (state.layout === 'monocle') rects = tiled.map(() => ({ ...a }));
  else rects = dwindle(tiled.length, a, g);
  tiled.forEach((w, i) => m.set(w, rects[i]));
  for (const w of vis) if (!m.has(w)) m.set(w, w.maxed && state.layout === 'float' ? { ...a } : clampFree(w.free));
  return m;
}
function relayout(ws = cur(), velocities = new Map()) {
  for (const [w, r] of computeRects(ws)) {
    w.el.classList.toggle('free', !isTiled(w) && !phone()); // shows the resize edges
    if (w.dragging) continue;
    const v = velocities.get(w) || {};
    w.moveTo(r, v);
  }
  applyZ(ws);
}
function applyZ(ws) {
  ws.stack.forEach((w, i) => { w.el.style.zIndex = w.dragging ? 2000 : 10 + i + (isTiled(w) || phone() || window.CrackedPhone?.on() ? 0 : 500); });
}

let uid = 0;
class Win {
  constructor(app, wsIndex) {
    this.id = ++uid; this.app = app; this.ws = wsIndex;
    this.floating = false; this.minimized = false; this.closing = false; this.dragging = false;
    this.springs = [
      this.x = new Spring(this, 0), this.y = new Spring(this, 0),
      this.w = new Spring(this, app.size[0]), this.h = new Spring(this, app.size[1]),
      this.s = new Spring(this, 1, 0.36, 1, 0.0005), this.o = new Spring(this, 1, 0.26, 1, 0.002),
    ];
    this.el = document.createElement('section');
    this.el.className = 'win';
    this.el.tabIndex = -1;
    this.el.setAttribute('role', 'group');
    this.el.setAttribute('aria-label', `${app.name} window`);
    this.el.innerHTML = `
      <header class="win-bar">
        <span class="win-glyph" style="background:${app.bg};color:${app.fg}">${svg(app.id)}</span>
        <span class="win-title">${app.name}</span>
        <div class="win-actions">
          <button class="wbtn" data-act="float" aria-pressed="false" aria-label="${state.layout === 'float' ? 'Maximize' : 'Float window'}" title="${state.layout === 'float' ? 'Maximize or restore' : 'Float or tile'} (${ALT} F)">${svg('float')}</button>
          <button class="wbtn" data-act="min" aria-label="Minimize" title="Minimize (${ALT} H)">${svg('minus')}</button>
          <button class="wbtn" data-act="close" aria-label="Close" title="Close (${ALT} W)">${svg('close')}</button>
        </div>
      </header>
      <div class="win-body"></div>
      <span class="rz" data-rz="w" aria-hidden="true"></span><span class="rz" data-rz="e" aria-hidden="true"></span><span class="rz" data-rz="s" aria-hidden="true"></span><span class="rz" data-rz="sw" aria-hidden="true"></span><span class="rz" data-rz="se" aria-hidden="true"></span>`;
    this.body = $('.win-body', this.el);
    this.el.addEventListener('pointerdown', () => focusWin(this), true);
    this.el.addEventListener('focusin', () => { if (workspaces[this.ws].focused !== this) focusWin(this); });
    $('.win-actions', this.el).addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'close') closeWin(this);
      if (act === 'min') minimizeWin(this);
      if (act === 'float') toggleFloat(this);
    });
    enableDrag(this);
    enableResize(this);
    window.CrackedOS?.bars(this.el); // macOS button order in the page, so Tab follows what people see (onboard.js)
  }
  render() {
    const st = this.el.style;
    st.transform = `translate3d(${Math.round(this.x.value)}px,${Math.round(this.y.value)}px,0) scale(${this.s.value.toFixed(4)})`;
    st.width = `${Math.round(this.w.value)}px`;
    st.height = `${Math.round(this.h.value)}px`;
    st.opacity = this.o.value.toFixed(3);
  }
  settled() {
    const done = () => {
      if (this.closing) this.el.remove();
      else if (this.minimized) this.el.hidden = true;
    };
    RM() ? setTimeout(done, 170) : done();
  }
  moveTo(r, { vx, vy, d } = {}) {
    this.x.to(r.x, { velocity: vx, d }); this.y.to(r.y, { velocity: vy, d });
    this.w.to(r.w); this.h.to(r.h);
  }
  rect() { return { x: this.x.target, y: this.y.target, w: this.w.target, h: this.h.target }; }
  visible() { return !this.minimized && !this.closing && this.ws === state.ws; }
}

function iconCenter(appId) {
  const tile = $(`.dock-btn[data-app="${appId}"]`);
  if (!tile) return { x: innerWidth / 2, y: innerHeight - 40 };
  const r = tile.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// where a floating window sits: its template's spot (fractions of the work area) or centred, cascading with n
// template spots keep clear of the desktop folders (left column) and the widgets (right column), so both stay in view
function tplFree(f, a) {
  if (!phone()) {
    const left = 100, right = state.widgets.length || state.clock === 'desktop' ? 228 : 0;
    a = { ...a, x: a.x + left, w: Math.max(320, a.w - left - right) };
  }
  const w = Math.min(a.w, Math.max(340, f[2] * a.w)), h = Math.min(a.h, Math.max(230, f[3] * a.h)); // readable even beside the panel
  return { x: Math.min(a.x + f[0] * a.w, a.x + a.w - w), y: Math.min(a.y + f[1] * a.h, a.y + a.h - h), w, h };
}
function defaultFree(app, n, a) {
  const w = Math.min(app.size[0], a.w * 0.7), h = Math.min(app.size[1], a.h * 0.75);
  return { x: a.x + (a.w - w) / 2 + ((n % 5) - 2) * 28, y: a.y + (a.h - h) / 2 + ((n % 5) - 2) * 22, w, h };
}
// crossing the phone breakpoint: the floating spots were measured for the other screen, so measure them again
function refitFree() {
  const a = area(), t = WALLPAPERS[state.wallpaper];
  for (const ws of workspaces) ws.order.forEach((w, n) => {
    if (w.placed) return; // the user put it there (on a desktop-sized screen: phones cannot drag or resize)
    const f = t?.free?.[w.app.id]; w.free = f ? tplFree(f, a) : defaultFree(w.app, n, a);
  });
}
function openApp(appId, wsIndex = state.ws) {
  const app = APP[appId];
  if (window.CrackedPhone?.blocked(appId)) return window.CrackedPhone.refuse(appId); // desktop tools have no phone version (phone.js)
  if (app.single || window.CrackedPhone?.on()) { // one window only (Studio, and every app on a phone): bring the open one forward
    for (const [i, other] of workspaces.entries()) {
      const w = other.order.find((x) => x.app.id === appId && !x.closing);
      if (!w) continue;
      if (i !== state.ws) switchWs(i);
      if (w.minimized) restoreWin(w); else focusWin(w);
      return w;
    }
  }
  const ws = workspaces[wsIndex];
  const win = new Win(app, wsIndex);
  win.free = defaultFree(app, ws.order.length, area());
  if (app.float && state.layout !== 'float' && !phone()) { // float apps (Studio) open big, above the tiles
    const a = area();
    win.floating = true; $('[data-act="float"]', win.el).setAttribute('aria-pressed', 'true');
    win.free = { x: a.x + a.w * 0.03, y: a.y + a.h * 0.04, w: Math.min(app.size[0], a.w * 0.94), h: Math.min(app.size[1], a.h * 0.92) };
  }
  ws.layer.el.append(win.el);
  ws.order.push(win);
  win.cleanup = MOUNT[appId]?.(win, win.body);
  const target = computeRects(ws).get(win);
  // grow out of the dock icon: same path back when minimized
  const ic = iconCenter(appId);
  win.w.jump(target.w); win.h.jump(target.h);
  win.x.jump(ic.x - target.w / 2); win.y.jump(ic.y - target.h / 2);
  win.s.jump(Math.max(ICON / target.w, 0.06)); win.o.jump(RM() ? 0 : 0.2);
  win.render();
  focusWin(win);
  relayout(ws);
  win.s.to(1); win.o.to(1);
  bounce(appId);
  syncAll();
  return win;
}

function focusWin(win, { kbd = false } = {}) {
  const ws = workspaces[win.ws];
  ws.stack = ws.stack.filter((w) => w !== win).concat(win);
  ws.focused = win;
  for (const w of ws.order) {
    w.el.classList.toggle('focused', w === win);
    w.el.inert = w.minimized || w.closing || (phone() && w !== win); // on phones the windows behind the front one are out of reach
  }
  applyZ(ws);
  if (kbd) win.el.focus({ preventScroll: true });
  syncTitle(); syncDock();
}
function refocus(ws) {
  const next = [...ws.stack].reverse().find((w) => !w.minimized && !w.closing) || null;
  ws.focused = null;
  if (next) focusWin(next); else { for (const w of ws.order) w.el.classList.remove('focused'); syncTitle(); syncDock(); }
}
function closeWin(win) {
  if (win.closing) return;
  const ws = workspaces[win.ws];
  win.closing = true; win.dragging = false;
  win.el.inert = true;
  win.cleanup?.();
  ws.order = ws.order.filter((w) => w !== win);
  ws.stack = ws.stack.filter((w) => w !== win);
  win.s.to(0.9, { r: 0.28 }); win.o.to(0, { r: 0.2 });
  refocus(ws);
  relayout(ws);
  syncAll();
}
function minimizeWin(win) {
  if (win.minimized || win.closing) return;
  const ws = workspaces[win.ws];
  win.minimized = true; win.dragging = false;
  win.el.inert = true;
  const ic = iconCenter(win.app.id);
  win.x.to(ic.x - win.w.target / 2); win.y.to(ic.y - win.h.target / 2);
  win.s.to(Math.max(ICON / win.w.target, 0.06)); win.o.to(0, { r: 0.34 });
  refocus(ws);
  relayout(ws);
  syncAll();
}
function restoreWin(win) {
  win.minimized = false;
  win.el.hidden = false;
  win.el.inert = false;
  win.s.to(1); win.o.to(1);
  focusWin(win);
  relayout(workspaces[win.ws]);
  syncAll();
}
function setMaxed(win, on) {
  win.maxed = on;
  $('[data-act="float"]', win.el).setAttribute('aria-pressed', String(on || win.floating));
}
function toggleFloat(win) {
  if (!win) return;
  if (state.layout === 'float') { // every window already floats, so the button maximizes and restores
    setMaxed(win, !win.maxed);
    relayout(workspaces[win.ws]);
    hud(`${win.app.name} ${win.maxed ? 'maximized' : 'restored'}`);
    return;
  }
  win.floating = !win.floating;
  if (win.floating) {
    const r = win.rect();
    const w = Math.max(360, r.w * 0.8), h = Math.max(220, r.h * 0.8);
    win.free = { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
  }
  $('[data-act="float"]', win.el).setAttribute('aria-pressed', String(win.floating));
  relayout(workspaces[win.ws]);
  hud(win.floating ? `${win.app.name} floats` : `${win.app.name} tiles`);
}

/* ---------- drag: 1:1 with grab offset, swap on drop, throw when floating ---------- */
function enableDrag(win) {
  const bar = $('.win-bar', win.el);
  let off, start, hist, target, moved, snapZ = null;
  bar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button') || phone()) return;
    try { bar.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    off = { x: e.clientX - win.x.value, y: e.clientY - win.y.value };
    start = { x: e.clientX, y: e.clientY };
    hist = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    moved = false; target = null;
  });
  bar.addEventListener('pointermove', (e) => {
    if (!hist) return;
    if (!moved) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return; // hysteresis
      moved = true; win.dragging = true;
      win.el.classList.add('dragging');
      applyZ(workspaces[win.ws]);
      if (!RM()) win.s.to(isTiled(win) ? 0.97 : 1.01, { r: 0.25 });
    }
    let x = e.clientX - off.x, y = e.clientY - off.y;
    const minY = chrome().t + 2;
    if (y < minY) y = minY - rubber(minY - y, 180);
    win.x.jump(x); win.y.jump(y); win.render();
    if (!isTiled(win)) { snapZ = edgeZone(e.clientX, e.clientY); snapPreview(snapZ); }
    hist.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (hist.length > 6) hist.shift();
    if (isTiled(win)) {
      const hit = workspaces[win.ws].order.find((w) => w !== win && isTiled(w) && !w.minimized && !w.closing && inside(e.clientX, e.clientY, w.rect()));
      if (hit !== target) { target?.el.classList.remove('drop-target'); target = hit; target?.el.classList.add('drop-target'); }
    }
  });
  const end = (e) => {
    if (!hist) return;
    const h0 = hist.find((p) => e.timeStamp - p.t < 90) || hist[0];
    const dt = Math.max((e.timeStamp - h0.t) / 1000, 1 / 120);
    const vx = moved ? (e.clientX - h0.x) / dt : 0, vy = moved ? (e.clientY - h0.y) / dt : 0;
    hist = null;
    if (!moved) return;
    win.dragging = false;
    win.el.classList.remove('dragging');
    win.s.to(1);
    const ws = workspaces[win.ws];
    if (isTiled(win)) {
      if (target) {
        const i = ws.order.indexOf(win), j = ws.order.indexOf(target);
        if (i >= 0 && j >= 0) [ws.order[i], ws.order[j]] = [ws.order[j], ws.order[i]];
        target.el.classList.remove('drop-target');
      }
      relayout(ws, new Map([[win, { vx, vy }]]));
    } else if (snapZ) {
      snapPreview(null); snapTo(win, snapZ); snapZ = null;
    } else {
      // project momentum, then land with a little bounce: the flick earned it
      const r = clampFree({ x: win.x.value + project(vx), y: win.y.value + project(vy), w: win.w.target, h: win.h.target });
      win.free = r; win.placed = true;
      if (win.maxed) setMaxed(win, false);
      win.moveTo(r, { vx, vy, d: 0.8 });
      applyZ(ws);
    }
    target = null;
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button') && !phone()) toggleFloat(win); });
}
/* ---------- resize a floating window from its side and bottom edges, 1:1 with the pointer ---------- */
// ponytail: no top edge, the title bar owns it for dragging
function enableResize(win) {
  const MIN_W = 280, MIN_H = 160;
  let edge, start, r0, moved;
  win.el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || isTiled(win) || phone()) return;
    const h = e.target.closest('.rz');
    let name = h?.dataset.rz;
    if (!name && e.target === win.el) { // the rounded corner clips the corner handle, so a press on the window's own corner counts too
      const r = win.el.getBoundingClientRect();
      if (e.clientY > r.bottom - 16) name = e.clientX < r.left + 16 ? 'sw' : e.clientX > r.right - 16 ? 'se' : null;
    }
    if (!name) return;
    e.preventDefault();
    try { (h || win.el).setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    edge = name; start = { x: e.clientX, y: e.clientY }; r0 = win.rect(); moved = false;
    win.dragging = true; // relayout leaves it alone while the pointer is down
  });
  win.el.addEventListener('pointermove', (e) => {
    if (!edge) return;
    if (!e.buttons) return end(); // the release went somewhere else (window closed or minimized mid-resize)
    moved = true;
    const a = area(), dx = e.clientX - start.x, dy = e.clientY - start.y;
    let { x, y, w, h } = r0;
    if (edge.includes('e')) w = clamp(r0.w + dx, MIN_W, a.x + a.w - r0.x);
    if (edge.includes('w')) { const right = r0.x + r0.w; x = clamp(r0.x + dx, a.x, right - MIN_W); w = right - x; }
    if (edge.includes('s')) h = clamp(r0.h + dy, MIN_H, a.y + a.h - r0.y);
    win.x.jump(x); win.y.jump(y); win.w.jump(w); win.h.jump(h); win.render();
  });
  const end = () => {
    if (!edge) return;
    edge = null; win.dragging = false;
    applyZ(workspaces[win.ws]);
    if (!moved) return; // a click on an edge changes nothing, and keeps a maximized window's restore size
    win.free = win.rect(); win.placed = true;
    if (win.maxed) setMaxed(win, false);
  };
  win.el.addEventListener('pointerup', end);
  win.el.addEventListener('pointercancel', end);
  win.el.addEventListener('lostpointercapture', end);
}
const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/* ---------- keyboard window ops ---------- */
function neighbour(dir) {
  const ws = cur(), f = ws.focused;
  if (!f) return null;
  const a = f.rect(), ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  let best = null, bestScore = Infinity;
  for (const w of ws.order) {
    if (w === f || w.minimized || w.closing) continue;
    const b = w.rect(), cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const dx = cb.x - ca.x, dy = cb.y - ca.y;
    const main = { ArrowLeft: -dx, ArrowRight: dx, ArrowUp: -dy, ArrowDown: dy }[dir];
    const cross = dir === 'ArrowLeft' || dir === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
    if (main <= 8) continue;
    const score = main + cross * 2;
    if (score < bestScore) { bestScore = score; best = w; }
  }
  return best;
}
function swapWith(dir) {
  const ws = cur(), f = ws.focused, n = neighbour(dir);
  if (!f || !n || !isTiled(f) || !isTiled(n)) return;
  const i = ws.order.indexOf(f), j = ws.order.indexOf(n);
  [ws.order[i], ws.order[j]] = [ws.order[j], ws.order[i]];
  relayout(ws);
}
function nudge(win, dir) {
  const step = 32, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[dir];
  win.free = clampFree({ ...win.rect(), x: win.rect().x + d[0], y: win.rect().y + d[1] });
  relayout(workspaces[win.ws]);
}
function moveToWs(win, n) {
  if (!win || n === win.ws) return;
  const from = workspaces[win.ws], to = workspaces[n];
  from.order = from.order.filter((w) => w !== win);
  from.stack = from.stack.filter((w) => w !== win);
  win.el.classList.remove('focused');
  win.ws = n;
  to.order.push(win); to.stack.push(win); to.focused = win;
  to.layer.el.append(win.el);
  win.el.classList.add('focused');
  refocus(from);
  relayout(from);
  relayout(to);
  syncAll();
  hud(`${win.app.name} sent to workspace ${n + 1}`);
}

/* ---------- workspaces ---------- */
const vertBar = () => document.documentElement.dataset.os === 'win' && vertDock(); // the Windows taskbar itself turns vertical
const wsPos = (n) => { const b = $$('.ws-btn')[n]; return vertBar() ? b.offsetTop : b.offsetLeft; };
const wsInd = { springs: [], render() { const v = this.x.value.toFixed(2); $('.ws-indicator').style.transform = vertBar() ? `translate3d(0,${v}px,0)` : `translate3d(${v}px,0,0)`; } };
wsInd.springs = [wsInd.x = new Spring(wsInd, 0, 0.34, 0.86, 0.05)];
function switchWs(n) {
  if (n === state.ws || n < 0 || n > 3) return;
  const dir = n > state.ws ? 1 : -1;
  const from = workspaces[state.ws].layer, to = workspaces[n].layer;
  const hadFocus = from.el.contains(document.activeElement);
  state.ws = n;
  from.el.inert = true;
  to.el.hidden = false; to.el.inert = false;
  to.x.jump(dir * innerWidth); to.render();
  to.x.to(0);
  from.x.to(-dir * innerWidth);
  relayout(workspaces[n]);
  wsInd.x.to(wsPos(n));
  syncAll();
  hud(`Workspace ${n + 1}`);
  if (hadFocus) { const f = workspaces[n].focused; f ? f.el.focus({ preventScroll: true }) : $$('.ws-btn')[n].focus(); }
}

/* =========================================================
   Dock: magnification on transforms only, bounce on launch
   ========================================================= */
const dockEl = $('#dock'), dockItemsEl = $('.dock-items'), plate = $('.dock-plate');
const dock = { items: [], springs: [], baseW: 0 };
function buildDock() {
  const entries = [{ id: 'launcher', name: 'Start', img: '/assets/crackedui-icon.svg' }, 'sep', ...APPS, 'sep',
    { id: 'bin', name: 'Bin', icon: 'bin', bg: 'linear-gradient(180deg,#f4f6f9,#c9d0d9)', fg: '#4b5563' }];
  for (const a of entries) {
    if (a === 'sep') { const s = document.createElement('span'); s.className = 'dock-sep'; s.afterIdx = dock.items.length - 1; s.setAttribute('aria-hidden', 'true'); dockItemsEl.append(s); continue; }
    const el = document.createElement('div');
    el.className = `dock-item${APP[a.id] ? '' : ` dock-${a.id}`}`;
    el.innerHTML = `<button class="dock-btn" ${APP[a.id] ? `data-app="${a.id}"` : `data-act="${a.id}"`} aria-label="${a.name}" tabindex="-1">
        ${a.img ? `<span class="tile tile-img"><img src="${a.img}" alt="" draggable="false"></span>` : `<span class="tile" style="background:${a.bg};color:${a.fg}">${svg(a.icon || a.id)}</span>`}
      </button><span class="dock-label" aria-hidden="true">${a.name}</span><span class="dock-dot" aria-hidden="true"></span>`;
    dockItemsEl.append(el);
    const item = { id: a.id, el, btn: $('.dock-btn', el), tile: $('.tile', el), cx: 0 };
    item.s = new Spring(dock, 1, 0.2, 1, 0.0005);
    item.y = new Spring(dock, 0, 0.42, 0.5, 0.05);
    dock.springs.push(item.s, item.y);
    dock.items.push(item);
  }
  dock.items[0].btn.tabIndex = 0;
  measureDock();
}
function measureDock() {
  const r = dockItemsEl.getBoundingClientRect();
  dock.baseW = r.width;
  for (const it of dock.items) it.cx = r.left + it.el.offsetLeft + it.el.offsetWidth / 2;
  plate.style.width = vertDock() ? '' : `${dock.baseW}px`;
  plate.style.height = vertDock() ? `${r.height}px` : '';
}
dock.render = function () {
  const ex = dock.items.map((it) => ICON * (it.s.value - 1));
  const E = ex.reduce((a, b) => a + b, 0);
  let acc = 0;
  dock.items.forEach((it, i) => {
    const shift = acc + ex[i] / 2 - E / 2;
    acc += ex[i];
    it.el.style.transform = `translate3d(${shift.toFixed(2)}px,${it.y.value.toFixed(2)}px,0)`;
    it.tile.style.transform = `scale(${it.s.value.toFixed(4)})`;
    it.el.style.setProperty('--lift', `${(ICON * it.s.value - it.y.value).toFixed(1)}px`);
  });
  // separators sit between items; nudge them with the item before
  if (!vertDock()) plate.style.width = `${(dock.baseW + E).toFixed(1)}px`;
  $$('.dock-sep').forEach((s) => { s.style.transform = `translateX(${(ex.slice(0, s.afterIdx + 1).reduce((a, b) => a + b, 0) - E / 2).toFixed(2)}px)`; });
};
dockItemsEl.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || RM() || phone() || vertDock() || document.documentElement.dataset.os === 'win') return;
  const R = 150, MAX = 1.34;
  for (const it of dock.items) {
    const t = Math.max(0, 1 - Math.abs(e.clientX - it.cx) / R);
    it.s.to(1 + (MAX - 1) * t * t * (3 - 2 * t));
  }
});
dockItemsEl.addEventListener('pointerleave', () => { for (const it of dock.items) it.s.to(1, { r: 0.3 }); });
dockItemsEl.addEventListener('keydown', (e) => {
  const btns = dock.items.map((i) => i.btn).filter((b) => b.offsetParent); // skip hidden ones
  const i = btns.indexOf(document.activeElement);
  if (i < 0) return;
  let j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key];
  if (j == null) return;
  e.preventDefault();
  j = (j + btns.length) % btns.length;
  btns[i].tabIndex = -1; btns[j].tabIndex = 0; btns[j].focus();
});
dockItemsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.dock-btn');
  if (!btn) return;
  if (btn.dataset.act === 'launcher') return osNow() === 'win' ? toggleStart() : toggleLauncher(); // Windows: the cloud is Start
  if (btn.dataset.act === 'bin') { openFolder('Home'); return hud('Bin is empty'); }
  dockActivate(btn.dataset.app, e.shiftKey);
});
dockItemsEl.addEventListener('auxclick', (e) => {
  const btn = e.target.closest('.dock-btn[data-app]');
  if (btn && e.button === 1) { e.preventDefault(); openApp(btn.dataset.app); }
});
function dockActivate(appId, forceNew) {
  const ws = cur();
  const mine = ws.order.filter((w) => w.app.id === appId);
  if (forceNew || !mine.length) return openApp(appId);
  const top = [...ws.stack].reverse().find((w) => w.app.id === appId);
  if (top.minimized) return restoreWin(top);
  if (ws.focused === top) return minimizeWin(top);
  focusWin(top, { kbd: true });
}
function bounce(appId) {
  const it = dock.items.find((i) => i.id === appId);
  if (it && !RM() && !vertDock()) it.y.to(0, { velocity: -560 });
}
function syncDock() {
  window.CrackedPhone?.sync();
  const ws = cur();
  for (const it of dock.items) {
    if (!APP[it.id]) continue; // Start and the Bin
    const mine = ws.order.filter((w) => w.app.id === it.id);
    const active = ws.focused && ws.focused.app.id === it.id && !ws.focused.minimized;
    it.el.classList.toggle('running', mine.length > 0);
    it.el.classList.toggle('active', !!active);
    const name = APP[it.id].name;
    it.btn.setAttribute('aria-label', mine.length ? `${name}, ${mine.length} open${mine.some((w) => w.minimized) ? ', minimized' : ''}` : name);
  }
}

/* =========================================================
   Top bar
   ========================================================= */
$('#brand-btn').innerHTML = '<img src="/assets/crackedui-icon.svg" alt="" width="18" height="18" draggable="false">';
$('#status-btn').innerHTML = `${svg('wifi')}${svg('volume')}${svg('battery')}<span class="batt">82%</span><span class="cc">${svg('cc')}</span>`;
const wsNav = $('.ws-switch');
for (let i = 0; i < 4; i++) {
  const b = document.createElement('button');
  b.className = 'ws-btn'; b.textContent = i + 1; b.dataset.ws = i;
  b.setAttribute('aria-label', `Workspace ${i + 1}`);
  b.title = `Workspace ${i + 1} (${ALT} ${i + 1})`;
  wsNav.append(b);
}
wsNav.addEventListener('click', (e) => { const b = e.target.closest('.ws-btn'); if (b) switchWs(+b.dataset.ws); });
$('#brand-btn').addEventListener('click', (e) => { // on a Mac layout the cloud opens its menu, like the real one
  if (osNow() !== 'mac') return toggleLauncher();
  if (menuOwner === e.currentTarget) closeMenus(); else cloudMenu(e.currentTarget, e.detail === 0);
});
function syncTitle() {
  const f = cur().focused;
  $('#tb-title').innerHTML = f ? `${f.app.name}<span>${LAYOUT_NAME[state.layout]}</span>` : `Workspace ${state.ws + 1}<span>${LAYOUT_NAME[state.layout]}</span>`;
  const mb = $('.mb-app');
  if (mb) mb.textContent = f && !f.minimized ? f.app.name : 'Desktop';
}
function syncWsButtons() {
  $$('.ws-btn').forEach((b, i) => {
    b.setAttribute('aria-current', String(i === state.ws));
    b.classList.toggle('busy', workspaces[i].order.length > 0);
  });
}
function syncAll() { syncTitle(); syncDock(); syncWsButtons(); }

const clockEl = $('#clock');
function tickClock() {
  const d = new Date();
  clockEl.dateTime = d.toISOString();
  // three parts; each OS shows its own: "Wed 9 Dec 21:33" on a Mac, time over 09/12/2026 on Windows
  clockEl.innerHTML = `<span class="c-day ck-day">${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/,/g, '')}</span><span class="c-num">${d.toLocaleDateString()}</span> <span>${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>`;
  updateWidgetTime();
  $('#clock-btn').setAttribute('aria-label', `${$('.c-day', clockEl).textContent} ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}, open calendar and notifications`);
  setTimeout(tickClock, 60000 - (Date.now() % 60000) + 50);
}
tickClock();

/* HUD: one short line when the shell changes mode (also read by screen readers) */
let hudTimer;
function hud(text, action) {
  const el = $('#hud');
  el.textContent = '';
  requestAnimationFrame(() => {
    el.textContent = text;
    if (!action) return;
    const b = document.createElement('button');
    b.className = 'hud-act'; b.textContent = action.label;
    b.addEventListener('click', () => { el.classList.remove('on', 'act'); action.run(); });
    el.append(' · ', b);
  });
  logNotice(text);
  el.classList.add('on');
  el.classList.toggle('act', !!action); // only a HUD with a button takes clicks
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => el.classList.remove('on', 'act'), action ? 5000 : 1300);
}

/* =========================================================
   Shared controls (quick settings + Settings app)
   ========================================================= */
function controlsHTML(prefix) {
  return `
    <div class="ctl-layout"><h3>Layout</h3>
    <div class="seg" role="radiogroup" aria-label="Tiling layout">
      ${LAYOUTS.map((l) => `<button role="radio" data-bind="layout" data-value="${l}" aria-checked="false" tabindex="-1">${svg('lay_' + l)}${LAYOUT_NAME[l]}</button>`).join('')}
    </div>
    <div class="slider-row">
      ${svg('layers')}<label for="${prefix}-gap">Gaps</label>
      <input id="${prefix}-gap" type="range" min="0" max="24" step="1" data-bind="gap">
      <output data-out="gap"></output>
    </div></div>
    <h3>Template</h3>
    <div class="swatches" role="radiogroup" aria-label="Template">
      ${Object.entries(WALLPAPERS).map(([k, w]) => `<button class="swatch" role="radio" data-bind="wallpaper" data-value="${k}" aria-checked="false" aria-label="${w.name}, ${w.use.toLowerCase()}" title="${w.name} · ${w.use}" tabindex="-1" style="background:${w.sw}"></button>`).join('')}
      <button class="swatch swatch-ai" role="radio" data-bind="wallpaper" data-value="custom" aria-checked="false" aria-label="AI theme" title="AI theme" tabindex="-1" hidden>${svg('sparkle')}</button>
    </div>
    <div class="switch-row"><span id="${prefix}-solid-l">Reduce transparency</span>
      <button class="switch" role="switch" data-bind="solid" aria-checked="false" aria-labelledby="${prefix}-solid-l"></button>
    </div>
    <div class="ctl-row"><button class="ai-btn" data-studio-open>Customize</button><button class="ai-btn" data-os-open>Change device</button></div>`;
}
// a template: its wallpaper and accent, its layout, and its apps open in its order (first one in front)
function applyTemplate(id) {
  const t = WALLPAPERS[id];
  if (!t) return;
  if (window.CrackedPhone?.on()) { setState('wallpaper', id); hud(`${t.name} · ${t.use}`); return; } // a phone template changes the look only (phone.js)
  if (!$('#ai-card').hidden) hideEl($('#ai-card')); // a new template replaces whatever the AI just did
  const ws = cur();
  state.ratio = t.ratio || 0.5;
  Object.assign(state, { wp: null, widgets: [...t.widgets], clock: t.clock, folders: t.folders });
  if (state.wallpaper === id) setWallpaper(); else setState('wallpaper', id);
  applyState();
  setState('layout', t.layout);
  const rank = (w) => { const i = t.order.indexOf(w.app.id); return i < 0 ? 99 : i; };
  const arrange = () => {
    const a = area();
    for (const w of [...ws.order]) {
      if (w.closing) continue;
      const inTpl = t.order.includes(w.app.id);
      if (inTpl && w.minimized) restoreWin(w);
      else if (!inTpl && t.only && !w.minimized && w.app.id !== 'hub') minimizeWin(w); // focus templates keep one or two apps; the rest wait in the dock
      if (!inTpl) continue;
      w.floating = false; w.maxed = false;
      $('[data-act="float"]', w.el).setAttribute('aria-pressed', 'false');
      const f = t.free?.[w.app.id];
      if (f) w.free = tplFree(f, a);
    }
    ws.order.sort((a, b) => rank(a) - rank(b));
    const first = ws.order.find((w) => w.app.id === t.order[0] && !w.closing);
    relayout(ws);
    if (first) focusWin(first);
    syncAll();
  };
  const missing = t.order.filter((a) => !ws.order.some((w) => w.app.id === a && !w.closing));
  missing.forEach((a, i) => setTimeout(() => { if (cur() === ws) openApp(a); }, RM() ? 0 : i * 140));
  setTimeout(arrange, RM() ? 0 : missing.length * 140 + 20);
  arrange();
  hud(`${t.name} · ${t.use}`);
}
function setWallpaper() {
  const host = $('#wallpaper');
  const old = $$('.wp-layer', host);
  const layer = document.createElement('div');
  const tpl = WALLPAPERS[state.wallpaper], wp = WALLPAPERS[state.wp];
  layer.className = 'wp-layer';
  if (wp) layer.style.background = wp.sw;
  else if (isCustom()) layer.style.background = customBackground(state.custom);
  else if (tpl) layer.style.background = tpl.sw;
  if (!tpl) state.ratio = 0.5;
  if (tpl?.live && tpl.img && !wp) window.CrackedLive?.mount(layer, tpl.live, tpl.img.replace(/\.svg$/, '.jpg')); // a moving scene over its still frame (live-wall.js)
  syncChrome();
  host.append(layer);
  void layer.offsetWidth;
  layer.classList.add('on');
  setTimeout(() => old.forEach((o) => o.remove()), 800);
  applyLook();
}
// everything but the picture: bar style, glass, widgets, accent; the Customize panel's tweaks go on top (studio.js)
function applyLook() {
  const tpl = WALLPAPERS[state.wallpaper], t = window.CrackedStudio?.tweaks() || {};
  document.documentElement.dataset.bar = t.bar || tpl?.bar || 'pill';
  document.documentElement.classList.toggle('tpl-glass', !!tpl);
  renderWidgets();
  const accent = accentOf();
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--on-accent', onAccentFor(accent));
  applyThemeVars();
  window.CrackedStudio?.apply();
  window.CrackedPacks?.apply();
}

// lay the shell out the way the picked OS does: Windows taskbar or Mac menu bar + dock, on the side the user chose.
// A phone keeps the plain top bar and dock.
function syncChrome() {
  const root = document.documentElement, os = phoneDevice() && phone() ? device() : phone() ? '' : state.os || (isWin ? 'win' : 'mac');
  if (BAR_POS[os] && !BAR_POS[os].includes(state.barPos)) state.barPos = 'bottom'; // a Mac dock never sits on top
  Object.assign(root.dataset, { os, barPos: BAR_POS[os] ? state.barPos : '', clock: state.clock, folders: state.folders, studio: studioInset() ? 'open' : '' });
  const c = chrome();
  for (const k of ['t', 'r', 'b', 'l']) root.style.setProperty(`--c${k}`, `${c[k]}px`);
  root.style.setProperty('--sw', `${studioInset()}px`);
  requestAnimationFrame(() => {
    measureDock(); dock.render(); workspaces.forEach((ws) => relayout(ws));
    wsInd.x.jump(wsPos(state.ws)); wsInd.render();
  });
}

/* ---------- desktop widgets: any mix, stacked on the desktop (the panel previews use the same markup) ---------- */
let sysTimer = 0;
const np = { t: 'Low Tide', a: 'Harbour Lights', playing: false };
const WIDGETS = {
  weather: { name: 'Weather', html: () => `<div class="wg wg-weather"><span class="wg-top">${svg('sun')}Weather</span><b>18°</b><span>Sunny · 21° / 12°</span></div>` },
  calendar: { name: 'Calendar', html: () => { const d = new Date(); return `<div class="wg wg-cal"><span class="wg-top">${d.toLocaleDateString(undefined, { weekday: 'long' })}</span><b>${d.getDate()}</b><span>No events today</span></div>`; } },
  sys: { name: 'System', html: () => `<div class="wg wg-sys"><span class="wg-top">${svg('monitor')}System</span><span class="wg-row">CPU <b data-w="cpu">14%</b></span><span class="wg-row">Memory <b data-w="ram">48%</b></span></div>` },
  nowplaying: { name: 'Now playing', html: () => `<div class="wg wg-np"><span class="np-art"></span><span class="np-meta"><b data-w="np-t">${esc(np.t)}</b><span data-w="np-a">${esc(np.a)}</span></span><span class="viz"><i></i><i></i><i></i><i></i><i></i></span></div>` },
};
// drawn by desk.js (Day dial, Game HUD) or pinned to the bar by studio.js (Focus); the panel shows these cards as previews
Object.assign(WIDGETS, {
  dial: { name: 'Day dial', desk: true, html: () => `<div class="wg wg-desk" data-desk="dial"><span class="wg-top">${svg('focus')}Day dial</span><span>Your day as a dial</span></div>` },
  focus: { name: 'Focus timer', bar: true, html: () => `<div class="wg wg-desk"><span class="wg-top">${svg('focus')}Focus</span><span>Timer in the bar</span></div>` },
  hud: { name: 'Game HUD', desk: true, html: () => `<div class="wg wg-desk" data-desk="hud"><span class="wg-top">${svg('reflex')}Game HUD</span><span>FPS, frame time, ping</span></div>` },
});
const deskClockHTML = '<div class="wg-clock"><b data-w="time"></b><span data-w="date"></span></div>';
function renderWidgets() {
  const el = $('#widget');
  clearInterval(sysTimer);
  el.className = '';
  el.innerHTML = (state.clock === 'desktop' ? deskClockHTML : '') + state.widgets.filter((k) => !WIDGETS[k].bar).map((k) => WIDGETS[k].html()).join('');
  el.classList.toggle('w-focus', state.widgets.includes('focus')); // studio.js pins the timer while this is on
  // ponytail: desk.js runs one live widget at a time, so with both picked only the first one moves
  const live = $('[data-desk]', el);
  if (live) window.CrackedDesk?.widget(live.dataset.desk, live); else window.CrackedDesk?.widget(null);
  window.CrackedFocus?.paint();
  updateWidgetTime();
  if (state.widgets.includes('sys')) {
    let cpu = 14, ram = 48;
    sysTimer = setInterval(() => {
      if (document.hidden) return; // no work while the tab is hidden
      cpu = clamp(cpu + (Math.random() - 0.5) * 12, 3, 92); ram = clamp(ram + (Math.random() - 0.5) * 3, 30, 85);
      const c = $('#widget [data-w="cpu"]'), r = $('#widget [data-w="ram"]');
      if (c && r) { c.textContent = `${Math.round(cpu)}%`; r.textContent = `${Math.round(ram)}%`; }
    }, 3000);
  }
}
function updateWidgetTime() {
  const d = new Date(), t = $('#widget [data-w="time"]'), dt = $('#widget [data-w="date"]');
  if (t) t.textContent = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (dt) dt.textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
function nowPlaying(title, artist, playing) {
  Object.assign(np, { t: title, a: artist, playing });
  const t = $('#widget [data-w="np-t"]');
  if (t) { t.textContent = title; $('#widget [data-w="np-a"]').textContent = artist; }
  document.documentElement.dataset.playing = playing ? '1' : '';
}
function applyState() {
  $$('[data-bind]').forEach((el) => {
    const k = el.dataset.bind, v = k === 'wp' ? state.wp || state.wallpaper : state[k];
    if (el.getAttribute('role') === 'radio') {
      const on = el.dataset.value === String(v);
      el.setAttribute('aria-checked', String(on)); el.tabIndex = on ? 0 : -1;
    } else if (el.getAttribute('role') === 'switch') el.setAttribute('aria-checked', String(!!v));
    else if (el.hasAttribute('aria-pressed')) el.setAttribute('aria-pressed', String(!!v));
    else if (el.type === 'range') { el.value = v; el.style.setProperty('--p', `${((v - el.min) / (el.max - el.min)) * 100}%`); }
  });
  $$('.swatch-ai').forEach((b) => {
    b.hidden = !state.custom;
    if (state.custom) { b.style.background = customBackground(state.custom); b.title = b.ariaLabel = `AI theme: ${state.custom.name}`; }
  });
  // a radio group with nothing picked (an AI theme is on) still needs one stop for Tab
  $$('[role=radiogroup]').forEach((g) => { const r = $$('[role=radio]', g); if (r.length && !r.some((x) => x.tabIndex === 0)) r[0].tabIndex = 0; });
  $$('[data-widget]').forEach((b) => b.setAttribute('aria-pressed', String(state.widgets.includes(b.dataset.widget))));
  $$('[data-out]').forEach((o) => { o.textContent = o.dataset.out === 'gap' ? `${state.gap}px` : `${state[o.dataset.out]}%`; });
  document.documentElement.classList.toggle('solid', state.solid);
  $('#tint .dim').style.opacity = ((100 - state.brightness) / 100 * 0.7).toFixed(2);
  $('#tint .warm').style.opacity = state.night ? '0.14' : '0';
  $$('.wbtn[data-act="float"]').forEach((b) => {
    b.ariaLabel = state.layout === 'float' ? 'Maximize' : 'Float window';
    b.title = state.layout === 'float' ? `Maximize or restore (${ALT} F)` : `Float or tile (${ALT} F)`;
  });
  syncTitle();
  save();
}
function setState(key, value) {
  if (state[key] === value) return;
  if (key === 'layout' && state.layout !== 'monocle' && state.layout !== 'float') state.lastTiled = state.layout;
  state[key] = value;
  applyState();
  if (key === 'layout') {
    workspaces.forEach((ws) => { ws.order.forEach((w) => { if (w.maxed) setMaxed(w, false); }); relayout(ws); });
    hud(`Layout: ${LAYOUT_NAME[value]}`);
  }
  if (key === 'gap') workspaces.forEach((ws) => relayout(ws));
  if (key === 'wallpaper') { state.wp = null; setWallpaper(); applyState(); hud(`Theme: ${themeName()}`); }
  if (key === 'wp') setWallpaper();
  if (key === 'barPos' || key === 'clock' || key === 'folders' || key === 'studio') syncChrome();
  if (key === 'clock') renderWidgets();
  if (key === 'studio') syncStudio();
  if (key === 'barPos') { // the previews show the bar, so the panel redraws; keep keyboard focus on the same choice
    const f = document.activeElement?.closest?.('#studio [data-bind]'), sel = f && `[data-bind="${f.dataset.bind}"][data-value="${f.dataset.value}"]`;
    renderStudio();
    if (sel) $(`#studio ${sel}`)?.focus();
  }
}
const choose = (k, v) => { dropUndo(); if (k === 'os') return switchOs(v); return k === 'wallpaper' && WALLPAPERS[v] ? applyTemplate(v) : setState(k, v); }; // a hand-picked change
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-bind]');
  if (!el || el.type === 'range') return;
  const k = el.dataset.bind;
  if (el.getAttribute('role') === 'radio') choose(k, el.dataset.value);
  else { dropUndo(); setState(k, !state[k]); }
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('input[type=range][data-bind]');
  if (el) setState(el.dataset.bind, +el.value);
});
// arrow keys inside any radio group move the choice (roving tabindex)
document.addEventListener('keydown', (e) => {
  const el = e.target.closest?.('[role=radio][data-bind]');
  if (!el || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const group = $$('[role=radio]', el.closest('[role=radiogroup]'));
  const i = group.indexOf(el), d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
  const next = group[(i + d + group.length) % group.length];
  choose(next.dataset.bind, next.dataset.value);
  next.focus();
}, true);

/* =========================================================
   Panels: quick settings + calendar (anchored, non-modal)
   ========================================================= */
const qs = $('#qs-panel'), cal = $('#cal-panel');
const osSeg = () => `<div class="seg os-seg" role="radiogroup" aria-label="Operating system">${[['win', 'Windows'], ['mac', 'macOS']].map(([v, l]) => `<button role="radio" data-bind="os" data-value="${v}" aria-checked="false" tabindex="-1">${l}</button>`).join('')}</div>`;
qs.innerHTML = `${osSeg()}
  <div class="qs-tiles">
    <button class="qs-tile" data-bind="wifi" aria-pressed="true"><span class="ic">${svg('wifi')}</span><span><b>Wi-Fi</b><small>Home</small></span></button>
    <button class="qs-tile" data-bind="airplane" aria-pressed="false"><span class="ic">${svg('plane')}</span><span><b>Airplane mode</b><small>Off the network</small></span></button>
    <button class="qs-tile" data-bind="bluetooth" aria-pressed="false"><span class="ic">${svg('bluetooth')}</span><span><b>Bluetooth</b><small>No devices</small></span></button>
    <button class="qs-tile" data-bind="focusMode" aria-pressed="false"><span class="ic">${svg('moon')}</span><span><b>Focus</b><small>Silence alerts</small></span></button>
    <button class="qs-tile" data-bind="night" aria-pressed="false"><span class="ic">${svg('sunset')}</span><span><b>Warm light</b><small>Easier at night</small></span></button>
  </div>
  <div class="slider-row" style="margin-top:8px">${svg('sun')}<label for="qs-bright">Brightness</label><input id="qs-bright" type="range" min="30" max="100" data-bind="brightness"><output data-out="brightness"></output></div>
  <div class="slider-row">${svg('volume')}<label for="qs-vol">Volume</label><input id="qs-vol" type="range" min="0" max="100" data-bind="volume"><output data-out="volume"></output></div>
  ${controlsHTML('qs')}`;

const panels = { qs: { el: qs, btn: $('#status-btn') }, cal: { el: cal, btn: $('#clock-btn') } };
let openPanelName = null;
function showEl(el) { el.hidden = false; void el.offsetWidth; el.classList.add('open'); } // reflow first so the transition runs; no rAF race
function hideEl(el) {
  el.classList.remove('open');
  const done = () => { if (!el.classList.contains('open')) el.hidden = true; };
  setTimeout(done, RM() ? 160 : 220);
}
function openPanel(name) {
  if (openPanelName === name) return closePanel(true);
  closePanel(false);
  const p = panels[name];
  if (name === 'cal') renderCal();
  openPanelName = name;
  p.btn.setAttribute('aria-expanded', 'true');
  showEl(p.el);
  ($('[tabindex="0"], button, input', p.el))?.focus({ preventScroll: true });
}
function closePanel(returnFocus) {
  if (!openPanelName) return;
  const p = panels[openPanelName];
  openPanelName = null;
  p.btn.setAttribute('aria-expanded', 'false');
  hideEl(p.el);
  if (returnFocus) p.btn.focus({ preventScroll: true });
}
$('#status-btn').addEventListener('click', () => openPanel('qs'));
$('#clock-btn').addEventListener('click', () => openPanel('cal'));
document.addEventListener('pointerdown', (e) => {
  if (!openPanelName) return;
  const p = panels[openPanelName];
  if (!p.el.contains(e.target) && !p.btn.contains(e.target)) closePanel(false);
});

let calOffset = 0;
function renderCal() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + calOffset, 1);
  const startDow = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const prevDays = new Date(first.getFullYear(), first.getMonth(), 0).getDate();
  const cells = [];
  for (let i = startDow - 1; i >= 0; i--) cells.push(`<span class="out">${prevDays - i}</span>`);
  for (let d = 1; d <= days; d++) {
    const today = calOffset === 0 && d === now.getDate();
    cells.push(`<span${today ? ' class="today" aria-current="date"' : ''}>${d}</span>`);
  }
  while (cells.length % 7) cells.push(`<span class="out">${cells.length - startDow - days + 1}</span>`);
  const dow = [1, 2, 3, 4, 5, 6, 0].map((i) => new Date(2024, 0, 7 + i).toLocaleDateString(undefined, { weekday: 'narrow' }));
  cal.innerHTML = `${noticesHTML()}
    <div class="cal-head"><strong>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
      <div><button class="icon-btn" data-cal="-1" aria-label="Previous month">${svg('chevL')}</button><button class="icon-btn" data-cal="1" aria-label="Next month">${svg('chevR')}</button></div></div>
    <div class="cal-grid">${dow.map((d) => `<span class="dow" aria-hidden="true">${d}</span>`).join('')}${cells.join('')}</div>`;
}
cal.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cal]');
  if (!b) return;
  calOffset += +b.dataset.cal;
  renderCal();
  $(`[data-cal="${b.dataset.cal}"]`, cal).focus();
});

/* =========================================================
   Launcher (modal, keyboard first)
   ========================================================= */
const launcher = $('#launcher'), lnInput = $('#ln-input'), lnList = $('#ln-list'), scrim = $('#scrim');
$('.ln-icon').innerHTML = svg('search');
let lnOpen = false, lnItems = [], lnSel = 0, lnReturn = null;
function commands() {
  const f = cur().focused;
  const list = [...(window.CrackedPacks?.commands() || []), ...APPS.filter((a) => !window.CrackedPhone?.blocked(a.id)).map((a) => ({ group: 'Apps', label: a.name, tile: a, run: () => openApp(a.id) }))]; // the template's own entries first
  list.push(
    ...(phone() ? [] : LAYOUTS.map((l) => ({ group: 'Actions', label: `Layout: ${LAYOUT_NAME[l]}`, icon: 'lay_' + l, run: () => setState('layout', l) }))),
    ...[0, 1, 2, 3].map((i) => ({ group: 'Actions', label: `Go to workspace ${i + 1}`, icon: 'workspace', keys: [ALT, String(i + 1)], run: () => switchWs(i) })),
    ...Object.entries(WALLPAPERS).map(([k, w]) => ({ group: 'Templates', label: `${w.name}: ${w.use.toLowerCase()}`, icon: 'image', run: () => applyTemplate(k) })),
    { group: 'Actions', label: 'Quick settings', icon: 'settings', run: () => openPanel('qs') },
    { group: 'Actions', label: state.studio ? 'Hide the templates panel' : 'Show the templates panel', icon: 'image', run: () => setState('studio', !state.studio) },
    { group: 'Actions', label: 'Change device', icon: 'monitor', run: () => window.CrackedOS?.open() },
    ...(window.CrackedStudio?.commands() || []),
    ...(phone() ? [] : [{ group: 'Actions', label: 'Keyboard shortcuts', icon: 'keyboard', keys: ['?'], run: () => openSheet() }]),
    { group: 'Actions', label: state.solid ? 'Use translucent glass' : 'Reduce transparency', icon: 'layers', run: () => setState('solid', !state.solid) },
  );
  if (f) list.push(
    { group: 'Window', label: `Close ${f.app.name}`, icon: 'close', keys: [ALT, 'W'], run: () => closeWin(f) },
    { group: 'Window', label: `Minimize ${f.app.name}`, icon: 'minus', keys: [ALT, 'H'], run: () => minimizeWin(f) },
    ...(phone() ? [] : [{ group: 'Window', label: `${f.floating ? 'Tile' : 'Float'} ${f.app.name}`, icon: 'float', keys: [ALT, 'F'], run: () => toggleFloat(f) }]),
  );
  for (const w of cur().order.filter((x) => x.minimized && !window.CrackedPhone?.blocked(x.app.id))) list.unshift({ group: 'Minimized', label: `Restore ${w.app.name}`, tile: w.app, run: () => restoreWin(w) });
  return list;
}
function fuzzy(q, s) {
  q = q.toLowerCase().trim(); s = s.toLowerCase();
  if (!q) return 1;
  let i = 0, score = 0, prev = -2;
  for (let j = 0; j < s.length && i < q.length; j++) {
    if (s[j] !== q[i]) continue;
    score += (j === prev + 1 ? 3 : 1) + (j === 0 || ' :'.includes(s[j - 1]) ? 4 : 0);
    prev = j; i++;
  }
  return i === q.length ? score - s.length * 0.01 : 0;
}
function renderLauncher() {
  const q = lnInput.value;
  lnItems = commands().map((c) => ({ ...c, score: fuzzy(q, c.label) })).filter((c) => c.score > 0);
  if (q.trim()) lnItems.sort((a, b) => b.score - a.score);
  const qt = q.trim();
  if (qt.length >= 2) {
    const ai = { group: 'AI', label: `Ask ${BRAND || 'AI'}: “${qt}”`, icon: 'sparkle', run: () => askAI(qt) };
    qt.split(/\s+/).length >= 3 || !lnItems.length ? lnItems.unshift(ai) : lnItems.push(ai);
  }
  lnSel = Math.min(lnSel, Math.max(0, lnItems.length - 1));
  let html = '', lastGroup = null;
  lnItems.forEach((c, i) => {
    if (!q.trim() && c.group !== lastGroup) { html += `<li class="ln-group" role="presentation">${c.group}</li>`; lastGroup = c.group; }
    const tile = c.tile ? `<span class="tile-s" style="background:${c.tile.bg};color:${c.tile.fg}">${svg(c.tile.id)}</span>` : `<span class="tile-s">${svg(c.icon)}</span>`;
    const keys = c.keys ? `<span class="keys">${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>` : '';
    html += `<li class="ln-opt" role="option" id="ln-${i}" data-i="${i}" aria-selected="${i === lnSel}">${tile}<span class="lbl">${esc(c.label)}${q.trim() ? `<small>${c.group}</small>` : ''}</span>${keys}</li>`;
  });
  lnList.innerHTML = html;
  $('#ln-empty').hidden = lnItems.length > 0;
  lnList.hidden = lnItems.length === 0;
  if (lnItems.length) lnInput.setAttribute('aria-activedescendant', `ln-${lnSel}`); else lnInput.removeAttribute('aria-activedescendant');
  $(`#ln-${lnSel}`)?.scrollIntoView({ block: 'nearest' });
}
function moveSel(d) {
  if (!lnItems.length) return;
  lnSel = (lnSel + d + lnItems.length) % lnItems.length;
  $$('.ln-opt', lnList).forEach((o) => o.setAttribute('aria-selected', String(+o.dataset.i === lnSel)));
  lnInput.setAttribute('aria-activedescendant', `ln-${lnSel}`);
  $(`#ln-${lnSel}`)?.scrollIntoView({ block: 'nearest' });
}
function openLauncher() {
  if (lnOpen) return;
  closePanel(false);
  closeSheet(false);
  lnOpen = true; lnReturn = document.activeElement;
  lnInput.value = ''; lnSel = 0;
  lnInput.setAttribute('aria-expanded', 'true');
  renderLauncher();
  showEl(scrim); showEl(launcher);
  lnInput.focus();
  $('#hint').classList.add('gone');
  store.set('tessera-hinted', '1');
}
function closeLauncher(restore = true) {
  if (!lnOpen) return;
  lnOpen = false;
  lnInput.setAttribute('aria-expanded', 'false');
  hideEl(launcher); hideEl(scrim);
  if (restore && lnReturn?.isConnected) lnReturn.focus({ preventScroll: true });
}
function toggleLauncher() { lnOpen ? closeLauncher() : openLauncher(); }
function runSel(i = lnSel) {
  const c = lnItems[i];
  if (!c) return;
  closeLauncher(false);
  c.run();
  // the action may have moved focus (a panel, a window); if not, give it back
  if (document.activeElement === document.body || launcher.contains(document.activeElement)) {
    if (lnReturn?.isConnected) lnReturn.focus({ preventScroll: true });
  }
}
lnInput.addEventListener('input', () => { lnSel = 0; renderLauncher(); });
lnInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
  else if (e.key === 'Enter') { e.preventDefault(); runSel(); }
  else if (e.key === 'Tab') { e.preventDefault(); moveSel(e.shiftKey ? -1 : 1); }
});
lnList.addEventListener('pointermove', (e) => {
  const o = e.target.closest('.ln-opt');
  if (o && +o.dataset.i !== lnSel) { lnSel = +o.dataset.i; moveSel(0); }
});
lnList.addEventListener('click', (e) => { const o = e.target.closest('.ln-opt'); if (o) runSel(+o.dataset.i); });
scrim.addEventListener('click', () => { closeLauncher(); closeSheet(); });

/* ---------- shortcut sheet ---------- */
const SHORTCUTS = [
  [[LAUNCH, 'Space'], 'Search apps and actions'],
  [[ALT, 'Enter'], 'New terminal'],
  [[ALT, 'W'], 'Close window'],
  [[ALT, 'H'], 'Minimize window'],
  [[ALT, 'F'], 'Float or tile window'],
  [[ALT, 'M'], 'Monocle on or off'],
  [[ALT, 'L'], 'Next layout'],
  [[ALT, 'O'], 'Switch Windows and macOS'],
  [[ALT, '← ↑ → ↓'], 'Move focus'],
  [[ALT, '⇧', '← ↑ → ↓'], 'Swap with neighbour'],
  [[ALT, '1–4'], 'Go to workspace'],
  [[ALT, '⇧', '1–4'], 'Send window to workspace'],
  [['?'], 'Show this list'],
  [['Esc'], 'Close panel or search'],
];
const keysHTML = () => SHORTCUTS.concat(window.CrackedPacks?.keys() || []).map(([k, d]) => `<dt>${k.map((x) => `<kbd>${x}</kbd>`).join('')}</dt><dd>${d}</dd>`).join('');
const sheet = $('#sheet');
$('#sheet-keys').innerHTML = keysHTML();
$('#sheet-close').innerHTML = svg('close');
let sheetOpen = false, sheetReturn = null;
function openSheet() {
  closePanel(false);
  sheetOpen = true; sheetReturn = launcher.contains(document.activeElement) ? lnReturn : document.activeElement;
  showEl(scrim); showEl(sheet);
  $('#sheet-close').focus();
}
function closeSheet(restore = true) {
  if (!sheetOpen) return;
  sheetOpen = false;
  hideEl(sheet); if (!lnOpen) hideEl(scrim);
  if (restore && sheetReturn?.isConnected) sheetReturn.focus({ preventScroll: true });
}
$('#sheet-close').addEventListener('click', () => closeSheet());
sheet.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); $('#sheet-close').focus(); } });

/* =========================================================
   Global keyboard
   ========================================================= */
document.addEventListener('keydown', (e) => {
  if ($('.ob')) return; // the device picker keeps its own keys
  if ((e.ctrlKey || e.altKey || e.metaKey) && e.code === 'Space') { e.preventDefault(); closeStart(); toggleLauncher(); return; }
  if (e.key === 'Escape') {
    if (menus.length) closeMenus(); else if (startOpen) closeStart(true); else if (!pick.hidden) hidePick(); else if (lnOpen) closeLauncher(); else if (sheetOpen) closeSheet(); else if (openPanelName) closePanel(true); else if (!$('#ai-card').hidden) closeAICard();
    return;
  }
  if (lnOpen || sheetOpen) return;
  const typing = e.target.matches?.('input:not([type=range]), textarea, [contenteditable="true"]');
  if ((e.key === '?' || (e.code === 'Slash' && e.shiftKey)) && !typing && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); openSheet(); return; }
  if (!e.altKey || e.metaKey || e.ctrlKey) return;
  const f = cur().focused;
  const digit = /^Digit([1-4])$/.exec(e.code);
  if (typing && !digit) return; // keep Option/Alt word-jumps and special characters for text fields
  let handled = true;
  if (digit) e.shiftKey ? moveToWs(f, +digit[1] - 1) : switchWs(+digit[1] - 1);
  else if (e.code === 'Enter') openApp('terminal');
  else if (e.code === 'KeyW') f && closeWin(f);
  else if (e.code === 'KeyH') f && minimizeWin(f);
  else if (e.code === 'KeyF') toggleFloat(f);
  else if (e.code === 'KeyO') switchOs(state.os === 'mac' ? 'win' : 'mac');
  else if (e.code === 'KeyM') setState('layout', state.layout === 'monocle' ? state.lastTiled : 'monocle');
  else if (e.code === 'KeyL') setState('layout', LAYOUTS[(LAYOUTS.indexOf(state.layout) + 1) % LAYOUTS.length]);
  else if (e.key.startsWith('Arrow')) {
    if (e.shiftKey) (f && !isTiled(f)) ? nudge(f, e.key) : swapWith(e.key);
    else { const n = neighbour(e.key); if (n) focusWin(n, { kbd: true }); }
  } else handled = false;
  if (handled) e.preventDefault();
});

let resizeRaf = 0;
addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => { measureDock(); dock.render(); workspaces.forEach((ws) => relayout(ws)); });
});

/* =========================================================
   App contents (simulated)
   ========================================================= */
const MOUNT = {
  terminal(win, body) {
    body.innerHTML = `<div class="term" role="log" aria-label="Terminal output"></div>`;
    const term = $('.term', body);
    const out = (html, cls = '') => { const d = document.createElement('div'); d.className = `ln ${cls}`; d.innerHTML = html; term.insertBefore(d, inLine); };
    const inLine = document.createElement('div');
    inLine.className = 'term-in';
    inLine.innerHTML = `<span class="acc">guest@desktop ~ %</span><input aria-label="Command" autocomplete="off" spellcheck="false">`;
    term.append(inLine);
    const input = $('input', inLine);
    out(`<span class="acc">${esc(BRAND || 'Desktop')} shell</span> <span class="dim">· type <b>help</b> to see commands</span>`);
    const hist = []; let hi = 0;
    const cmds = {
      ask: (q) => (q ? askAI(q) : out('ask: describe what you want, for example: ask a cozy rainy night desktop with notes open', 'dim')),
      help: () => out('ask &lt;anything&gt; · help · ls · open &lt;app&gt; · layout &lt;dwindle|columns|monocle|float&gt; · ws &lt;1-4&gt; · template &lt;midnight|cloud|lofi|ink&gt; · date · whoami · clear', 'dim'),
      ls: () => out('Documents  Downloads  Pictures  notes.txt  todo.md'),
      date: () => out(new Date().toString()),
      whoami: () => out('guest'),
      clear: () => { $$('.ln', term).forEach((l) => l.remove()); },
      open: (a) => APP[a] ? openApp(a) : out(`open: no app called "${a || ''}". Apps: ${APPS.map((x) => x.id).join(', ')}`, 'dim'),
      layout: (l) => LAYOUTS.includes(l) ? setState('layout', l) : out(`layout: pick one of ${LAYOUTS.join(', ')}`, 'dim'),
      ws: (n) => (+n >= 1 && +n <= 4) ? switchWs(+n - 1) : out('ws: pick 1 to 4', 'dim'),
      wallpaper: (w) => WALLPAPERS[w] ? setState('wallpaper', w) : out(`wallpaper: pick one of ${Object.keys(WALLPAPERS).join(', ')}`, 'dim'),
      template: (w) => WALLPAPERS[w] ? applyTemplate(w) : out(`template: pick one of ${Object.keys(WALLPAPERS).join(', ')}`, 'dim'),
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); hi = Math.max(0, hi - 1); input.value = hist[hi]; }
      if (e.key === 'ArrowDown' && hist.length) { e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; }
      if (e.key !== 'Enter') return;
      const line = input.value.trim();
      input.value = '';
      const esc = line.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      out(`<span class="acc">%</span> ${esc}`);
      if (!line) return;
      hist.push(line); hi = hist.length;
      const [c, ...args] = line.split(/\s+/);
      const arg = args.join(' ');
      if (cmds[c]) cmds[c](c === 'ask' ? arg : args[0]?.toLowerCase().replace(/[^a-z0-9-]/g, ''));
      else out(`${esc.split(' ')[0]}: command not found`, 'dim');
      term.scrollTop = term.scrollHeight;
    });
    term.addEventListener('click', () => { if (!getSelection().toString()) input.focus(); });
  },
  notes(win, body) {
    body.innerHTML = `<textarea class="notes" aria-label="Note" placeholder="Write something. It stays on this device."></textarea>`;
    const ta = $('textarea', body);
    ta.value = store.get('tessera-note') ?? (phone()
      ? 'Ideas\n\n· Tap the cloud in the dock to search, or describe the desktop you want.\n· Tap an app in the dock to bring it to the front; tap it again to tuck it away.'
      : `Ideas\n\n· Drag a window by its title bar onto another to swap them.\n· Double-click a title bar to float it, then throw it.\n· ${isMac ? 'Option' : 'Ctrl'} Space opens search. ? lists every shortcut.`);
    ta.addEventListener('input', () => store.set('tessera-note', ta.value));
  },
  files(win, body) {
    const DIRS = {
      Home: [['Documents', 'files', '12 items'], ['Downloads', 'download', '4 items'], ['Pictures', 'image', '38 items'], ['Projects', 'files', '3 items'], ['notes.txt', 'doc', '2 KB'], ['todo.md', 'doc', '1 KB']],
      Documents: [['Budget 2027.xlsx', 'doc', '48 KB'], ['Pitch outline.md', 'doc', '6 KB'], ['Lease.pdf', 'doc', '1.2 MB']],
      Downloads: [['wallpapers.zip', 'download', '14 MB'], ['receipt.pdf', 'doc', '88 KB']],
      Pictures: [['harbour.jpg', 'image', '3.1 MB'], ['moss-macro.jpg', 'image', '2.4 MB'], ['dusk-roofs.jpg', 'image', '4.0 MB']],
      Projects: [['crackedui', 'files', '9 items'], ['portfolio-site', 'files', '14 items'], ['ideas.md', 'doc', '3 KB']],
    };
    const ICON_FOR = { Home: 'home', Documents: 'files', Downloads: 'download', Pictures: 'image', Projects: 'files' };
    body.innerHTML = `<div class="files"><nav aria-label="Places">${Object.keys(DIRS).map((d, i) => `<button data-dir="${d}" aria-current="${i === 0}">${svg(ICON_FOR[d])}${d}</button>`).join('')}</nav><ul aria-label="Files"></ul></div>`;
    const ul = $('ul', body);
    const show = (d) => {
      ul.innerHTML = DIRS[d].map(([n, ic, meta]) => `<li><button aria-pressed="false">${svg(ic)}${n}<span class="meta">${meta}</span></button></li>`).join('');
      $$('nav button', body).forEach((b) => b.setAttribute('aria-current', String(b.dataset.dir === d)));
    };
    show('Home');
    $('nav', body).addEventListener('click', (e) => { const b = e.target.closest('[data-dir]'); if (b) show(b.dataset.dir); });
    ul.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', ul).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const name = b.firstChild.nextSibling.textContent;
      if (DIRS[name]) show(name);
    });
  },
  music(win, body) {
    const TRACKS = [
      { t: 'Low Tide', a: 'Harbour Lights', len: 214, art: 'linear-gradient(135deg,#145e6a,#5fe3cf 70%,#e7fff9)' },
      { t: 'Paper Lanterns', a: 'Night Ferry', len: 187, art: 'linear-gradient(135deg,#5a2a8a,#ff9bbd 70%,#fff0f5)' },
      { t: 'Undergrowth', a: 'Field Notes', len: 241, art: 'linear-gradient(135deg,#1f5634,#b2e872 70%,#f5ffe6)' },
    ];
    let i = 0, pos = 0, playing = false, timer = 0, lastT = 0;
    body.innerHTML = `<div class="music"><div class="art" aria-hidden="true"></div><div class="meta">
      <h4></h4><p></p>
      <input type="range" min="0" max="100" step="0.1" value="0" aria-label="Position">
      <div class="times"><span class="t0">0:00</span><span class="t1"></span></div>
      <div class="ctl"><button class="icon-btn" data-m="prev" aria-label="Previous track">${svg('prev')}</button>
      <button class="play" data-m="play" aria-label="Play">${svg('play')}</button>
      <button class="icon-btn" data-m="next" aria-label="Next track">${svg('next')}</button></div></div></div>`;
    const root = $('.music', body), range = $('input', body), playBtn = $('.play', body);
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const paint = () => {
      const tr = TRACKS[i];
      range.value = (pos / tr.len) * 100;
      range.style.setProperty('--p', `${range.value}%`);
      $('.t0', body).textContent = fmt(pos);
    };
    const load = () => {
      const tr = TRACKS[i];
      $('.art', body).style.background = tr.art;
      $('h4', body).textContent = tr.t; $('p', body).textContent = tr.a;
      nowPlaying(tr.t, tr.a, playing);
      $('.t1', body).textContent = fmt(tr.len);
      pos = 0; paint();
    };
    const loop = () => {
      const t = performance.now(), dt = (t - lastT) / 1000; lastT = t;
      pos += dt;
      if (pos >= TRACKS[i].len) { i = (i + 1) % TRACKS.length; load(); }
      if (win.visible()) paint(); // keep time while hidden, draw nothing
    };
    const setPlaying = (p) => {
      playing = p; root.classList.toggle('playing', p);
      nowPlaying(TRACKS[i].t, TRACKS[i].a, p);
      playBtn.innerHTML = svg(p ? 'pause' : 'play');
      playBtn.setAttribute('aria-label', p ? 'Pause' : 'Play');
      clearInterval(timer);
      if (p) { lastT = performance.now(); timer = setInterval(loop, 250); }
    };
    body.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (m === 'play') setPlaying(!playing);
      if (m === 'next') { i = (i + 1) % TRACKS.length; load(); }
      if (m === 'prev') { if (pos > 3) pos = 0; else i = (i + TRACKS.length - 1) % TRACKS.length; load(); }
    });
    range.addEventListener('input', () => { pos = (range.value / 100) * TRACKS[i].len; paint(); });
    load();
    return () => { playing = false; clearInterval(timer); nowPlaying(TRACKS[i].t, TRACKS[i].a, false); };
  },
  monitor(win, body) {
    body.innerHTML = `<div class="monitor">
      <div class="mon-card"><header><b>CPU</b><span data-v="cpu">–</span></header><canvas data-c="cpu" aria-hidden="true"></canvas></div>
      <div class="mon-card"><header><b>Memory</b><span data-v="mem">–</span></header><canvas data-c="mem" aria-hidden="true"></canvas></div></div>`;
    const series = { cpu: Array(60).fill(18), mem: Array(60).fill(52) };
    const draw = (k) => {
      const c = $(`[data-c="${k}"]`, body), dpr = devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const pts = series[k].map((v, i) => [(i / 59) * w, h - 8 - (v / 100) * (h - 44)]);
      const accent = accentOf();
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineWidth = 2; g.strokeStyle = accent; g.lineJoin = 'round'; g.stroke();
      g.lineTo(w, h); g.lineTo(0, h); g.closePath();
      const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, accent + '40'); grad.addColorStop(1, accent + '00');
      g.fillStyle = grad; g.fill();
      $(`[data-v="${k}"]`, body).textContent = `${Math.round(series[k][59])}%`;
    };
    const step = () => {
      if (!win.visible()) return; // no work while hidden
      const walk = (a, lo, hi, j) => { a.shift(); a.push(clamp(a[a.length - 1] + (Math.random() - 0.5) * j, lo, hi)); };
      walk(series.cpu, 3, 96, 18); walk(series.mem, 35, 80, 4);
      draw('cpu'); draw('mem');
    };
    const id = setInterval(step, 1000);
    const ro = new ResizeObserver(() => { draw('cpu'); draw('mem'); });
    ro.observe(body);
    return () => { clearInterval(id); ro.disconnect(); };
  },
  settings(win, body) {
    body.innerHTML = `<div class="settings"><h2>Settings</h2><p>Changes apply at once and stay on this device.</p>
      ${controlsHTML('st' + win.id)}
      <h3>Keyboard</h3><dl class="keys">${keysHTML()}</dl></div>`;
    applyState();
  },
};

/* =========================================================
   Boot
   ========================================================= */
/* =========================================================
   Desktop folders, the Templates panel and the OS picker
   ========================================================= */
const FOLDER_SVG = '<svg viewBox="0 0 48 40" aria-hidden="true"><path class="f-back" d="M4 8.5A4.5 4.5 0 0 1 8.5 4h9.6a3 3 0 0 1 2.1.9L23.4 8h16.1A4.5 4.5 0 0 1 44 12.5v19A4.5 4.5 0 0 1 39.5 36h-31A4.5 4.5 0 0 1 4 31.5z"/><path class="f-front" d="M4 15.5a3.5 3.5 0 0 1 3.5-3.5h33a3.5 3.5 0 0 1 3.5 3.5v16a4.5 4.5 0 0 1-4.5 4.5h-31A4.5 4.5 0 0 1 4 31.5z"/></svg>';
const DESK_FOLDERS = ['Documents', 'Downloads', 'Pictures', 'Projects'];
function openFolder(dir) {
  const win = openApp('files');
  $(`[data-dir="${dir}"]`, win.body)?.click();
}
function renderIcons() {
  $('#icons').innerHTML = DESK_FOLDERS.map((d) => `<button class="dicon" data-dir="${d}" aria-label="${d} folder" title="Double-click to open"><span class="fold">${FOLDER_SVG}</span><span class="dlabel">${esc(d)}</span></button>`).join('');
}
function buildIcons() {
  const host = $('#icons');
  renderIcons();
  host.addEventListener('dblclick', (e) => { const b = e.target.closest('.dicon'); if (b) openFolder(b.dataset.dir); });
  host.addEventListener('click', (e) => { const b = e.target.closest('.dicon'); if (b && e.detail === 0) openFolder(b.dataset.dir); }); // Enter or Space
}

const cap = (w) => w[0].toUpperCase() + w.slice(1);
// a tiny screen drawn in CSS: where the bar, dock and clock sit for the picked OS
const mini = (cls) => `<span class="mini ${cls}" aria-hidden="true"><i class="m-bar"></i><i class="m-dock"></i><i class="m-clock"></i></span>`;
function renderStudio() {
  if (!state.os) return;
  const mac = state.os === 'mac', barWord = mac ? 'Dock' : 'Taskbar', pos = `pos-${state.barPos}`;
  const radio = (bind, value, label, inner) => `<button class="opt" role="radio" data-bind="${bind}" data-value="${value}" aria-checked="false" tabindex="-1">${inner}<span class="opt-l">${label}</span></button>`;
  const entries = Object.entries(WALLPAPERS);
  const card = ([k, w]) => `<button class="tpl-card" role="radio" data-bind="wallpaper" data-value="${k}" aria-checked="false" tabindex="-1">
      <span class="tpl-thumb" style="background:${w.sw}">${mini(`${pos} on-thumb`)}</span>
      <span class="tpl-meta"><b>${w.name}</b><small>${w.use}</small></span><span class="tpl-free">Free</span></button>`;
  $('#studio-body').innerHTML = `
    <section aria-labelledby="st-osh"><h3 id="st-osh">Operating system</h3>${osSeg()}</section>
    <section aria-labelledby="st-basic"><h3 id="st-basic">Basic templates</h3>
      <div class="tpl-grid" role="radiogroup" aria-labelledby="st-basic">${entries.filter(([, w]) => w.basic).map(card).join('')}</div></section>
    <section aria-labelledby="st-modern"><h3 id="st-modern">Modern templates</h3>
      <div class="tpl-grid" role="radiogroup" aria-labelledby="st-modern">${entries.filter(([, w]) => !w.basic).map(card).join('')}</div></section>
    <section aria-labelledby="st-wp"><h3 id="st-wp">Wallpaper</h3>
      <div class="wp-grid" role="radiogroup" aria-labelledby="st-wp">${entries.map(([k, w]) => `<button class="wp-opt" role="radio" data-bind="wp" data-value="${k}" aria-checked="false" aria-label="${w.name}" title="${w.name}" tabindex="-1" style="background:${w.sw}"></button>`).join('')}</div></section>
    <section aria-labelledby="st-bar"><h3 id="st-bar">${barWord}</h3>
      <div class="opt-grid" role="radiogroup" aria-labelledby="st-bar">${BAR_POS[state.os].map((p) => radio('barPos', p, cap(p), mini(`pos-${p}`))).join('')}</div></section>
    <section aria-labelledby="st-clock"><h3 id="st-clock">Clock</h3>
      <div class="opt-grid" role="radiogroup" aria-labelledby="st-clock">${radio('clock', 'bar', mac ? 'Menu bar' : 'Taskbar', mini(`${pos} clk-bar`))}${radio('clock', 'desktop', 'Desktop', mini(`${pos} clk-desk`))}${radio('clock', 'hidden', 'Hidden', mini(`${pos} clk-none`))}</div></section>
    <section aria-labelledby="st-wg"><h3 id="st-wg">Widgets</h3>
      <div class="wg-grid" aria-labelledby="st-wg">${WIDGET_IDS.map((k) => `<button class="wg-opt" data-widget="${k}" aria-pressed="false"><span class="wg-prev" aria-hidden="true">${WIDGETS[k].html()}</span><span class="opt-l">${WIDGETS[k].name}</span></button>`).join('')}</div></section>
    <section aria-labelledby="st-fold"><h3 id="st-fold">Folders</h3>
      <div class="opt-grid" role="radiogroup" aria-labelledby="st-fold">${FOLDER_STYLES.map((f) => radio('folders', f, cap(f), `<span class="fold f-${f}">${FOLDER_SVG}</span>`)).join('')}</div></section>`;
  applyState();
}
function syncStudio() {
  const ph = phoneDevice() && phone(); // phone mode: Studio (hub.js) is the phone's customization app
  $('#studio').hidden = !state.os || !state.studio || ph;
  $('#studio-open').hidden = !state.os || state.studio || ph;
  $('#studio-tb').setAttribute('aria-pressed', String(!!state.studio));
}
$('#studio-body').addEventListener('click', (e) => {
  const b = e.target.closest('[data-widget]');
  if (!b) return;
  dropUndo();
  const k = b.dataset.widget, on = !state.widgets.includes(k);
  state.widgets = WIDGET_IDS.filter((x) => (x === k ? on : state.widgets.includes(x)));
  renderWidgets(); applyState();
  hud(`${WIDGETS[k].name} ${on ? 'on' : 'off'}`);
});
// the panel's two tabs: Templates and the AI agent chat
function showTab(tab) {
  $$('.st-tab').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'));
  $('#studio-body').hidden = tab !== 'tpl';
  $('#agent-body').hidden = tab !== 'agent';
  $('.st-foot').hidden = tab !== 'tpl';
  if (tab === 'agent') $('#chat-input').focus();
}
$$('.st-tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('#studio-close').innerHTML = svg('close');
$('#studio-close').addEventListener('click', () => { setState('studio', false); $('#studio-open').focus(); });
$('#studio-open').addEventListener('click', () => { setState('studio', true); $('#studio-close').focus(); });
// on a Windows or Mac layout the panel button lives in the bar, so it never covers a window's buttons
$('#studio-tb').innerHTML = svg('layers');
$('#studio-tb').addEventListener('click', () => { setState('studio', !state.studio); if (state.studio) $('#studio-close').focus(); });
const fsBtn = $('#st-full');
fsBtn.hidden = !document.fullscreenEnabled; // iPhone Safari has no full screen for pages
fsBtn.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}));
document.addEventListener('fullscreenchange', () => { fsBtn.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });

// a computer device from the picker or the Windows | macOS switch; the phones are handled by onboard.js and device.html
function useDevice(dev) {
  try { localStorage.setItem(DEVICE_KEY, dev); } catch { /* keep it for this visit */ }
  if (dev === 'windows' || dev === 'macos') return setOs(dev === 'macos' ? 'mac' : 'win');
  syncChrome(); syncStudio();
}
function setOs(os) {
  state.os = os;
  // a phone device changes only through Change device, never from the AI or Option/Alt O
  if (!phoneDevice()) try { localStorage.setItem(DEVICE_KEY, os === 'mac' ? 'macos' : 'windows'); } catch { /* keep it for this visit */ }
  window.CrackedOS?.bars();
  syncChrome(); renderStudio(); syncStudio(); save();
}
// switch live from the panel, quick settings, the right-click menu or Option/Alt O; Undo puts it back
function switchOs(os, undo = true) {
  if ((os !== 'win' && os !== 'mac') || os === state.os) return;
  dropUndo();
  const prev = state.os, prevBar = state.barPos, f = document.activeElement?.closest?.('[data-bind="os"]');
  closeMenus(); closeStart(); hidePick();
  setOs(os);
  if (f && !f.isConnected) $(`#studio [data-bind="os"][data-value="${os}"]`)?.focus(); // the panel redrew under the focus
  hud(`Switched to ${os === 'mac' ? 'macOS' : 'Windows'}`, undo && prev ? { label: 'Undo', run: () => { state.barPos = prevBar; switchOs(prev, false); } } : null);
}
/* =========================================================
   Windows and macOS chrome: menus, Start, snap, notifications, right-click
   (only on a picked OS on a desktop screen; phones keep the plain shell)
   ========================================================= */
const osNow = () => { const o = document.documentElement.dataset.os; return o === 'win' || o === 'mac' ? o : ''; }; // '' on phones
const MOD = isMac ? '⌘' : 'Ctrl+';

/* ---------- menus: one popup list, with one level of submenus; used by right-click and the Mac menu bar ---------- */
let menus = [], menuOwner = null, lastEditable = null;
document.addEventListener('focusin', (e) => { if (e.target.matches('textarea, input[type=text]') && !e.target.closest('.menu, .launcher, .start')) lastEditable = e.target; });
function closeMenus(depth = 0) {
  menus.splice(depth).forEach((m) => m.remove());
  if (!depth && menuOwner) { menuOwner.setAttribute('aria-expanded', 'false'); menuOwner = null; }
}
function openMenu(items, x, y, { owner = null, depth = 0, focus = true } = {}) {
  closeMenus(depth);
  if (!depth) { menuOwner = owner; owner?.setAttribute('aria-expanded', 'true'); }
  const m = document.createElement('div');
  m.className = 'menu glass';
  m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => (it === '-' ? '<div class="menu-sep" role="separator"></div>'
    : `<button class="menu-item" role="${it.check != null ? 'menuitemcheckbox' : 'menuitem'}" data-i="${i}" tabindex="-1"${it.check != null ? ` aria-checked="${!!it.check}"` : ''}${it.off ? ' aria-disabled="true"' : ''}${it.sub ? ' aria-haspopup="menu"' : ''}>`
      + `<span class="menu-check" aria-hidden="true">${it.check ? '✓' : ''}</span><span class="menu-l">${esc(it.label)}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}${it.sub ? svg('chevR') : ''}</button>`)).join('');
  m.items = items; m.depth = depth;
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = `${Math.max(4, Math.min(x, innerWidth - r.width - 4))}px`;
  m.style.top = `${Math.max(4, Math.min(y, innerHeight - r.height - 4))}px`;
  menus.push(m);
  if (focus) $('.menu-item:not([aria-disabled])', m)?.focus({ preventScroll: true });
  return m;
}
function menuRun(btn, kbd) {
  const m = btn.closest('.menu'), it = m.items[+btn.dataset.i];
  if (!it || it.off) return;
  if (it.sub) { const r = btn.getBoundingClientRect(); openMenu(it.sub, r.right - 2, r.top - 5, { depth: m.depth + 1, focus: kbd }); return; }
  const owner = menuOwner;
  closeMenus();
  if (it.edit && lastEditable) lastEditable.focus({ preventScroll: true });
  else if (kbd && owner) owner.focus({ preventScroll: true });
  it.run?.();
}
document.addEventListener('click', (e) => { const b = e.target.closest('.menu-item'); if (b) menuRun(b, e.detail === 0); });
document.addEventListener('pointerover', (e) => {
  const b = e.target.closest('.menu-item');
  if (!b) return;
  const m = b.closest('.menu');
  b.focus({ preventScroll: true });
  if (m.items[+b.dataset.i]?.sub) menuRun(b, false); else closeMenus(m.depth + 1);
});
document.addEventListener('pointerdown', (e) => {
  if (menus.length && !e.target.closest('.menu') && !(menuOwner && menuOwner.contains(e.target))) closeMenus();
}, true);
document.addEventListener('keydown', (e) => {
  const m = e.target.closest?.('.menu');
  if (!m) return;
  const items = $$('.menu-item:not([aria-disabled])', m), i = items.indexOf(document.activeElement);
  const k = e.key;
  if (k === 'ArrowDown' || k === 'ArrowUp') items[(i + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  else if (k === 'Home' || k === 'End') items[k === 'Home' ? 0 : items.length - 1]?.focus();
  else if (k === 'Enter' || k === ' ') menuRun(document.activeElement, true);
  else if (k === 'ArrowRight' && m.items[+document.activeElement.dataset.i]?.sub) menuRun(document.activeElement, true);
  else if (k === 'ArrowLeft' && m.depth) { closeMenus(m.depth); $('.menu-item[aria-haspopup]:focus-within, .menu-item[aria-haspopup]', menus[m.depth - 1])?.focus(); }
  else if ((k === 'ArrowLeft' || k === 'ArrowRight') && (menuOwner?.classList.contains('mb-btn') || menuOwner?.id === 'brand-btn')) mbStep(k === 'ArrowRight' ? 1 : -1);
  else if (k === 'Escape') { const o = menuOwner; closeMenus(); o?.focus({ preventScroll: true }); }
  else if (k === 'Tab') closeMenus();
  else return;
  e.preventDefault(); e.stopPropagation();
}, true);

/* ---------- actions the menus share ---------- */
function openOrFront(id) {
  const top = [...cur().stack].reverse().find((w) => w.app.id === id && !w.closing);
  if (!top) return openApp(id);
  top.minimized ? restoreWin(top) : focusWin(top, { kbd: true });
}
const focusedWin = () => { const f = cur().focused; return f && !f.minimized ? f : null; };
function openStudio(tab = 'tpl', section) {
  setState('studio', true); showTab(tab);
  if (section) $(`#${section}`)?.scrollIntoView({ block: 'start', behavior: RM() ? 'auto' : 'smooth' });
}
const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
function shutDown() { workspaces.forEach((x) => [...x.order].forEach(closeWin)); hud('Every window closed'); }
function zoomWin(w) { if (!w) return; if (state.layout === 'float') toggleFloat(w); else snapTo(w, w.free && w.floating && sameRect(w.free, fracRect(FULL)) ? null : FULL); }

/* ---------- snap: halves from a screen edge, a layout picker on the maximize button ---------- */
const FULL = [0, 0, 1, 1];
const SNAPS = [
  [[0, 0, 0.5, 1], [0.5, 0, 1, 1]],
  [[0, 0, 0.66, 1], [0.66, 0, 1, 1]],
  [[0, 0, 1 / 3, 1], [1 / 3, 0, 2 / 3, 1], [2 / 3, 0, 1, 1]],
  [[0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5], [0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]],
];
const SNAP_NAME = (f) => (f[2] - f[0] === 1 ? 'Maximize' : `${f[1] === 0 && f[3] === 1 ? '' : f[1] === 0 ? 'Top ' : 'Bottom '}${f[0] === 0 ? 'left' : f[2] === 1 ? 'right' : 'middle'} ${Math.round((f[2] - f[0]) * 100)}%`).trim();
function fracRect([x0, y0, x1, y1]) {
  const a = area(), g = state.gap, h = g / 2;
  const x = a.x + x0 * a.w + (x0 > 0 ? h : 0), y = a.y + y0 * a.h + (y0 > 0 ? h : 0);
  return { x, y, w: a.x + x1 * a.w - (x1 < 1 ? h : 0) - x, h: a.y + y1 * a.h - (y1 < 1 ? h : 0) - y };
}
const sameRect = (a, b) => ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) < 2);
// f = fractions of the work area; null puts a snapped window back as a smaller floating one
function snapTo(win, f) {
  const ws = workspaces[win.ws];
  if (win.maxed) setMaxed(win, false);
  if (state.layout !== 'float') win.floating = true;
  if (f) win.free = fracRect(f);
  else { const a = area(); win.free = { x: a.x + a.w * 0.15, y: a.y + a.h * 0.1, w: a.w * 0.7, h: a.h * 0.75 }; }
  win.placed = true;
  $('[data-act="float"]', win.el).setAttribute('aria-pressed', String(!!(f || win.floating)));
  if (win.minimized) restoreWin(win);
  relayout(ws); focusWin(win);
}
const snapPrev = $('#snap-preview');
function snapPreview(f) {
  if (!f) { snapPrev.classList.remove('on'); return; }
  const r = fracRect(f);
  Object.assign(snapPrev.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  snapPrev.classList.add('on');
}
// which edge a dragged floating window is over: top = whole area, left or right = that half
function edgeZone(x, y) {
  if (!osNow()) return null;
  const c = chrome(), M = 6;
  if (y <= c.t + M) return FULL;
  if (x <= c.l + M) return [0, 0, 0.5, 1];
  if (x >= innerWidth - c.r - M) return [0.5, 0, 1, 1];
  return null;
}

const pick = $('#snap-pick');
let pickWin = null, pickTimer = 0;
function showPick(win, btn) {
  pickWin = win;
  pick.innerHTML = SNAPS.map((set) => `<div class="sp-set">${set.map((f) => `<button class="sp-zone" data-f="${f.join(',')}" aria-label="${SNAP_NAME(f)}" style="left:${f[0] * 100}%;top:${f[1] * 100}%;width:${(f[2] - f[0]) * 100}%;height:${(f[3] - f[1]) * 100}%"></button>`).join('')}</div>`).join('');
  pick.hidden = false;
  const r = btn.getBoundingClientRect(), pr = pick.getBoundingClientRect();
  pick.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - pr.width / 2, innerWidth - pr.width - 8))}px`;
  pick.style.top = `${r.bottom + pr.height + 12 > innerHeight ? r.top - pr.height - 6 : r.bottom + 6}px`;
  pick.classList.add('open');
}
function hidePick() { pick.classList.remove('open'); pick.hidden = true; pickWin = null; snapPreview(null); }
document.addEventListener('pointerover', (e) => {
  const btn = e.target.closest('.wbtn[data-act="float"]');
  if (btn && osNow() === 'win' && e.pointerType !== 'touch') {
    clearTimeout(pickTimer);
    const win = workspaces.flatMap((x) => x.order).find((w) => w.el.contains(btn));
    if (win && pickWin !== win) pickTimer = setTimeout(() => showPick(win, btn), 380);
  } else if (e.target.closest('#snap-pick')) clearTimeout(pickTimer);
  else if (!pick.hidden || pickTimer) { clearTimeout(pickTimer); pickTimer = setTimeout(hidePick, 220); }
});
pick.addEventListener('click', (e) => {
  const z = e.target.closest('.sp-zone');
  if (!z || !pickWin) return;
  const f = z.dataset.f.split(',').map(Number), w = pickWin;
  hidePick(); snapTo(w, f); hud(`${w.app.name}: ${SNAP_NAME(f)}`);
});
pick.addEventListener('pointerover', (e) => {
  const z = e.target.closest('.sp-zone');
  snapPreview(z ? z.dataset.f.split(',').map(Number) : null);
});
pick.addEventListener('pointerleave', () => snapPreview(null));

/* ---------- Windows: Start menu ---------- */
const startEl = $('#start');
let startOpen = false;
$('.start-search .ln-icon').innerHTML = svg('search');
$('#start-power').innerHTML = svg('power');
const pinned = () => [...APPS.filter((a) => !window.CrackedPhone?.blocked(a.id)).map((a) => ({ label: a.name, tile: `<span class="tile" style="background:${a.bg};color:${a.fg}">${svg(a.icon || a.id)}</span>`, run: () => openOrFront(a.id) })),
  { label: 'Templates', tile: `<span class="tile" style="background:linear-gradient(160deg,#7aa7ff,#3b5bdb);color:#fff">${svg('layers')}</span>`, run: () => openStudio('tpl') },
  { label: 'AI agent', tile: `<span class="tile" style="background:linear-gradient(160deg,#c084fc,#7c3aed);color:#fff">${svg('sparkle')}</span>`, run: () => openStudio('agent') }];
let PINNED = [];
function recent() {
  const t = WALLPAPERS[state.wallpaper];
  return [
    { label: 'Ideas', sub: 'Notes · opened today', app: 'notes', run: () => openOrFront('notes') },
    { label: 'todo.md', sub: 'Files · 1 KB', app: 'files', run: () => openFolder('Home') },
    { label: 'notes.txt', sub: 'Files · 2 KB', app: 'files', run: () => openFolder('Home') },
    { label: t ? t.name : 'AI theme', sub: 'Template in use', icon: 'layers', run: () => openStudio('tpl') },
  ];
}
function renderStart() {
  PINNED = pinned();
  $('#start-pinned').innerHTML = PINNED.map((p, i) => `<button class="start-app" data-pin="${i}">${p.tile}<span>${p.label}</span></button>`).join('');
  $('#start-rec').innerHTML = recent().map((r, i) => `<button class="start-item" data-rec="${i}"><span class="tile-s"${r.app ? ` style="background:${APP[r.app].bg};color:${APP[r.app].fg}"` : ''}>${svg(r.app || r.icon)}</span><span><b>${esc(r.label)}</b><small>${r.sub}</small></span></button>`).join('');
}
function openStart() {
  if (startOpen) return;
  closePanel(false); closeLauncher(false); closeMenus();
  renderStart();
  startOpen = true;
  $('.dock-btn[data-act="launcher"]').setAttribute('aria-expanded', 'true');
  showEl(startEl);
  $('#start-q').value = '';
  $('#start-q').focus({ preventScroll: true });
}
function closeStart(restore) {
  if (!startOpen) return;
  startOpen = false;
  const b = $('.dock-btn[data-act="launcher"]');
  b.setAttribute('aria-expanded', 'false');
  hideEl(startEl);
  if (restore) b.focus({ preventScroll: true });
}
const toggleStart = () => (startOpen ? closeStart(true) : openStart());
startEl.addEventListener('click', (e) => {
  const p = e.target.closest('[data-pin]'), r = e.target.closest('[data-rec]');
  if (p) { closeStart(); PINNED[+p.dataset.pin].run(); }
  if (r) { closeStart(); recent()[+r.dataset.rec].run(); }
});
// typing in Start hands over to search, like the real one
$('#start-q').addEventListener('input', (e) => {
  const v = e.target.value;
  closeStart(); openLauncher();
  lnReturn = $('.dock-btn[data-act="launcher"]');
  lnInput.value = v; renderLauncher();
});
$('#start-power').addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  openMenu([{ label: 'Restart', run: () => location.reload() }, { label: 'Close every window', run: () => { closeStart(); shutDown(); } }], r.left, r.top - 84, { owner: e.currentTarget, focus: e.detail === 0 });
});
startEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeStart(true); } });
document.addEventListener('pointerdown', (e) => {
  if (startOpen && !startEl.contains(e.target) && !e.target.closest('.dock-btn[data-act="launcher"], .menu')) closeStart();
});

/* ---------- taskbar search pill, tray bell, Mac Spotlight button ---------- */
const searchPill = document.createElement('button');
searchPill.className = 'tb-search';
searchPill.innerHTML = `${svg('search')}<span>Search</span>`;
searchPill.setAttribute('aria-label', 'Search');
searchPill.addEventListener('click', () => (lnOpen ? closeLauncher() : openLauncher()));
$('#clock-btn').insertAdjacentHTML('beforeend', `<span class="bell" aria-hidden="true">${svg('bell')}</span>`);
$('#spot-btn').innerHTML = svg('search');
$('#spot-btn').addEventListener('click', () => toggleLauncher());

/* ---------- notifications: what the shell told you lately (the HUD lines), shown above the calendar ---------- */
const notes = [];
function logNotice(text) {
  if (notes[0]?.text === text) return;
  notes.unshift({ text, t: new Date() });
  notes.length = Math.min(notes.length, 5);
}
function noticesHTML() {
  return `<div class="ntf"><div class="ntf-head"><strong>Notifications</strong>${notes.length ? '<button class="ai-btn ntf-clear">Clear all</button>' : ''}</div>`
    + (notes.length ? `<ul>${notes.map((n) => `<li><span class="tile-s">${svg('sparkle')}</span><span>${esc(n.text)}<small>${n.t.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</small></span></li>`).join('')}</ul>` : '<p class="ntf-empty">No new notifications</p>') + '</div>';
}
cal.addEventListener('click', (e) => { if (e.target.closest('.ntf-clear')) { notes.length = 0; renderCal(); $('#cal-panel button')?.focus(); } });

/* ---------- Mac menu bar: the cloud menu, the app's name, File Edit View Window Help ---------- */
const mbNav = $('#mb-menus');
mbNav.innerHTML = ['app', 'File', 'Edit', 'View', 'Window', 'Help'].map((k) => `<button class="mb-btn${k === 'app' ? ' mb-app' : ''}" data-mb="${k}" aria-haspopup="menu" aria-expanded="false">${k === 'app' ? 'Desktop' : k}</button>`).join('');
const appName = () => focusedWin()?.app.name || 'Desktop';
function mbItems(k) {
  const f = focusedWin(), name = appName();
  if (k === 'cloud') return [
    { label: `About ${BRAND || 'this desktop'}`, run: () => hud(`${BRAND || 'Desktop'} · a desktop that runs in your browser`) },
    '-', { label: 'Settings…', run: () => openOrFront('settings') }, { label: 'Templates…', run: () => openStudio('tpl') }, { label: 'Switch to Windows', run: () => switchOs('win') },
    '-', { label: 'Restart…', run: () => location.reload() }, { label: 'Close Every Window', run: shutDown }];
  if (k === 'app') return [
    { label: `About ${name}`, run: () => hud(`${name} · part of ${BRAND || 'this desktop'}`) },
    '-', { label: 'Settings…', kbd: `${MOD},`, run: () => openOrFront('settings') },
    '-', { label: `Hide ${name}`, kbd: `${ALT}H`, off: !f, run: () => minimizeWin(f) },
    { label: `Quit ${name}`, off: !f, run: () => [...cur().order].filter((w) => w.app === f.app).forEach(closeWin) }];
  if (k === 'File') return [
    { label: 'New Window', run: () => openApp(f ? f.app.id : 'notes') }, { label: 'New Note', run: () => openApp('notes') },
    { label: 'Open Files', run: () => openOrFront('files') }, '-', { label: 'Close Window', kbd: `${ALT}W`, off: !f, run: () => closeWin(f) }];
  if (k === 'Edit') return [
    { label: 'Undo', kbd: `${MOD}Z`, edit: true, run: () => document.execCommand('undo') }, '-',
    { label: 'Cut', kbd: `${MOD}X`, edit: true, run: () => document.execCommand('cut') },
    { label: 'Copy', kbd: `${MOD}C`, edit: true, run: () => document.execCommand('copy') },
    { label: 'Paste', kbd: `${MOD}V`, off: true },
    { label: 'Select All', kbd: `${MOD}A`, edit: true, run: () => document.execCommand('selectAll') }];
  if (k === 'View') return [
    { label: 'Templates Panel', check: state.studio, run: () => setState('studio', !state.studio) }, '-',
    ...LAYOUTS.map((l) => ({ label: `${LAYOUT_NAME[l]} Layout`, check: state.layout === l, run: () => setState('layout', l) })), '-',
    { label: document.fullscreenElement ? 'Exit Full Screen' : 'Enter Full Screen', run: fullscreen }];
  if (k === 'Window') return [
    { label: 'Minimize', kbd: `${ALT}H`, off: !f, run: () => minimizeWin(f) }, { label: 'Zoom', off: !f, run: () => zoomWin(f) }, '-',
    { label: 'Move Window to Left Side', off: !f, run: () => snapTo(f, SNAPS[0][0]) }, { label: 'Move Window to Right Side', off: !f, run: () => snapTo(f, SNAPS[0][1]) }, '-',
    { label: 'Bring All to Front', run: () => cur().order.filter((w) => w.minimized).forEach(restoreWin) },
    ...(cur().order.length ? ['-', ...cur().order.filter((w) => !w.closing).map((w) => ({ label: w.app.name, check: w === f, run: () => (w.minimized ? restoreWin(w) : focusWin(w, { kbd: true })) }))] : [])];
  return [{ label: 'Keyboard Shortcuts', kbd: '?', run: () => openSheet() }, { label: 'Ask the AI Agent', run: () => openStudio('agent') }];
}
function mbOpen(btn, focus) {
  const r = btn.getBoundingClientRect();
  openMenu(mbItems(btn.dataset.mb), r.left, r.bottom + 4, { owner: btn, focus });
}
function mbStep(d) {
  const bs = [$('#brand-btn'), ...$$('.mb-btn')], i = bs.indexOf(menuOwner), b = bs[(i + d + bs.length) % bs.length];
  b.focus({ preventScroll: true });
  if (b.id === 'brand-btn') cloudMenu(b, true); else mbOpen(b, true);
}
mbNav.addEventListener('click', (e) => {
  const b = e.target.closest('.mb-btn');
  if (!b) return;
  if (menuOwner === b) closeMenus(); else mbOpen(b, e.detail === 0);
});
// once a menu is open, the others open as the pointer crosses them
document.addEventListener('pointerover', (e) => {
  const b = e.target.closest('.mb-btn, #brand-btn');
  if (b && menuOwner && menuOwner !== b && (menuOwner.classList.contains('mb-btn') || menuOwner.id === 'brand-btn') && osNow() === 'mac') b.id === 'brand-btn' ? cloudMenu(b, false) : mbOpen(b, false);
});
$('#brand-btn').dataset.mb = 'cloud';
function cloudMenu(b, focus) { const r = b.getBoundingClientRect(); openMenu(mbItems('cloud'), r.left, r.bottom + 4, { owner: b, focus }); }

/* ---------- right-click on the desktop ---------- */
let iconSize = 'm';
function newFolder() {
  const base = osNow() === 'mac' ? 'untitled folder' : 'New folder';
  let name = base, n = 2;
  while (DESK_FOLDERS.includes(name)) name = `${base} ${n++}`;
  DESK_FOLDERS.push(name); // ponytail: not saved, a reload brings back the four folders
  renderIcons();
  $(`.dicon[data-dir="${name}"]`)?.focus();
  hud(`${name} created`);
}
function deskMenu() {
  if (osNow() === 'mac') return [
    { label: 'New Folder', run: newFolder }, '-',
    { label: 'Get Info', run: () => hud(`Desktop · ${DESK_FOLDERS.length} folders · ${cur().order.length} windows open`) },
    { label: 'Change Wallpaper…', run: () => openStudio('tpl', 'st-wp') }, { label: 'Switch to Windows', run: () => switchOs('win') }, '-',
    { label: 'Sort By Name', run: () => { DESK_FOLDERS.sort(); renderIcons(); } },
    { label: 'Show View Options', run: () => openStudio('tpl', 'st-fold') }];
  const size = (k, label) => ({ label, check: iconSize === k, run: () => { iconSize = k; document.documentElement.dataset.icons = k; } });
  return [
    { label: 'View', sub: [size('l', 'Large icons'), size('m', 'Medium icons'), size('s', 'Small icons')] },
    { label: 'Sort by', sub: [{ label: 'Name', run: () => { DESK_FOLDERS.sort(); renderIcons(); } }, { label: 'Name, Z to A', run: () => { DESK_FOLDERS.sort().reverse(); renderIcons(); } }] },
    { label: 'Refresh', run: () => { const h = $('#icons'); h.classList.remove('refresh'); void h.offsetWidth; h.classList.add('refresh'); } }, '-',
    { label: 'New', sub: [{ label: 'Folder', run: newFolder }, { label: 'Text document', run: () => openApp('notes') }] }, '-',
    { label: 'Display settings', run: () => openOrFront('settings') },
    { label: 'Switch to macOS', run: () => switchOs('mac') },
    { label: 'Personalize', run: () => openStudio('tpl') }];
}
document.addEventListener('contextmenu', (e) => {
  if (!osNow() || e.target.closest('.win, .topbar, .dock, .studio, .studio-open, .panel, .launcher, .start, .menu, .ob, .sheet, .ai-card, input, textarea')) return;
  e.preventDefault();
  closeStart(); closePanel(false);
  openMenu(deskMenu(), e.clientX, e.clientY, { focus: e.button !== 2 });
});

function syncHint() {
  lnInput.placeholder = phone() ? 'Search or describe a desktop' : 'Search, or describe the desktop you want';
  $('#hint').innerHTML = phone()
    ? 'Tap the cloud to search, or describe a desktop like “cozy rainy night”'
    : `<kbd>${LAUNCH}</kbd><kbd>Space</kbd> then describe a desktop, like “cozy rainy night” · <kbd>?</kbd> shortcuts`;
}
function boot() {
buildDock();
dock.items[0].el.after(searchPill); // Windows search pill, right after Start
buildIcons();
renderStudio();
syncStudio();
syncAll();
applyState();
setWallpaper();
wsInd.render();
syncHint();
mqPhone.addEventListener('change', () => { syncChrome(); refitFree(); workspaces.forEach((x) => x.focused && focusWin(x.focused)); syncTitle(); syncDock(); syncHint(); });
if (store.get('tessera-hinted')) $('#hint').classList.add('gone');
if (WALLPAPERS[state.wallpaper]) setTimeout(() => applyTemplate(state.wallpaper), 250);
else if (!window.CrackedPhone?.on()) { setTimeout(() => openApp('terminal'), 250); setTimeout(() => openApp('notes'), 420); } // a phone starts on its home screen
}
document.addEventListener('DOMContentLoaded', boot);
// ponytail: shims until ai.js grows runAI/aiRun itself (it belongs to the backend session); assignments, not declarations,
// so a later `let aiRun` or `function runAI` in ai.js still loads
globalThis.aiRun = 0;
document.addEventListener('DOMContentLoaded', () => {
  for (const [id, re] of Object.entries({ hub: /(?!)/, tasks: /tasks?|to-?do list|checklist/, study: /study app|flashcards?|exams?/, focus: /timer|pomodoro|focus (app|timer|session)/, reflex: /reflex|aim (game|trainer)/ }))
    if (typeof APP_WORDS === 'object' && !APP_WORDS[id]) APP_WORDS[id] = re; // the offline planner reads a word list for every app
  if (typeof askAI !== 'function' || window.runAI) return;
  const ask = askAI;
  globalThis.askAI = (prompt, ui) => { if (!aiBusy && String(prompt).trim()) globalThis.aiRun++; return ask(prompt, ui); };
  globalThis.runAI = (prompt) => new Promise((resolve) => {
    if (aiBusy || !String(prompt).trim()) return resolve(null);
    const run = globalThis.aiRun + 1;
    askAI(prompt, { thinking() {}, done: (r) => resolve({ run, ...r }) });
  });
});
document.title = BRAND || 'Desktop';
$('#ai-card').setAttribute('aria-label', AI_NAME);
$('#ai-card strong').textContent = AI_NAME;
