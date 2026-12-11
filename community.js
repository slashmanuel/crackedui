/* Discover: the first page of Studio's Community section (docs/community-plan.md, Stage 1).
   It lists only what exists: CrackedUI's built-in templates. No counts, ratings or creators that don't exist yet.
   Classic script after hub.js; uses app.js globals (WALLPAPERS, APP, P, state, setState, isCustom, themeName,
   applyTemplate, svg, esc, $, $$) and window.CrackedHub / window.CrackedPacks. */
(() => {
  Object.assign(P, { cmback: '<path d="m14.5 6-6 6 6 6"/>' });

  // the brief's category tree; built-in templates are all complete desktops, the rest open with publishing
  const CATS = [
    ['all', 'All'], ['setup', 'Complete desktops'], ['desktop', 'Desktop themes'], ['taskbar', 'Taskbars'], ['dock', 'Docks'],
    ['launcher', 'Launchers'], ['widgets', 'Widget packs'], ['cursor', 'Cursor packs'], ['icons', 'Icon packs'],
    ['wallpaper', 'Wallpaper packs'], ['windows', 'Window styles'], ['typography', 'Typography'], ['sounds', 'Sound packs'],
  ];
  const CAT = Object.fromEntries(CATS);
  const SCHEMES = [['all', 'All'], ['dark', 'Dark'], ['light', 'Light']];
  const items = () => Object.entries(WALLPAPERS).map(([id, w]) => {
    const parts = window.CrackedPacks?.describe(id) || [];
    return { id, w, kind: 'setup', img: w.img.replace(/\.svg$/, '.jpg'), parts, has: parts.filter(([, v]) => !v.startsWith('Not in')).length, text: [w.name, w.use, ...parts.filter(([, v]) => !v.startsWith('Not in')).flat()].join(' ').toLowerCase() };
  });
  const f = { cat: 'all', scheme: 'all', q: '' }; // filters last for the session
  let open = null, undo = null; // the detail page shown, and { item, from, name, layout, ratio } after an Apply
  // the look's name without throwing on a half-saved custom theme
  const nameNow = () => (isCustom() ? state.custom.name : WALLPAPERS[state.wallpaper]?.name) || 'your last look';

  const matches = (it, cat = f.cat) => (cat === 'all' || it.kind === cat) && (f.scheme === 'all' || it.w.theme.scheme === f.scheme) && (!f.q || it.text.includes(f.q.toLowerCase()));
  const radio = (v, label, on, extra = '') => `<button role="radio" data-v="${v}" aria-checked="${on}" tabindex="${on ? 0 : -1}">${label}${extra}</button>`;
  const by = '<span class="cm-by"><img class="cm-av" src="/assets/crackedui-icon.svg" alt="" width="16" height="16">CrackedUI</span>';
  const card = (it) => {
    const on = !isCustom() && state.wallpaper === it.id;
    return `<li><button class="cm-card" data-item="${it.id}"><img src="${it.img}" alt="" loading="lazy" decoding="async">
      <span class="cm-meta"><b>${esc(it.w.name)}</b><span class="cm-use">${esc(it.w.use)}</span>
      <span class="cm-line">${by}<span class="cm-tags">${it.w.theme.scheme === 'light' ? 'Light' : 'Dark'} · ${it.has} of ${it.parts.length} parts${on ? ' · <em>In use</em>' : ''}</span></span></span></button></li>`;
  };

  /* ---------- list ---------- */
  function listHTML() {
    return `<p class="cm-note">Only CrackedUI’s own templates are here for now. Publishing, reviews and creator pages open when accounts arrive.</p>
      <div class="cm-bar"><label class="cm-find">${svg('search')}<input type="search" placeholder="Search desktops and parts" aria-label="Search Discover" autocomplete="off" value="${esc(f.q)}"></label>
        <div class="cm-seg" role="radiogroup" aria-label="Colour scheme" data-group="scheme">${SCHEMES.map(([v, n]) => radio(v, n, f.scheme === v)).join('')}</div></div>
      <div class="cm-cats" role="radiogroup" aria-label="Category" data-group="cat">${CATS.map(([v, n]) => radio(v, esc(n), f.cat === v, ' <span class="cm-n"></span>')).join('')}</div>
      <p class="cm-count" role="status"></p><div class="cm-results"></div>`;
  }
  function paintResults(root) {
    const all = items(), shown = all.filter((it) => matches(it));
    for (const b of $$('[role=radio]', root)) {
      const g = b.closest('[data-group]').dataset.group, on = f[g] === b.dataset.v;
      b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
      if (g === 'cat') $('.cm-n', b).textContent = all.filter((it) => matches(it, b.dataset.v)).length;
    }
    const res = $('.cm-results', root);
    $('.cm-count', root).textContent = shown.length ? `${shown.length} ${shown.length === 1 ? 'desktop' : 'desktops'}` : 'Nothing to show';
    if (shown.length) { res.innerHTML = `<ul class="cm-grid">${shown.map(card).join('')}</ul>`; return; }
    const emptyCat = f.cat !== 'all' && !all.some((it) => it.kind === f.cat);
    res.innerHTML = `<div class="cm-empty"><p><b>${emptyCat ? `No ${esc(CAT[f.cat].toLowerCase())} yet` : `Nothing matches${f.q ? ` “${esc(f.q)}”` : ''}`}</b></p>
      <p class="hb-dim">${emptyCat ? 'They arrive when people can publish their own. Until then, every complete desktop here includes its own parts.' : 'Try another word, or show everything again.'}</p>
      <button class="ai-btn" data-cm="clear">Show everything</button></div>`;
  }

  /* ---------- detail ---------- */
  function detailHTML(it) {
    const w = it.w, on = !isCustom() && state.wallpaper === it.id, mine = undo?.item === it.id;
    const pk = w.pack && window.CrackedPacks ? window.CrackedPacks.validate(w.pack) : null;
    const apps = w.order.map((a) => APP[a].name).join(', ');
    const facts = [['Made by', 'CrackedUI'], ['Type', CAT[it.kind].replace(/s$/, '')], ...(pk?.version ? [['Version', pk.version]] : []),
      ['Size', 'Built in. Nothing to download.'], ['Works on', 'This browser app. The Windows app is not out yet.'], ['Price', 'Free. Everything shared here stays free.']];
    return `<button class="cm-back" data-cm="back">${svg('cmback')}All desktops</button>
      <div class="cm-hero"><img src="${it.img}" alt="${esc(w.name)}: the template on a desktop"></div>
      <div class="cm-top"><div><h3 class="cm-title" tabindex="-1">${esc(w.name)}</h3><p class="cm-sub">${esc(w.use)} · ${by}</p></div>
        <div class="hb-acts">${on ? '<button class="ai-btn hb-primary" disabled>In use</button>' : '<button class="ai-btn hb-primary" data-cm="apply">Apply</button>'}${mine ? `<button class="ai-btn" data-cm="undo">Undo</button>` : ''}</div></div>
      <p class="hb-dim">${on && !mine ? 'This is your desktop right now.' : `${window.CrackedPhone?.on() ? 'Apply changes your wallpaper, colours and widget. Your open apps stay as they are.' : `Apply changes your wallpaper, colours, bar, widget and layout, and opens ${esc(apps)}.${w.only ? ' Other windows move to the dock.' : ''}`} Your Customize changes are kept for each template, and Undo brings back your current theme and layout.`}</p>
      <p class="cm-status"></p>
      <section class="hb-card"><h4>Details</h4><dl class="hb-dl">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
      <section class="hb-card"><h4>What’s inside</h4><ul class="cm-parts">${it.parts.map(([k, v]) => { const no = v.startsWith('Not in'); return `<li class="${no ? 'off' : 'on'}"><span aria-hidden="true">${no ? '–' : '✓'}</span><b>${esc(k)}</b><span>${esc(no ? 'Not included' : v)}</span></li>`; }).join('')}</ul></section>
      <p class="hb-dim">Ratings, reviews and saves open when accounts arrive.</p>`;
  }

  /* ---------- page ---------- */
  function render() {
    open = null; undo = null; // coming back from another page starts at the list
    return `<header class="hb-head"><span class="hb-ic">${svg('hstore')}</span><div><h2 id="hb-h" tabindex="-1">Discover</h2><p class="hb-sub">Desktops to use as they are, or as a start. All free.</p></div></header>
      <div class="hb-body cm"></div><p class="cm-live" role="status"></p>`;
  }
  function mount(main) {
    const root = $('.cm', main);
    const paint = (focus) => {
      const it = open && items().find((x) => x.id === open);
      if (open && !it) open = null;
      root.classList.toggle('cm-detail', !!it);
      root.innerHTML = it ? detailHTML(it) : listHTML();
      if (!it) paintResults(root);
      if (focus) $(focus, root)?.focus({ preventScroll: !focus.startsWith('.cm-title') });
    };
    const live = $('.cm-live', main);
    const say = (t) => { const s = $('.cm-status', root); if (s) s.textContent = t; live.textContent = t; };
    root.addEventListener('input', (e) => { if (e.target.type === 'search') { f.q = e.target.value.trim(); paintResults(root); } });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b)) return;
      const g = b.closest('[data-group]')?.dataset.group;
      if (g) { f[g] = b.dataset.v; return paintResults(root); }
      if (b.dataset.item) { open = b.dataset.item; main.scrollTop = 0; return paint('.cm-title'); }
      const act = b.dataset.cm;
      if (act === 'back') { const id = open; open = null; return paint(`[data-item="${id}"]`); }
      if (act === 'clear') { Object.assign(f, { cat: 'all', scheme: 'all', q: '' }); return paint('.cm-find input'); }
      if (act === 'apply') {
        undo = { item: open, from: isCustom() ? 'custom' : state.wallpaper, name: nameNow(), layout: state.layout, ratio: state.ratio };
        applyTemplate(open); watch.takeRecords(); // Discover's own change needs no repaint
        paint('[data-cm=undo]');
        say(`${WALLPAPERS[open].name} is on. Undo puts back ${undo.name}.`);
      }
      if (act === 'undo' && undo) {
        const { item, from, name, layout, ratio } = undo;
        undo = null;
        if (isCustom() || state.wallpaper !== item) { paint('.cm-title'); return say('The desktop changed since then, so there is nothing to undo here.'); }
        if (WALLPAPERS[from]) applyTemplate(from); else if (from === 'custom' && state.custom) setState('wallpaper', 'custom');
        else { paint('.cm-title'); return say('That look can\u2019t be brought back.'); }
        state.ratio = ratio; setState('layout', layout); // the template's own layout would replace the one you had
        watch.takeRecords();
        paint('[data-cm=apply]');
        say(`Back to ${name}.`);
      }
    });
    // arrow keys move through a radio group and pick, like the rest of Studio
    root.addEventListener('keydown', (e) => {
      const g = e.target.closest?.('[role=radiogroup]'), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' }[e.key];
      if (!g || !d) return;
      e.preventDefault();
      const all = $$('[role=radio]', g), next = d === 'first' ? all[0] : d === 'last' ? all.at(-1) : all[(all.indexOf(document.activeElement) + d + all.length) % all.length];
      next.click(); next.focus();
    });
    const watch = new MutationObserver(() => {
      if (!root.isConnected) return watch.disconnect();
      if (undo && (isCustom() || state.wallpaper !== undo.item)) undo = null; // an Undo now would overwrite the newer look
      if (!open) return paintResults(root);
      paint(root.contains(document.activeElement) ? '.cm-title' : null);
    });
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tpl'] }); // packs.js sets it on every look change
    paint();
  }

  if (window.CrackedHub?.pages) window.CrackedHub.pages.discover = { render, mount };
})();
