/* Study app (Today, Sounds, Exams, Cards), the Reflex aim trainer, and two desktop widgets: the Day dial and the Game HUD.
   Classic script after studio.js; uses app.js globals (MOUNT, P, state, store, svg, esc, $, $$, hud) and window.CrackedFocus.
   Everything is kept in localStorage; nothing leaves the browser. */
(() => {
  const load = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch { return d; } };
  const keep = (k, v) => store.set(k, JSON.stringify(v));
  const Fc = () => window.CrackedFocus;
  const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA');
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const daysUntil = (iso) => Math.round((new Date(iso + 'T00:00') - new Date(dayKey() + 'T00:00')) / 864e5);
  const fmtMin = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}` : `${m} min`);
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const isDay = (d) => ISO.test(d) && new Date(`${d}T12:00`).toLocaleDateString('en-CA') === d; // rejects 2026-99-99
  let uid = Date.now();
  const nid = () => ++uid;

  Object.assign(P, {
    rain: '<path d="M7 14.5a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5 3.3 3.3 0 0 1 0 6.5"/><path d="m9 17-1 2.5M13 16.5l-1 2.5M17 17l-1 2.5"/>',
    wave: '<path d="M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/>',
    wind: '<path d="M4 9h10a2.5 2.5 0 1 0-2.5-2.5M4 13h14a2.5 2.5 0 1 1-2.5 2.5M4 17h6"/>',
    fire: '<path d="M12 20.5c3.6 0 6-2.4 6-5.6 0-3.4-2.6-5-3.6-8.4-1.8 1.2-2.6 3-2.6 4.6-1-.6-1.6-1.6-1.8-2.8C8 10 6 12.4 6 15c0 3.1 2.4 5.5 6 5.5z"/>',
    cal: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  });

  /* =========================================================
     Study app
     ========================================================= */
  const GOALS = [30, 60, 120, 180, 240];
  const TABS = [['today', 'Today'], ['sounds', 'Sounds'], ['exams', 'Exams'], ['cards', 'Cards']];
  const S = Object.assign({ goal: 120, tab: 'today' }, load('crackedui-study', {}));
  if (!GOALS.includes(S.goal)) S.goal = 120;
  if (!TABS.some(([k]) => k === S.tab)) S.tab = 'today';
  const saveS = () => keep('crackedui-study', S);

  const cleanExam = (x) => x && typeof x.n === 'string' && isDay(x.d) && Number.isFinite(x.id);
  let exams = load('crackedui-exams', []);
  exams = Array.isArray(exams) ? exams.filter(cleanExam) : [];
  const saveExams = () => keep('crackedui-exams', exams);

  const INTERVAL = [0, 1, 2, 4, 8, 16]; // days until a card comes back, by how many times in a row you got it
  const cleanCard = (x) => x && typeof x.q === 'string' && typeof x.a === 'string' && Number.isFinite(x.id) && Number.isInteger(x.box) && x.box >= 0 && x.box < INTERVAL.length && isDay(x.due);
  let cards = load('crackedui-cards', null);
  if (!Array.isArray(cards)) cards = [
    { id: nid(), q: 'Click this card, or press Space, to flip it.', a: 'Then choose Got it or Again. Got it brings it back in 1, 2, 4, 8, then 16 days.', box: 0, due: dayKey(), t: 0 },
    { id: nid(), q: 'Where do your own cards go?', a: 'Open "Add cards" below. They stay in this browser.', box: 0, due: dayKey(), t: 1 },
  ];
  cards = cards.filter(cleanCard);
  const saveCards = () => keep('crackedui-cards', cards);
  const dueCards = () => cards.filter((c) => c.due <= dayKey()).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : (a.t || 0) - (b.t || 0)));

  /* ambient sounds, made in the browser from noise: no files, no network */
  const SOUNDS = [['rain', 'Rain', 'Also falls on the lake', 'rain'], ['brown', 'Brown noise', 'Deep and steady', 'wave'], ['wind', 'Wind', 'Slow gusts', 'wind'], ['fire', 'Fireplace', 'Low crackle', 'fire']];
  const vols = Object.assign({ rain: 60, brown: 40, wind: 40, fire: 50 }, load('crackedui-sounds', {}));
  for (const [k] of SOUNDS) if (!Number.isInteger(vols[k]) || vols[k] < 0 || vols[k] > 100) vols[k] = 50;
  let ac, master;
  const bufs = {}, playing = {};
  function audio() {
    if (!ac) { ac = new AudioContext(); master = ac.createGain(); master.connect(ac.destination); }
    ac.resume?.();
    master.gain.value = state.volume / 100;
    return ac;
  }
  // follow the Quick settings volume slider while sounds play
  document.addEventListener('input', (e) => { if (master && e.target.dataset?.bind === 'volume') master.gain.value = state.volume / 100; });
  function makeBuffer(kind) {
    const sr = ac.sampleRate, N = Math.round(sr * 8), X = Math.round(sr * 0.5), raw = new Float32Array(N + X);
    let b = 0, lp = 0, lp2 = 0, drop = 0, dropF = 0, ph = 0, crack = 0;
    for (let i = 0; i < N + X; i++) {
      const w = Math.random() * 2 - 1;
      b = (b + 0.02 * w) / 1.02; // brown noise: integrated white noise that leaks back to zero
      if (kind === 'brown') raw[i] = b * 3.5;
      else if (kind === 'rain') {
        lp += (w - lp) * 0.12;
        if (Math.random() < 0.0005) { drop = 0.25 + Math.random() * 0.5; dropF = (1800 + Math.random() * 3000) / sr; }
        ph += dropF; drop *= 0.996;
        raw[i] = (w - lp) * 0.32 + b * 0.6 + Math.sin(ph * 6.2832) * drop * 0.25;
      } else if (kind === 'wind') {
        lp2 += (b - lp2) * 0.04;
        const amp = 0.55 + 0.45 * Math.sin((i / N) * 6.2832 * 2 + 0.6 * Math.sin((i / N) * 6.2832 * 3));
        raw[i] = (b - lp2 * 0.7) * amp * 4.5;
      } else { // fire: a low rumble and sharp crackles
        lp2 += (b - lp2) * 0.08;
        if (Math.random() < 0.0004) crack = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.7);
        crack *= 0.93;
        raw[i] = lp2 * 3 + crack * w * 0.9;
      }
    }
    const buf = ac.createBuffer(1, N, sr), out = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < N; i++) { out[i] = i < X ? raw[i] * (i / X) + raw[N + i] * (1 - i / X) : raw[i]; peak = Math.max(peak, Math.abs(out[i])); } // cross-fade the loop seam
    for (let i = 0; i < N; i++) out[i] *= 0.9 / (peak || 1);
    return buf;
  }
  function soundOn(id) {
    try {
      audio();
      bufs[id] ||= makeBuffer(id);
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = bufs[id]; src.loop = true;
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, (vols[id] / 100) ** 2), ac.currentTime + 0.8);
      src.connect(g).connect(master); src.start();
      playing[id] = { src, g };
    } catch { hud('Sound is not available here'); }
  }
  function soundOff(id) {
    const p = playing[id];
    if (!p) return;
    delete playing[id];
    p.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
    p.src.stop(ac.currentTime + 0.8);
  }
  const setVol = (id, v) => { vols[id] = v; keep('crackedui-sounds', vols); const p = playing[id]; if (p) p.g.gain.setTargetAtTime(Math.max(0.0001, (v / 100) ** 2), ac.currentTime, 0.1); };

  function streak() {
    const h = Fc()?.state.hist || {};
    let d = new Date(), n = 0;
    if (!h[dayKey(d)]) d = addDays(d, -1); // nothing yet today: the streak still counts up to yesterday
    while (h[dayKey(d)] > 0) { n++; d = addDays(d, -1); }
    return n;
  }

  let sdN = 0;
  const mounted = new Map(); // open Study window -> its tab switcher and painter
  MOUNT.study = (win, body) => {
    const pre = `sd${++sdN}`, tabId = (k) => `${pre}-${k}`;
    body.innerHTML = `<div class="sd">
      <div class="sd-tabs" role="tablist" aria-label="Study">${TABS.map(([k, n]) => `<button role="tab" id="${tabId(k)}-t" aria-controls="${tabId(k)}" data-k="${k}">${n}</button>`).join('')}</div>
      <section class="sd-panel sd-today" role="tabpanel" id="${tabId('today')}" aria-labelledby="${tabId('today')}-t">
        <div class="sd-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="sd-track" cx="60" cy="60" r="52"/><circle class="sd-arc" cx="60" cy="60" r="52" pathLength="100"/></svg>
          <div class="sd-ring-in"><b class="sd-min">0</b><span class="sd-of"></span></div></div>
        <div class="sd-side">
          <div class="sd-stats"><div><b data-s="sess">0</b><span>sessions today</span></div><div><b data-s="streak">0</b><span>day streak</span></div><div><b data-s="week">0</b><span>this week</span></div></div>
          <div class="sd-goal"><span id="${tabId('g')}">Daily goal</span><div class="seg sd-seg" role="radiogroup" aria-labelledby="${tabId('g')}">${GOALS.map((g) => `<button role="radio" data-v="${g}">${g < 60 ? g + 'm' : g / 60 + 'h'}</button>`).join('')}</div></div>
          <button class="ai-btn sd-start">${svg('play')}<span>Start a focus session</span></button>
          <p class="sd-next"></p>
        </div>
        <figure class="sd-week"><figcaption>Last 7 days</figcaption><div class="sd-bars"></div></figure>
      </section>
      <section class="sd-panel sd-sounds" role="tabpanel" id="${tabId('sounds')}" aria-labelledby="${tabId('sounds')}-t" hidden>
        <div class="snd-grid">${SOUNDS.map(([k, n, sub, ic]) => `<div class="snd" data-k="${k}">
          <button class="snd-tog" aria-pressed="false"><span class="snd-ic">${svg(ic)}</span><span class="snd-t"><b>${n}</b><small>${sub}</small></span><span class="snd-eq" aria-hidden="true"><i></i><i></i><i></i></span></button>
          <input type="range" min="0" max="100" value="${vols[k]}" aria-label="${n} volume"></div>`).join('')}</div>
        <p class="sd-hint">Mix as many as you like. They are made here from noise and stop when the last Study window closes.</p>
      </section>
      <section class="sd-panel sd-exams" role="tabpanel" id="${tabId('exams')}" aria-labelledby="${tabId('exams')}-t" hidden>
        <form class="sd-add ex-add"><input name="n" maxlength="60" required placeholder="Exam or deadline" aria-label="Exam or deadline name"><input name="d" type="date" required aria-label="Date"><button class="ai-btn">${svg('plus')}<span>Add</span></button></form>
        <ul class="ex-list" aria-label="Exams and deadlines"></ul>
        <p class="sd-empty ex-empty">No exams yet. Add one and its countdown shows on Today.</p>
      </section>
      <section class="sd-panel sd-cards" role="tabpanel" id="${tabId('cards')}" aria-labelledby="${tabId('cards')}-t" hidden>
        <p class="cd-count" aria-live="polite"></p>
        <div class="cd-stage">
          <button class="cd-card"><span class="cd-in"><span class="cd-face cd-front"></span><span class="cd-face cd-back"></span></span></button>
          <p class="cd-none" hidden></p>
        </div>
        <div class="cd-acts" hidden><button class="ai-btn cd-again">Again</button><button class="ai-btn cd-got">${svg('check')}<span>Got it</span></button></div>
        <details class="cd-manage"><summary>Add cards</summary>
          <form class="sd-add cd-add"><input name="q" maxlength="140" required placeholder="Front: a question" aria-label="Card front"><input name="a" maxlength="200" required placeholder="Back: the answer" aria-label="Card back"><button class="ai-btn">${svg('plus')}<span>Add</span></button></form>
          <ul class="cd-list" aria-label="All cards"></ul>
        </details>
      </section>
    </div>`;
    const root = $('.sd', body), tabs = $$('[role=tab]', root);

    function showTab(k, focus) {
      S.tab = k; saveS();
      tabs.forEach((t) => { const on = t.dataset.k === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
      $$('.sd-panel', root).forEach((p) => { p.hidden = p.id !== tabId(k); });
      paint();
    }
    $('.sd-tabs', root).addEventListener('click', (e) => { const t = e.target.closest('[role=tab]'); if (t) showTab(t.dataset.k); });
    $('.sd-tabs', root).addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const i = TABS.findIndex(([k]) => k === S.tab);
      showTab(TABS[(i + d + TABS.length) % TABS.length][0], true);
    });

    /* Today */
    const seg = $('.sd-seg', root);
    seg.addEventListener('click', (e) => { const b = e.target.closest('[role=radio]'); if (b) { S.goal = +b.dataset.v; saveS(); paint(); } });
    seg.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      S.goal = GOALS[(GOALS.indexOf(S.goal) + d + GOALS.length) % GOALS.length]; saveS(); paint();
      $(`[data-v="${S.goal}"]`, seg).focus();
    });
    $('.sd-start', root).addEventListener('click', () => { const f = Fc(); if (f && f.state.phase === 'idle') f.start(); });
    function paintToday() {
      const F = Fc()?.state, hist = F?.hist || {}, today = F && F.day === dayKey(), mins = today ? F.minsDone : 0;
      $('.sd-min', root).textContent = mins;
      $('.sd-of', root).textContent = `of ${fmtMin(S.goal)} today`;
      $('.sd-arc', root).style.strokeDashoffset = 100 - Math.min(100, (mins / S.goal) * 100);
      root.classList.toggle('sd-met', mins >= S.goal);
      $('[data-s="sess"]', root).textContent = today ? F.done : 0;
      $('[data-s="streak"]', root).textContent = streak();
      let week = 0;
      const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6));
      const max = Math.max(S.goal, ...days.map((d) => hist[dayKey(d)] || 0));
      const bars = days.map((d, i) => {
        const m = hist[dayKey(d)] || 0, name = d.toLocaleDateString(undefined, { weekday: 'short' });
        week += m;
        return `<div class="sd-bar${i === 6 ? ' now' : ''}${m >= S.goal ? ' met' : ''}" style="--h:${Math.round((m / max) * 100)}%"><i></i><span aria-hidden="true">${esc(name.slice(0, 2))}</span><span class="sr">${esc(name)}: ${m} minutes</span></div>`;
      });
      $('.sd-bars', root).innerHTML = bars.join('') + `<div class="sd-goal-line" style="--g:${Math.round((S.goal / max) * 100)}%" aria-hidden="true"></div>`;
      $('[data-s="week"]', root).textContent = fmtMin(week);
      $$('[role=radio]', seg).forEach((b) => { const on = +b.dataset.v === S.goal; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
      const next = exams.filter((x) => daysUntil(x.d) >= 0).sort((a, b) => (a.d < b.d ? -1 : 1))[0];
      const n = next ? daysUntil(next.d) : 0;
      $('.sd-next', root).innerHTML = next ? `${svg('cal')}<span><b>${esc(next.n)}</b> ${n === 0 ? 'is today' : `in ${n} day${n === 1 ? '' : 's'}`}</span>` : '';
      const run = F && F.phase !== 'idle';
      $('.sd-start span', root).textContent = run ? 'Session running' : 'Start a focus session';
      $('.sd-start', root).disabled = !!run;
    }

    /* Sounds */
    const snds = $$('.snd', root);
    const paintSounds = () => snds.forEach((el) => { const on = !!playing[el.dataset.k]; el.classList.toggle('on', on); $('.snd-tog', el).setAttribute('aria-pressed', on); });
    snds.forEach((el) => {
      const k = el.dataset.k, range = $('input', el);
      const fill = () => range.style.setProperty('--p', `${range.value}%`);
      fill();
      $('.snd-tog', el).addEventListener('click', () => { if (playing[k]) soundOff(k); else soundOn(k); paintSounds(); });
      range.addEventListener('input', () => { setVol(k, +range.value); fill(); });
    });

    /* Exams */
    const exForm = $('.ex-add', root);
    exForm.d.min = dayKey();
    exForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = exForm.n.value.trim(), d = exForm.d.value;
      if (!n || !isDay(d)) return;
      exams.push({ id: nid(), n: n.slice(0, 60), d }); saveExams();
      exForm.reset(); exForm.n.focus(); paint();
      const left = daysUntil(d);
      hud(left === 0 ? `${n}: today` : `${n}: ${left} day${left === 1 ? '' : 's'} to go`);
    });
    $('.ex-list', root).addEventListener('click', (e) => {
      const b = e.target.closest('.ex-del');
      if (!b) return;
      exams = exams.filter((x) => x.id !== +b.dataset.id); saveExams(); paint();
      exForm.n.focus();
    });
    function paintExams() {
      const list = [...exams].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
      $('.ex-list', root).innerHTML = list.map((x) => {
        const n = daysUntil(x.d), cls = n < 0 ? 'past' : n <= 3 ? 'soon' : n <= 7 ? 'near' : '';
        const big = n < 0 ? svg('check') : n === 0 ? 'Today' : n;
        const unit = n < 0 ? `${-n}d ago` : n === 0 ? '' : n === 1 ? 'day' : 'days';
        const date = new Date(x.d + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
        return `<li class="ex ${cls}"><span class="ex-d"><b>${big}</b><small>${unit}</small></span><span class="ex-m"><b>${esc(x.n)}</b><small>${esc(date)}</small></span><button class="icon-btn ex-del" data-id="${x.id}" aria-label="Delete ${esc(x.n)}">${svg('close')}</button></li>`;
      }).join('');
      $('.ex-empty', root).hidden = exams.length > 0;
    }

    /* Cards */
    const card = $('.cd-card', root), acts = $('.cd-acts', root);
    let flipped = false;
    card.addEventListener('click', () => { if (!dueCards().length) return; flipped = !flipped; paintCards(); });
    function grade(ok) {
      const c = dueCards()[0];
      if (!c) return;
      c.box = ok ? Math.min(c.box + 1, INTERVAL.length - 1) : 0;
      c.due = ok ? dayKey(addDays(new Date(), INTERVAL[c.box])) : dayKey();
      c.t = Date.now(); saveCards();
      flipped = false; paintCards();
      (dueCards().length ? card : $('.cd-manage summary', root)).focus();
    }
    $('.cd-again', root).addEventListener('click', () => grade(false));
    $('.cd-got', root).addEventListener('click', () => grade(true));
    const cdForm = $('.cd-add', root);
    cdForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = cdForm.q.value.trim(), a = cdForm.a.value.trim();
      if (!q || !a) return;
      cards.push({ id: nid(), q: q.slice(0, 140), a: a.slice(0, 200), box: 0, due: dayKey(), t: Date.now() }); saveCards();
      cdForm.reset(); cdForm.q.focus(); paintCards();
    });
    $('.cd-list', root).addEventListener('click', (e) => {
      const b = e.target.closest('.cd-del');
      if (!b) return;
      cards = cards.filter((x) => x.id !== +b.dataset.id); saveCards(); flipped = false; paintCards(); cdForm.q.focus();
    });
    function paintCards() {
      const due = dueCards(), c = due[0];
      $('.cd-count', root).textContent = `${due.length} due today · ${cards.length} card${cards.length === 1 ? '' : 's'}`;
      card.hidden = !c; acts.hidden = !c || !flipped;
      $('.cd-none', root).hidden = !!c;
      if (c) {
        $('.cd-front', root).textContent = c.q; $('.cd-back', root).textContent = c.a;
        card.classList.toggle('flipped', flipped);
        card.setAttribute('aria-label', flipped ? `Answer: ${c.a}` : `Question: ${c.q}. Press to see the answer`);
      } else {
        const next = [...cards].sort((a, b) => (a.due < b.due ? -1 : 1))[0];
        $('.cd-none', root).textContent = next ? `All caught up. The next card comes back ${next.due === dayKey(addDays(new Date(), 1)) ? 'tomorrow' : `on ${new Date(next.due + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}.` : 'No cards yet. Add your first one below.';
      }
      $('.cd-list', root).innerHTML = cards.map((x) => `<li><span><b>${esc(x.q)}</b><small>${esc(x.a)}</small></span><button class="icon-btn cd-del" data-id="${x.id}" aria-label="Delete card: ${esc(x.q)}">${svg('close')}</button></li>`).join('');
    }

    function paint() {
      if (S.tab === 'today') paintToday();
      else if (S.tab === 'sounds') paintSounds();
      else if (S.tab === 'exams') paintExams();
      else paintCards();
    }
    let lastSec = '';
    const view = { paint: () => { // the focus engine calls this twice a second while a session runs; Today only needs a minute tick
      const F = Fc()?.state, key = `${F?.phase}|${F?.done}|${F?.paused}`;
      if (S.tab === 'today' && key !== lastSec) { lastSec = key; paintToday(); }
    } };
    Fc()?.watch(view);
    const onStore = (e) => {
      if (e.key === 'crackedui-exams') { const v = load(e.key, []); exams = Array.isArray(v) ? v.filter(cleanExam) : []; paint(); }
      if (e.key === 'crackedui-cards') { const v = load(e.key, []); cards = Array.isArray(v) ? v.filter(cleanCard) : []; paint(); }
    };
    addEventListener('storage', onStore);
    showTab(S.tab);
    mounted.set(win, { showTab, paint });
    return () => {
      mounted.delete(win); Fc()?.unwatch(view); removeEventListener('storage', onStore);
      if (mounted.size) return; // sounds keep going while another Study window is open
      const on = Object.keys(playing);
      on.forEach(soundOff);
      if (on.length) hud('Sounds stopped with the last Study window');
    };
  };

  // for template packages (packs.js): open a tab, switch a sound
  window.CrackedStudy = {
    open(tab) {
      if (!TABS.some(([k]) => k === tab)) return;
      S.tab = tab; saveS();
      for (const [i, ws] of workspaces.entries()) {
        const w = ws.order.find((x) => x.app.id === 'study' && !x.closing);
        if (!w) continue;
        if (i !== state.ws) switchWs(i);
        if (w.minimized) restoreWin(w);
        focusWin(w, { kbd: true });
        mounted.get(w)?.showTab(tab, true); // moves keyboard focus to the tab, so it is announced
        return;
      }
      openApp('study')?.body.querySelector('[role=tab][aria-selected=true]')?.focus({ preventScroll: true }); // a new window opens on S.tab
    },
    playing: (id) => !!playing[id],
    toggle(id) {
      if (!Object.hasOwn(vols, id)) return;
      const was = !!playing[id];
      if (was) soundOff(id); else soundOn(id);
      if (!was && !playing[id]) return; // soundOn already said why it could not play
      hud(`${id[0].toUpperCase() + id.slice(1)} ${playing[id] ? 'on' : 'off'}`);
      mounted.forEach((m) => m.paint());
    },
  };

  /* =========================================================
     Reflex: an aim trainer. 30 seconds, targets shrink, hit as many as you can.
     ========================================================= */
  const ROUND = 30000;
  MOUNT.reflex = (win, body) => {
    let best = load('crackedui-reflex', 0);
    if (!Number.isInteger(best) || best < 0) best = 0;
    body.innerHTML = `<div class="rx">
      <div class="rx-hud"><span><b data-r="hits">0</b>hits</span><span><b data-r="acc">–</b>accuracy</span><span><b data-r="ms">–</b>ms reaction</span><span class="rx-best"><b data-r="best">${best}</b>best</span></div>
      <div class="rx-time" aria-hidden="true"><i></i></div>
      <div class="rx-field">
        <div class="rx-start"><b class="rx-title">Reflex</b><p class="rx-res" aria-live="polite">Hit as many targets as you can in 30 seconds. They shrink, so be quick. Misses cost accuracy.</p><button class="ai-btn rx-go">${svg('play')}<span>Start</span></button></div>
      </div></div>`;
    const field = $('.rx-field', body), start = $('.rx-start', body), bar = $('.rx-time i', body);
    let run = false, hits = 0, miss = 0, gone = 0, sum = 0, target = null, born = 0, raf = 0, endT = 0;
    const out = (k, v) => { $(`[data-r="${k}"]`, body).textContent = v; };
    const accOf = () => (hits + miss + gone ? Math.round((hits / (hits + miss + gone)) * 100) : 0);
    function stats() {
      out('hits', hits);
      out('acc', hits + miss + gone ? `${accOf()}%` : '–');
      out('ms', hits ? Math.round(sum / hits) : '–');
    }
    function spawn() {
      target?.remove();
      const r = field.getBoundingClientRect(), size = 56, pad = 12;
      const life = Math.max(650, 1400 - hits * 22); // quicker as you get better
      target = document.createElement('span');
      target.className = 'rx-t';
      target.style.cssText = `left:${pad + Math.random() * Math.max(1, r.width - size - pad * 2)}px;top:${pad + Math.random() * Math.max(1, r.height - size - pad * 2)}px;--life:${life}ms`;
      target.addEventListener('animationend', (e) => { if (!run || e.target !== target || e.animationName !== 'rx-life') return; gone++; stats(); spawn(); });
      field.append(target);
      born = performance.now();
    }
    function mark(x, y, cls) {
      const m = document.createElement('span');
      m.className = cls; m.style.left = `${x}px`; m.style.top = `${y}px`;
      m.addEventListener('animationend', () => m.remove());
      setTimeout(() => m.remove(), 700); // reduced motion has no animation to end
      field.append(m);
    }
    field.addEventListener('pointerdown', (e) => {
      if (!run || e.button !== 0) return;
      const r = field.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (e.target === target) { hits++; sum += performance.now() - born; mark(x, y, 'rx-hit'); spawn(); }
      else { miss++; mark(x, y, 'rx-miss'); }
      stats();
    });
    function tick(now) {
      raf = 0;
      if (!run) return;
      const left = Math.max(0, endT - now);
      bar.style.transform = `scaleX(${left / ROUND})`;
      if (left <= 0) return finish();
      raf = requestAnimationFrame(tick);
    }
    function begin() {
      run = true; hits = miss = gone = sum = 0; stats();
      start.hidden = true; field.classList.add('live');
      endT = performance.now() + ROUND;
      spawn(); raf = requestAnimationFrame(tick);
    }
    function finish(fair = true) {
      run = false; target?.remove(); target = null; field.classList.remove('live');
      bar.style.transform = 'scaleX(0)';
      const isBest = fair && hits > best; // a round cut short by hiding the tab never sets a best
      if (isBest) { best = hits; keep('crackedui-reflex', best); out('best', best); }
      $('.rx-title', body).textContent = isBest ? 'New best' : fair ? 'Round over' : 'Round stopped';
      $('.rx-res', body).textContent = `${hits} hits, ${accOf()}% accuracy${hits ? `, ${Math.round(sum / hits)} ms average reaction` : ''}.`;
      $('.rx-go span', body).textContent = 'Play again';
      start.hidden = false; $('.rx-go', body).focus();
    }
    $('.rx-go', body).addEventListener('click', begin);
    const onHide = () => { if (document.hidden && run) finish(false); }; // a round you could not see is not a fair round
    document.addEventListener('visibilitychange', onHide);
    return () => { run = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onHide); };
  };

  /* =========================================================
     Widgets: renderWidget() in app.js calls widget(kind, el) after it fills the element
     ========================================================= */
  let wStop = () => {};
  function widget(kind, el) {
    wStop(); wStop = () => {};
    if (kind === 'hud') wStop = gameHud(el);
    else if (kind === 'dial') wStop = dayDial(el);
  }

  // real numbers only: frames this page draws, a round trip to this server, this page's memory where the browser reports it
  function gameHud(el) {
    el.innerHTML = `<span class="hud-fps"><b data-h="fps">--</b><small>fps</small><canvas width="64" height="18"></canvas></span><span><b data-h="ms">--</b><small>ms frame</small></span><span><b data-h="ping">--</b><small>ms ping</small></span>${performance.memory ? '<span><b data-h="mem">--</b><small>MB</small></span>' : ''}`;
    el.setAttribute('aria-hidden', 'true'); // numbers that change twice a second would chatter in a screen reader
    const cv = $('canvas', el), g = cv.getContext('2d'), times = [];
    let raf = 0, prev = 0, frames = 0, acc = 0, lastPaint = 0, pingT = 0, dead = false;
    const set = (k, v) => { const b = $(`[data-h="${k}"]`, el); if (b) b.textContent = v; };
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (prev) { const dt = now - prev; times.push(dt); if (times.length > 64) times.shift(); frames++; acc += dt; }
      prev = now;
      if (now - lastPaint > 500 && frames) {
        set('fps', Math.round((frames * 1000) / acc)); set('ms', (acc / frames).toFixed(1));
        frames = 0; acc = 0; lastPaint = now;
        if (performance.memory) set('mem', Math.round(performance.memory.usedJSHeapSize / 1048576));
        g.clearRect(0, 0, 64, 18); g.fillStyle = getComputedStyle(el).color;
        times.forEach((t, i) => { const h = Math.max(1, Math.min(18, (t / 50) * 18)); g.globalAlpha = t > 25 ? 1 : 0.5; g.fillRect(i, 18 - h, 1, h); });
        g.globalAlpha = 1;
      }
    }
    const visible = () => { cancelAnimationFrame(raf); prev = 0; if (!document.hidden && !dead) raf = requestAnimationFrame(loop); };
    async function ping() {
      if (dead || document.hidden) return;
      const t = performance.now();
      try { await fetch(`/assets/crackedui-icon.svg?ping=${Date.now()}`, { cache: 'no-store' }); if (!dead) set('ping', Math.max(1, Math.round(performance.now() - t))); } catch { set('ping', '--'); }
    }
    document.addEventListener('visibilitychange', visible);
    visible(); ping(); pingT = setInterval(ping, 5000);
    return () => { dead = true; cancelAnimationFrame(raf); clearInterval(pingT); document.removeEventListener('visibilitychange', visible); el.removeAttribute('aria-hidden'); };
  }

  // a 24-hour dial: noon at the top, daytime shaded, today's focus sessions drawn as arcs, a dot for now
  function dayDial(el) {
    const C = 100, R = 80;
    const ang = (h) => (h / 24) * Math.PI * 2 + Math.PI / 2;
    const pt = (r, h) => [C + r * Math.cos(ang(h)), C + r * Math.sin(ang(h))].map((v) => v.toFixed(2));
    const arc = (r, h1, h2) => { const [x1, y1] = pt(r, h1), [x2, y2] = pt(r, h2); return `M${x1} ${y1}A${r} ${r} 0 ${h2 - h1 > 12 ? 1 : 0} 1 ${x2} ${y2}`; };
    const hrs = (ms) => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60; };
    let key = '';
    function paint() {
      const now = new Date(), h = now.getHours() + now.getMinutes() / 60, F = Fc()?.state;
      const mid = new Date(now); mid.setHours(0, 0, 0, 0);
      const runs = (F?.log || []).filter(([, e]) => e > mid.getTime()).map(([s, e]) => [hrs(Math.max(s, mid.getTime())), hrs(e)]);
      if (F && F.phase === 'work') runs.push([hrs(Math.max(mid.getTime(), F.end - F.len)), hrs(F.paused ? F.end - F.left : Date.now())]);
      const mins = F && F.day === dayKey() ? F.minsDone : 0;
      const k = `${now.getHours()}:${now.getMinutes()}|${runs.length}|${mins}|${F?.phase}`;
      if (k === key) return; // the focus engine calls this often; redraw only when something shows a change
      key = k;
      const ticks = Array.from({ length: 24 }, (_, i) => { const big = i % 6 === 0, [x1, y1] = pt(R + 8, i), [x2, y2] = pt(R + (big ? 15 : 11), i); return `<path class="dl-tick${big ? ' big' : ''}" d="M${x1} ${y1}L${x2} ${y2}"/>`; }).join('');
      const labels = [[0, '0'], [6, '6'], [12, '12'], [18, '18']].map(([i, t]) => { const [x, y] = pt(R - 13, i); return `<text x="${x}" y="${y}" class="dl-lab">${t}</text>`; }).join('');
      const [nx, ny] = pt(R, h), day = h >= 6 && h < 18;
      const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      el.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">
        <circle class="dl-track" cx="100" cy="100" r="${R}"/>
        <path class="dl-day" d="${arc(R, 6, 18)}"/>
        ${runs.filter(([a, b]) => b - a > 0.02).map(([a, b]) => `<path class="dl-run" d="${arc(R, a, b)}"/>`).join('')}
        ${ticks}${labels}
        <circle class="dl-halo" cx="${nx}" cy="${ny}" r="11"/><circle class="dl-now${day ? ' sun' : ''}" cx="${nx}" cy="${ny}" r="${day ? 6 : 4.5}"/>
      </svg><div class="dl-in" aria-hidden="true"><b>${esc(time)}</b><span>${esc(now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' }))}</span><small>${mins ? `${fmtMin(mins)} focused` : 'No focus yet today'}</small></div>
      <span class="sr">${esc(time)}, ${mins} minutes focused today</span>`;
    }
    paint();
    const t = setInterval(() => { if (!document.hidden) paint(); }, 15000);
    const v = { paint };
    Fc()?.watch(v);
    return () => { clearInterval(t); Fc()?.unwatch(v); };
  }

  window.CrackedDesk = { widget, raining: () => (playing.rain ? vols.rain / 100 : 0) };
})();
