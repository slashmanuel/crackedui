/* Focus timer, Tasks and the Customize panel.
   Classic script after app.js; uses its globals (APPS, MOUNT, WALLPAPERS, FONTS, state, store, setState, applyLook,
   openApp, focusWin, restoreWin, cur, hud, svg, esc, $, $$, isCustom, themeName, closePanel, showEl, hideEl, lnInput, BRAND). */
(() => {
  const load = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch { return d; } };
  const today = (at = Date.now()) => new Date(at).toLocaleDateString('en-CA'); // YYYY-MM-DD, local day

  /* =========================================================
     Focus engine: one session at a time, kept by its end time so a reload keeps counting
     ========================================================= */
  const DURS = [15, 25, 50, 90];
  const F = Object.assign({ goal: '', mins: 25, phase: 'idle', end: 0, left: 0, len: 0, paused: false, done: 0, minsDone: 0, day: today(), own: false, hist: {}, log: [] }, load('crackedui-focus', {}));
  if (!DURS.includes(F.mins)) F.mins = 25;
  if (!['idle', 'work', 'break'].includes(F.phase)) F.phase = 'idle';
  if (!F.hist || typeof F.hist !== 'object' || Array.isArray(F.hist)) F.hist = {};
  // stored data may be old or edited by hand: keep only well-formed numbers
  const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
  F.done = num(F.done); F.minsDone = num(F.minsDone);
  for (const k of Object.keys(F.hist)) if (!/^d{4}-dd-dd$/.test(k) || !num(F.hist[k])) delete F.hist[k];
  F.log = Array.isArray(F.log) ? F.log.filter((e) => Array.isArray(e) && e.length === 2 && e.every(Number.isFinite) && e[0] <= e[1]) : [];
  if (F.day !== today()) Object.assign(F, { done: 0, minsDone: 0, day: today(), log: [] });
  const saveF = () => store.set('crackedui-focus', JSON.stringify(F));
  if (F.phase === 'idle') F.own = false;
  else if (F.own) setState('focusMode', true); // focusMode itself is not saved; the session that turned it on still owns it
  const breakFor = (m) => Math.max(5, Math.round(m / 5));
  const leftMs = () => (F.phase === 'idle' ? F.mins * 60000 : Math.max(0, F.paused ? F.left : F.end - Date.now()));
  const progress = () => (F.phase === 'idle' || !F.len ? 0 : Math.min(1, 1 - leftMs() / F.len));
  const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const views = new Set();

  function begin(phase, mins) { F.phase = phase; F.paused = false; F.len = mins * 60000; F.end = Date.now() + F.len; }
  function start(goal, mins) { // mins: a one-off length; the saved choice stays as it is
    if (goal != null) F.goal = String(goal).slice(0, 80);
    const m = DURS.includes(mins) ? mins : F.mins;
    begin('work', m);
    if (!state.focusMode) { F.own = true; setState('focusMode', true); } // the Focus tile in Quick settings follows the session
    saveF(); paint();
    hud(F.goal ? `Focus · ${m} min · ${F.goal}` : `Focus · ${m} min`);
  }
  function pause() { if (F.phase === 'idle' || F.paused) return; F.left = F.end - Date.now(); F.paused = true; saveF(); paint(); }
  function resume() { if (!F.paused) return; F.end = Date.now() + F.left; F.paused = false; saveF(); paint(); }
  function addFive() {
    if (F.phase === 'idle') return;
    if (F.paused) F.left += 300000; else F.end += 300000;
    F.len += 300000; saveF(); paint(); hud('+5 min');
  }
  function stop(msg) {
    F.phase = 'idle'; F.paused = false;
    if (F.own) { F.own = false; setState('focusMode', false); }
    saveF(); paint(); if (msg) hud(msg);
  }
  function finishWork(early) {
    const mins = Math.max(1, Math.round((F.len - leftMs()) / 60000));
    // a session that ran out while the tab was closed ended at F.end, not now
    const endAt = early ? Date.now() : Math.min(F.end, Date.now()), day = today(endAt);
    if (F.day !== day && day === today()) Object.assign(F, { done: 0, minsDone: 0, day, log: [] });
    const got = early ? mins : Math.round(F.len / 60000);
    if (day === F.day) { F.done++; F.minsDone += got; }
    // minutes per day for the Study app's week and streak; start and end times for the day dial
    F.hist[day] = (F.hist[day] || 0) + got;
    for (const k of Object.keys(F.hist).sort().slice(0, -120)) delete F.hist[k];
    if (day === F.day) { F.log.push([endAt - got * 60000, endAt]); F.log = F.log.slice(-40); }
    chime();
    const rest = breakFor(Math.round(F.len / 60000)); // follows the session that just ended
    begin('break', rest); saveF(); paint();
    hud(`Session done. Take ${rest} min`);
  }
  setInterval(() => {
    if (F.phase !== 'idle' && !F.paused && Date.now() >= F.end) {
      if (F.phase === 'work') finishWork(false);
      else { chime(); stop('Break over. Ready for the next one?'); }
    }
    if (F.phase !== 'idle') paint();
  }, 500);

  let ac;
  function chime() {
    if (!state.volume) return;
    try {
      ac ||= new AudioContext();
      ac.resume?.();
      const t = ac.currentTime, g = ac.createGain();
      g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12 * state.volume / 100, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      [659.25, 987.77].forEach((f, i) => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t + i * 0.16); o.stop(t + 1.6); });
    } catch { /* no audio here; the HUD still says it */ }
  }

  /* the timer in the top bar: shown while a session runs, or always when the template pins it */
  const pill = document.createElement('button');
  pill.className = 'tb-btn focus-pill'; pill.id = 'focus-pill'; pill.hidden = true;
  pill.innerHTML = '<span class="fp-ring" aria-hidden="true"></span><span class="fp-t"></span><span class="fp-g"></span>';
  $('#status-btn').before(pill);
  pill.addEventListener('click', showFocusApp);

  function paint() {
    const ms = leftMs(), t = fmt(ms), p = progress();
    const pinned = $('#widget').classList.contains('w-focus');
    pill.hidden = F.phase === 'idle' && !pinned;
    pill.dataset.phase = F.paused ? 'paused' : F.phase;
    pill.style.setProperty('--p', F.phase === 'idle' ? 1 : 1 - p);
    $('.fp-t', pill).textContent = F.phase === 'idle' ? 'Focus' : t;
    $('.fp-g', pill).textContent = F.phase === 'break' ? 'Break' : F.paused ? 'Paused' : F.phase === 'work' ? F.goal : '';
    pill.setAttribute('aria-label', F.phase === 'idle' ? 'Open the focus timer' : `Focus timer, ${t} left${F.paused ? ', paused' : ''}. Open`);
    document.title = F.phase === 'idle' ? BRAND || 'Desktop' : `${t} · ${F.phase === 'break' ? 'Break' : F.goal || 'Focus'}`;
    views.forEach((v) => { try { v.paint(); } catch (e) { console.error(e); } }); // one broken view must not stop the others
  }
  function showFocusApp() {
    const w = cur().order.find((x) => x.app.id === 'focus' && !x.closing);
    if (!w) return openApp('focus');
    if (w.minimized) restoreWin(w);
    focusWin(w);
  }

  // a radio group of plain buttons with arrow keys, used by the timer lengths and the Customize panel
  function radios(group, onPick) {
    group.addEventListener('click', (e) => { const b = e.target.closest('[role=radio]'); if (b && !b.disabled) onPick(b.dataset.v, b); });
    group.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const all = $$('[role=radio]:not(:disabled)', group), i = all.indexOf(document.activeElement);
      const next = all[(i + d + all.length) % all.length];
      if (next) { onPick(next.dataset.v, next); next.focus(); }
    });
  }
  const check = (group, v) => $$('[role=radio]', group).forEach((b) => { const on = b.dataset.v === String(v); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  // nothing checked (a custom colour): keep the group reachable by Tab
  const reach = (group) => { const all = $$('[role=radio]', group); if (!all.some((b) => b.tabIndex === 0) && all[0]) all[0].tabIndex = 0; };

  /* =========================================================
     Focus app
     ========================================================= */
  MOUNT.focus = (win, body) => {
    body.innerHTML = `<div class="fx"><div class="fx-in">
      <div class="fx-dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="fx-track" cx="60" cy="60" r="53"/><circle class="fx-arc" cx="60" cy="60" r="53" pathLength="100"/></svg>
        <div class="fx-read" role="timer" aria-live="off"><b class="fx-time"></b><span class="fx-phase"></span></div></div>
      <div class="fx-side">
        <input class="fx-goal" maxlength="80" placeholder="What's the one thing?" aria-label="What you are focusing on">
        <div class="fx-durs" role="radiogroup" aria-label="Session length">${DURS.map((m) => `<button role="radio" data-v="${m}" aria-checked="false" tabindex="-1">${m}<small>min</small></button>`).join('')}</div>
        <div class="fx-ctl"><button class="ai-btn primary fx-main"></button><button class="ai-btn fx-plus">+5 min</button><button class="ai-btn fx-done">Done</button></div>
        <p class="fx-today"><span class="fx-dots" aria-hidden="true"></span><span class="fx-sum"></span></p>
      </div></div></div>`;
    const root = $('.fx', body), goal = $('.fx-goal', body), durs = $('.fx-durs', body), main = $('.fx-main', body), plus = $('.fx-plus', body), done = $('.fx-done', body);
    goal.value = F.goal;
    goal.addEventListener('input', () => { F.goal = goal.value; saveF(); paint(); });
    goal.addEventListener('keydown', (e) => { if (e.key === 'Enter' && F.phase === 'idle') start(goal.value); });
    radios(durs, (v) => { if (F.phase !== 'idle') return; F.mins = +v; saveF(); paint(); });
    main.addEventListener('click', () => {
      if (F.phase === 'idle') start(goal.value);
      else if (F.phase === 'break') stop('Break skipped');
      else F.paused ? resume() : pause();
    });
    plus.addEventListener('click', addFive);
    done.addEventListener('click', () => (F.phase === 'work' ? finishWork(true) : stop()));
    const v = {
      paint() {
        root.dataset.phase = F.paused ? 'paused' : F.phase;
        $('.fx-time', body).textContent = fmt(leftMs());
        $('.fx-phase', body).textContent = F.phase === 'break' ? 'Break' : F.paused ? 'Paused' : F.phase === 'work' ? 'Focusing' : 'Ready';
        $('.fx-arc', body).style.strokeDashoffset = (progress() * 100).toFixed(2);
        if (document.activeElement !== goal && goal.value !== F.goal) goal.value = F.goal;
        check(durs, F.mins);
        $$('[role=radio]', durs).forEach((b) => { b.disabled = F.phase !== 'idle'; });
        if ((document.activeElement === done && F.phase !== 'work') || (document.activeElement === plus && F.phase === 'idle')) main.focus();
        main.textContent = F.phase === 'idle' ? 'Start focus' : F.phase === 'break' ? 'Skip break' : F.paused ? 'Resume' : 'Pause';
        plus.disabled = F.phase === 'idle';
        done.hidden = F.phase !== 'work';
        $('.fx-dots', body).innerHTML = '<i></i>'.repeat(Math.min(F.done, 8));
        $('.fx-sum', body).textContent = F.done ? `${F.done} ${F.done === 1 ? 'session' : 'sessions'} · ${F.minsDone} min today` : 'No sessions yet today';
      },
    };
    views.add(v); v.paint();
    return () => views.delete(v);
  };

  /* =========================================================
     Tasks app
     ========================================================= */
  let tasks = load('crackedui-tasks', null);
  if (!Array.isArray(tasks)) tasks = [
    { id: 1, t: 'Press the timer button on a task to focus on it', done: false },
    { id: 2, t: 'Tick a task when it is done', done: false },
  ];
  const seenIds = new Set();
  tasks = tasks.filter((x) => x && typeof x.t === 'string').map((x) => {
    let id = Number.isInteger(+x.id) && +x.id > 0 ? +x.id : 0;
    if (!id || seenIds.has(id)) id = Math.max(0, ...seenIds, ...tasks.map((k) => +k.id || 0)) + 1;
    seenIds.add(id);
    return { id, t: x.t.slice(0, 120), done: !!x.done };
  });
  const taskViews = new Set();
  const saveT = () => { store.set('crackedui-tasks', JSON.stringify(tasks)); taskViews.forEach((v) => v.paint()); };
  function addTask(t) {
    t = String(t).trim().slice(0, 120);
    if (!t) return;
    tasks.unshift({ id: Math.max(0, ...tasks.map((x) => x.id)) + 1, t, done: false });
    saveT();
  }
  MOUNT.tasks = (win, body) => {
    body.innerHTML = `<div class="tk">
      <form class="tk-add"><input maxlength="120" placeholder="Add a task" aria-label="New task"><button class="icon-btn" aria-label="Add task">${svg('plus')}</button></form>
      <ul class="tk-list" aria-label="Tasks"></ul>
      <p class="tk-empty">Nothing on the list. Add the next thing you need to finish.</p>
      <footer class="tk-foot"><span class="tk-count" aria-live="polite"></span><button class="tk-clear">Clear done</button></footer></div>`;
    const form = $('form', body), input = $('input', form), list = $('.tk-list', body);
    form.addEventListener('submit', (e) => { e.preventDefault(); addTask(input.value); input.value = ''; input.focus(); });
    list.addEventListener('change', (e) => {
      const li = e.target.closest('li'), x = tasks.find((k) => k.id === +li?.dataset.id);
      if (!x) return;
      x.done = e.target.checked;
      saveT();
      $(`li[data-id="${x.id}"] input`, list)?.focus(); // the row moved; keep the keyboard on it
    });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('button'), x = tasks.find((k) => k.id === +b?.closest('li')?.dataset.id);
      if (!x) return;
      if (b.classList.contains('tk-del')) {
        const i = $$('li', list).indexOf(b.closest('li'));
        tasks.splice(tasks.indexOf(x), 1); saveT();
        const rows = $$('li', list);
        (rows[i] || rows[i - 1])?.querySelector('input')?.focus() ?? input.focus();
      } else if (b.classList.contains('tk-focus')) {
        if (F.phase === 'work') { F.goal = x.t.slice(0, 80); saveF(); paint(); hud(`Now on: ${F.goal}`); } else start(x.t);
        showFocusApp();
      }
    });
    $('.tk-clear', body).addEventListener('click', () => { tasks = tasks.filter((x) => !x.done); saveT(); input.focus(); });
    const v = {
      paint() {
        const sorted = [...tasks.filter((x) => !x.done), ...tasks.filter((x) => x.done)];
        list.innerHTML = sorted.map((x) => `<li data-id="${x.id}"${x.done ? ' class="done"' : ''}>
          <label class="tk-check"><input type="checkbox"${x.done ? ' checked' : ''}><span class="tk-box" aria-hidden="true">${svg('check')}</span><span class="tk-t">${esc(x.t)}</span></label>
          ${x.done ? '' : `<button class="icon-btn tk-focus" aria-label="Focus on: ${esc(x.t)}" title="Focus on this">${svg('focus')}</button>`}
          <button class="icon-btn tk-del" aria-label="Delete: ${esc(x.t)}" title="Delete">${svg('close')}</button></li>`).join('');
        const left = tasks.filter((x) => !x.done).length, doneN = tasks.length - left;
        $('.tk-empty', body).hidden = tasks.length > 0;
        $('.tk-count', body).textContent = tasks.length ? (left ? `${left} left` : 'All done') : '';
        $('.tk-clear', body).hidden = !doneN;
      },
    };
    taskViews.add(v); v.paint();
    return () => taskViews.delete(v);
  };

  /* =========================================================
     Customize: per-template overrides on top of the template's look
     ========================================================= */
  const TW = load('crackedui-tweaks', {});
  const tw = () => (TW[state.wallpaper] && typeof TW[state.wallpaper] === 'object' ? TW[state.wallpaper] : {});
  const theme = () => (isCustom() ? state.custom : WALLPAPERS[state.wallpaper]?.theme) || {};
  const ACCENTS = ['#5cd2ff', '#8fdcae', '#ffb35c', '#ff6fb5', '#d9473a', '#b9a3ff', '#f5d76e', '#eef1f6'];
  const BARS = [['pill', 'Floating'], ['full', 'Full width'], ['minimal', 'Clear']];
  const WIDGETS = [['none', 'None'], ['sys', 'Stats'], ['clock', 'Clock'], ['bigclock', 'Big clock'], ['dial', 'Day dial'], ['nowplaying', 'Music'], ['focus', 'Focus'], ['hud', 'Game HUD']];
  const FONT_OPTS = [['system', 'System', 'system-ui, sans-serif'], ['rounded', 'Rounded', FONTS.rounded], ['mono', 'Mono', FONTS.mono], ['serif', 'Serif', FONTS.serif], ['tech', 'Tech', FONTS.tech]];
  const HEXV = /^#[0-9a-f]{6}$/i;
  // only known values reach CSS; anything else in storage is dropped
  const valid = {
    accent: (v) => HEXV.test(v), bar: (v) => BARS.some(([k]) => k === v), widget: (v) => WIDGETS.some(([k]) => k === v),
    font: (v) => FONT_OPTS.some(([k]) => k === v), radius: (v) => Number.isInteger(v) && v >= 0 && v <= 24,
    blur: (v) => Number.isInteger(v) && v >= 0 && v <= 40, opacity: (v) => Number.isInteger(v) && v >= 40 && v <= 100,
  };
  const cleanTW = () => { for (const [id, t] of Object.entries(TW)) { if (!t || typeof t !== 'object') { delete TW[id]; continue; } for (const k of Object.keys(t)) if (!valid[k]?.(t[k])) delete t[k]; } };
  cleanTW();

  function apply() {
    const t = tw(), st = document.documentElement.style;
    if (t.radius != null) st.setProperty('--r-win', `${t.radius}px`);
    if (t.blur != null) { st.setProperty('--blur', `${t.blur}px`); st.setProperty('--win-blur', `${t.blur}px`); } else st.removeProperty('--win-blur');
    if (t.opacity != null) st.setProperty('--win-mix', `${t.opacity}%`); else st.removeProperty('--win-mix');
    if (t.font === 'system') st.removeProperty('--font'); else if (t.font) st.setProperty('--font', FONTS[t.font]);
    paint();
    if (!panel.hidden) sync();
  }
  function setTweak(k, v) {
    const t = (TW[state.wallpaper] ||= {});
    if (v == null) delete t[k]; else t[k] = v;
    store.set('crackedui-tweaks', JSON.stringify(TW));
    applyLook();
  }

  const panel = document.createElement('section');
  panel.className = 'panel glass studio'; panel.id = 'studio'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'studio-h');
  panel.innerHTML = `
    <header class="st-head"><div><h2 id="studio-h">Customize</h2><p class="st-for"></p></div>
      <button class="icon-btn st-close" aria-label="Close">${svg('close')}</button></header>
    <h3 id="st-acc-l">Accent</h3>
    <div class="st-acc" role="radiogroup" aria-labelledby="st-acc-l">
      <button role="radio" data-v="" class="st-sw st-tpl" aria-label="Template colour" title="Template colour"></button>
      ${ACCENTS.map((c) => `<button role="radio" data-v="${c}" class="st-sw" style="--c:${c}" aria-label="${c}" title="${c}"></button>`).join('')}
      <label class="st-sw st-pick" title="Any colour"><input type="color" aria-label="Pick any colour"></label>
    </div>
    <h3 id="st-bar-l">Top bar</h3>
    <div class="seg st-seg3" role="radiogroup" aria-labelledby="st-bar-l" data-k="bar">
      ${BARS.map(([k, n]) => `<button role="radio" data-v="${k}"><i class="bar-ic bar-${k}" aria-hidden="true"></i>${n}</button>`).join('')}</div>
    <h3 id="st-w-l">Desktop widget</h3>
    <div class="seg st-seg3" role="radiogroup" aria-labelledby="st-w-l" data-k="widget">
      ${WIDGETS.map(([k, n]) => `<button role="radio" data-v="${k}">${n}</button>`).join('')}</div>
    <h3 id="st-f-l">Font</h3>
    <div class="seg" role="radiogroup" aria-labelledby="st-f-l" data-k="font">
      ${FONT_OPTS.map(([k, n, f]) => `<button role="radio" data-v="${k}"><b style="font-family:${f}" aria-hidden="true">Aa</b>${n}</button>`).join('')}</div>
    <h3>Windows</h3>
    <div class="slider-row"><label for="st-radius">Corners</label><input id="st-radius" type="range" min="0" max="24" data-k="radius"><output></output></div>
    <div class="slider-row"><label for="st-opacity">Opacity</label><input id="st-opacity" type="range" min="40" max="100" data-k="opacity"><output></output></div>
    <div class="slider-row"><label for="st-blur">Blur</label><input id="st-blur" type="range" min="0" max="40" data-k="blur"><output></output></div>
    <footer class="st-foot"><button class="ai-btn st-reset">Reset this template</button></footer>`;
  document.body.append(panel);
  const acc = $('.st-acc', panel), pick = $('.st-pick input', panel);

  radios(acc, (v) => setTweak('accent', v || null));
  pick.addEventListener('input', () => setTweak('accent', pick.value.toLowerCase()));
  $$('.seg[data-k]', panel).forEach((g) => radios(g, (v) => setTweak(g.dataset.k, v)));
  $$('input[type=range][data-k]', panel).forEach((r) => r.addEventListener('input', () => setTweak(r.dataset.k, +r.value)));
  $('.st-reset', panel).addEventListener('click', () => { delete TW[state.wallpaper]; store.set('crackedui-tweaks', JSON.stringify(TW)); applyLook(); hud(`${themeName()} reset`); $('.st-close', panel).focus(); });
  $('.st-close', panel).addEventListener('click', () => closeStudio(true));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeStudio(true); } });
  document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !e.target.closest('[data-studio-open]')) closeStudio(false); });

  function sync() {
    const t = tw(), th = theme(), tpl = WALLPAPERS[state.wallpaper];
    $('.st-for', panel).textContent = `Saved for ${themeName()}`;
    const tplAcc = th.accent || '#5cd2ff';
    $('.st-tpl', panel).style.setProperty('--c', tplAcc);
    const custom = !!t.accent && !ACCENTS.includes(t.accent);
    check(acc, custom ? null : t.accent || '');
    if (custom) reach(acc);
    $('.st-pick', panel).classList.toggle('on', custom);
    $('.st-pick', panel).style.setProperty('--c', custom ? t.accent : 'transparent');
    pick.value = t.accent || tplAcc;
    const now = { bar: t.bar || tpl?.bar || 'pill', widget: t.widget || tpl?.widget || 'none', font: t.font || th.font || 'system' };
    $$('.seg[data-k]', panel).forEach((g) => check(g, now[g.dataset.k]));
    const nums = { radius: t.radius ?? th.radius ?? 14, opacity: t.opacity ?? 76, blur: t.blur ?? th.blur ?? 24 };
    $$('input[type=range][data-k]', panel).forEach((r) => {
      const v = nums[r.dataset.k];
      r.value = v; r.style.setProperty('--p', `${((v - r.min) / (r.max - r.min)) * 100}%`);
      r.nextElementSibling.textContent = r.dataset.k === 'opacity' ? `${v}%` : `${v}px`;
    });
    $('.st-reset', panel).disabled = !Object.keys(t).length;
  }

  let returnTo = null;
  function openStudio() {
    if (panel.classList.contains('open')) return;
    returnTo = document.activeElement;
    closePanel(false);
    sync();
    showEl(panel);
    ($('[role=radio][tabindex="0"]', panel) || $('.st-close', panel)).focus({ preventScroll: true });
  }
  function closeStudio(restore) {
    if (!panel.classList.contains('open')) return;
    hideEl(panel);
    if (restore) (returnTo?.isConnected && !returnTo.closest('[hidden]') ? returnTo : $('#status-btn')).focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-studio-open]')) openStudio(); });

  /* launcher entries: focus controls, quick task capture, Customize */
  function extraCommands() {
    const list = [{ group: 'Actions', label: 'Customize look', icon: 'studio', run: openStudio }];
    if (F.phase === 'idle') list.push({ group: 'Focus', label: `Start a ${F.mins} min focus`, icon: 'focus', run: () => { start(); showFocusApp(); } });
    else list.push(
      { group: 'Focus', label: F.paused ? 'Resume focus' : 'Pause focus', icon: F.paused ? 'play' : 'pause', run: () => (F.paused ? resume() : pause()) },
      { group: 'Focus', label: 'Stop focus', icon: 'close', run: () => stop('Focus stopped') },
    );
    const q = lnInput.value.trim();
    if (q.length >= 2) list.push({ group: 'Tasks', label: `Add task: ${q}`, icon: 'tasks', run: () => { addTask(q); hud('Task added'); } });
    return list;
  }

  addEventListener('storage', (e) => {
    if (e.key === 'crackedui-focus') { Object.assign(F, load('crackedui-focus', {})); paint(); }
    if (e.key === 'crackedui-tasks') { const t = load('crackedui-tasks', []); if (Array.isArray(t)) { tasks = t.filter((x) => x && typeof x.t === 'string' && Number.isInteger(x.id)); taskViews.forEach((v) => v.paint()); } }
    if (e.key === 'crackedui-tweaks') { const t = load('crackedui-tweaks', {}); for (const k of Object.keys(TW)) delete TW[k]; if (t && typeof t === 'object') Object.assign(TW, t); cleanTW(); applyLook(); }
  });

  window.CrackedStudio = { tweaks: tw, apply, open: openStudio, commands: extraCommands };
  window.CrackedFocus = { paint, start, pause, resume, stop, state: F, addTask, progress, today, watch: (v) => views.add(v), unwatch: (v) => views.delete(v) };
})();
