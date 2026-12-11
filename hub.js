/* Studio: one window with the Dashboard, all 23 modules of the customization app, and Settings.
   Where CrackedUI can already do something, a module page has a real button for it; the rest say what is coming.
   Classic script after desk.js; uses app.js globals (MOUNT, P, APP, WALLPAPERS, state, store, svg, esc, $, $$,
   applyTemplate, openLauncher, openSheet, openApp, controlsHTML, keysHTML, applyState, cur, LAYOUT_NAME, runAI, undoAI, aiBusy, aiRun, undoState). */
(() => {
  Object.assign(P, {
    hub: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path class="d" d="M6.5 4.5h3v15h-3a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3z"/><path d="M9.5 4.5v15M12.5 9h5M12.5 12.5h5M12.5 16h3"/>',
    hdesk: '<rect x="3.5" y="4.5" width="17" height="12" rx="2.5"/><path d="M9 20h6M12 16.5V20"/><rect class="d" x="6.5" y="7.5" width="3" height="3" rx=".8"/>',
    hbar: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path class="d" d="M3.5 15.5h17v1a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3z"/><path d="M3.5 15.5h17"/>',
    hdock: '<rect x="3.5" y="14" width="17" height="5.5" rx="2.75"/><rect class="d" x="6.5" y="15.5" width="2.5" height="2.5" rx=".8"/><rect class="d" x="10.75" y="15.5" width="2.5" height="2.5" rx=".8"/><rect class="d" x="15" y="15.5" width="2.5" height="2.5" rx=".8"/><path d="M8 10.5h8"/>',
    hlink: '<path d="M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6.8M14 10a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
    hcursor: '<path class="d" d="m6 4 12.5 6.5-5.5 1.5-2.5 5.5z"/><path d="m6 4 12.5 6.5-5.5 1.5-2.5 5.5zM13 12l5 5"/>',
    hwin: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path class="d" d="M3.5 8a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v1.5h-17z"/><path d="M3.5 9.5h17"/>',
    hgrid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect class="d" x="13" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    hbell: '<path class="d" d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5zM10 20.5h4"/>',
    htype: '<path d="M5 7V5.5h14V7M12 5.5v13M9.5 18.5h5"/>',
    hgauge: '<path d="M4.5 16a7.5 7.5 0 1 1 15 0"/><path class="d" d="M4.5 16a7.5 7.5 0 0 1 15 0z"/><path d="m12 16 3.5-4.5"/>',
    hpalette: '<path class="d" d="M12 4a8 8 0 1 0 0 16c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.7 0-.9.7-1.6 1.6-1.6H17a3 3 0 0 0 3-3C20 7.2 16.4 4 12 4z"/><path d="M12 4a8 8 0 1 0 0 16c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.7 0-.9.7-1.6 1.6-1.6H17a3 3 0 0 0 3-3C20 7.2 16.4 4 12 4z"/><circle cx="8.5" cy="11" r="1" fill="currentColor"/><circle cx="12" cy="8" r="1" fill="currentColor"/><circle cx="15.5" cy="10" r="1" fill="currentColor"/>',
    hstore: '<path d="M4.5 9.5 6 5h12l1.5 4.5M5.5 9.5v9.5h13V9.5"/><path class="d" d="M4.5 9.5h15a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0z"/><path d="M4.5 9.5h15M10 19v-5h4v5"/>',
    hpuzzle: '<path class="d" d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H5z"/><path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H5z"/>',
    huser: '<circle class="d" cx="12" cy="8.5" r="3.5"/><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/>',
    hcode: '<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13"/>',
  });

  const REACH = {
    native: ['Native', 'In the Windows app this changes the Windows setting itself, through a supported API.'],
    platform: ['Drawn by the app', 'Windows has no public API for this, so the Windows app draws its own version on top of the desktop.'],
    preview: ['Preview only', 'Shown in the editor preview. It does not change Windows.'],
    app: ['In the app', 'Works inside the app and touches nothing on the system.'],
  };
  const SECTIONS = ['Home', 'Create', 'Customize', 'Library', 'Community', 'System'];

  // today: what CrackedUI can already do for this module, as [label, action]. Actions run real code, nothing is pretend.
  const go = (id) => () => show(id);
  const customize = ['Customize look', () => window.CrackedStudio?.open()];
  const M = [
    { id: 'dashboard', name: 'Dashboard', icon: 'mark', s: 'Home', r: 'app', m: 1, about: 'The active template, quick links and what works today.' },
    { id: 'editor', name: 'Theme editor', icon: 'studio', s: 'Create', r: 'preview', m: 3, about: 'One canvas to edit a whole theme: pick a part of the desktop, change it, see it live, undo anything.', today: [customize] },
    { id: 'ai', name: 'AI assistant', icon: 'sparkle', s: 'Create', r: 'app', m: 6, about: 'Describe a desktop in words and get a theme back. It only writes theme settings that pass the same checks as hand-made ones, never code.' },
    { id: 'desktop', name: 'Desktop', icon: 'hdesk', s: 'Customize', r: 'platform', m: 3, about: 'Icon grid, spacing and overlays on top of the wallpaper.', today: [['Layout and gaps', go('settings')]] },
    { id: 'taskbar', name: 'Taskbar', icon: 'hbar', s: 'Customize', r: 'platform', m: 5, about: 'A bar the app draws itself: position, size, glass and items. Windows supports only a few taskbar options, such as auto-hide. Restyling it would mean injecting code into Explorer, which the app will not do.', today: [['Bar style in Customize', () => window.CrackedStudio?.open()]] },
    { id: 'dock', name: 'Dock', icon: 'hdock', s: 'Customize', r: 'platform', m: 5, about: 'Pinned apps, icon size, magnification and auto-hide. The dock at the bottom of this desktop is the first version.' },
    { id: 'launcher', name: 'Launcher', icon: 'search', s: 'Customize', r: 'platform', m: 5, about: 'A search box on a hotkey that opens apps, files and web searches.', today: [['Open the launcher', () => openLauncher()]] },
    { id: 'shortcuts', name: 'Shortcuts', icon: 'hlink', s: 'Customize', r: 'native', m: 3, about: 'Desktop shortcuts to apps, files, folders and links, with custom icons and hotkeys.', today: [['Keyboard shortcuts', () => openSheet()]] },
    { id: 'cursor', name: 'Cursor', icon: 'hcursor', s: 'Customize', r: 'native', m: 4, about: 'Cursor schemes from .cur and .ani files, applied as your Windows cursor. The old scheme is saved first so you can switch back.' },
    { id: 'windows', name: 'Windows', icon: 'hwin', s: 'Customize', r: 'preview', m: 5, about: 'Border colour, corners and tiling for the app\u2019s own windows. Styling other apps\u2019 windows is only partly possible on Windows and would come later as an opt-in.', today: [['Tiling layout', go('settings')], ['Corners and glass', () => window.CrackedStudio?.open()]] },
    { id: 'start', name: 'Start', icon: 'hgrid', s: 'Customize', r: 'platform', m: 7, about: 'A start panel of the app’s own. The real Start menu has no public API for restyling.' },
    { id: 'tray', name: 'Tray', icon: 'hbell', s: 'Customize', r: 'platform', m: 7, about: 'Quick settings and notifications drawn by the app, next to the Windows tray.', today: [['Open Quick settings', () => $('#status-btn')?.click()]] },
    { id: 'wallpaper', name: 'Wallpaper', icon: 'image', s: 'Customize', r: 'native', m: 4, about: 'Still wallpapers per monitor, set through Windows. Live wallpapers are drawn by the app in its own full-screen window.', today: [['Pick a template', go('themes')]] },
    { id: 'typography', name: 'Typography', icon: 'htype', s: 'Customize', r: 'platform', m: 3, about: 'Fonts and sizes for everything the app draws. Windows does not support changing the system font.', today: [['Font in Customize', () => window.CrackedStudio?.open()]] },
    { id: 'sounds', name: 'Sounds', icon: 'volume', s: 'Customize', r: 'platform', m: 4, about: 'Click, notify and launch sounds for the app’s dock, launcher and widgets.', today: [['Ambient sounds in Study', () => openApp('study')]] },
    { id: 'widgets', name: 'Widgets', icon: 'hgauge', s: 'Customize', r: 'platform', m: 4, about: 'Clock, calendar, system stats and media widgets. Numbers the computer does not report show as “not available”, never made up.', today: [['Widget in Customize', () => window.CrackedStudio?.open()]] },
    { id: 'assets', name: 'Assets', icon: 'files', s: 'Library', r: 'app', m: 2, about: 'Every image, video, icon, cursor, font and sound you import, stored once and tagged. Every picker opens this library.' },
    { id: 'themes', name: 'Themes', icon: 'hpalette', s: 'Library', r: 'app', m: 5, about: 'Each template is a full theme: wallpaper, colours, layout, widget and the apps it opens. Saving your own, versions and rollback come later.' },
    { id: 'discover', name: 'Discover', icon: 'hstore', s: 'Community', r: 'app', m: 7, about: 'Desktops to browse, inspect and apply. Single parts arrive when people can publish. Free, always.' },
    { id: 'plugins', name: 'Plugins', icon: 'hpuzzle', s: 'Community', r: 'app', m: 7, about: 'Widgets and tools made by others. Each runs in a sandbox and asks for the permissions it needs.' },
    { id: 'profile', name: 'Profile', icon: 'huser', s: 'Community', r: 'app', m: 7, about: 'Your account, published themes and followers. Optional.' },
    { id: 'settings', name: 'Settings', icon: 'settings', s: 'System', r: 'app', m: 1, about: 'Layout, gaps, template and transparency. Changes apply at once and stay on this device.' },
    { id: 'devtools', name: 'Developer tools', icon: 'hcode', s: 'System', r: 'app', m: 8, about: 'Read-only views of the theme file, the asset index and the apply log, for debugging themes and plugins.' },
  ];
  const byId = (id) => M.find((x) => x.id === id);
  const KEY = 'crackedui-hub';
  let saved = 'dashboard';
  try { const v = JSON.parse(store.get(KEY))?.page; if (byId(v)) saved = v; } catch { /* first run */ }

  let show = () => {}; // set by the open window; module actions call it to move between pages
  const PAGES = {}; // pages other files draw: { render() -> html, mount(main) }; community.js adds Discover

  /* ---------- pages ---------- */
  const head = (m, extra = '') => `<header class="hb-head"><span class="hb-ic">${svg(m.icon)}</span><div><h2 id="hb-h" tabindex="-1">${esc(m.name)}</h2>${extra}</div></header>`;
  const badge = (m) => `<p class="hb-meta"><span class="hb-badge" title="${esc(REACH[m.r][1])}">On Windows: ${REACH[m.r][0]}</span><span>Full version in milestone ${m.m}</span></p>`;
  const tplCard = (k, w, on) => `<button class="hb-tpl${on ? ' on' : ''}" data-tpl="${k}" aria-pressed="${on}"><img src="${w.img.replace(/\.svg$/, '.jpg')}" alt="" loading="lazy"><span><b>${esc(w.name)}</b>${esc(w.use)}</span></button>`;

  function dashboard() {
    const w = WALLPAPERS[state.wallpaper];
    const open = cur().order.filter((x) => !x.closing && !x.minimized && x.app.id !== 'hub').map((x) => x.app.name);
    const quick = ['themes', 'discover', 'ai', 'settings'].map(byId);
    return `${head(byId('dashboard'), `<p class="hb-sub">Everything for your desktop in one place.</p>`)}
      <div class="hb-body hb-dash">
        <section class="hb-card hb-now">
          ${w ? `<img src="${w.img.replace(/\.svg$/, '.jpg')}" alt="">` : '<span class="hb-noimg" aria-hidden="true"></span>'}
          <div><h3>Active template</h3><p class="hb-big">${w ? esc(w.name) : 'Your own'}</p><p class="hb-dim">${w ? esc(w.use) : 'Made with the AI assistant or Customize'}</p>
            <div class="hb-acts"><button class="ai-btn" data-go="themes">Change template</button><button class="ai-btn" data-studio-open>Customize look</button></div></div>
        </section>
        ${w ? `<section class="hb-card hb-inside"><h3>Inside ${esc(w.name)}</h3><dl class="hb-dl">${(window.CrackedPacks?.describe(state.wallpaper) || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd${v.startsWith('Not in') ? ' class="hb-no"' : ''}>${esc(v)}</dd>`).join('')}</dl></section>` : ''}
        <section class="hb-card"><h3>Right now</h3><dl class="hb-dl">
          <dt>Layout</dt><dd>${LAYOUT_NAME[state.layout] || state.layout}</dd>
          <dt>Open here</dt><dd>${open.length ? esc(open.join(', ')) : 'No windows'}</dd>
          <dt>Accent</dt><dd><i class="hb-sw" style="background:var(--accent)"></i>${esc(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())}</dd></dl></section>
        <section class="hb-card"><h3>Jump to</h3><div class="hb-quick">${quick.map((m) => `<button data-go="${m.id}">${svg(m.icon)}${esc(m.name)}</button>`).join('')}</div></section>
        <section class="hb-card"><h3>Built so far</h3><ul class="hb-list">
          <li>6 live templates, each with its own apps and widget</li><li>Study OS also brings its own cursor, dock ring, launcher entries, shortcuts, window dimming and sound cue</li><li>Discover: the built-in templates by category, each with its parts, Apply and Undo</li><li>The AI assistant (keyword planner, or Claude when the server runs it)</li><li>Customize: colours, glass, font, bar and widget</li><li>${M.filter((m) => m.today).length} module pages have a \u201cHere today\u201d button that opens what already works</li></ul></section>
      </div>`;
  }

  function themes() {
    return `${head(byId('themes'), badge(byId('themes')))}<div class="hb-body"><p class="hb-about">${esc(byId('themes').about)}</p>
      <div class="hb-tpls" role="group" aria-label="Templates">${Object.entries(WALLPAPERS).map(([k, w]) => tplCard(k, w, k === state.wallpaper)).join('')}</div><p class="hb-dim" role="status"></p></div>`;
  }

  /* ---------- AI assistant: a chat, like the landing page's cloud, but it really changes the desktop ---------- */
  Object.assign(P, { hsend: '<path d="M12 19V5m-6 6 6-6 6 6"/>' });
  const chat = []; // this visit's conversation; it stays while you move around Studio
  const SUGGEST = ['A cozy rainy night for studying', 'Dark neon desk for gaming', 'Calm light theme with notes open'];
  const GREET = 'Tell me the desktop you want, in your own words. I can change the colours, wallpaper and layout, and open or close apps. Undo brings back the look you had.';
  function msgHTML(m, i) {
    const nu = m.fresh ? ' new' : '';
    if (m.role === 'user') return `<li class="hb-msg user${nu}">${esc(m.text)}</li>`;
    if (m.typing) return `<li class="hb-msg ai typing${nu}" aria-hidden="true"><i></i><i></i><i></i></li>`;
    const canUndo = i === chat.length - 1 && !m.undone && m.done?.length && m.run === aiRun && undoState;
    const mode = m.mode === 'live' ? `Claude · ${esc(m.model || 'live')}` : m.mode === 'offline' ? 'Offline planner' : '';
    return `<li class="hb-msg ai${nu}">${esc(m.text)}
      ${m.done?.length ? `<ul class="hb-did">${m.done.map((d) => `<li>${d.app ? `<span class="tile-s" style="background:${APP[d.app].bg};color:${APP[d.app].fg}">${svg(d.app)}</span>` : `<span class="tile-s">${svg(d.icon)}</span>`}${esc(d.text)}</li>`).join('')}</ul>` : ''}
      ${m.error ? `<small>${esc(m.error)} I used the offline planner instead.</small>` : ''}
      ${mode || canUndo || m.undone ? `<span class="hb-msg-foot"><span>${mode}</span>${canUndo ? '<button type="button" class="hb-undo" data-undo>Undo</button>' : m.undone ? '<span>Look restored</span>' : ''}</span>` : ''}</li>`;
  }
  const logHTML = () => `<li class="hb-msg ai">${esc(GREET)}</li>${chat.map(msgHTML).join('')}`;
  function ai() {
    const m = byId('ai');
    return `${head(m, badge(m))}<div class="hb-body hb-chat">
      <ol class="hb-log" aria-label="Conversation with the assistant">${logHTML()}</ol>
      <div class="hb-sugg"${chat.length ? ' hidden' : ''}>${SUGGEST.map((s) => `<button type="button" data-say="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <form class="hb-ai"><label class="sr" for="hb-ai-in">Message the assistant</label>
        <div class="hb-compose"><textarea id="hb-ai-in" rows="1" maxlength="300" placeholder="Describe a desktop" enterkeyhint="send"></textarea>
        <button class="hb-send" type="submit" aria-label="Send">${svg('hsend')}</button></div></form>
      <p class="sr" role="status" id="hb-ai-say"></p></div>`;
  }

  function settings() {
    const m = byId('settings');
    return `${head(m)}<div class="hb-body settings hb-settings"><p class="hb-about">${esc(m.about)}</p>${controlsHTML('hb')}<h3>Keyboard</h3><dl class="keys">${keysHTML()}</dl></div>`;
  }

  function moduleP(m) {
    const acts = m.today || [];
    return `${head(m, badge(m))}<div class="hb-body"><p class="hb-about">${esc(m.about)}</p><p class="hb-dim">${esc(REACH[m.r][1])}</p>
      ${acts.length ? `<section class="hb-card"><h3>Here today</h3><div class="hb-acts">${acts.map(([l], i) => `<button class="ai-btn" data-act-i="${i}">${esc(l)}</button>`).join('')}</div></section>` : ''}
      <p class="hb-soon">${acts.length ? `The full ${esc(m.name.toLowerCase())} controls come in milestone ${m.m}.` : `Not built yet. This page gets its controls in milestone ${m.m}.`}</p></div>`;
  }

  /* ---------- the window ---------- */
  MOUNT.hub = (win, body) => {
    body.innerHTML = `<div class="hb"><nav class="hb-nav" aria-label="Studio">
        <label class="hb-find">${svg('search')}<input type="search" placeholder="Find a module" aria-label="Find a module" autocomplete="off"></label>
        <div class="hb-rail"></div></nav><main class="hb-main" tabindex="-1"></main></div>`;
    const rail = $('.hb-rail', body), main = $('.hb-main', body), find = $('.hb-find input', body);
    let page = saved;

    const paintRail = () => {
      const q = find.value.trim().toLowerCase(), list = M.filter((m) => m.name.toLowerCase().includes(q));
      rail.innerHTML = SECTIONS.map((s) => {
        const items = list.filter((m) => m.s === s);
        return items.length ? `<h3 id="hb-s-${s}">${s}</h3><ul aria-labelledby="hb-s-${s}">${items.map((m) => `<li><button data-go="${m.id}" title="${esc(m.name)}" aria-label="${esc(m.name)}"${m.id === page ? ' aria-current="page"' : ''}>${svg(m.icon)}<span>${esc(m.name)}</span></button></li>`).join('')}</ul>` : '';
      }).join('') || `<p class="hb-none" role="status">No module called “${esc(find.value.trim())}”.</p>`;
    };
    const render = () => {
      const m = byId(page), p = PAGES[page];
      main.innerHTML = p ? p.render() : page === 'dashboard' ? dashboard() : page === 'themes' ? themes() : page === 'ai' ? ai() : page === 'settings' ? settings() : moduleP(m);
      main.scrollTop = page === 'ai' ? main.scrollHeight : 0; // the chat opens at its newest message
      if (page === 'settings') applyState(); // syncs the radios and sliders controlsHTML just drew
      p?.mount?.(main);
    };
    show = (id, focus = true) => {
      if (!byId(id)) return;
      page = id; store.set(KEY, JSON.stringify({ page }));
      const fromRail = rail.contains(document.activeElement);
      paintRail(); render();
      if (focus) $('#hb-h', main)?.focus({ preventScroll: true });
      else if (fromRail) $('[aria-current=page]', rail)?.focus({ preventScroll: true }); // the rail was rebuilt under the focused button
    };
    paintRail(); render();

    body.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t || !body.contains(t)) return;
      if (t.dataset.go) return show(t.dataset.go, !t.closest('.hb-rail'));
      if (t.dataset.tpl) {
        applyTemplate(t.dataset.tpl);
        $$('.hb-tpl', main).forEach((b) => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        const st = $('.hb-body > [role=status]', main);
        if (st) st.textContent = `${WALLPAPERS[t.dataset.tpl].name} is on.`;
        return;
      }
      if (t.dataset.actI != null) byId(page).today?.[+t.dataset.actI]?.[1]();
    });
    // the chat: paint the log, announce the newest reply, keep the newest message in view
    const paintChat = (say) => {
      const root = main.isConnected ? main : document.querySelector('.hb-main'); // Studio may have been closed and opened again while it worked
      const log = root && $('.hb-log', root);
      if (!log) return; // you are on another page; the reply waits in chat
      log.innerHTML = logHTML();
      for (const m of chat) delete m.fresh;
      $('.hb-sugg', root).hidden = chat.length > 0;
      if (say) { const s = $('#hb-ai-say', root); s.textContent = ''; requestAnimationFrame(() => { s.textContent = say; }); } // cleared first, so the same words twice are read twice
      root.scrollTop = root.scrollHeight;
    };
    async function send(text) {
      text = text.trim().slice(0, 300);
      if (!text) return false;
      if (aiBusy) { paintChat('Still working on the last one.'); return false; }
      chat.push({ role: 'user', text, fresh: true }, { role: 'ai', typing: true, fresh: true });
      if (chat.length > 80) chat.splice(0, chat.length - 80); // a long visit keeps the newest 80
      paintChat('Working on it.');
      let r = null;
      try { r = await runAI(text); } catch (err) { console.error(err); }
      chat.pop(); // the typing dots
      const m = r
        ? { role: 'ai', text: r.say || (r.done.length ? 'Done.' : 'I couldn\u2019t turn that into changes. Try a mood, some colours or an app name.'), done: r.done, mode: r.mode, model: r.model, error: r.error, run: r.run }
        : { role: 'ai', text: 'That didn\u2019t work. Try other words.' };
      m.fresh = true;
      chat.push(m);
      paintChat(m.text + (m.done?.length ? ` ${m.done.map((d) => d.text).join(', ')}.` : ''));
      return true;
    }
    main.addEventListener('submit', (e) => {
      e.preventDefault();
      const ta = $('#hb-ai-in', main);
      if (!ta.value.trim()) return ta.focus();
      const text = ta.value;
      ta.value = '';
      send(text).then((ok) => { if (!ok && !ta.value) ta.value = text; }); // busy: keep what they wrote
    });
    main.addEventListener('keydown', (e) => {
      if (e.target.id === 'hb-ai-in' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); }
    });
    main.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b?.dataset.say) { send(b.dataset.say); $('#hb-ai-in', main)?.focus(); }
      if (b?.hasAttribute('data-undo')) {
        const m = chat.at(-1);
        if (m?.run === aiRun && undoState) { undoAI(); m.undone = true; paintChat('Your previous look is back.'); }
        else paintChat('That change can\u2019t be undone any more.');
        $('#hb-ai-in', main)?.focus();
      }
    });
    find.addEventListener('input', paintRail);
    find.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); $('button', rail)?.focus(); } });
    // arrow keys, Home and End move through the module list
    rail.addEventListener('keydown', (e) => {
      const btns = $$('button', rail), i = btns.indexOf(document.activeElement);
      const j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: btns.length - 1 }[e.key];
      if (i < 0 || j == null) return;
      e.preventDefault();
      btns[(j + btns.length) % btns.length].focus();
    });
    return () => { show = () => {}; };
  };

  window.CrackedHub = { modules: M, pages: PAGES, show: (id) => show(id) };
})();
