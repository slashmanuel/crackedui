'use strict';
/* =========================================================
   The AI: a prompt becomes tool calls, the calls change the screen.
   Live: Claude through the local server (/api/ai).
   Offline: a keyword planner that emits the same tool calls, free.
   ========================================================= */

const sleep = (ms) => new Promise((r) => setTimeout(r, RM() ? 0 : ms));
const APP_IDS = APPS.map((a) => a.id);

function snapshotScreen() {
  const ws = cur();
  return {
    workspace: state.ws + 1, layout: state.layout, gap: state.gap, theme: themeName(),
    windows: ws.order.map((w) => ({ app: w.app.id, focused: ws.focused === w, minimized: w.minimized, floating: w.floating })),
    other_workspaces: workspaces.filter((x) => x !== ws && x.order.length).map((x) => ({ workspace: x.i + 1, apps: x.order.map((w) => w.app.id) })),
  };
}

/* ---------- offline planner ---------- */
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return hexOf([f(0), f(8), f(4)].map((v) => v * 255));
}
const SPOTS = [[18, 22, 62], [84, 20, 58], [55, 104, 70], [72, 62, 40], [10, 86, 46]];
const theme = (name, scheme, accent, base, colors, tint, winBg, extra = {}) => ({
  name, scheme, accent, wallpaper_base: base,
  blobs: colors.map((c, i) => ({ color: c, x: SPOTS[i][0], y: SPOTS[i][1], size: SPOTS[i][2] })),
  glass_tint: tint, glass_opacity: scheme === 'dark' ? 0.56 : 0.62, blur: 28, radius: 14, window_bg: winBg, font: 'system', ...extra,
});
const W = (words) => new RegExp(`\\b(?:${words})(?:s|es|y)?\\b`); // whole words, so “lighthouse” is not “light”
const PALETTES = [
  [W('rain|storm|cloud|grey|gray|fog|mist'), () => theme('Rainy Night', 'dark', '#8fb8ff', '#05080d', ['#1c2a44', '#2b3c5a', '#0e1a2c', '#3a4a66'], '#0c1119', '#0b0f15', { glass_opacity: 0.5, blur: 34 })],
  [W('ocean|sea|wave|marine|aqua|beach|blue'), () => theme('Deep Ocean', 'dark', '#4cc9f0', '#03101c', ['#0b4f7a', '#1d7fa8', '#0a2d5c', '#13a3a0'], '#0a1622', '#0a1420')],
  [W('sunset|warm|orange|golden|autumn|desert|sand'), () => theme('Golden Hour', 'dark', '#ffb347', '#170b07', ['#c2541f', '#8f2d56', '#e07a24', '#3d1a3a'], '#1a0f0b', '#140c09')],
  [W('forest|green|nature|leaf|jungle|garden|plant'), () => theme('Old Forest', 'dark', '#9be37a', '#06110a', ['#1e5b33', '#3f7d2a', '#0d3b2c', '#5f8f3a'], '#0b140e', '#0a120c')],
  [W('cyber|neon|synth|city|tokyo|matrix|hacker|blade'), () => theme('Neon Grid', 'dark', '#ff2bd6', '#07020f', ['#5b12c9', '#c3179f', '#0089a8', '#1a0b40'], '#0d0716', '#0a0612', { font: 'mono', radius: 4 })],
  [W('retro|80s|vapor|arcade|y2k|pixel'), () => theme('Vapor Arcade', 'dark', '#ffd166', '#120a24', ['#c94f93', '#6248d6', '#00a99d', '#3b1a6b'], '#160d2a', '#110a20', { font: 'mono', radius: 6 })],
  [W('pastel|candy|cute|kawaii|soft pink|bubbl'), () => theme('Soft Candy', 'light', '#e0457b', '#f6eefa', ['#ffd6e7', '#d9ccff', '#c8f1ea', '#fff1c9'], '#ffffff', '#fffafd', { radius: 22, font: 'rounded' })],
  [W('minimal|clean|white|light|paper|bright|day|scandi'), () => theme('Paper', 'light', '#2f6bff', '#e9ecef', ['#ffffff', '#dde5f0', '#f3efe8', '#d6e0ee'], '#ffffff', '#fbfbfc', { radius: 12 })],
  [W('coffee|cozy|cosy|cafe|café|wood|brown|latte|cabin'), () => theme('Late Café', 'dark', '#e0a96d', '#140c07', ['#5a3420', '#8a5a36', '#2e1a10', '#a8743f'], '#1a110b', '#140d08', { font: 'serif', radius: 16 })],
  [W('rose|pink|love|blossom|sakura|valentine'), () => theme('Blossom', 'dark', '#ff8fb8', '#140810', ['#8a2a55', '#c2557f', '#3d1630', '#e08aa9'], '#1a0c14', '#150a10', { radius: 18 })],
  [W('red|lava|fire|volcano|crimson|blood'), () => theme('Ember', 'dark', '#ff6b4a', '#120504', ['#8f1d12', '#c43a1a', '#3d0b08', '#e0662a'], '#180908', '#130706')],
  [W('space|galaxy|star|cosmic|nebula|midnight|dark|night'), () => theme('Nebula', 'dark', '#b49cff', '#04030b', ['#2a1a5e', '#5b2a86', '#0f2a5c', '#7a3fa0'], '#0b0916', '#09080f', { blur: 32 })],
  [W('ice|snow|arctic|frost|winter|glacier'), () => theme('Arctic', 'light', '#2f8fd8', '#e6f0f7', ['#ffffff', '#cfe6f5', '#e8f4fb', '#bcd9ee'], '#f7fbff', '#f9fcff', { glass_opacity: 0.5, blur: 36 })],
];
function generatedTheme(prompt) {
  let h = 0;
  for (const ch of prompt) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  const words = prompt.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 3 && !/^(make|with|that|this|feel|like|theme|desktop|look|style|want|give|please)$/i.test(w));
  const name = (words.slice(0, 2).join(' ') || 'Custom').replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  return theme(name, 'dark', hsl(hue, 85, 66), hsl(hue, 40, 5), [hsl(hue, 60, 28), hsl(hue + 40, 55, 32), hsl(hue - 50, 50, 22), hsl(hue + 150, 40, 20)], hsl(hue, 25, 9), hsl(hue, 22, 7));
}
const APP_WORDS = {
  terminal: /terminal|shell|console|command line/, notes: /\bnotes?\b|journal|todo|to-do|writ/, files: /\bfiles?\b|folders?|finder/,
  music: /music|song|playlist|lofi|lo-fi|tunes/, monitor: /monitor|cpu|stats|performance|system load/, settings: /settings|preferences/,
};
const PRESETS = [
  [/cod(e|ing)|program|develop|dev setup|hack/, ['terminal', 'notes', 'monitor']],
  [/writ(e|ing)|journal|essay|study/, ['notes', 'music']],
  [/chill|relax|lofi|lo-fi|focus music/, ['music']],
];
function offlinePlan(prompt) {
  const note = /note (?:that|saying|:)\s*(.+)$/i.exec(prompt) || /remind me to\s+(.+)$/i.exec(prompt);
  // match intent on the prompt without the note text, so "remind me to water the plants" is not a forest theme
  const p = (note ? prompt.slice(0, note.index) : prompt).toLowerCase(), calls = [], said = [];
  const ws = /workspace\s*(\d)/.exec(p);
  if (ws && +ws[1] >= 1 && +ws[1] <= 4) { calls.push({ name: 'switch_workspace', input: { workspace: +ws[1] } }); said.push(`went to workspace ${ws[1]}`); }

  const pal = PALETTES.find(([re]) => re.test(p.replace(/workspace\s*\d?/g, '')));
  const wantsTheme = pal || /\b(theme|look|style|colou?r|wallpaper|vibe|feel|aesthetic|mood)\b|make (it|this|my)|dark mode|light mode/.test(p);
  const closing = /\b(close|quit|kill)\b/.test(p);
  if (wantsTheme && !(closing && !pal)) {
    const t = pal ? pal[1]() : generatedTheme(prompt);
    if (/sharp|brutal|square|boxy|angular/.test(p)) t.radius = 2;
    if (/round|bubbly|friendly|playful/.test(p)) { t.radius = 22; t.font = 'rounded'; }
    if (/\bmono|terminal look|typewriter|code font/.test(p)) t.font = 'mono';
    if (/serif|elegant|editorial|classic|book/.test(p)) t.font = 'serif';
    if (/glass|frosted|transparent|clear/.test(p)) { t.glass_opacity = 0.32; t.blur = 38; }
    if (/solid|opaque|matte|flat/.test(p)) { t.glass_opacity = 0.9; t.blur = 0; }
    calls.push({ name: 'set_theme', input: t });
    said.push(`made a “${t.name}” theme`);
  }

  const layout = /column|side by side/.test(p) ? 'columns' : /monocle|full ?screen|one window|zen/.test(p) ? 'monocle'
    : /\bfloat|\bfree\b/.test(p) ? 'float' : /\btil(e|ing)|dwindle|spiral|\bgrid/.test(p) ? 'dwindle' : null;
  const gap = /no gaps?|tight|gapless/.test(p) ? 0 : /(wide|big|airy|spacious) gaps?|more space|breath/.test(p) ? 20 : null;
  if (layout || gap != null) {
    calls.push({ name: 'set_layout', input: { layout: layout || state.layout, gap: gap ?? state.gap } });
    said.push(`set ${layout || state.layout} layout${gap != null ? `, ${gap}px gaps` : ''}`);
  }

  const named = APP_IDS.filter((id) => APP_WORDS[id].test(p));
  if (closing) {
    const all = /\b(all|everything|every window)\b/.test(p);
    calls.push({ name: 'close_apps', input: { apps: all ? ['all'] : named } });
    said.push(all ? 'closed every window' : `closed ${named.join(', ') || 'nothing'}`);
  } else if (/\b(minimi[sz]e|hide)\b/.test(p)) {
    calls.push({ name: 'minimize_apps', input: { apps: /\b(all|everything)\b/.test(p) ? ['all'] : named } });
    said.push('minimized windows');
  } else {
    const open = new Set();
    for (const [re, apps] of PRESETS) if (re.test(p)) apps.forEach((a) => open.add(a));
    if (/\b(open|launch|start|show|bring|need|with|add|set ?up)\b/.test(p)) named.forEach((a) => open.add(a));
    const target = ws && +ws[1] >= 1 && +ws[1] <= 4 ? workspaces[+ws[1] - 1] : cur();
    const already = new Set(target.order.filter((w) => !w.minimized).map((w) => w.app.id));
    const toOpen = [...open].filter((a) => !already.has(a));
    if (toOpen.length) { calls.push({ name: 'open_apps', input: { apps: toOpen } }); said.push(`opened ${toOpen.join(', ')}`); }
    const toFocus = [...open].find((a) => already.has(a));
    if (toFocus && !toOpen.length) { calls.push({ name: 'focus_app', input: { app: toFocus } }); said.push(`brought ${APP[toFocus].name} to the front`); }
  }
  if (note) { calls.push({ name: 'write_note', input: { text: note[1].trim() } }); said.push('wrote your note'); }

  const msg = said.length ? `${said[0][0].toUpperCase()}${said.join(', ').slice(1)}.` : 'I could not tell what to change. Try a mood (“cozy rainy night”), an app (“open music”) or a layout (“columns”).';
  calls.push({ name: 'say', input: { message: msg } });
  return calls;
}

/* ---------- run tool calls against the shell (the trust boundary: validate everything) ---------- */
const ORDER = { set_theme: 0, switch_workspace: 1, set_layout: 2, close_apps: 3, minimize_apps: 4, open_apps: 5, focus_app: 6, write_note: 7, say: 8 };
const appList = (v) => [...new Set((Array.isArray(v) ? v : []).filter((a) => APP_IDS.includes(a) || a === 'all'))].slice(0, 6);
const winsFor = (apps) => (apps.includes('all') ? [...cur().order] : cur().order.filter((w) => apps.includes(w.app.id)));
async function runCalls(calls) {
  const done = []; let say = ''; let themed = false, opened = false;
  const list = (Array.isArray(calls) ? calls : []).filter((c) => c && ORDER[c.name] != null).slice(0, 20)
    .sort((a, b) => ORDER[a.name] - ORDER[b.name]);
  for (const { name, input = {} } of list) {
    try {
      if (name === 'set_theme') {
        const t = sanitizeTheme(input);
        if (!t) continue;
        state.custom = t;
        store.set('tessera-theme', JSON.stringify(t));
        if (state.wallpaper === 'custom') { state.wp = null; setWallpaper(); applyState(); hud(`Theme: ${t.name}`); } else setState('wallpaper', 'custom');
        done.push({ icon: 'sparkle', text: `Theme “${t.name}”` }); themed = true;
        await sleep(250);
      } else if (name === 'switch_workspace') {
        const n = Math.round(+input.workspace);
        if (n >= 1 && n <= 4) { switchWs(n - 1); done.push({ icon: 'workspace', text: `Workspace ${n}` }); await sleep(350); }
      } else if (name === 'set_layout') {
        if (LAYOUTS.includes(input.layout)) setState('layout', input.layout);
        if (Number.isFinite(+input.gap)) setState('gap', Math.round(clampN(+input.gap, 0, 24)));
        done.push({ icon: 'lay_' + state.layout, text: `${LAYOUT_NAME[state.layout]}, ${state.gap}px gaps` });
        await sleep(200);
      } else if (name === 'close_apps' || name === 'minimize_apps') {
        const wins = winsFor(appList(input.apps));
        wins.forEach((w) => (name === 'close_apps' ? closeWin(w) : minimizeWin(w)));
        if (wins.length) done.push({ icon: name === 'close_apps' ? 'close' : 'minus', text: `${name === 'close_apps' ? 'Closed' : 'Minimized'} ${wins.length} window${wins.length > 1 ? 's' : ''}` });
        await sleep(200);
      } else if (name === 'open_apps') {
        for (const id of appList(input.apps).filter((a) => a !== 'all')) {
          openApp(id); opened = true;
          done.push({ app: id, text: `Opened ${APP[id].name}` });
          await sleep(160);
        }
      } else if (name === 'focus_app') {
        const w = [...cur().stack].reverse().find((x) => x.app.id === input.app);
        if (w) { w.minimized ? restoreWin(w) : focusWin(w); done.push({ app: w.app.id, text: `Focused ${w.app.name}` }); }
      } else if (name === 'write_note') {
        let w = cur().order.find((x) => x.app.id === 'notes' && !x.closing);
        if (!w) { w = openApp('notes'); await sleep(200); } else if (w.minimized) restoreWin(w);
        const ta = $('textarea', w.body);
        const add = String(input.text ?? '').slice(0, 4000);
        ta.value = ta.value.trim() ? `${ta.value.trimEnd()}\n\n${add}` : add; // append: never wipe what the user wrote
        ta.dispatchEvent(new Event('input'));
        done.push({ app: 'notes', text: 'Added to Notes' });
      } else if (name === 'say') {
        say = String(input.message ?? '').slice(0, 280);
      }
    } catch (err) {
      console.warn('[ai] action failed', name, err);
    }
  }
  const shown = cur().order.filter((w) => !w.minimized && !w.closing).length;
  if (opened && state.layout === 'float' && shown >= 3 && !list.some((c) => c.name === 'set_layout') && !phone()) {
    setState('layout', state.lastTiled);
    done.push({ icon: 'lay_' + state.layout, text: `Tiled ${shown} windows` });
  }
  return { done, say, themed };
}

/* ---------- ask ---------- */
let aiBusy = false, lastPrompt = '', undoState = null;
async function askAI(prompt) {
  prompt = String(prompt).trim().slice(0, 600);
  if (!prompt || aiBusy) return;
  aiBusy = true; lastPrompt = prompt;
  const allWins = () => workspaces.flatMap((x) => x.order);
  const before = { wallpaper: state.wallpaper, wp: state.wp, custom: state.custom, layout: state.layout, gap: state.gap, ws: state.ws,
    wins: new Map(allWins().map((w) => [w, { min: w.minimized, maxed: !!w.maxed }])) };
  showAICard({ thinking: true, prompt });
  let res = null, error = null;
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, screen: snapshotScreen() }) });
    const j = await r.json().catch(() => null);
    if (r.ok) res = j; else if (j?.error) error = j.error;
  } catch { /* no server: offline */ }
  let mode = 'offline', calls;
  if (res?.mode === 'live') {
    mode = 'live';
    calls = Array.isArray(res.calls) ? res.calls : [];
    if (!calls.some((c) => c.name === 'say')) calls.push({ name: 'say', input: { message: res.text || 'Done.' } });
  } else calls = offlinePlan(prompt);
  const out = await runCalls(calls);
  undoState = out.done.length ? before : null;
  showAICard({ mode, error, model: res?.model, ...out });
  aiBusy = false;
}
function undoAI() {
  if (!undoState) return;
  const u = undoState; undoState = null;
  // windows: close what the AI opened, put minimized ones back as they were (windows it closed cannot come back)
  for (const w of workspaces.flatMap((x) => x.order)) {
    const was = u.wins.get(w);
    if (!was) closeWin(w);
    else if (was.min && !w.minimized) minimizeWin(w);
    else if (!was.min && w.minimized) restoreWin(w);
  }
  switchWs(u.ws);
  state.custom = u.custom;
  if (u.custom) store.set('tessera-theme', JSON.stringify(u.custom));
  state.wallpaper = u.wallpaper; state.wp = u.wp;
  setWallpaper(); applyState();
  setState('layout', u.layout); setState('gap', u.gap);
  // a layout change clears maximize, so put it back afterwards
  for (const [w, was] of u.wins) if (was.maxed && !w.closing && !w.maxed) setMaxed(w, true);
  workspaces.forEach((x) => relayout(x));
  hud('Undone');
  closeAICard();
}

/* ---------- reply card ---------- */
const card = $('#ai-card');
$('.ai-mark', card).innerHTML = svg('sparkle');
$('#ai-close').innerHTML = svg('close');
function showAICard({ thinking, prompt, mode, error, model, done = [], say }) {
  card.classList.toggle('thinking', !!thinking);
  const modeEl = $('#ai-mode');
  if (thinking) {
    modeEl.textContent = '';
    $('#ai-msg').innerHTML = `Working on “${esc(prompt)}”<span class="dots" aria-hidden="true"></span>`;
    $('#ai-actions').innerHTML = '';
    $('#ai-foot').hidden = true;
  } else {
    modeEl.textContent = mode === 'live' ? `Live · ${model || 'Claude'}` : 'Offline';
    modeEl.dataset.mode = mode;
    modeEl.title = mode === 'live' ? 'Answered by Claude' : 'Keyword planner, no API calls. Start the server with TESSERA_AI=live for Claude.';
    $('#ai-msg').innerHTML = esc(say || 'Done.') + (error ? `<small class="ai-err">${esc(error)} Used the offline planner instead.</small>` : '');
    $('#ai-actions').innerHTML = done.map((d) => `<li>${d.app ? `<span class="tile-s" style="background:${APP[d.app].bg};color:${APP[d.app].fg}">${svg(d.app)}</span>` : `<span class="tile-s">${svg(d.icon)}</span>`}${esc(d.text)}</li>`).join('');
    $('#ai-foot').hidden = false;
    $('#ai-undo').hidden = !undoState;
  }
  if (card.hidden) showEl(card);
}
function closeAICard() { hideEl(card); }
$('#ai-close').addEventListener('click', closeAICard);
$('#ai-undo').addEventListener('click', undoAI);
$('#ai-again').addEventListener('click', () => {
  openLauncher();
  lnInput.value = lastPrompt;
  lnInput.select();
  renderLauncher();
});
