/* Phone mode: when the device is Android or iOS, the shell follows a phone's rules instead of a desktop's.
   Phone apps only (desktop tools stay on the computer), one at a time, full screen, no window bars; the top bar is a status bar.
   Android: CrackedUI is the launcher, so its home screen has the widget, a search bar, a dock of five and an app drawer
   (swipe up, or the grid button), with Back, Home and Recents. iOS: Apple keeps the home screen, so this is a preview of yours
   with CrackedUI's widget, wallpaper and icons, a dock of four and the home bar (tap for Home, drag up for open apps).
   Classic script after onboard.js; app.js calls window.CrackedPhone from computeRects, applyZ, syncDock, openApp and the launcher. */
(() => {
  const html = document.documentElement;
  const os = () => html.dataset.os;
  const on = () => os() === 'android' || os() === 'ios';
  const STATUS = 30, NAV = { android: 44, ios: 24 }; // px; phone.css reads them as --ph-status and --ph-nav
  Object.assign(P, {
    phback: '<path d="M16 5.5v13L6.5 12z"/>',
    phhome: '<circle cx="12" cy="12" r="6.5"/>',
    phrecent: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
    phgrid: '<circle cx="7" cy="7" r="1.6"/><circle cx="12" cy="7" r="1.6"/><circle cx="17" cy="7" r="1.6"/><circle cx="7" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="17" cy="12" r="1.6"/><circle cx="7" cy="17" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/>',
  });

  /* ---------- which apps a phone has ---------- */
  const DESKTOP_ONLY = new Set(['terminal', 'files', 'monitor', 'reflex']); // desktop tools: no phone version
  const PHONE_APPS = APPS.filter((a) => !DESKTOP_ONLY.has(a.id));
  const DOCK = { android: ['hub', 'notes', 'tasks', 'music', 'settings'], ios: ['hub', 'notes', 'music', 'settings'] };
  const label = (a) => (a.id === 'hub' ? 'CrackedUI' : a.name); // Studio is the CrackedUI app itself on a phone
  const blocked = (id) => on() && DESKTOP_ONLY.has(id);
  const refuse = (id) => { hud(`${APP[id].name} is a desktop app`); }; // start-up and templates open nothing on a phone, so this only answers a request
  const icon = (a) => `<li><button class="ph-app-btn" data-open="${a.id}"><span class="ph-ic" style="background:${a.bg};color:${a.fg}">${svg(a.id)}</span><span class="ph-lbl">${esc(label(a))}</span></button></li>`;

  const live = (w) => !w.minimized && !w.closing;
  // every open app fills the screen between the status bar and the navigation
  function rects(ws) {
    const a = { x: 0, y: STATUS, w: innerWidth, h: innerHeight - STATUS - NAV[os()] }, m = new Map();
    for (const w of ws.order) if (live(w)) m.set(w, { ...a });
    return m;
  }
  const top = () => { const f = cur().focused; return f && live(f) ? f : null; };
  const home = () => { closeOv(); for (const w of cur().order.filter(live)) minimizeWin(w); };
  const back = () => { if (ov) return closeOv(); const f = top(); if (f) minimizeWin(f); }; // the app stays in Recents, like Android
  const launch = (id) => { closeOv(false); const w = openApp(id); if (w) focusWin(w, { kbd: true }); };

  /* ---------- overlays: open apps and the app drawer; everything behind them is inert ---------- */
  let ov = null, ovFrom = null, ovInert = [];
  function openOv(kind, label) {
    closeOv(false);
    ovFrom = document.activeElement;
    ovInert = [...document.body.children].filter((n) => n !== nav && !n.inert);
    for (const n of ovInert) n.inert = true;
    ov = document.createElement('div');
    ov.className = `ph-ov ph-${kind}`; ov.dataset.kind = kind;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', label);
    document.body.append(ov);
    return ov;
  }
  function closeOv(refocus = true) {
    if (!ov) return;
    ov.remove(); ov = null;
    for (const n of ovInert) n.inert = false;
    ovInert = [];
    if (refocus && ovFrom?.isConnected) ovFrom.focus({ preventScroll: true });
  }
  const isOpen = (kind) => ov?.dataset.kind === kind;

  function paintSw() {
    const list = cur().order.filter((w) => !w.closing && !DESKTOP_ONLY.has(w.app.id));
    ov.innerHTML = `<h2 class="ph-ov-h ph-sw-h" tabindex="-1">Open apps</h2>${list.length
      ? `<ul class="ph-sw-list">${list.map((w) => `<li><button class="ph-card" data-id="${w.id}"><span class="win-glyph" style="background:${w.app.bg};color:${w.app.fg}">${svg(w.app.id)}</span><b>${esc(label(w.app))}</b></button><button class="ph-x" data-x="${w.id}" aria-label="Close ${esc(label(w.app))}">${svg('close')}</button></li>`).join('')}</ul>
        <button class="ph-clear">Close all</button>`
      : '<p class="ph-sw-none">No open apps</p>'}`;
    (ov.querySelector('.ph-card') || ov.querySelector('.ph-sw-h')).focus();
  }
  function openSw() {
    openOv('sw', 'Open apps');
    paintSw();
    ov.addEventListener('click', (e) => {
      const card = e.target.closest('[data-id]'), x = e.target.closest('[data-x]');
      const find = (id) => cur().order.find((w) => w.id === +id);
      if (x) { const w = find(x.dataset.x); if (w) closeWin(w); return paintSw(); }
      if (card) { const w = find(card.dataset.id); closeOv(false); if (w) { if (w.minimized) restoreWin(w); focusWin(w, { kbd: true }); } return; }
      if (e.target.closest('.ph-clear')) { for (const w of [...cur().order]) if (!DESKTOP_ONLY.has(w.app.id)) closeWin(w); return closeOv(); }
      if (e.target === ov) closeOv();
    });
  }
  const recents = () => (isOpen('sw') ? closeOv() : openSw());

  // Android's app drawer: every phone app, A to Z, with a filter
  function openDrawer() {
    const all = [...PHONE_APPS].sort((a, b) => label(a).localeCompare(label(b)));
    openOv('drawer', 'All apps');
    ov.innerHTML = `<h2 class="ph-ov-h">All apps</h2><label class="ph-filter">${svg('search')}<input type="search" placeholder="Search apps" aria-label="Search apps" autocomplete="off"></label><ul class="ph-grid">${all.map(icon).join('')}</ul>`;
    const input = ov.querySelector('input');
    input.addEventListener('input', () => { const q = input.value.trim().toLowerCase(); for (const li of ov.querySelectorAll('.ph-grid li')) li.hidden = !!q && !li.textContent.toLowerCase().includes(q); });
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) launch(b.dataset.open); else if (e.target === ov) closeOv(); });
    input.focus();
  }

  document.addEventListener('keydown', (e) => {
    if (ov && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeOv(); return; }
    // a phone has one set of open apps: no workspace shortcuts that would hide running apps
    if (on() && (e.altKey || e.metaKey) && /^Digit[1-4]$/.test(e.code)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---------- the home screen ---------- */
  let homeEl = null, hy = null; // hy: where a swipe up on the Android home screen started
  function paintHome() {
    if (!on()) { homeEl?.remove(); homeEl = null; return; }
    if (homeEl?.dataset.os === os()) return;
    homeEl?.remove();
    const ios = os() === 'ios';
    homeEl = document.createElement('div');
    homeEl.className = 'ph-home'; homeEl.dataset.os = os();
    homeEl.innerHTML = `${ios ? `<ul class="ph-grid" aria-label="Home screen">${PHONE_APPS.filter((a) => !DOCK.ios.includes(a.id)).map(icon).join('')}</ul>` : ''}
      <div class="ph-search"><button class="ph-find" data-ph="search">${svg('search')}<span>Search</span></button>${ios ? '' : `<button class="ph-all" data-ph="drawer" aria-label="All apps" title="All apps (or swipe up)">${svg('phgrid')}</button>`}</div>`;
    $('#desktop').before(homeEl);
    homeEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-open], [data-ph]');
      if (!b) return;
      if (b.dataset.open) launch(b.dataset.open);
      else if (b.dataset.ph === 'search') toggleLauncher();
      else if (b.dataset.ph === 'drawer') openDrawer();
    });
    if (!ios) {
      homeEl.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { hy = e.clientY; homeEl.setPointerCapture(e.pointerId); } });
      homeEl.addEventListener('pointermove', (e) => { if (hy !== null && hy - e.clientY > 40) { hy = null; openDrawer(); } });
      homeEl.addEventListener('pointerup', () => { hy = null; });
    }
  }

  // the dock holds the phone's favourites: five on Android, four on iOS; no search tile, no desktop apps
  function paintDock() {
    const keep = on() ? new Set(DOCK[os()]) : null;
    for (const it of dock.items) it.el.classList.toggle('ph-off', !!keep && !keep.has(it.id));
    for (const it of dock.items) it.btn.tabIndex = -1;
    (dock.items.find((it) => !it.el.classList.contains('ph-off')) || dock.items[0]).btn.tabIndex = 0;
    measureDock(); dock.render();
  }

  /* ---------- navigation ---------- */
  let nav = null, y0 = null, dragged = false; // y0: where a drag on the iOS home bar started
  addEventListener('pointerup', () => { y0 = null; });
  function paintNav() {
    if (!on()) { nav?.remove(); nav = null; return; }
    if (nav?.dataset.os === os()) return;
    nav?.remove();
    nav = document.createElement('nav');
    nav.className = 'ph-nav'; nav.dataset.os = os(); nav.setAttribute('aria-label', 'Phone navigation');
    nav.innerHTML = os() === 'android'
      ? `<button data-ph="back" aria-label="Back" title="Back">${svg('phback')}</button><button data-ph="home" aria-label="Home" title="Home">${svg('phhome')}</button><button data-ph="recents" aria-label="Open apps" title="Open apps">${svg('phrecent')}</button>`
      : '<button class="ph-pill" data-ph="home" aria-label="Home. Drag up for open apps" title="Home (drag up for open apps)"></button>';
    document.body.append(nav);
    nav.addEventListener('pointerdown', (e) => { const pill = e.target.closest('.ph-pill'); if (pill) { y0 = e.clientY; dragged = false; pill.setPointerCapture(e.pointerId); } }); // capture: the drag soon leaves the thin bar
    nav.addEventListener('pointermove', (e) => { if (y0 !== null && y0 - e.clientY > 28 && !dragged) { dragged = true; y0 = null; if (!isOpen('sw')) openSw(); } });
    nav.addEventListener('click', (e) => {
      if (dragged) { dragged = false; return; } // the drag already opened the app list
      const act = e.target.closest('[data-ph]')?.dataset.ph;
      if (act === 'home') home(); else if (act === 'back') back(); else if (act === 'recents') recents();
    });
  }

  // called from syncDock: keeps the classes and the navigation in step with the open apps
  function sync() {
    const p = on();
    html.classList.toggle('phone', p);
    html.classList.toggle('ph-app', p && !!top());
    paintNav(); paintHome();
    if (!p) closeOv();
  }
  function enter() {
    html.style.setProperty('--ph-status', STATUS + 'px');
    html.style.setProperty('--ph-nav', (NAV[os()] || 0) + 'px');
    // one app on screen, the rest wait in the app list; desktop tools step aside (minimized, so nothing is lost)
    if (on()) for (const ws of workspaces) for (const w of ws.order) if (live(w) && (w !== ws.focused || DESKTOP_ONLY.has(w.app.id))) minimizeWin(w);
    sync(); paintDock();
    workspaces.forEach((ws) => relayout(ws));
  }
  document.addEventListener('crackedui:os', () => requestAnimationFrame(enter)); // onboard.js has set data-os by then
  window.CrackedPhone = { on, rects, sync, home, back, recents, blocked, refuse, drawer: openDrawer };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enter); else enter(); // after app.js's boot has built the dock
})();
