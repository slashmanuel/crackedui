/* Template packages: the parts of a template beyond its look. Cursor, window behaviour, dock, launcher entries,
   shortcuts, sound cues and heading type. A package is data only: it names built-in actions from ACTIONS and
   never carries code, CSS or HTML, so a shared package can't run anything (docs/community-plan.md, section 5).
   Classic script after desk.js; uses app.js globals (WALLPAPERS, FONTS, APP, LAYOUT_NAME, state, isCustom, keysHTML,
   ALT, hud, esc, $, lnOpen, sheetOpen) and window.CrackedFocus / window.CrackedStudy. */
(() => {
  const Fc = () => window.CrackedFocus, St = () => window.CrackedStudy;

  // every action a package may name; `say` describes it in the shortcut list and the package summary
  const ACTIONS = {
    'focus.toggle': {
      icon: 'focus', say: 'Start or pause focus',
      label: () => { const F = Fc()?.state; return !F || F.phase === 'idle' ? `Start a ${F?.mins ?? 25} min focus` : F.paused ? 'Resume focus' : 'Pause focus'; },
      run: () => { const f = Fc(); if (!f) return; const F = f.state; if (F.phase === 'idle') f.start(); else if (F.paused) f.resume(); else f.pause(); },
    },
    'focus.deep': {
      icon: 'focus', say: 'Start 50 minutes of deep work', label: () => 'Start 50 minutes of deep work',
      run: () => { const f = Fc(); if (!f) return; if (f.state.phase !== 'idle') return hud('A session is already running'); f.start(null, 50); },
    },
    'study.today': { icon: 'study', say: 'Plan today', label: () => 'Plan today in Study', run: () => St()?.open('today') },
    'study.cards': { icon: 'study', say: 'Review flashcards', label: () => 'Review flashcards', run: () => St()?.open('cards') },
    'study.exams': { icon: 'cal', say: 'Add an exam date', label: () => 'Add an exam date', run: () => St()?.open('exams') },
    'sound.rain': { icon: 'rain', say: 'Rain sound on or off', label: () => (St()?.playing('rain') ? 'Rain sound off' : 'Rain sound on'), run: () => St()?.toggle('rain') },
  };

  /* ---------- validation: anything not on the allow-list is dropped ---------- */
  const HEX = /^#[0-9a-f]{6}$/i;
  const RESERVED = new Set(['KeyW', 'KeyH', 'KeyF', 'KeyM', 'KeyL']); // the shell's own Alt shortcuts: keep in step with app.js's keydown handler
  const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  function validate(raw) {
    const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const out = { kind: text(p.kind, 40), version: text(p.version, 12), by: text(p.by, 40), keys: {}, launcher: [] };
    if (Object.hasOwn(FONTS, p.display)) out.display = p.display;
    if (p.cursor && HEX.test(p.cursor.fill) && HEX.test(p.cursor.line)) out.cursor = { fill: p.cursor.fill, line: p.cursor.line };
    if (p.dim === true) out.dim = true;
    if (p.dock === 'focus-ring') out.dock = p.dock;
    if (p.cues === 'soft') out.cues = p.cues;
    if (p.keys && typeof p.keys === 'object') for (const [k, a] of Object.entries(p.keys)) if (/^Key[A-Z]$/.test(k) && !RESERVED.has(k) && Object.hasOwn(ACTIONS, a)) out.keys[k] = a;
    if (Array.isArray(p.launcher)) out.launcher = [...new Set(p.launcher.filter((a) => Object.hasOwn(ACTIONS, a)))].slice(0, 8);
    return out;
  }

  /* ---------- the active package ---------- */
  let pack = null;
  const tpl = () => (isCustom() ? null : WALLPAPERS[state.wallpaper]);
  const arrow = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4.5 2.5v16.8l4.4-4.1 2.8 6.4 3-1.3-2.8-6.3h6.1z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  function apply() {
    const t = tpl(), root = document.documentElement;
    pack = t?.pack ? validate(t.pack) : null;
    root.dataset.tpl = t ? state.wallpaper : 'custom';
    root.toggleAttribute('data-dim', !!pack?.dim);
    root.toggleAttribute('data-display', !!pack?.display);
    if (pack?.display) root.style.setProperty('--font-display', FONTS[pack.display]); else root.style.removeProperty('--font-display');
    if (pack?.cursor) root.style.setProperty('--pack-cursor', `url("data:image/svg+xml,${encodeURIComponent(arrow(pack.cursor))}") 4 3, auto`);
    else root.style.removeProperty('--pack-cursor');
    root.classList.toggle('pack-cursor', !!pack?.cursor);
    $('#sheet-keys').innerHTML = keysHTML();
    paint();
  }

  // follows the focus engine: dims other windows while you work, rings the Focus dock icon, plays the start cue
  let lastPhase = Fc()?.state.phase;
  function paint() {
    const f = Fc(), F = f?.state, root = document.documentElement;
    root.classList.toggle('focusing', !!F && F.phase === 'work' && !F.paused);
    const it = $('.dock-btn[data-app=focus]')?.closest('.dock-item');
    const ring = pack?.dock === 'focus-ring' && !!F && F.phase !== 'idle';
    if (it) { it.classList.toggle('ring', ring); if (ring) it.style.setProperty('--fp', (1 - f.progress()).toFixed(3)); }
    if (F && F.phase !== lastPhase) {
      if (F.phase === 'work' && lastPhase === 'idle' && pack?.cues === 'soft') cue();
      lastPhase = F.phase;
    }
  }
  Fc()?.watch({ paint });

  let ac;
  function cue() { // two soft rising notes, quieter than the end-of-session chime
    if (!state.volume) return;
    try {
      ac ||= new AudioContext(); ac.resume?.();
      const t = ac.currentTime, g = ac.createGain();
      g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07 * state.volume / 100, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      [392, 523.25].forEach((hz, i) => { const o = ac.createOscillator(); o.frequency.value = hz; o.connect(g); o.start(t + i * 0.12); o.stop(t + 0.9); });
    } catch { /* no audio here; the HUD still says the session started */ }
  }

  document.addEventListener('keydown', (e) => {
    const a = pack?.keys[e.code];
    if (!a || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented || lnOpen || sheetOpen) return;
    if (e.target.matches?.('input:not([type=range]), textarea, [contenteditable]:not([contenteditable="false"])')) return;
    e.preventDefault();
    ACTIONS[a].run();
  });

  const keyFor = (a) => { const k = Object.keys(pack.keys).find((x) => pack.keys[x] === a); return k ? [ALT, k.slice(3)] : undefined; };
  const keys = () => (pack ? Object.entries(pack.keys).map(([k, a]) => [[ALT, k.slice(3)], `${ACTIONS[a].say} (${esc(tpl().name)})`]) : []);
  const commands = () => (pack ? pack.launcher.map((a) => ({ group: tpl().name, label: ACTIONS[a].label(), icon: ACTIONS[a].icon, keys: keyFor(a), run: ACTIONS[a].run })) : []);

  /* ---------- what a template includes, one row per category of the map, for Studio ---------- */
  const WIDGET = { sys: 'Stats', clock: 'Clock', bigclock: 'Big clock', dial: 'Day dial', nowplaying: 'Music', focus: 'Focus timer', hud: 'Game HUD' };
  const FONT = { system: 'System', rounded: 'Rounded', mono: 'Mono', serif: 'Serif', tech: 'Technical' };
  function describe(id) {
    const t = WALLPAPERS[id];
    if (!t) return [];
    const p = t.pack ? validate(t.pack) : null, no = 'Not in this template';
    const keyList = p && Object.keys(p.keys).length ? Object.entries(p.keys).map(([k, a]) => `${ALT} ${k.slice(3)}: ${ACTIONS[a].say.toLowerCase()}`).join(' · ') : no;
    return [
      ['Wallpaper', t.live ? 'Live scene that moves' : 'Still picture'],
      ['Colours', `${t.theme.scheme === 'light' ? 'Light' : 'Dark'} glass, accent ${t.theme.accent}`],
      ['Typography', `${FONT[t.theme.font] || 'System'} text${p?.display ? `, ${FONT[p.display].toLowerCase()} headings` : ''}`],
      ['Taskbar', `${t.bar[0].toUpperCase() + t.bar.slice(1)} bar`],
      ['Widget', WIDGET[t.widget] || no],
      ['Apps and layout', `${t.order.map((a) => APP[a].name).join(', ')} in ${LAYOUT_NAME[t.layout]}`],
      ['Dock', p?.dock ? 'A ring on the Focus icon counts down the session' : no],
      ['Launcher', p?.launcher.length ? p.launcher.map((a) => ACTIONS[a].say).join(', ') : no],
      ['Shortcuts', keyList],
      ['Cursor', p?.cursor ? 'Its own arrow in the template colours' : no],
      ['Windows', p?.dim ? 'Other windows dim while a focus session runs' : 'Template glass and corners'],
      ['Sounds', p?.cues ? 'A soft cue when a session starts' : no],
      ['Icons', no],
    ];
  }

  apply(); // app.js drew the first look before this file loaded
  window.CrackedPacks = { apply, validate, describe, commands, keys, actions: Object.keys(ACTIONS) };
})();
