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
    os: state.os, template: WALLPAPERS[state.wallpaper] ? state.wallpaper : null, wallpaper: state.wp, bar_position: state.barPos,
    clock: state.clock, widgets: state.widgets, folders: state.folders,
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
// template names: the full name picks the template; a loose name needs "template" or "wallpaper" next to it
const TPL_FULL = { clear: /clear sky/, rose: /rose hills?/, graphite: /graphite/, midnight: /midnight city/, cloud: /cloud (nine|9)/, lofi: /lo-?fi room/, ink: /ink (and|&) paper/ };
const TPL_LOOSE = { clear: /\bclear\b/, rose: /\brose\b/, graphite: /graphite/, snow: /\bsnow\b/, midnight: /midnight/, cloud: /\bcloud\b/, lofi: /lo-?fi/, ink: /\bink\b/ };
const OFF = /\b(remove|hide|hidden|no|off|without|turn off|get rid|drop|delete)\b/, ON = /\b(add|show|put|turn on|with|want|enable|bring|move|place)\b/;
const WG_WORDS = { weather: /weather/, calendar: /calendar/, sys: /\b(system|cpu|stats|ram|memory)\b/, nowplaying: /now playing|music widget|song widget|player/ };
function desktopPlan(p) {
  const calls = [], said = [], add = (name, input, text) => { calls.push({ name, input }); said.push(text); };
  const os = /\b(?:like|to|into|use|switch(?: to)?|make it)\s+(?:an?\s+)?(mac ?os|mac|apple|windows(?: 11)?|pc)\b/.exec(p);
  const osNow = os ? (/mac|apple/.test(os[1]) ? 'mac' : 'win') : state.os || (isWin ? 'win' : 'mac'); // what the bar will be after this request
  if (os) add('set_os', { os: osNow }, `switched to the ${osNow === 'mac' ? 'macOS' : 'Windows'} layout`);

  const loose = Object.keys(TPL_LOOSE).find((k) => TPL_LOOSE[k].test(p));
  const wpOnly = /\b(wallpaper|background)\b/.test(p) && !/\btemplate\b/.test(p) && loose;
  const tpl = !wpOnly && (Object.keys(TPL_FULL).find((k) => TPL_FULL[k].test(p)) || (/\btemplate\b/.test(p) && loose));
  if (tpl) add('apply_template', { template: tpl }, `switched to ${WALLPAPERS[tpl].name}`);
  else if (/\b(basic|default|plain) template\b/.test(p)) add('apply_template', { template: state.os === 'mac' ? 'rose' : 'clear' }, 'switched to a basic template');
  if (wpOnly) add('set_wallpaper', { wallpaper: loose }, `set the ${WALLPAPERS[loose].name} wallpaper`);

  const side = /\b(top|bottom|left|right)\b/.exec(p);
  if (side && /\b(task ?bar|dock|app ?bar|bar)\b/.test(p) && !/\bclock\b/.test(p)) {
    const bar = osNow === 'mac' ? 'dock' : 'taskbar';
    if (BAR_POS[osNow].includes(side[1])) add('set_bar_position', { position: side[1] }, `moved the ${bar} to the ${side[1]}`);
    else said.push('a Mac dock sits at the bottom, left or right, never on top');
  }

  // each clause keeps its own verb: "clock on the desktop and remove the weather widget" removes only the widget.
  // A clause with no verb carries the last one on ("remove the weather and calendar widgets").
  const parts = p.split(/,|;|\band\b|\bthen\b|\bplus\b/);
  let carry = false;
  const offs = parts.map((c) => (carry = OFF.test(c) ? true : ON.test(c) ? false : carry));
  const ci = parts.findIndex((c) => /\bclock\b/.test(c));
  if (ci >= 0) {
    const c = parts[ci];
    const where = offs[ci] ? 'hidden' : /\bdesktop|big\b/.test(c) ? 'desktop'
      : /\b(task ?bar|menu ?bar|bar|dock)\b/.test(c) ? 'bar' : state.clock === 'hidden' ? 'bar' : null;
    if (where) add('set_clock', { where }, where === 'hidden' ? 'hid the clock' : `put the clock ${where === 'desktop' ? 'on the desktop' : 'in the bar'}`);
  }

  const wgWord = /\bwidgets?\b/.test(p);
  if (wgWord || /weather|calendar|now playing/.test(p)) {
    const on = [], off = []; let all = null;
    parts.forEach((c, i) => {
      const ks = WIDGET_IDS.filter((k) => WG_WORDS[k].test(c) && (k !== 'sys' || wgWord));
      if (ks.length) (offs[i] ? off : on).push(...ks);
      else if (/\bwidgets?\b/.test(c) && (offs[i] || /\b(all|every)\b/.test(c))) all = !offs[i];
    });
    const now = tpl ? WALLPAPERS[tpl].widgets : state.widgets; // a template in the same request sets its own widgets first
    const base = all === null ? now : all ? WIDGET_IDS : [];
    const list = WIDGET_IDS.filter((k) => (base.includes(k) || on.includes(k)) && !off.includes(k));
    const names = (ks) => `the ${ks.map((k) => WIDGETS[k].name.toLowerCase()).join(' and ')} widget${ks.length > 1 ? 's' : ''}`;
    const text = [all === true && 'turned on every widget', all === false && 'removed the widgets', on.length && `added ${names(on)}`, off.length && `removed ${names(off)}`].filter(Boolean).join(', ');
    if (text) add('set_widgets', { widgets: list }, text);
  }

  const fst = /\b(classic|flat|outlined|outline|glassy|glass)\b/.exec(p);
  if (fst && /\b(folders?|icons?)\b/.test(p)) { const v = { outlined: 'outline', glassy: 'glass' }[fst[1]] || fst[1]; add('set_folders', { style: v }, `made the folders ${v}`); }
  return { calls, said, tpl, wp: wpOnly };
}
function offlinePlan(prompt) {
  const note = /note (?:that|saying|:)\s*(.+)$/i.exec(prompt) || /remind me to\s+(.+)$/i.exec(prompt);
  // match intent on the prompt without the note text, so "remind me to water the plants" is not a forest theme
  const p = (note ? prompt.slice(0, note.index) : prompt).toLowerCase();
  const desk = desktopPlan(p), calls = desk.calls, said = desk.said, deskAny = calls.length > 0;
  const ws = /workspace\s*(\d)/.exec(p);
  if (ws && +ws[1] >= 1 && +ws[1] <= 4) { calls.push({ name: 'switch_workspace', input: { workspace: +ws[1] } }); said.push(`went to workspace ${ws[1]}`); }

  // a template or wallpaper brings its own look; "make my folders glass" is not a theme request
  const pal = !desk.tpl && !desk.wp && PALETTES.find(([re]) => re.test(p.replace(/workspace\s*\d?/g, '')));
  const wantsTheme = !desk.tpl && !desk.wp && (pal || /\b(theme|colou?r|vibe|feel|aesthetic|mood)\b|dark mode|light mode/.test(p)
    || (!deskAny && /\b(look|style|wallpaper)\b|make (it|this|my)/.test(p)));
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

  // words that named a widget or the folders were about the desktop, not an app to open
  const pApps = p.replace(/(music|song) widgets?|now playing|\b(system|cpu|ram|memory)( (stats|load|usage))? widgets?|\bstats widgets?/g, ' ')
    .replace(/\b(folders?|icons?)\b/g, (m) => (/\b(classic|flat|outlined?|glassy?)\b/.test(p) ? ' ' : m));
  const named = APP_IDS.filter((id) => APP_WORDS[id]?.test(pApps)); // apps without keywords (added by other modules) are skipped
  const all = /\b(all|everything|every window)\b/.test(p);
  if (deskAny && !named.length && !/\bwindows?\b/.test(p)) { /* "hide the clock", "remove all widgets": nothing to close */ } else if (closing) {
    calls.push({ name: 'close_apps', input: { apps: all ? ['all'] : named } });
    said.push(all ? 'closed every window' : `closed ${named.join(', ') || 'nothing'}`);
  } else if (/\b(minimi[sz]e|hide)\b/.test(p)) {
    calls.push({ name: 'minimize_apps', input: { apps: all ? ['all'] : named } });
    said.push('minimized windows');
  } else {
    const open = new Set();
    if (!desk.tpl) for (const [re, apps] of PRESETS) if (re.test(p)) apps.forEach((a) => open.add(a));
    if (/\b(open|launch|start|show|bring|need|with|add|set ?up)\b/.test(p)) named.forEach((a) => open.add(a));
    const target = ws && +ws[1] >= 1 && +ws[1] <= 4 ? workspaces[+ws[1] - 1] : cur();
    const already = new Set(target.order.filter((w) => !w.closing).map((w) => w.app.id)); // a minimized window comes back instead of a second copy
    const tplApps = desk.tpl ? WALLPAPERS[desk.tpl].order : [];
    const toOpen = [...open].filter((a) => !already.has(a) && !tplApps.includes(a)); // the template opens its own apps
    if (toOpen.length) { calls.push({ name: 'open_apps', input: { apps: toOpen } }); said.push(`opened ${toOpen.join(', ')}`); }
    const toFocus = [...open].filter((a) => already.has(a) && !tplApps.includes(a));
    for (const a of toFocus) { calls.push({ name: 'focus_app', input: { app: a } }); said.push(`brought ${APP[a].name} to the front`); }
  }
  if (note) { calls.push({ name: 'write_note', input: { text: note[1].trim() } }); said.push('wrote your note'); }

  const msg = said.length ? `${said[0][0].toUpperCase()}${said.join(', ').slice(1)}.`
    : /what can you do|help|how does|what do you/.test(p) ? 'I change this desktop when you ask. Templates (“switch to Cloud Nine”), wallpaper, taskbar or dock position (“dock on the left”), the clock, widgets, folder style, moods (“cozy rainy night”), layouts, apps and notes.'
    : 'I could not tell what to change. Try a template (“Midnight City”), the bar (“taskbar on top”), a mood (“cozy rainy night”) or an app (“open music”).';
  calls.push({ name: 'say', input: { message: msg } });
  return calls;
}

/* ---------- run tool calls against the shell (the trust boundary: validate everything) ---------- */
const ORDER = { apply_template: 0, set_os: 1, set_theme: 2, set_wallpaper: 3, set_bar_position: 4, set_clock: 5, set_widgets: 6, set_folders: 7,
  switch_workspace: 8, set_layout: 9, close_apps: 10, minimize_apps: 11, open_apps: 12, focus_app: 13, write_note: 14, say: 15 };
const appList = (v) => [...new Set((Array.isArray(v) ? v : []).filter((a) => APP_IDS.includes(a) || a === 'all'))].slice(0, 6);
const winsFor = (apps) => (apps.includes('all') ? [...cur().order] : cur().order.filter((w) => apps.includes(w.app.id)));
async function runCalls(calls) {
  const done = []; let say = ''; let themed = false, opened = false;
  const list = (Array.isArray(calls) ? calls : []).filter((c) => c && ORDER[c.name] != null).slice(0, 20)
    .sort((a, b) => ORDER[a.name] - ORDER[b.name]);
  for (const { name, input = {} } of list) {
    try {
      if (name === 'apply_template') {
        const t = WALLPAPERS[input.template];
        if (!t) continue;
        applyTemplate(input.template);
        done.push({ icon: 'layers', text: `Template ${t.name}` });
        await sleep(t.order.length * 140 + 80); // let its apps open before anything else moves
      } else if (name === 'set_os') {
        if (input.os !== 'win' && input.os !== 'mac') continue;
        setOs(input.os);
        done.push({ icon: 'monitor', text: input.os === 'mac' ? 'macOS layout' : 'Windows layout' });
      } else if (name === 'set_wallpaper') {
        if (!WALLPAPERS[input.wallpaper]) continue;
        setState('wp', input.wallpaper);
        done.push({ icon: 'image', text: `Wallpaper ${WALLPAPERS[input.wallpaper].name}` });
      } else if (name === 'set_bar_position') {
        const os = state.os || (isWin ? 'win' : 'mac');
        if (!BAR_POS[os].includes(input.position)) continue;
        setState('barPos', input.position);
        done.push({ icon: 'workspace', text: `${os === 'mac' ? 'Dock' : 'Taskbar'} ${input.position}` });
      } else if (name === 'set_clock') {
        if (!CLOCKS.includes(input.where)) continue;
        setState('clock', input.where);
        done.push({ icon: 'moon', text: input.where === 'hidden' ? 'Clock hidden' : `Clock ${input.where === 'desktop' ? 'on the desktop' : 'in the bar'}` });
      } else if (name === 'set_widgets') {
        const list = WIDGET_IDS.filter((k) => Array.isArray(input.widgets) && input.widgets.includes(k));
        state.widgets = list; renderWidgets(); applyState();
        done.push({ icon: 'sun', text: list.length ? `Widgets: ${list.map((k) => WIDGETS[k].name).join(', ')}` : 'No widgets' });
      } else if (name === 'set_folders') {
        if (!FOLDER_STYLES.includes(input.style)) continue;
        setState('folders', input.style);
        done.push({ icon: 'files', text: `${cap(input.style)} folders` });
      } else if (name === 'set_theme') {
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
// ui: where the reply shows, the card over the dock (launcher, terminal) or the agent chat
async function askAI(prompt, ui = cardUI) {
  prompt = String(prompt).trim().slice(0, 600);
  if (!prompt || aiBusy) return;
  aiBusy = true; lastPrompt = prompt;
  $$('.chat-undo').forEach((b) => b.remove()); // only the newest change can be undone
  if (ui !== cardUI && !card.hidden) closeAICard();
  const allWins = () => workspaces.flatMap((x) => x.order);
  const before = { wallpaper: state.wallpaper, wp: state.wp, custom: state.custom, layout: state.layout, gap: state.gap, ws: state.ws,
    os: state.os, barPos: state.barPos, clock: state.clock, widgets: [...state.widgets], folders: state.folders, ratio: state.ratio,
    wins: new Map(allWins().map((w) => [w, { min: w.minimized, maxed: !!w.maxed, floating: w.floating, free: w.free && { ...w.free } }])),
    orders: workspaces.map((x) => [...x.order]) };
  ui.thinking(prompt);
  let res = null, error = null;
  try {
    const key = sessionStorage.getItem(KEY_SLOT);
    const r = await fetch('/api/ai', { method: 'POST',
      headers: { 'content-type': 'application/json', ...(key && { 'x-claude-key': key }) },
      body: JSON.stringify({ prompt, screen: snapshotScreen(), model: localStorage.getItem(MODEL_SLOT) || undefined }) });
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
  ui.done({ mode, error, model: res?.model, ...out });
  aiBusy = false;
}
// a change the user makes by hand ends the AI's Undo, so Undo never takes back their own pick
function dropUndo() {
  if (aiBusy) return;
  undoState = null;
  $$('.chat-undo').forEach((b) => b.remove());
  $('#ai-undo').hidden = true;
}
function undoAI() {
  if (!undoState || aiBusy) return;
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
  Object.assign(state, { wallpaper: u.wallpaper, wp: u.wp, os: u.os, barPos: u.barPos, clock: u.clock, widgets: u.widgets, folders: u.folders, ratio: u.ratio });
  setWallpaper(); renderStudio(); applyState(); // setWallpaper also lays out the bar and redraws the widgets
  setState('layout', u.layout); setState('gap', u.gap);
  // a template tiles windows, moves them and reorders them: put each back
  for (const [w, was] of u.wins) {
    if (w.closing) continue;
    w.floating = was.floating; if (was.free) w.free = was.free;
    $('[data-act="float"]', w.el)?.setAttribute('aria-pressed', String(!!was.floating));
  }
  workspaces.forEach((x, i) => { const o = u.orders[i]; x.order = [...o.filter((w) => x.order.includes(w)), ...x.order.filter((w) => !o.includes(w))]; });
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
const actionLi = (d) => `<li>${d.app ? `<span class="tile-s" style="background:${APP[d.app].bg};color:${APP[d.app].fg}">${svg(d.app)}</span>` : `<span class="tile-s">${svg(d.icon)}</span>`}${esc(d.text)}</li>`;
const modeTitle = (mode) => (mode === 'live' ? 'Answered by Claude' : 'Keyword planner, no API calls. Add your Claude key in the AI agent tab, or start the server with TESSERA_AI=live.');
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
    modeEl.title = modeTitle(mode);
    $('#ai-msg').innerHTML = esc(say || 'Done.') + (error ? `<small class="ai-err">${esc(error)} Used the offline planner instead.</small>` : '');
    $('#ai-actions').innerHTML = done.map(actionLi).join('');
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
const cardUI = { thinking: (prompt) => showAICard({ thinking: true, prompt }), done: (r) => showAICard(r) };

/* ---------- agent chat (the panel's AI agent tab) ---------- */
const chatLog = $('#chat-log'), chatIn = $('#chat-input');
function chatAdd(cls, html) {
  const li = document.createElement('li');
  li.className = `msg ${cls}`;
  li.innerHTML = html;
  chatLog.append(li);
  chatLog.scrollTop = chatLog.scrollHeight;
  return li;
}
let chatPending = null;
const chatUI = {
  thinking(prompt) {
    chatAdd('me', `<p>${esc(prompt)}</p>`);
    chatPending = chatAdd('bot thinking', '<p>Working on it<span class="dots" aria-hidden="true"></span></p>');
  },
  done({ mode, error, model, done, say }) {
    chatPending.classList.remove('thinking');
    chatPending.innerHTML = `<p>${esc(say || 'Done.')}</p>${error ? `<small class="ai-err">${esc(error)} Used the offline planner instead.</small>` : ''}`
      + (done.length ? `<ul class="ai-actions">${done.map(actionLi).join('')}</ul>` : '')
      + (undoState ? '<button class="ai-btn chat-undo">Undo</button>' : '');
    const m = $('#chat-mode');
    m.textContent = mode === 'live' ? `Live · ${model || 'Claude'}` : 'Offline planner · free, no API calls';
    m.title = modeTitle(mode);
    chatLog.scrollTop = chatLog.scrollHeight;
  },
};
function chatSend(text) {
  if (aiBusy || !String(text).trim()) return;
  if (pcOn.checked && !pc.hidden) return runOnComputer(String(text).trim()); // the switch is on: drive the real computer
  chatIn.value = '';
  askAI(text, chatUI);
}
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); chatSend(chatIn.value); });
$('#chat-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-ask]'); if (b) chatSend(b.dataset.ask); });
chatLog.addEventListener('click', (e) => {
  const b = e.target.closest('.chat-undo');
  if (!b || aiBusy) return;
  undoAI();
  b.outerHTML = '<span class="chat-undone">Undone</span>';
  chatIn.focus();
});
$('#chat-mode').textContent = 'Offline planner · free, no API calls';

/* ---------- bring your own key + control this computer ----------
   The key lives in this tab only (sessionStorage) and goes with each request to the local server,
   which hands it to Anthropic and keeps nothing. "Control this computer" exists only when the server runs
   with npm run computer on a Mac or a Windows PC (macOS asks for Screen Recording and Accessibility), then Claude sees the
   screen and uses the mouse and keyboard until it is done, hits a limit, or the person presses Stop. */
const KEY_SLOT = 'crackedui-claude-key', MODEL_SLOT = 'crackedui-model';
const MODELS = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-haiku-5-5': 'Haiku 5.5' };
$('#agent-body').insertAdjacentHTML('afterbegin', `
  <details class="byok" id="byok">
    <summary><span id="byok-state"></span></summary>
    <form class="byok-form" id="byok-form">
      <label>Claude API key<input id="byok-key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…"></label>
      <label>Model<select id="byok-model">${Object.entries(MODELS).map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</select></label>
      <div class="byok-row"><button class="ai-btn primary" type="submit">Save</button><button class="ai-btn" type="button" id="byok-forget">Forget key</button></div>
      <small>Kept only in this tab, gone when you close it. Every message is billed to your key by Anthropic.</small>
    </form>
  </details>
  <section class="pc" id="pc" hidden>
    <div class="pc-row"><b>Control this computer</b><span class="pc-perm" id="pc-perm"></span></div>
    <p class="pc-help" id="pc-help"></p>
    <div class="pc-row">
      <button class="ai-btn" type="button" id="pc-allow">Give access</button>
      <label class="pc-on" id="pc-on-wrap"><input type="checkbox" id="pc-on"> Messages run on my computer</label>
    </div>
  </section>`);
document.head.insertAdjacentHTML('beforeend', `<style>
  .byok, .pc { margin: 8px 12px 0; border: 1px solid var(--hair); border-radius: 12px; background: var(--fill); font-size: 12.5px; }
  .byok summary { padding: 8px 12px; cursor: pointer; color: var(--text-2); list-style-position: inside; }
  .byok-form { display: grid; gap: 8px; padding: 0 12px 12px; }
  .byok-form label { display: grid; gap: 4px; color: var(--text-3); font-size: 11.5px; }
  .byok-form input, .byok-form select { height: 34px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--hair); background: var(--fill); color: var(--text); font: inherit; font-size: 13px; }
  .byok-form select option { color: #111; }
  .byok-row, .pc-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .byok-form small, .pc-help { color: var(--text-3); line-height: 1.4; font-size: 11.5px; margin: 0; }
  .pc { display: grid; gap: 8px; padding: 10px 12px; }
  .pc[hidden], .pc [hidden] { display: none; }
  .pc-perm { margin-left: auto; color: var(--text-3); font-size: 11.5px; }
  .pc-on { display: flex; align-items: center; gap: 6px; color: var(--text-2); }
  .pc-on input { accent-color: var(--accent); width: 16px; height: 16px; }
  .ai-btn.pc-stop { margin-top: 8px; background: var(--danger); color: #fff; border-color: transparent; }
  .pc-cost { display: block; margin-top: 6px; font-size: 11px; color: var(--text-3); }
</style>`);

const keyIn = $('#byok-key'), modelIn = $('#byok-model'), byok = $('#byok');
const savedModel = () => (MODELS[localStorage.getItem(MODEL_SLOT)] ? localStorage.getItem(MODEL_SLOT) : 'claude-opus-5-5');
modelIn.value = savedModel();
function syncKey() {
  const key = sessionStorage.getItem(KEY_SLOT);
  $('#byok-state').textContent = key ? `Your Claude key · ${MODELS[savedModel()]}` : 'Add your Claude key to use the real AI';
  $('#chat-mode').textContent = key ? `Live on your key · ${MODELS[savedModel()]}` : 'Offline planner · free, no API calls';
  keyIn.placeholder = key ? `Saved: …${key.slice(-4)}` : 'sk-ant-…';
}
$('#byok-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const key = keyIn.value.trim();
  if (key && !/^sk-ant-[\w-]{20,300}$/.test(key)) { keyIn.setCustomValidity('A Claude API key starts with sk-ant-'); keyIn.reportValidity(); return; }
  if (key) sessionStorage.setItem(KEY_SLOT, key);
  localStorage.setItem(MODEL_SLOT, modelIn.value);
  keyIn.value = '';
  syncKey();
  byok.open = false;
  chatIn.focus();
});
keyIn.addEventListener('input', () => keyIn.setCustomValidity(''));
$('#byok-forget').addEventListener('click', () => { sessionStorage.removeItem(KEY_SLOT); keyIn.value = ''; syncKey(); });
syncKey();

/* control this computer */
const pc = $('#pc'), pcOn = $('#pc-on');
const pcPost = (route, body, extra = {}) => fetch(`/api/computer/${route}`, { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(body ?? {}) });
function showPerm(p) {
  pc.hidden = !p?.enabled;
  if (!p?.enabled) return;
  const ok = p.screen && p.input;
  $('#pc-perm').textContent = `Screen ${p.screen ? '✓' : '✗'} · Mouse and keys ${p.input ? '✓' : '✗'}`;
  $('#pc-help').textContent = ok
    ? 'Claude sees your screen and clicks and types for you. It asks before passwords, payments, sending or deleting. Stop any time.'
    : 'macOS asks you first. In System Settings › Privacy & Security, turn on the app that runs CrackedUI (Terminal) under Screen Recording and Accessibility, then restart npm run computer.';
  $('#pc-allow').hidden = ok;
  $('#pc-on-wrap').hidden = !ok;
  if (!ok) pcOn.checked = false;
}
async function checkPerm(ask) {
  try { showPerm(await (await pcPost(ask ? 'allow' : 'status')).json()); } catch { pc.hidden = true; } // no local server (the public site)
}
$('#pc-allow').addEventListener('click', () => checkPerm(true));
window.addEventListener('focus', () => { if (!pc.hidden && $('#pc-on-wrap').hidden) checkPerm(false); }); // back from System Settings
pcOn.addEventListener('change', () => {
  chatIn.placeholder = pcOn.checked ? 'Tell Claude what to do on your computer' : 'Describe a change';
  if (pcOn.checked && !sessionStorage.getItem(KEY_SLOT)) byok.open = true;
  chatIn.focus();
});
checkPerm(false);

async function runOnComputer(task) {
  const key = sessionStorage.getItem(KEY_SLOT);
  if (!key) { byok.open = true; keyIn.focus(); return; }
  aiBusy = true;
  chatIn.value = '';
  chatAdd('me', `<p>${esc(task)}</p>`);
  // ask in the chat, not with confirm(): a browser dialog can be dismissed by extensions or hidden behind other windows
  const ask = chatAdd('bot', '<p>Claude will move your mouse and type on this computer until it finishes or you press Stop. Typing into Terminal and password apps is blocked.</p><div class="byok-row" style="margin-top:8px"><button class="ai-btn primary" type="button" data-go>Start</button><button class="ai-btn" type="button">Cancel</button></div>');
  $('[data-go]', ask).focus();
  const go = await new Promise((done) => ask.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) done(b.hasAttribute('data-go')); }));
  $('.byok-row', ask).remove();
  if (!go) { $('p', ask).textContent = 'Cancelled.'; aiBusy = false; chatIn.focus(); return; }
  const bubble = chatAdd('bot thinking', '<p>Starting<span class="dots" aria-hidden="true"></span></p><ul class="ai-actions"></ul><button class="ai-btn pc-stop" type="button">Stop</button><small class="pc-cost"></small>');
  const head = $('p', bubble), list = $('ul', bubble), stopBtn = $('.pc-stop', bubble), cost = $('.pc-cost', bubble);
  stopBtn.addEventListener('click', () => { pcPost('stop'); stopBtn.disabled = true; stopBtn.textContent = 'Stopping…'; });
  const line = (text) => { const li = document.createElement('li'); li.textContent = text; list.append(li); chatLog.scrollTop = chatLog.scrollHeight; };
  const finish = (text) => { bubble.classList.remove('thinking'); head.textContent = text; stopBtn.hidden = true; };
  try {
    const r = await pcPost('run', { task, model: savedModel() }, { 'x-claude-key': key });
    if (!r.ok) { finish((await r.json().catch(() => null))?.error || `The run did not start (${r.status}).`); return; }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const e = JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1);
        if (e.type === 'start') head.textContent = `Working on your computer with ${MODELS[e.model] || e.model}`;
        else if (e.type === 'action' || e.type === 'note') line(e.text);
        else if (e.type === 'done' || e.type === 'error') finish(e.text || e.message);
        if (e.usd != null) cost.textContent = `About $${e.usd.toFixed(2)} on your key so far (estimate)`;
      }
    }
    if (bubble.classList.contains('thinking')) finish('The connection to CrackedUI closed.');
  } catch {
    finish('Lost the connection to the local server.');
  } finally {
    aiBusy = false;
    chatIn.focus();
  }
}

