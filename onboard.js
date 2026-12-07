/* Device picker. First visit: pick the device, then a starting template, with a live preview that morphs between
   a Windows monitor, a MacBook, an Android phone and an iPhone. Later (Quick settings "Change device" or ?welcome):
   change only the device, the desktop stays as it is. Runs after app.js and reuses its globals
   (WALLPAPERS, APPS, applyTemplate, store, state, RM, esc). */
(() => {
  // planned scope per platform, from docs/platform-plan.md; none of the native apps exist yet
  const OS = {
    windows: { name: 'Windows', does: 'Planned for Windows: CrackedUI replaces the taskbar with your own bar, dock, tiling windows and launcher.',
      icon: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1"/><rect x="13" y="13" width="7.5" height="7.5" rx="1"/>' },
    macos: { name: 'macOS', does: 'Planned for macOS: tiling, a CrackedUI bar, widgets and wallpaper. Apple’s menu bar and Dock stay.',
      icon: '<rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M2 19h20"/>' },
    android: { name: 'Android', does: 'Planned for Android: a launcher with your home screen, widgets, app drawer and wallpaper.',
      icon: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.4"/><circle cx="12" cy="5.4" r=".6"/>' },
    ios: { name: 'iOS', does: 'Planned for iOS: matching widgets, wallpaper and icons. iOS doesn’t let apps replace the home screen.',
      icon: '<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M10.5 5h3"/>' },
  };
  const ORDER = Object.keys(OS);
  const KEY = 'crackedui-os';

  function detect() {
    const ua = navigator.userAgent, p = navigator.userAgentData?.platform || navigator.platform || '';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(p) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Mac/.test(p)) return 'macos';
    if (/Win/.test(p)) return 'windows';
    return null; // Linux, ChromeOS and the rest: nothing pre-marked as "this device"
  }
  const here = detect();
  const thumb = (t) => t.img.replace(/\.svg$/, '.jpg');
  const ico = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  const time = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const clock = () => time().replace(/\s?[AP]M$/i, ''); // phone clocks show no AM/PM, like the real home screens
  const apps = (n) => APPS.slice(0, n).map((a) => `<b style="background:${a.bg}"></b>`).join('');

  // what each OS lets CrackedUI draw, in the template's colours; sizes are in cqw of the screen
  const CHROME = {
    windows: () => `
      <div class="c-win" style="left:1.6%;top:2.4%;width:58%;height:84%"><i></i><s></s><s></s><s></s></div>
      <div class="c-win" style="left:61.2%;top:2.4%;width:37.2%;height:40.6%"><i></i><s></s><s></s></div>
      <div class="c-win" style="left:61.2%;top:45.6%;width:37.2%;height:40.8%"><i></i><s></s></div>
      <div class="c-task"><em></em>${apps(5)}<span>${time()}</span></div>`,
    macos: () => `
      <div class="c-menu"><em></em><i></i><i></i><i></i><span>${time()}</span></div>
      <div class="c-pill"><i></i><i class="on"></i><i></i><span></span></div>
      <div class="c-win" style="left:6%;top:17%;width:56%;height:60%"><i></i><s></s><s></s><s></s></div>
      <div class="c-win" style="left:52%;top:26%;width:40%;height:48%"><i></i><s></s><s></s></div>
      <div class="c-dock">${apps(6)}</div>`,
    android: () => `
      <div class="c-status"><span>${clock()}</span><i></i></div>
      <div class="c-clock">${clock()}<small>${new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</small></div>
      <div class="c-grid">${apps(6)}${apps(2)}</div>
      <div class="c-phdock">${apps(4)}</div><div class="c-nav"></div>`,
    ios: () => `
      <div class="c-status"><span>${clock()}</span><i></i></div>
      <div class="c-widgets"><div class="c-w c-w-clock">${clock()}</div><div class="c-w c-w-music"><b></b><i></i><i></i></div></div>
      <div class="c-grid">${apps(6)}${apps(2)}</div>
      <div class="c-phdock">${apps(4)}</div><div class="c-nav"></div>`,
  };

  let el = null, opener = null, change = false, pick = { os: null, tpl: null };
  const $o = (s) => el.querySelector(s);

  function open() {
    if (el) return;
    const saved = store.get(KEY);
    change = !!OS[saved]; // already set up: only the device changes, never the desktop
    opener = document.activeElement;
    pick = { os: OS[saved] ? saved : here || 'windows', tpl: WALLPAPERS[state.wallpaper] ? state.wallpaper : 'midnight' };
    el = document.createElement('div');
    el.className = 'ob';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'ob-title-os');
    el.tabIndex = -1; // a click on empty space keeps focus inside the picker
    el.innerHTML = `
      <header class="ob-top">
        <span class="ob-brand"><img src="/assets/crackedui-icon.svg" alt="" width="22" height="22">CrackedUI</span>
        ${change ? '' : '<ol class="ob-progress" aria-label="Progress"><li class="on" aria-current="step">Device</li><li>Look</li></ol>'}
      </header>
      <div class="ob-grid">
        <div class="ob-copy">
          <section class="ob-page" data-page="os">
            <h1 id="ob-title-os">${change ? 'Switch device' : 'Which screen are we dressing up?'}</h1>
            <p class="ob-lede">${here ? `You’re on ${OS[here].name}, so we started there. Pick another to design for a different screen.` : 'Pick the screen you want to design for.'}</p>
            <div class="ob-seg" role="radiogroup" aria-label="Device"><span class="ob-pill" aria-hidden="true"></span>
              ${ORDER.map((k) => `<button role="radio" data-os="${k}" aria-checked="false" tabindex="-1">${ico(OS[k].icon)}<span>${OS[k].name}</span>${k === here ? '<em role="img" aria-label="this device"></em>' : ''}</button>`).join('')}
            </div>
            <p class="ob-does" aria-live="polite"></p>
            <div class="ob-row">
              <button class="ob-go" data-go="${change ? 'save' : 'tpl'}"></button>
              ${change ? '<button class="ob-ghost" data-go="cancel">Cancel</button>' : ''}
            </div>
          </section>
          <section class="ob-page" data-page="tpl" hidden>
            <h1 id="ob-title-tpl">Pick a starting look</h1>
            <p class="ob-lede">Each look sets the wallpaper, colours, bar and window layout. You can change all of it later, or describe your own to the AI.</p>
            <div class="ob-tpls" role="radiogroup" aria-label="Look">
              ${Object.entries(WALLPAPERS).map(([k, t]) => `<button role="radio" data-tpl="${k}" aria-checked="false" tabindex="-1" style="--a:${t.accent}"><img src="${thumb(t)}" alt="" decoding="async"><span><b>${esc(t.name)}</b><small>${esc(t.use)}</small></span><i aria-hidden="true"></i></button>`).join('')}
            </div>
            <div class="ob-row">
              <button class="ob-go" data-go="done"></button>
              <button class="ob-ghost" data-go="os">Back</button>
            </div>
          </section>
        </div>
        <div class="ob-stage" aria-hidden="true">
          <div class="ob-dev">
            <div class="ob-bezel"><div class="ob-screen"><span class="ob-cam"></span></div></div>
            <span class="ob-stand"></span><span class="ob-base"></span>
          </div>
        </div>
      </div>
      <p class="ob-fine">The native apps are still being built. For now you design here, and it stays on this device.</p>`;
    document.body.append(el);
    for (const n of document.body.children) if (n !== el && n.tagName !== 'SCRIPT') n.inert = true;
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    document.addEventListener('keydown', guard, true);
    addEventListener('resize', pill);
    paintWall(false);
    setDevice(false);
    sync();
    show('os');
    requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('on'); pill(); }));
  }

  // the device frame morphs (CSS transitions on its box); the screen contents cross-fade
  function setDevice(animate = true) {
    const dev = $o('.ob-dev'), screen = $o('.ob-screen');
    dev.dataset.os = pick.os;
    const layer = document.createElement('div');
    layer.className = 'ob-chrome';
    layer.dataset.os = pick.os;
    layer.innerHTML = CHROME[pick.os]();
    for (const old of screen.querySelectorAll('.ob-chrome:not(.out)')) { old.classList.add('out'); setTimeout(() => old.remove(), 300); }
    screen.append(layer);
    if (animate && !RM()) { layer.classList.add('pre'); setTimeout(() => layer.classList.remove('pre'), 200); }
  }

  // a new template washes over the screen from the bottom-left corner
  function paintWall(animate = true) {
    const t = WALLPAPERS[pick.tpl], screen = $o('.ob-screen'), th = t.theme, dark = th.scheme === 'dark';
    const tint = rgbOf(th.glass_tint).join(',');
    screen.style.cssText = `--acc:${t.accent};--glass:rgba(${tint},${th.glass_opacity + 0.12});--ink:${dark ? '#eef1f6' : th.ink || '#1c1c1e'};--line:${dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.1)'}`;
    const wall = document.createElement('div');
    wall.className = 'ob-wall';
    wall.style.background = `url(${thumb(t)}) center / cover no-repeat, ${t.base}`;
    screen.prepend(wall);
    const olds = [...screen.querySelectorAll('.ob-wall')].slice(1);
    if (!animate || RM()) { olds.forEach((o) => o.remove()); return; }
    screen.insertBefore(wall, olds[olds.length - 1]?.nextSibling || screen.firstChild);
    wall.classList.add('wipe');
    requestAnimationFrame(() => requestAnimationFrame(() => wall.classList.add('go')));
    setTimeout(() => olds.forEach((o) => o.remove()), 760);
  }

  function pill() {
    if (!el) return;
    const on = $o('.ob-seg [aria-checked="true"]');
    if (on) $o('.ob-seg').style.cssText = `--px:${on.offsetLeft}px;--pw:${on.offsetWidth}px`;
  }

  function sync() {
    for (const b of el.querySelectorAll('[data-os]')) { const on = b.dataset.os === pick.os; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
    for (const b of el.querySelectorAll('[data-tpl]')) { const on = b.dataset.tpl === pick.tpl; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
    $o('.ob-does').textContent = OS[pick.os].does;
    $o('[data-page="os"] .ob-go').textContent = change ? `Use ${OS[pick.os].name}` : `Continue with ${OS[pick.os].name}`;
    $o('[data-page="tpl"] .ob-go').textContent = `Open ${WALLPAPERS[pick.tpl].name}`;
    el.style.setProperty('--ob-acc', WALLPAPERS[pick.tpl].accent);
    el.style.setProperty('--ob-on-acc', onAccentFor(WALLPAPERS[pick.tpl].accent));
    pill();
  }

  function show(page) {
    for (const p of el.querySelectorAll('.ob-page')) {
      const on = p.dataset.page === page;
      p.hidden = !on;
      if (on) { p.classList.remove('in', 'back'); void p.offsetWidth; p.classList.add('in', ...(page === 'os' ? ['back'] : [])); }
    }
    el.setAttribute('aria-labelledby', `ob-title-${page}`);
    el.querySelectorAll('.ob-progress li').forEach((li, i) => {
      li.classList.toggle('on', i === 0 || page === 'tpl');
      li.toggleAttribute('aria-current', (i === 0) === (page === 'os'));
      if (li.hasAttribute('aria-current')) li.setAttribute('aria-current', 'step');
    });
    $o(`[data-page="${page}"] [aria-checked="true"]`)?.focus({ preventScroll: true });
    if (page === 'os') pill();
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.os) { if (pick.os !== b.dataset.os) { pick.os = b.dataset.os; sync(); setDevice(); } b.focus(); }
    else if (b.dataset.tpl) { if (pick.tpl !== b.dataset.tpl) { pick.tpl = b.dataset.tpl; sync(); paintWall(); } b.focus(); }
    else if (b.dataset.go === 'done') close(true, true);
    else if (b.dataset.go === 'save') close(true, false);
    else if (b.dataset.go === 'cancel') close(false, false);
    else if (b.dataset.go) show(b.dataset.go);
  }

  // focus somehow outside the picker (body): pull it back in before the desktop's shortcuts see the key
  function guard(e) {
    if (!el || el.contains(e.target)) return;
    e.stopPropagation();
    if (e.key !== 'Tab') e.preventDefault();
    el.querySelector('.ob-page:not([hidden]) [aria-checked="true"]')?.focus({ preventScroll: true });
  }

  // keys stay inside the picker so the desktop's own shortcuts don't fire behind it
  function onKey(e) {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!$o('[data-page="tpl"]').hidden) show('os');
      else if (change) close(false, false);
      return;
    }
    const group = e.target.closest('[role="radiogroup"]');
    if (!group || e.altKey || e.ctrlKey || e.metaKey) return;
    const items = [...group.querySelectorAll('[role="radio"]')];
    const i = items.indexOf(e.target);
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    items[(to + items.length) % items.length].click();
  }

  function close(save, withTemplate) {
    if (save) {
      store.set(KEY, pick.os);
      document.documentElement.dataset.os = pick.os;
    }
    const node = el;
    for (const n of document.body.children) n.inert = n === node; // the fading picker takes no more input
    node.removeEventListener('click', onClick);
    node.removeEventListener('keydown', onKey);
    document.removeEventListener('keydown', guard, true);
    if (withTemplate) applyTemplate(pick.tpl);
    el = null;
    removeEventListener('resize', pill);
    let wait = RM() ? 0 : 460;
    // first run: the preview screen grows until it covers the window, then hands over to the real desktop
    if (withTemplate && !RM()) {
      const dev = node.querySelector('.ob-dev'), r = node.querySelector('.ob-screen').getBoundingClientRect(), d = dev.getBoundingClientRect();
      const s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.02;
      dev.style.transformOrigin = `${r.left + r.width / 2 - d.left}px ${r.top + r.height / 2 - d.top}px`;
      dev.style.setProperty('--zoom', `translate(${innerWidth / 2 - (r.left + r.width / 2)}px, ${innerHeight / 2 - (r.top + r.height / 2)}px) scale(${s.toFixed(3)})`);
      node.classList.add('zoom');
      wait = 980;
    }
    node.classList.remove('on');
    node.classList.add('off');
    setTimeout(() => node.remove(), wait);
    if (new URLSearchParams(location.search).has('welcome')) history.replaceState(null, '', location.pathname + location.hash);
    // back to whatever opened it; Quick settings closes itself, so fall back to its button
    const back = opener && opener !== document.body && opener.isConnected && opener.getClientRects().length ? opener : document.getElementById('status-btn');
    back?.focus({ preventScroll: true });
    if (save) document.dispatchEvent(new CustomEvent('crackedui:os', { detail: pick.os }));
  }

  document.addEventListener('click', (e) => { if (e.target.closest('[data-os-open]')) open(); });
  const saved = store.get(KEY);
  if (OS[saved]) document.documentElement.dataset.os = saved;
  const start = () => { if (!OS[saved] || new URLSearchParams(location.search).has('welcome')) open(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.CrackedOS = { OS, open, current: () => document.documentElement.dataset.os || null };
})();
