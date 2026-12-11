// Moodshell landing: a seashore. Picking a look sends a wave over the desktop and changes the hour at the shore;
// the shell swims to a corner of the screen while you read and back to the sand at the end. Plain JS, no libraries.
import { spiralGeo, spiralSVG } from './mascot.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const phone = matchMedia('(max-width: 760px)');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);

// look → the dashboard template that wears it (real templates, real wallpapers from /public/wallpapers)
const MOODS = {
  study: { name: 'Study', tpl: 'Study OS', wall: 'study-os' },
  gaming: { name: 'Gaming', tpl: 'Arena', wall: 'arena' },
  cozy: { name: 'Cozy', tpl: 'Lo-fi Room', wall: 'lofi-room' },
  anime: { name: 'Anime', tpl: 'Cloud Nine', wall: 'cloud-nine' },
};
// the seven templates the dashboard ships, with their own descriptions (resources/default-themes)
const TEMPLATES = [
  { id: 'study-os', name: 'Study OS', about: 'Green northern lights over still water. Dark and calm.' },
  { id: 'midnight-city', name: 'Midnight City', about: 'Rain-soaked rooftops lit by cyan and magenta neon. Dark and busy.' },
  { id: 'cloud-nine', name: 'Cloud Nine', about: 'Pink clouds at dusk under a crescent moon. Soft and light.' },
  { id: 'lofi-room', name: 'Lo-fi Room', about: 'A sunlit room with plants and a record player. Warm and slow.' },
  { id: 'arena', name: 'Arena', about: 'An acid-green ring and arcs over a dark grid. Sharp and loud.' },
  { id: 'ink-paper', name: 'Ink & Paper', about: 'Ink-brush mountains on pale paper. Bright and quiet.' },
  { id: 'catppuccin-mocha', name: 'Catppuccin Mocha', about: 'Soft pastels on a dark night sky.' },
];
const NAMES = Object.fromEntries(TEMPLATES.map((t) => [t.id, t.name]));
// the dashboard ships this one at 3840 px; a 1280 px copy is plenty for the landing page and far lighter to decode and draw
const wallUrl = (id) => (id === 'catppuccin-mocha' ? 'img/catppuccin-mocha-1280.jpg' : `/wallpapers/${id}.jpg`);
Object.values(MOODS).forEach((m) => { new Image().src = wallUrl(m.wall); }); // warm the cache so a wave never waits

/* ---------- drawings: logo tiles, avatars, favicon, sea swells ---------- */
$$('[data-mascot]').forEach((el) => { el.innerHTML = spiralSVG(JSON.parse(el.dataset.mascot)); });
$('#favicon').href = 'data:image/svg+xml,' + encodeURIComponent(spiralSVG({ tile: true, tiny: true }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
$$('.swell').forEach((s, i) => {
  // one sine wave per swell, periods that divide 1440 so the strip loops without a seam
  const W = 2880, H = 40, P = [240, 360, 180][i % 3], A = [5, 8, 11][i % 3];
  let d = `M0 ${H / 2}`;
  for (let x = 0; x < W; x += P) d += ` Q${x + P / 4} ${H / 2 - A} ${x + P / 2} ${H / 2} T${x + P} ${H / 2}`;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.innerHTML = `<path d="${d} V${H} H0Z"/>`;
});

$$('.glints').forEach((g) => {
  // a cone of dashes under the sun: tight at the horizon, wider toward the shore
  const sun = g.closest('.shore').querySelector('.sun'), sea = g.parentElement;
  const place = () => {
    const sx = sun.offsetLeft + sun.offsetWidth / 2, H = sea.clientHeight;
    g.innerHTML = Array.from({ length: 46 }, () => {
      const t = Math.random() ** .8, y = 3 + t * (H - 8), spread = 26 + t * 150;
      return '<i style="--x:' + (sx + rnd(-spread, spread)).toFixed(0) + 'px;--y:' + y.toFixed(0) + 'px;--w:' + rnd(6, 22 + t * 22).toFixed(0) + 'px;--o:' + rnd(.45, .95).toFixed(2) + '"></i>';
    }).join('');
  };
  place(); new ResizeObserver(place).observe(sea);
});

/* ---------- mini desktops: one recipe for every preview ---------- */
const MOCK = `<div class="m-wall"></div><div class="m-next"></div>
<div class="m-crest"><svg viewBox="0 0 400 90" preserveAspectRatio="none"><path d="M0 34 Q25 14 50 30 T100 28 T150 34 T200 26 T250 32 T300 24 T350 32 T400 28 V90 H0Z"/><circle cx="62" cy="40" r="4"/><circle cx="170" cy="44" r="3"/><circle cx="288" cy="38" r="5"/><circle cx="352" cy="46" r="3"/></svg></div>
<div class="m-bar"><span class="m-dots"><i></i><i></i><i></i></span><span class="m-title"></span><time class="m-clock"></time></div>
<div class="m-task"><span class="m-start"><i></i><i></i><i></i><i></i></span><span class="m-apps"><i></i><i></i><i></i><i></i><i></i></span><time class="m-clock"></time></div>
<div class="m-win w1"><div class="m-wbar"><span class="m-ctl"><i></i><i></i><i></i></span><i></i></div><div class="m-lines"><i></i><i></i><i></i><i></i></div></div>
<div class="m-win w2"><div class="m-wbar"><span class="m-ctl"><i></i><i></i><i></i></span><i></i></div><div class="m-art"></div></div>
<div class="m-widget"><b class="m-big"></b><i></i></div>
<div class="m-dock"><i></i><i></i><i></i><i></i><i></i><i></i></div>
<svg class="m-cursor" viewBox="0 0 24 24"><path d="M5 3l14 8.2-6.2 1.6L9.6 19z"/></svg>`;
$$('.mock').forEach((m) => {
  m.innerHTML = MOCK;
  $('.m-wall', m).style.backgroundImage = `url(${wallUrl(m.dataset.wall)})`;
  $('.m-title', m).textContent = NAMES[m.dataset.wall];
});
const tickClock = () => {
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  $$('.m-clock, .m-big').forEach((el) => { if (!el.closest('.retyping')) el.textContent = t; });
};
tickClock(); setInterval(tickClock, 15000);

// replays the CSS animations a class starts, without forcing a layout of the whole page
function replay(el, cls) {
  if (!el.classList.contains(cls)) { el.classList.add(cls); return; }
  // drop the class for one rendered frame, then put it back: the browser restarts the animation on its own (getAnimations() would restyle the whole page, about 60 ms)
  el.classList.remove(cls);
  const n = (el.replays = (el.replays || 0) + 1);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (el.replays === n) el.classList.add(cls); }));
}
// a wave washes up the preview and leaves the new wallpaper behind it
function wash(mock, id) {
  const wall = $('.m-wall', mock), next = $('.m-next', mock), url = `url(${wallUrl(id)})`;
  if (still) { wall.style.backgroundImage = url; return; }
  if (mock.washing) wall.style.backgroundImage = next.style.backgroundImage;
  mock.washing = true;
  const n = (mock.washes = (mock.washes || 0) + 1);
  next.style.backgroundImage = url;
  replay(mock, 'wash');
  setTimeout(() => { if (mock.washes !== n) return; wall.style.backgroundImage = url; mock.classList.remove('wash'); mock.washing = false; }, 1150);
}
function ripple(mock) {
  if (still) return;
  const r = document.createElement('i'); r.className = 'm-ripple'; mock.append(r);
  r.animate([{ transform: 'translate(-50%,-50%) scale(.08)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => r.remove();
}

/* ---------- the shell ---------- */
const geo = spiralGeo(), EX = (geo.eye[0] + 18) / 1024, EY = (geo.eye[1] - 4) / 1024;
function makeAgent(bodyEl, eyesEl) {
  const a = { mood: 'study', face: 'pill', t: 0 };
  a.drawBody = () => { bodyEl.innerHTML = spiralSVG({ mood: a.mood, part: 'body' }); };
  a.drawEyes = () => { eyesEl.innerHTML = spiralSVG({ mood: a.mood, eyes: a.face, part: 'eyes' }); eyesEl.firstChild.style.transformOrigin = `${EX * 100}% ${EY * 100}%`; };
  a.setFace = (f, ms) => { clearTimeout(a.t); a.face = f; a.drawEyes(); if (ms) a.t = setTimeout(() => { a.face = 'pill'; a.drawEyes(); }, ms); };
  a.setMood = (m) => { a.mood = m; a.drawBody(); a.drawEyes(); };
  // the spiral winds one turn around its centre, easing out
  a.spin = () => {
    if (still) return;
    let t0 = null;
    const step = (now) => {
      if (t0 === null) t0 = now;
      const k = Math.min(1, (now - t0) / 950), deg = 360 * (1 - (1 - k) ** 3);
      bodyEl.querySelectorAll('.spin').forEach((g) => g.setAttribute('transform', `rotate(${deg.toFixed(2)} 512 446)`));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  let tx = 0, ty = 0, cx = 0, cy = 0;
  a.look = (x, y, box) => {
    const ex = box.left + EX * box.width, ey = box.top + EY * box.height, dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / (box.width * 1.4)) * box.width * .028;
    tx = (dx / d) * k; ty = (dy / d) * k;
  };
  a.tick = () => { cx += (tx - cx) * .14; cy += (ty - cy) * .14; eyesEl.style.transform = `translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px)`; };
  a.blink = () => { if (a.face !== 'pill') return; eyesEl.classList.add('blink'); setTimeout(() => eyesEl.classList.remove('blink'), 140); };
  a.drawBody(); a.drawEyes();
  return a;
}
function squash(el, big = 1) {
  if (still) return;
  el.animate([{ transform: 'scale(1,1)' }, { transform: `scale(${1 + .09 * big},${1 - .11 * big})`, offset: .18 }, { transform: `scale(${1 - .05 * big},${1 + .07 * big})`, offset: .45 },
    { transform: 'scale(1.02,.98)', offset: .72 }, { transform: 'scale(1,1)' }], { duration: 680, easing: 'cubic-bezier(.3,.7,.4,1)' });
}

const heroShell = $('#shell'), heroIn = $('#shell-in'), say = $('#say'), spot = $('.shell-spot');
const finalShell = $('#shell-final'), finalIn = $('#final-in');
const hero = makeAgent($('#shell-body'), $('#shell-eyes'));
const fin = makeAgent($('#final-body'), $('#final-eyes'));
const sw = $('#swimmer'), swBob = $('.swim-bob', sw);
const swim = makeAgent($('#swim-body'), $('#swim-eyes'));
function speak(text) { say.textContent = text; replay(say, 'pop'); }

/* ---------- radio groups: click or arrow keys ---------- */
function radios(group, pick) {
  const all = $$('[role="radio"]', group);
  all.forEach((b, i) => {
    b.addEventListener('click', () => pick(b));
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const to = all[(i + d + all.length) % all.length]; to.focus(); pick(to);
    });
  });
}
function check(group, b) { $$('[role="radio"]', group).forEach((x) => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; }); }

/* ---------- picking a look: the tide brings it ---------- */
const looks = $('#looks'), thumb = document.createElement('span');
thumb.className = 'thumb'; looks.prepend(thumb);
// follows the checked radio; button boxes are measured only when the group resizes
function thumbFor(group, el) {
  let boxes = new Map();
  const measure = () => { boxes = new Map($$('[role="radio"]', group).map((b) => [b, [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight]])); };
  const move = () => { const b = $('[aria-checked="true"]', group), r = boxes.get(b); if (!r) return; Object.assign(el.style, { width: `${r[2]}px`, height: `${r[3]}px`, transform: `translate(${r[0]}px, ${r[1]}px)` }); };
  new ResizeObserver(() => { measure(); move(); }).observe(group);
  document.fonts?.ready.then(() => { measure(); move(); });
  measure();
  return move;
}
const moveThumb = thumbFor(looks, thumb);
const mockHero = $('#mock-hero'), reflect = $('#reflect'), shore = $('#shore');
reflect.style.backgroundImage = `url(${wallUrl('study-os')})`;
let mood = 'study';
const tints = $$("[data-tint]");
function setMood(m, quiet) {
  if (!MOODS[m]) return;
  const changed = m !== mood;
  mood = m; document.body.dataset.mood = m; tints.forEach((el) => { el.dataset.mood = m; });
  check(looks, $(`[data-mood="${m}"]`, looks)); moveThumb();
  $('#tpl-name').textContent = MOODS[m].tpl;
  const seen = at === 'dock' ? swim : at === 'final' ? fin : hero;
  seen.setMood(m);
  (window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 500 }) : setTimeout)(() => [hero, fin, swim].forEach((a) => { if (a !== seen && a.mood !== m) a.setMood(m); }));
  if (changed) {
    wash(mockHero, MOODS[m].wall);
    $('.m-title', mockHero).textContent = MOODS[m].tpl;
    setTimeout(() => { reflect.style.backgroundImage = `url(${wallUrl(MOODS[m].wall)})`; }, still ? 0 : 520);
    if (!still) replay(shore, 'surging');
  }
  if (!quiet) {
    // the surge reaches the shell a beat after the pick
    setTimeout(() => squash(heroIn, 1.2), still ? 0 : 480);
    hero.spin(); hero.setFace('happy', 1000);
    speak(`${MOODS[m].name} it is. This is ${MOODS[m].tpl}.`);
  }
}
radios(looks, (b) => setMood(b.dataset.mood));
/* ---------- the same look on Windows or on a Mac ---------- */
const osPick = $('#os'), osThumb = document.createElement('span');
osThumb.className = 'thumb'; osThumb.setAttribute('aria-hidden', 'true'); osPick.prepend(osThumb);
const moveOsThumb = thumbFor(osPick, osThumb);
function setOS(os, quiet) {
  document.body.dataset.os = os; check(osPick, $(`[data-os="${os}"]`, osPick)); moveOsThumb();
  $$('.os-name').forEach((el) => { el.textContent = os === 'mac' ? 'macOS' : 'Windows'; });
  if (!quiet) { ripple(mockHero); speak(os === 'mac' ? 'Same look, on a Mac.' : 'Same look, on Windows.'); }
}
radios(osPick, (b) => setOS(b.dataset.os));
setOS(/mac/i.test(navigator.userAgentData?.platform || navigator.platform || '') ? 'mac' : 'win', true);
heroShell.addEventListener('click', () => { const ids = Object.keys(MOODS); setMood(ids[(ids.indexOf(mood) + 1) % ids.length]); });

/* ---------- on phones the shore's layers follow the stacked layout ---------- */
const heroEl = $('#top'), floatEl = $('#float'), floatIn = $('#float-in'), beach = $('.beach');
function strata() {
  if (!phone.matches) { heroEl.style.removeProperty('--hz-px'); heroEl.style.removeProperty('--sd-px'); return; }
  heroEl.style.setProperty('--hz-px', `${floatEl.offsetTop + floatEl.offsetHeight * .7}px`);
  heroEl.style.setProperty('--sd-px', `${beach.offsetTop + 34}px`);
}
new ResizeObserver(strata).observe(heroEl); strata();

/* ---------- the swimmer: sand → corner → sand ---------- */
const SW = 160; // the swimmer's drawn size; homes are reached by scaling it
const homes = { hero: heroShell, final: finalShell };
let at = 'hero', fl = null, pos = null, hinted = false, refocus = false;
const dockBox = () => { const s = phone.matches ? 56 : 68, m = phone.matches ? 12 : 18; return { x: innerWidth - m - s / 2, y: innerHeight - m - s / 2, s: s / SW }; };
const homeBox = (h) => { if (h === 'dock') return dockBox(); const r = homes[h].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / SW }; };
const place = (p, extra = '') => { sw.style.transform = `translate3d(${(p.x - SW / 2).toFixed(1)}px,${(p.y - SW / 2).toFixed(1)}px,0) ${extra} scale(${p.s.toFixed(3)})`; };
const shows = (h) => { heroShell.style.visibility = h === 'hero' ? '' : 'hidden'; finalShell.style.visibility = h === 'final' ? '' : 'hidden'; spot.classList.toggle('away', h !== 'hero'); };
let bubs = 0;
function bubble(x, y, s = 1) {
  if (bubs > 36) return;
  bubs++;
  const b = document.createElement('i'), r = rnd(6, 15) * Math.max(.55, s);
  b.className = 'bub'; b.style.cssText = `left:${x - r / 2}px;top:${y - r / 2}px;width:${r}px;height:${r}px`;
  document.body.append(b);
  const dx = rnd(-18, 18), up = rnd(40, 100);
  b.animate([{ transform: 'scale(.3)', opacity: .95 }, { transform: `translate(${dx * .6}px,${-up * .5}px) scale(1)`, opacity: .85, offset: .5 }, { transform: `translate(${dx}px,${-up}px) scale(1.15)`, opacity: 0 }],
    { duration: rnd(900, 1500), easing: 'cubic-bezier(.2,.6,.3,1)' }).onfinish = () => { b.remove(); bubs--; };
}
function settle(h, quiet) {
  at = h; fl = null; shows(h);
  if (refocus) { refocus = false; (h === 'dock' ? sw : h === 'hero' ? heroShell : $('#nav .btn')).focus({ preventScroll: true }); }
  if (h === 'dock') {
    sw.hidden = false; sw.classList.add('docked'); sw.classList.remove('flying'); pos = dockBox(); place(pos);
    if (!hinted) { hinted = true; setTimeout(() => { if (at === 'dock' && panel.hidden && $('#describe').classList.contains('idle')) { hint.classList.add('on'); setTimeout(() => hint.classList.remove('on'), 5000); } }, 1800); }
  } else {
    sw.hidden = true; sw.classList.remove('docked', 'flying');
    if (!quiet) squash(h === 'hero' ? heroIn : finalIn, .8);
  }
}
function go(to) {
  if (fl ? fl.to === to : at === to) return;
  if (panel.contains(document.activeElement) || document.activeElement === sw) refocus = true;
  if (!panel.hidden) { panel.hidden = true; sw.setAttribute('aria-expanded', 'false'); }
  hint.classList.remove('on'); sw.classList.remove('tucked');
  const start = fl ? { ...pos } : homeBox(at);
  if (still) { settle(to); return; }
  shows(null);
  sw.hidden = false; sw.classList.remove('docked'); sw.classList.add('flying');
  swim.setFace('happy'); swim.spin();
  const first = homeBox(to), dist = Math.hypot(first.x - start.x, first.y - start.y);
  const D = Math.min(1300, Math.max(800, 640 + dist * .4)), t0 = performance.now(), me = (fl = { to });
  let prev = start, lastBub = 0;
  const step = (now) => {
    if (fl !== me) return; // redirected mid-swim: the new flight starts from here
    const end = homeBox(to), m = Math.min(1, (now - t0) / D);
    const e = m < .5 ? 4 * m * m * m : 1 - (-2 * m + 2) ** 3 / 2;
    // dive a little first, then rise into place, like a stroke through water
    const dx = end.x - start.x, lift = Math.min(dist * .35, 240);
    const p1 = { x: start.x + dx * .1, y: start.y + lift * .55 }, p2 = { x: end.x - dx * .25, y: end.y - lift }, u = 1 - e;
    const x = u * u * u * start.x + 3 * u * u * e * p1.x + 3 * u * e * e * p2.x + e * e * e * end.x;
    const y = u * u * u * start.y + 3 * u * u * e * p1.y + 3 * u * e * e * p2.y + e * e * e * end.y;
    const s = start.s + (end.s - start.s) * e, vx = x - prev.x, vy = y - prev.y, sp = Math.hypot(vx, vy);
    const ang = Math.atan2(vy, vx), st = Math.min(sp * .012, .22), tilt = Math.max(-18, Math.min(18, vx * 1.4));
    pos = { x, y, s };
    place(pos, `rotate(${tilt.toFixed(1)}deg) rotate(${ang.toFixed(3)}rad) scale(${(1 + st).toFixed(3)},${(1 - st * .55).toFixed(3)}) rotate(${(-ang).toFixed(3)}rad)`);
    if (now - lastBub > 42 && sp > 1.5) { bubble(x - vx * 3, y - vy * 3 + 10 * s, s); lastBub = now; }
    prev = { x, y };
    if (m < 1) requestAnimationFrame(step);
    else { swim.setFace('pill'); settle(to); if (to === 'dock') squash(swBob, .7); }
  };
  requestAnimationFrame(step);
}
let heroOut = false, finIn = false;
function want() {
  // the shell stays on the sand while you can see it, and swims off once it scrolls under the nav
  const h = heroShell.getBoundingClientRect();
  heroOut = heroOut ? h.top < 140 : h.bottom < 90;
  const r = finalShell.getBoundingClientRect();
  // swim back once its spot on the sand is fully in view, leave once the spot is off screen again
  finIn = finIn ? r.top < innerHeight : r.bottom < innerHeight - 24;
  return finIn ? 'final' : heroOut ? 'dock' : 'hero';
}
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const w = want();
    if (w !== (fl ? fl.to : at)) go(w);
  });
}, { passive: true });
addEventListener('resize', () => { if (at === 'dock' && !fl) { pos = dockBox(); place(pos); } });

/* ---------- the panel the docked shell opens ---------- */
const panel = $('#agent-panel'), log = $('#agent-log'), hint = $('#swim-hint');
const ANSWERS = {
  system: ['Does it change my system settings?', 'Some parts will: wallpapers, and cursors on Windows, go through your system\'s own settings, and the taskbar, dock, launcher and widgets are drawn by Moodshell on top. Today the dashboard previews them, and every part is labeled so you know which is which.'],
  account: ['Do I need an account?', 'No. Only the marketplace will need one, and it isn\'t here yet.'],
  data: ['Does anything leave my computer?', 'The first-theme questions and the Describe it helper run on your computer, with no account and no key. The weather widget is the one part that goes online: it asks Open-Meteo for the forecast where you choose.'],
};
function openPanel(open, giveFocus = true) {
  panel.hidden = !open; sw.setAttribute('aria-expanded', String(open));
  if (open) { hint.classList.remove('on'); sw.classList.remove('tucked'); squash(swBob, .6); swim.setFace('happy', 700); $('#agent-qs button')?.focus(); }
  else if (giveFocus) (at === 'dock' ? sw : heroShell).focus();
}
addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !sw.contains(e.target)) openPanel(false, false); });
sw.addEventListener('click', () => { if (at === 'dock' && !fl) openPanel(panel.hidden); });
$('#agent-x').addEventListener('click', () => openPanel(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) openPanel(false); });
let asking = false;
$$('#agent-qs button').forEach((b) => b.addEventListener('click', async () => {
  if (asking) return;
  asking = true; $$('#agent-qs button').forEach((x) => { x.disabled = x !== b; });
  const [q, a] = ANSWERS[b.dataset.q];
  while (log.children.length > 7) log.children[1].remove(); // keep the greeting and the last three answers
  log.insertAdjacentHTML('beforeend', `<p class="msg me">${q}</p>`);
  log.scrollTop = log.scrollHeight; swim.spin();
  await sleep(still ? 0 : 450);
  log.insertAdjacentHTML('beforeend', `<p class="msg bot">${a}</p>`);
  log.scrollTop = log.scrollHeight;
  asking = false; $$('#agent-qs button').forEach((x) => { x.disabled = false; });
}));

/* ---------- one frame loop: eyes follow the pointer, the floating desktop leans toward it ---------- */
let px = innerWidth / 2, py = innerHeight / 3, heroVis = true, finVis = false, rx = 0, ry = 0;
let wake = performance.now() + 4000;
const poke = () => { wake = performance.now() + 1500; };
addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; poke(); }, { passive: true });
addEventListener('scroll', poke, { passive: true });
new IntersectionObserver(([e]) => { heroVis = e.isIntersecting; }).observe(heroEl);
new IntersectionObserver(([e]) => { finVis = e.isIntersecting; }).observe(finalShell);
const swells = $$('.swell', shore), pulls = swells.map((s) => parseFloat(getComputedStyle(s).getPropertyValue('--pl')) || 0);
(function loop() {
  if (still) return; // reduced motion: the eyes stay put
  requestAnimationFrame(loop);
  if (performance.now() > wake || fl) return;
  if (heroVis && at === 'hero' && !fl) { hero.look(px, py, heroShell.getBoundingClientRect()); hero.tick(); }
  if (finVis && at === 'final' && !fl) { fin.look(px, py, finalShell.getBoundingClientRect()); fin.tick(); }
  if (at === 'dock' && !fl) { swim.look(px, py, sw.getBoundingClientRect()); swim.tick(); }
  if (fine && !still && heroVis) {
    rx += ((py / innerHeight - .5) * -6 - rx) * .07; ry += ((px / innerWidth - .5) * 9 - ry) * .07;
    floatIn.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    const lean = px / innerWidth - .5; swells.forEach((s, i) => { s.style.translate = `${(lean * pulls[i]).toFixed(1)}px 0`; });
  }
})();
if (!still) (function blink() { setTimeout(() => { hero.blink(); fin.blink(); swim.blink(); blink(); }, 2600 + Math.random() * 2800); })();

/* ---------- the one page-load moment: the wave brings the desktop, then washes the shell ashore ---------- */
if (!still) {
  const out = 'cubic-bezier(.2,.8,.2,1)';
  $$('.h-line > span').forEach((s, i) => s.animate([{ transform: 'translateY(108%)' }, { transform: 'none' }], { duration: 950, delay: 120 + i * 120, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' }));
  $$('.lede, .hero .cta-row').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: 440 + i * 110, easing: out, fill: 'backwards' }));
  mockHero.animate([{ opacity: 0, transform: 'translateY(60px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 1200, delay: 200, easing: out, fill: 'backwards' });
  reflect.animate([{ opacity: 0 }, { opacity: .34 }], { duration: 1200, delay: 500, fill: 'backwards' });
  $('.m-wall', mockHero).style.backgroundImage = 'none';
  setTimeout(() => wash(mockHero, MOODS[mood].wall), 620);
  setTimeout(() => replay(shore, 'surging'), 700);
  heroIn.animate([{ transform: 'translate(-110px,26px) rotate(-150deg) scale(.7)', opacity: 0 }, { transform: 'translate(10px,0) rotate(12deg) scale(1.07,.92)', opacity: 1, offset: .62 },
    { transform: 'scale(.97,1.04)', offset: .82 }, { transform: 'none', opacity: 1 }], { duration: 1250, delay: 760, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
  setTimeout(() => hero.spin(), 1500);
  $$('.looks, .tpl-cap, .say').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1300 + i * 90, easing: out, fill: 'backwards' }));
}

/* ---------- nav: a pearl lens slides under the pointer on a spring; dark glass over the deep ---------- */
const nav = $('#nav'), navLinks = $('#nav-links');
const spring = (response, damping) => ({ k: (2 * Math.PI / response) ** 2, c: 4 * Math.PI * damping / response });
if (fine) {
  const lens = document.createElement('span'); lens.className = 'nav-lens'; navLinks.prepend(lens);
  const MOVE = spring(.38, .78), SHOW = spring(.26, 1), s = { x: 0, vx: 0, tx: 0, w: 0, vw: 0, tw: 0, a: 0, va: 0, ta: 0 };
  let raf = 0, last = 0, lit = null;
  const step = (now) => {
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
    for (const [p, v, t, k] of [['x', 'vx', 'tx', MOVE], ['w', 'vw', 'tw', MOVE], ['a', 'va', 'ta', SHOW]]) { s[v] += (k.k * (s[t] - s[p]) - k.c * s[v]) * dt; s[p] += s[v] * dt; }
    const st = still ? 0 : Math.min(Math.abs(s.vx) / 2600, .16), pop = .86 + .14 * Math.min(1, s.a);
    lens.style.width = `${s.w.toFixed(1)}px`;
    lens.style.transform = `translateX(${s.x.toFixed(1)}px) scale(${(pop * (1 + st)).toFixed(3)},${(pop * (1 - st * .55)).toFixed(3)})`;
    lens.style.opacity = Math.max(0, Math.min(1, s.a)).toFixed(3);
    const moving = Math.abs(s.vx) + Math.abs(s.vw) + Math.abs(s.va) > .4 || Math.abs(s.tx - s.x) + Math.abs(s.tw - s.w) + Math.abs(s.ta - s.a) > .4;
    raf = moving ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const to = (a) => {
    const fresh = s.a < .05;
    s.tx = a.offsetLeft; s.tw = a.offsetWidth; s.ta = 1;
    if (fresh) { s.x = s.tx; s.w = s.tw; s.vx = s.vw = 0; } // appear where the pointer is, don't fly in from the last spot
    lit?.classList.remove('lit'); lit = a; a.classList.add('lit'); kick();
  };
  const off = () => { s.ta = 0; lit?.classList.remove('lit'); lit = null; kick(); };
  $$('a', navLinks).forEach((a) => { a.addEventListener('pointerover', () => to(a)); a.addEventListener('focus', () => { if (a.matches(':focus-visible')) to(a); }); });
  navLinks.addEventListener('pointerleave', off);
  navLinks.addEventListener('focusout', (e) => { if (!navLinks.contains(e.relatedTarget)) off(); });
  navLinks.addEventListener('pointermove', (e) => { lens.style.setProperty('--mx', `${((e.clientX - navLinks.getBoundingClientRect().left - s.x) / Math.max(1, s.w)) * 100}%`); });
  // buttons: the sheen follows the pointer; the big ones lean toward it a little
  $$('.btn').forEach((b) => b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`); }));
  if (!still) $$('.magnet').forEach((b) => {
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.translate = `${(((e.clientX - r.left) / r.width - .5) * 10).toFixed(1)}px ${(((e.clientY - r.top) / r.height - .5) * 8).toFixed(1)}px`; });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });
}
new IntersectionObserver(([e]) => nav.classList.toggle('dark', e.isIntersecting), { rootMargin: '-36px 0px -92% 0px' }).observe($('.deep-in'));

/* ---------- the bubble cursor and water ripples (mouse only, never with reduced motion) ---------- */
if (fine && !still) {
  let dot = null, bub = null, x = 0, y = 0, raf = 0, last = 0, ts = 1, down = false;
  const K = spring(.24, .72), G = spring(.3, .62), b = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0 };
  const build = () => {
    dot = document.createElement('i'); dot.className = 'cur-dot'; bub = document.createElement('i'); bub.className = 'cur-bub';
    document.body.append(bub, dot); b.x = x; b.y = y;
  };
  const step = (now) => {
    const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60); last = now;
    b.vx += (K.k * (x - b.x) - K.c * b.vx) * dt; b.x += b.vx * dt;
    b.vy += (K.k * (y - b.y) - K.c * b.vy) * dt; b.y += b.vy * dt;
    b.vs += (G.k * (ts - b.s) - G.c * b.vs) * dt; b.s += b.vs * dt;
    const sp = Math.hypot(b.vx, b.vy), ang = Math.atan2(b.vy, b.vx), st = Math.min(sp / 4000, .22);
    bub.style.transform = `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0) rotate(${ang.toFixed(3)}rad) scale(${(b.s * (1 + st)).toFixed(3)},${(b.s * (1 - st * .7)).toFixed(3)}) rotate(${(-ang).toFixed(3)}rad)`;
    const moving = sp > 2 || Math.abs(b.vs) > .01 || Math.abs(x - b.x) + Math.abs(y - b.y) > .3 || Math.abs(ts - b.s) > .005;
    raf = moving ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const aim = (t) => {
    const hot = t.closest('a, button, [role="radio"], [role="tab"], .car-card, summary, label');
    const text = !hot && t.closest('input, textarea');
    ts = (hot ? 1.6 : text ? .6 : 1) * (down ? .82 : 1);
    dot.classList.toggle('off', !!(hot || text));
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') { document.documentElement.classList.remove('has-cursor'); return; }
    if (!dot) build();
    document.documentElement.classList.add('has-cursor');
    x = e.clientX; y = e.clientY;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    aim(e.target); kick();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || !dot) return; down = true; aim(e.target); kick(); }, { passive: true });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse' || !dot) return; down = false; aim(e.target); kick(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (dot) { dot.style.opacity = '0'; bub.style.opacity = '0'; } });
  document.documentElement.addEventListener('pointerenter', () => { if (dot) { dot.style.opacity = ''; bub.style.opacity = ''; } });
}
if (!still) addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  for (let i = 0; i < 2; i++) {
    const r = document.createElement('i'); r.className = 'ripple'; r.style.left = `${e.clientX}px`; r.style.top = `${e.clientY}px`; document.body.append(r);
    r.animate([{ transform: 'scale(.3)', opacity: .75 }, { transform: `scale(${2.4 + i * 1.2})`, opacity: 0 }], { duration: 700 + i * 220, delay: i * 120, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => r.remove();
  }
}, { passive: true });

/* ---------- parts: the desktop builds itself, one part per step ---------- */
const steps = $$('#steps li'), mStory = $('#mock-story'), stageFill = $('#stage-fill');
let stepNow = -1;
function showStep(n) {
  if (n === stepNow) return;
  stepNow = n;
  steps.forEach((li, i) => li.classList.toggle('on', i === n));
  for (let i = 0; i < steps.length; i++) mStory.classList.toggle(`p${i}`, i <= n);
  mStory.dataset.focus = String(n);
  stageFill.style.setProperty('--p', String((n + 1) / steps.length));
}
// the wallpaper is there from the start, so the stage never shows an empty box before the first step reaches the middle
mStory.classList.add('p0');
const stepIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) showStep(+e.target.dataset.step); }), { rootMargin: '-45% 0px -45% 0px' });
steps.forEach((li) => stepIO.observe(li));

/* ---------- templates: a carousel you can drag, click or arrow through ---------- */
const track = $('#car-track'), carousel = $('#carousel');
TEMPLATES.forEach((t, i) => track.insertAdjacentHTML('beforeend', `<button type="button" class="car-card" data-i="${i}" aria-label="${t.name}"><img src="${wallUrl(t.id)}" alt="" draggable="false" decoding="async"><span class="car-dock" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>`));
const cards = $$('.car-card', track), N = cards.length;
let ci = TEMPLATES.findIndex((t) => t.id === 'midnight-city');
function lay(f) {
  cards.forEach((c, i) => {
    const o = ((((i - f) % N) + N + N / 2) % N) - N / 2, a = Math.abs(o);
    // flat on purpose: 3D-tilted cards made the browser redraw all of them on every scrolled frame
    c.style.transform = `translate(-50%,-50%) translateX(${(o * 60).toFixed(2)}%) scale(${(1 - Math.min(a, 2.5) * .15).toFixed(3)})`;
    c.style.opacity = a > 2.5 ? '0' : String(Math.min(1, 1 - (a - 1.5) * .6));
    c.style.zIndex = String(50 - Math.round(a * 10));
    c.style.pointerEvents = a > 2.5 ? 'none' : '';
  });
}
function select(i) {
  ci = ((i % N) + N) % N; lay(ci);
  cards.forEach((c, k) => { c.setAttribute('aria-current', String(k === ci)); c.tabIndex = k === ci ? 0 : -1; });
  $('#car-name').textContent = TEMPLATES[ci].name; $('#car-about').textContent = TEMPLATES[ci].about;
}
select(ci);
let drag = null, dragged = false;
carousel.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.target.closest('.car-nav')) return;
  drag = { x: e.clientX, f: ci, lx: e.clientX, t: performance.now(), v: 0, id: e.pointerId }; dragged = false;
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  if (!dragged && Math.abs(dx) > 6) { dragged = true; carousel.classList.add('dragging'); }
  if (!dragged) return;
  const now = performance.now(); drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.t); drag.lx = e.clientX; drag.t = now;
  lay(drag.f - dx / (cards[0].offsetWidth * .56));
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!dragged) return;
  carousel.classList.remove('dragging');
  select(Math.round(d.f - (e.clientX - d.x) / (cards[0].offsetWidth * .56) - d.v * 1.5)); // a fling carries on a card or two
  setTimeout(() => { dragged = false; }); // after the click this pointerup may still fire
};
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);
cards.forEach((c, i) => c.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); dragged = false; return; } if (i !== ci) select(i); }));
$('#car-prev').addEventListener('click', () => select(ci - 1));
$('#car-next').addEventListener('click', () => select(ci + 1));
carousel.addEventListener('keydown', (e) => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!d || !e.target.closest('.car-card')) return;
  e.preventDefault(); select(ci + d); cards[ci].focus({ preventScroll: true });
});
// the dashboard's own two first-run questions, mapped to the same templates it would pick (welcome.tsx)
const PICK = { focus: { dark: 'study-os', light: 'ink-paper' }, work: { dark: 'midnight-city', light: 'ink-paper' }, code: { dark: 'catppuccin-mocha', light: 'ink-paper' },
  play: { dark: 'arena', light: 'cloud-nine' }, unwind: { dark: 'lofi-room', light: 'cloud-nine' } };
const ans = { for: 'work', tone: 'dark' };
const pickTpl = () => select(TEMPLATES.findIndex((t) => t.id === PICK[ans.for][ans.tone]));
radios($('#q-for'), (b) => { check($('#q-for'), b); ans.for = b.dataset.v; pickTpl(); });
radios($('#q-tone'), (b) => { check($('#q-tone'), b); ans.tone = b.dataset.v; pickTpl(); });

/* ---------- moods: each press is one undo step, and goes a little further ---------- */
const mFeel = $('#mock-feel'), did = $('#feel-did'), undo = $('#feel-undo');
const START = { sat: 1, warm: 0, light: 1, r: 1.4, dock: 1, busy: 1 };
const LIMIT = { sat: [.35, 1.7], warm: [0, .55], light: [.6, 1.3], r: [.4, 3.4], dock: [.85, 1.25] };
const STEP = {
  calmer: (s) => ({ sat: s.sat - .18, r: s.r + .45 }), cosier: (s) => ({ warm: s.warm + .14, r: s.r + .35 }), bolder: (s) => ({ sat: s.sat + .2, dock: s.dock + .08, r: s.r - .35 }),
  darker: (s) => ({ light: s.light - .1 }), lighter: (s) => ({ light: s.light + .1 }), quieter: () => ({ busy: 0 }),
};
const SAID = { calmer: 'Made it calmer', cosier: 'Made it cosier', bolder: 'Made it bolder', darker: 'Made the colours darker', lighter: 'Made the colours lighter', quieter: 'Made it less busy' };
let feelState = { ...START };
const past = [];
const clampTo = (k, v) => (LIMIT[k] ? Math.min(LIMIT[k][1], Math.max(LIMIT[k][0], v)) : v);
function paint() {
  const s = feelState;
  mFeel.style.cssText = `--m-sat:${s.sat};--m-warm:${s.warm};--m-light:${s.light};--m-r:${s.r}cqw;--m-dock:${s.dock}`;
  mFeel.classList.toggle('quiet', !s.busy);
  undo.disabled = !past.length; undo.textContent = past.length ? `Undo (${past.length})` : 'Undo';
}
$$('[data-feel]').forEach((b) => b.addEventListener('click', () => {
  const change = STEP[b.dataset.feel](feelState), nextState = { ...feelState };
  for (const [k, v] of Object.entries(change)) nextState[k] = clampTo(k, v);
  if (JSON.stringify(nextState) === JSON.stringify(feelState)) { did.textContent = `${b.textContent} is as far as it goes.`; return; } // nothing changed, so no undo step
  past.push(feelState); feelState = nextState; did.textContent = `${SAID[b.dataset.feel]}.`; paint(); ripple(mFeel);
}));
undo.addEventListener('click', () => { if (!past.length) return; feelState = past.pop(); did.textContent = past.length ? 'Undid one step.' : 'Lo-fi Room, as it comes.'; paint(); ripple(mFeel); });

/* ---------- describe it: someone types a request, and a crew of cursors builds a brand-new theme in front of them ---------- */
const chatLog = $('#chat-log'), mSay = $('#mock-say'), ciBox = $('#chat-input'), ciText = $('#ci-text'), SAY_FROM = mSay.dataset.wall, THEME = 'Stone Vigil';
const ASK = 'A gothic cemetery in thick fog: a stone angel, bare trees, snow, all grey but a little red';
const DONE = `${THEME} is built. In the real app you could save it, then undo any one of the twelve parts.`;
const SWATCHES = [['Charcoal', '#1A1C20'], ['Fog', '#8E949A'], ['Silver', '#D6DADD'], ['Moss', '#4A4F45'], ['Grave rose', '#8E1B24']];
const avatar = () => `<span class="av">${spiralSVG({ mood: 'anime', small: true, tile: true })}</span>`;
const SPRING = getComputedStyle(document.documentElement).getPropertyValue('--spring').trim() || 'cubic-bezier(.2, .8, .2, 1)', SMOOTH = 'cubic-bezier(.45, .05, .3, 1)';
const ARROW = '<svg viewBox="0 0 24 24"><path d="M5 3l14 8.2-6.2 1.6L9.6 19z"/></svg>';
// name, colour, and 1 when the name needs dark text on that colour
const CREW = [['Fog', '#8b5cf6'], ['Sky', '#0ea5e9'], ['Trees', '#22c55e'], ['Graves', '#14b8a6'], ['Angel', '#f97316'], ['Mist', '#6366f1'], ['Ash', '#ec4899'], ['Taskbar', '#eab308', 1], ['Fonts', '#d946ef'], ['Icons', '#84cc16', 1], ['Cursor', '#b45309'], ['Windows', '#f43f5e']];
// the finished theme as classes: reduced motion shows it at once, and the animation ends on exactly this state
const SV = ['sv-task', 'sv-clock', 'sv-dock', 'sv-cur', 'sv-win', 'sv-lay', 'sv-done'];
const W_TO = ['translate(-12cqw, -4.75cqw) scale(.5)', 'translate(-52.75cqw, 17.4cqw) scale(.55)']; // the same as .sv-lay in the CSS
const ANGEL = [54, 28]; // where the angel sits in img/stone-vigil.jpg, in cqw of the 100 × 62.5 preview; CSS reads it as --ax / --ay
mSay.style.setProperty('--ax', ANGEL[0]); mSay.style.setProperty('--ay', ANGEL[1]);

/* the new wallpaper: a painted picture under banks of fog that the crew clears one by one */
const crew = document.createElement('div'); crew.className = 'crew'; crew.setAttribute('aria-hidden', 'true'); mSay.append(crew);
$('.m-crest', mSay).insertAdjacentHTML('afterend', '<div class="sv-art"><div class="sv-wall"><img src="img/stone-vigil.jpg" alt="" loading="lazy" decoding="async"></div><div class="sv-mist"><i></i><i></i></div><div class="sv-veil"><i class="p-base"></i><i class="p-top"></i><i class="p-left"></i><i class="p-right"></i><i class="p-ground"></i><i class="p-angel"></i></div><div class="sv-name"></div></div>');
// until the picture exists, a plain fog gradient stands in for it
const wallImg = $('.sv-wall img', mSay);
wallImg.addEventListener('error', () => mSay.classList.add('sv-noimg'), { once: true });
// the drifting mist only moves while the preview is on screen
new IntersectionObserver(([e]) => mSay.classList.toggle('sv-idle', !e.isIntersecting)).observe(mSay);
const art = (sel) => $(sel, mSay);
// every animation of a run is kept, so a replay can cancel the lot; all of it is transform or opacity, through the Web Animations API
let sayAnims = [];
const an = (el, kf, o) => { const a = el.animate(kf, o); sayAnims.push(a); return a; };
const settled = (a) => a.finished.catch(() => {}); // a replay cancels the old run: that is a stop, not an error
const r2 = (n) => Math.round(n * 100) / 100;
const pt = (x, y, s = 1) => `translate(${r2(x)}cqw, ${r2(y)}cqw) scale(${s})`;
const put = (cls, style) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = style; crew.append(el); return el; };
const box = (hp, label, l, t, w, h) => { const b = put('sel', `--c:${hp.c};left:${l}cqw;top:${t}cqw;width:${w}cqw;height:${h}cqw`); b.innerHTML = `<em>${label}</em>`; return b; };
const where = (el, fx = .5, fy = .5) => { const m = mSay.getBoundingClientRect(), r = el.getBoundingClientRect(), c = m.width / 100; return [(r.left - m.left + r.width * fx) / c, (r.top - m.top + r.height * fy) / c]; };
const fade = (el, to, ms = 260, delay = 0) => settled(an(el, [{ opacity: 1 - to }, { opacity: to }], { duration: ms, delay, fill: 'forwards' }));
const goTo = (hp, xy, ms = 340, delay = 0, easing = SPRING) => {
  hp.el.classList.toggle('flip', xy[0] > 80); hp.el.classList.toggle('up', xy[1] > 50);
  const a = an(hp.el, [{ transform: pt(...hp.pos) }, { transform: pt(...xy) }], { duration: ms, delay, easing, fill: 'forwards' });
  hp.pos = xy; return settled(a);
};
const tap = (hp) => settled(an(hp.el, [{ transform: pt(...hp.pos) }, { transform: pt(...hp.pos, .74) }, { transform: pt(...hp.pos) }], { duration: 220, easing: 'ease-out' }));
const ring = (hp) => an(put('burst', `--c:${hp.c};left:${hp.pos[0]}cqw;top:${hp.pos[1]}cqw`), [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
// a bank of fog thins and drifts off, showing the picture under it
const fly = (img) => {
  const a = img?.getBoundingClientRect(), b = mSay.getBoundingClientRect();
  if (!a?.width || !b.width) return Promise.resolve();
  const l = chatLog.getBoundingClientRect(), s = b.width / a.width, R = parseFloat(getComputedStyle(mSay).borderTopLeftRadius) || 0;
  // placed in page coordinates, so it scrolls with the page; it starts cut to the part of the card the chat shows (below its 28px top fade)
  const c = img.cloneNode(); c.className = 'gen-fly'; c.style.cssText = `left:${r2(a.left + scrollX)}px;top:${r2(a.top + scrollY)}px;width:${a.width}px;height:${a.height}px`;
  document.body.append(c);
  const cut = `inset(${r2(Math.max(0, l.top + 28 - a.top))}px 0px ${r2(Math.max(0, a.bottom - l.bottom))}px 0px round 10px)`, whole = `inset(0px 0px 0px 0px round ${r2(R / s)}px)`; // ends on the preview's own corners
  const to = `translate(${r2(b.left - a.left)}px, ${r2(b.top - a.top)}px) scale(${s.toFixed(4)})`;
  settled(an(c, [{ transform: 'none', clipPath: cut, opacity: 1, easing: SMOOTH }, { transform: to, clipPath: whole, opacity: 1, offset: .7 }, { transform: to, clipPath: whole, opacity: 0 }], { duration: 1200, fill: 'forwards' })).then(() => c.remove());
  return sleep(840); // it has landed; the copy fades into the fog while the crew starts
};
const lift = (sel, to, ms) => settled(an(art(sel), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], { duration: ms, easing: SMOOTH, fill: 'forwards' }));
function mark(i, state) {
  const li = $$('.parts li', chatLog)[i]; if (!li) return;
  li.className = state; li.lastElementChild.textContent = state === 'ok' ? ', done' : ', in progress';
  if (state !== 'ok') return;
  const n = $$('.parts li.ok', chatLog).length, prog = $('.prog', chatLog);
  prog.style.setProperty('--p', n / CREW.length); prog.querySelector('b').textContent = n;
}
async function build(live) {
  const hps = CREW.map(([name, c, dark], i) => {
    const el = put(`ag${dark ? ' lite' : ''}`, `--c:${c}${dark ? ';--t:#1b1606' : ''}`);
    el.innerHTML = `${ARROW}<b>${name}</b>`;
    fade(el, 1, 160, i * 40);
    return { el, c, i, pos: [104, 24 + (i % 6) * 5] }; // they come in from the chat, on the right
  });
  const [fog, sky, trees, graves, angel, mist, ash, task, font, icons, cur, win] = hps;
  const wins = $$('.m-win', mSay), mac = document.body.dataset.os === 'mac';
  let clear, fogGo; const cleared = new Promise((r) => (clear = r)), fogged = new Promise((r) => (fogGo = r));
  const after = (p, ms) => live(p.then(() => sleep(ms)));
  const job = async (hp, first, fn) => { await live(goTo(hp, first, 380, hp.i * 40)); await fn(); mark(hp.i, 'ok'); };
  const winsOff = (async () => { // windows go down into the dock, so the crew has a clear desktop
    await live(goTo(win, where($$('.m-ctl i', wins[0])[mac ? 1 : 0]), 380, win.i * 40));
    mark(win.i, 'on'); await live(tap(win));
    const [dx, dy] = where($('.m-dock', mSay));
    wins.forEach((w, n) => { const [x, y] = where(w); w.minT = pt(dx - x, dy - y, .06); an(w, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .7 }, { transform: w.minT, opacity: 0 }], { duration: 420, delay: n * 70, easing: 'cubic-bezier(.55, 0, .75, .3)', fill: 'forwards' }); });
    await live(sleep(490)); clear();
    an($('.m-dock', mSay), [{ transform: 'translate(-50%, -50%)' }, { transform: 'translate(-50%, -50%) scale(1.06)' }, { transform: 'translate(-50%, -50%)' }], { duration: 360, easing: 'ease-out' });
    await live(goTo(win, [91, 50], 420));
  })();
  const fogT = job(fog, [4, 30], async () => { // a click, and a bank of fog rolls in over the old wallpaper
    await live(cleared); mark(0, 'on'); await live(tap(fog)); ring(fog);
    $$('.sv-veil i', mSay).forEach((p, n) => an(p, n ? [{ opacity: 0, transform: 'translateX(-30cqw)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: n ? n * 60 : 300, easing: SMOOTH, fill: 'forwards' }));
    await live(goTo(fog, [94, 30], 1000, 0, SMOOTH)); await live(sleep(250));
    await live(Promise.race([wallImg.decode().catch(() => {}), sleep(2500)]));
    await live(fly($$('.gen img', chatLog).pop())); // the picture the chat painted drops into the preview
    an(art('.sv-wall'), [{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' }); fogGo(); // the picture goes in behind the fog
    await live(goTo(fog, [92, 44], 360));
  });
  const skyT = job(sky, [28, 5], async () => { // wipes across the top and down the right side, and the fog lifts off the sky
    await after(fogged, 150); mark(1, 'on');
    fade(art('.p-base'), 0, 900); lift('.p-top', 'translateY(-10cqw)', 1300);
    await live(goTo(sky, [92, 8], 1100, 0, SMOOTH));
    lift('.p-right', 'translateX(14cqw)', 1100);
    await live(goTo(sky, [93, 40], 750, 0, SMOOTH));
  });
  const treesT = job(trees, [6, 12], async () => { // pushes the fog off the left side, where the trees stand
    await after(fogged, 400); mark(2, 'on');
    lift('.p-left', 'translateX(-14cqw)', 1100);
    await live(goTo(trees, [6, 40], 900, 0, SMOOTH));
  });
  const gravesT = job(graves, [10, 52], async () => { // sweeps along the ground, and the graves come out of the fog
    await after(fogged, 700); mark(3, 'on');
    lift('.p-ground', 'translateY(8cqw)', 1300);
    await live(goTo(graves, [84, 53], 1300, 0, SMOOTH));
  });
  const angelT = job(angel, [ANGEL[0] - 8, ANGEL[1] + 8], async () => { // the last bank parts around the angel
    await live(Promise.all([skyT, treesT, gravesT])); mark(4, 'on');
    await live(goTo(angel, ANGEL, 420)); await live(tap(angel)); ring(angel);
    await live(lift('.p-angel', 'scale(1.7)', 1500));
    await live(goTo(angel, [ANGEL[0] + 14, ANGEL[1] + 6], 420));
  });
  const mistT = job(mist, [8, 45], async () => { // lays two low bands of mist that keep drifting
    await live(angelT); mark(5, 'on');
    mSay.classList.add('sv-mist-on');
    await live(goTo(mist, [70, 47], 1200, 0, SMOOTH));
  });
  const ashT = job(ash, [12, 4], async () => { // crosses the top, and ash falls once, with three red petals in it
    await live(angelT); mark(6, 'on');
    goTo(ash, [88, 4], 1600, 0, SMOOTH);
    for (let i = 0; i < 22; i++) {
      const red = i % 7 === 3, x = 4 + Math.random() * 92, dx = (Math.random() - .5) * 10, rot = Math.random() * 360;
      an(put(`ash${red ? ' r' : ''}`, `left:${x.toFixed(1)}cqw`), [{ transform: `translate(0, -2cqw) rotate(${rot}deg)`, opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 },
        { transform: `translate(${dx.toFixed(1)}cqw, 60cqw) rotate(${rot + 200}deg)`, opacity: 0 }], { duration: 3800 + Math.random() * 1800, delay: i * 80, easing: 'cubic-bezier(.3, .1, .6, 1)', fill: 'both' });
    }
    await live(sleep(1600));
  });
  const taskT = job(task, [18, 50], async () => { // a click on the bar: charcoal glass, and a ring for a start button
    await after(cleared, 150); mark(7, 'on');
    await live(goTo(task, where($(mac ? '.m-title' : '.m-start', mSay)), 320)); await live(tap(task)); ring(task);
    mSay.classList.add('sv-task');
    await live(sleep(300)); await live(goTo(task, [12, 49], 380));
  });
  const fontT = job(font, [80, 31], async () => { // retypes the clock in a spaced serif, then writes the theme's name down the right edge
    await after(cleared, 350); mark(8, 'on');
    await live(goTo(font, where($('.m-widget', mSay), .5, .62), 300)); await live(tap(font));
    const big = $('.m-big', mSay), t = big.textContent; mSay.classList.add('sv-clock', 'retyping'); big.textContent = '';
    for (let n = 1; n <= t.length; n++) { await live(sleep(85)); big.textContent = t.slice(0, n); }
    mSay.classList.remove('retyping');
    const nm = art('.sv-name'), word = THEME.toUpperCase();
    await live(goTo(font, where(nm, .5, 0), 420));
    for (let n = 1; n <= word.length; n++) { await live(sleep(70)); nm.textContent = word.slice(0, n); }
    await live(goTo(font, [84, 52], 340));
  });
  const dk = (() => { const m = mSay.getBoundingClientRect(), r = $('.m-dock', mSay).getBoundingClientRect(), c = m.width / 100; return { l: (r.left - m.left) / c, t: (r.top - m.top) / c, w: r.width / c, h: r.height / c }; })();
  const iconsT = job(icons, [dk.l - 2, dk.t + dk.h / 2], async () => { // selects the dock: a slab of stone, with icons carved into it
    await after(cleared, 600); mark(9, 'on');
    const b = box(icons, 'Stone', dk.l - .8, dk.t - .8, dk.w + 1.6, dk.h + 1.6);
    an(b, [{ opacity: 1, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0)' }], { duration: 420, easing: SMOOTH, fill: 'forwards' });
    await live(goTo(icons, [dk.l + dk.w + .8, dk.t + dk.h + .8], 420, 0, SMOOTH));
    mSay.classList.add('sv-dock');
    $$('.m-dock i', mSay).forEach((ic, n) => an(ic, [{ transform: 'none' }, { transform: 'translateY(-32%) scale(1.15)' }, { transform: 'none' }], { duration: 420, delay: n * 55, easing: 'ease-out' }));
    await live(sleep(520)); fade(b, 0, 260);
  });
  const curT = job(cur, [60, 40], async () => { // picks up the desktop's own pointer and turns it to silver
    await after(cleared, 900); mark(10, 'on');
    const mc = $('.m-cursor', mSay);
    await live(goTo(cur, where(mc, .3, .3), 300)); await live(tap(cur));
    mSay.classList.add('sv-cur');
    an(mc, [{ transform: 'none' }, { transform: 'scale(1.6) rotate(-8deg)' }, { transform: 'none' }], { duration: 520, easing: SPRING });
    await live(sleep(250)); await live(goTo(cur, [57, 45], 340));
  });
  const sceneDone = Promise.all([fogT, skyT, treesT, gravesT, angelT]);
  const winsBack = (async () => { // the windows come back as smoked glass, smaller, at the left where the fog is open
    await winsOff; await live(sceneDone);
    mSay.classList.add('sv-win', 'sv-lay');
    wins.forEach((w, n) => an(w, [{ transform: w.minT, opacity: 0 }, { transform: W_TO[n], opacity: 1 }], { duration: 640, delay: n * 90, easing: SPRING, fill: 'forwards' }));
    await live(sleep(760));
    for (const w of wins) { await live(goTo(win, where(w, .9, .1), 340)); await live(tap(win)); }
    $('.m-title', mSay).textContent = THEME; mark(win.i, 'ok');
  })();
  await live(Promise.all([winsBack, sceneDone, mistT, ashT, taskT, fontT, iconsT, curT])); // every track is awaited here, so a replay mid-run never leaves a rejection unhandled
  // the finish: one breath of mist rolls across, and the crew heads back to the chat
  an(put('breath', ''), [{ transform: 'translateX(-70cqw)', opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .7 }, { transform: 'translateX(110cqw)', opacity: 0 }], { duration: 2200, easing: 'linear', fill: 'forwards' });
  hps.forEach((hp, i) => { goTo(hp, [106, 20 + (i % 6) * 6], 520, 220 + i * 35, SMOOTH); fade(hp.el, 0, 240, 500 + i * 35); });
  await live(sleep(1300));
  hps.forEach((hp) => hp.el.remove()); // the ash may still be falling; only the helpers go
}
const STOP = {};
let playing = 0, running = 0;
const botCard = (html) => chatLog.insertAdjacentHTML('beforeend', `<div class="bot-row">${avatar()}<div class="msg bot card">${html}</div></div>`);
const themeCard = () => `<p>Here is a new theme, <b>${THEME}</b>: a stone angel in grey fog, with red kept for small things.</p><ul class="sw" aria-label="Theme colours">${SWATCHES.map(([n, h], i) => `<li style="--s:${h};--n:${i}" title="${n}"><i></i><b class="vh">${n}</b><span>${h}</span></li>`).join('')}</ul>`;
const genCard = (done) => `<p>First, the wallpaper.</p><div class="gen${done ? ' done' : ''}"><img src="img/stone-vigil.jpg" alt="" decoding="async"><i class="gen-veil"></i><span class="gen-tag" aria-hidden="true">Painting <b>0</b>%</span></div>`;
const genImg = () => { // the newest picture card; until the file exists it shows the fog gradient
  const g = $$('.gen', chatLog).pop(), i = $('img', g);
  i.addEventListener('error', () => g.classList.add('noimg'), { once: true });
  if (i.complete && !i.naturalWidth) g.classList.add('noimg');
  return g;
};
const planCard = (all) => `<p><b>Twelve helpers</b>, one part each</p><ul class="parts${all ? ' folded' : ''}">${CREW.map(([n, c]) => `<li${all ? ' class="ok"' : ''} style="--c:${c}"><i></i>${n}<span class="vh">${all ? ', done' : ''}</span></li>`).join('')}</ul><p class="prog" style="--p:${all ? 1 : 0}"><i></i><span><b>${all ? 12 : 0}</b> of 12 done</span></p>`;
function sayReset() {
  sayAnims.forEach((a) => a.cancel()); sayAnims = []; crew.textContent = '';
  mSay.classList.remove(...SV, 'retyping', 'sv-mist-on'); $('.m-title', mSay).textContent = NAMES[SAY_FROM]; art('.sv-name').textContent = ''; tickClock();
  const mist = art('.sv-mist'); mist.style.transition = 'none'; void mist.offsetWidth; mist.style.transition = ''; // a replay drops the mist at once
  ciText.textContent = ''; ciBox.className = 'chat-input';
}
const sayFinal = () => { mSay.classList.add(...SV); $('.m-title', mSay).textContent = THEME; art('.sv-name').textContent = THEME.toUpperCase(); };
const msg = (who, text) => chatLog.insertAdjacentHTML('beforeend', who === 'me' ? `<p class="msg me">${text}</p>` : `<div class="bot-row">${avatar()}<p class="msg bot">${text}</p></div>`);
const showFinal = () => { chatLog.textContent = ''; msg('me', ASK); botCard(themeCard()); botCard(genCard(true)); genImg(); botCard(planCard(true)); msg('bot', DONE); sayFinal(); };
// new messages keep the log scrolled to the bottom; people can scroll back up to the request afterwards
new MutationObserver(() => { chatLog.scrollTop = chatLog.scrollHeight; }).observe(chatLog, { childList: true });
async function play() {
  const me = ++playing, live = (p) => p.then((v) => { if (me !== playing) throw STOP; return v; });
  chatLog.textContent = ''; sayReset(); wallImg.loading = 'eager';
  if (still) { showFinal(); return; }
  running = me;
  try {
    await live(sleep(450)); ciBox.classList.add('writing');
    for (let n = 1; n <= ASK.length; n++) { await live(sleep(16 + Math.random() * 24)); ciText.textContent = ASK.slice(0, n); if (n === 1) ciBox.classList.add('ready'); }
    await live(sleep(360));
    an($('.ci-send', ciBox), [{ transform: 'none' }, { transform: 'scale(.8)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    ciBox.className = 'chat-input'; ciText.textContent = ''; msg('me', ASK);
    await live(sleep(360));
    chatLog.insertAdjacentHTML('beforeend', `<div class="bot-row">${avatar()}<p class="msg bot typing"><i></i><i></i><i></i></p></div>`);
    await live(sleep(620));
    chatLog.lastElementChild.remove(); botCard(themeCard());
    // the picture paints in: it sharpens while a bank of fog slides off it, top to bottom
    await live(sleep(560)); botCard(genCard(false));
    const g = genImg(), gi = $('img', g), pct = $('.gen-tag b', g);
    await live(Promise.race([gi.decode().catch(() => {}), sleep(2500)]));
    const ga = an(gi, [{ filter: 'blur(10px)', transform: 'scale(1.08)' }, { filter: 'blur(0px)', transform: 'none' }], { duration: 2400, easing: SMOOTH, fill: 'forwards' });
    const va = an($('.gen-veil', g), [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], { duration: 2400, easing: SMOOTH, fill: 'forwards' });
    while (va.playState === 'running') { await live(sleep(96)); pct.textContent = Math.round((va.effect.getComputedTiming().progress ?? 1) * 100); }
    g.classList.add('done'); ga.cancel(); va.cancel();
    await live(sleep(420)); botCard(planCard(false));
    await live(sleep(200));
    await build(live);
    sayFinal(); msg('bot', DONE);
    const parts = $$('.parts', chatLog).pop();
    an(parts, [{ height: `${parts.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0, marginTop: '0px' }], { duration: 480, easing: SMOOTH, fill: 'forwards' }).finished.then(() => parts.classList.add('folded'), () => {});
    // once the last ash lands, the leftover rings and ash go; the classes hold the finished look
    await live(Promise.all(sayAnims.map(settled))); crew.textContent = ''; running = 0;
  } catch (e) {
    if (e === STOP || me !== playing) return;
    console.error(e); running = 0; sayReset(); showFinal();
  }
}
const sayIO = new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); play(); } }, { threshold: .35 });
sayIO.observe($('#chat'));
$('#chat-replay').addEventListener('click', () => { sayIO.disconnect(); play(); });
// the dock and window buttons move between Windows and Mac, so a run in progress starts over on the other one
new MutationObserver(() => { if (running === playing && running) play(); }).observe(document.body, { attributes: true, attributeFilter: ['data-os'] });

/* ---------- the deep: specks of light, rising bubbles, a lamp that follows the pointer ---------- */
const deep = $('#dashboard'), specks = $('#specks'), GLOW = ['#5ee1ff', '#7ab8ff', '#a594ff', '#3ee6c4'];
for (let i = 0; i < 46; i++) specks.insertAdjacentHTML('beforeend', `<i style="--x:${rnd(2, 98).toFixed(1)}%;--y:${rnd(2, 98).toFixed(1)}%;--s:${rnd(2, 4.5).toFixed(1)}px;--c:${GLOW[i % 4]}"></i>`);
if (fine && !still) {
  let lampRaf = 0, lx = 0, ly = 0; const lamp = $('.lamp', deep);
  deep.addEventListener('pointermove', (e) => {
    const r = deep.getBoundingClientRect(); lx = e.clientX - r.left; ly = e.clientY - r.top;
    if (!lampRaf) lampRaf = requestAnimationFrame(() => { lampRaf = 0; lamp.style.transform = `translate3d(${lx.toFixed(0)}px, ${ly.toFixed(0)}px, 0)`; });
  }, { passive: true });
}
// endless loops pause while their section is off screen
const idleIO = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('idle', !e.isIntersecting)), { rootMargin: '120px 0px' });
$$('[data-anim]').forEach((el) => idleIO.observe(el));

/* ---------- the live dashboard ---------- */
// the dashboard loads from [::1], a different site to the browser, so it runs in its own process and never blocks this page's frames
let DASH = location.origin;
const v6 = `${location.protocol}//[::1]:${location.port}`;
const dashHost = location.hostname !== 'localhost' ? Promise.resolve() : fetch(`${v6}/`, { mode: 'no-cors', cache: 'no-store' }).then(() => { DASH = v6; }, () => {});
const frame = $('#dash-frame'), view = $('#dash-view'), status = $('#dash-status'), open = $('#dash-open'), url = $('#dash-url'), offMsg = $('#dash-off');
const fit = () => { frame.style.transform = `scale(${view.clientWidth / 1440})`; };
new ResizeObserver(fit).observe(view); fit();
let route = 'dashboard';
// the dashboard focuses itself when it loads a page; hand focus back so a keyboard user keeps their place
const guard = (from) => setTimeout(() => { if (document.activeElement === frame && from?.isConnected) from.focus({ preventScroll: true }); });
document.addEventListener('focusout', (e) => { if (e.target !== frame) guard(e.target); });
addEventListener('blur', () => guard($('.tabs [aria-selected="true"]')));
// the status pill speaks only while live or when something is wrong, so it never makes the stills look live
const pill = (state, text) => { status.hidden = !state; if (state) { status.className = `status ${state}`; status.lastElementChild.textContent = text; } };
// the window shows stills of the dashboard's pages; the live app loads only when asked, so scrolling past stays smooth
const shot = $('#dash-still'), liveBtn = $('#dash-live');
let live = false, liveT = 0;
function setLive(on) {
  live = on; clearTimeout(liveT);
  liveBtn.setAttribute('aria-pressed', String(on));
  if (!on) { frame.classList.remove('ready'); frame.src = 'about:blank'; pill(null); return; }
  pill('wait', 'Loading the dashboard…');
  liveT = setTimeout(() => { setLive(false); pill('down', "The dashboard didn't load. Press Live view to try again."); }, 20000);
  dashHost.then(() => { if (live) frame.src = `${DASH}/#/${route}`; });
}
frame.addEventListener('load', () => {
  const ok = live && frame.src.startsWith(DASH);
  frame.classList.toggle('ready', ok);
  if (ok) { clearTimeout(liveT); pill('up', `Live from ${location.host}`); }
});
liveBtn.addEventListener('click', () => setLive(!live));
if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) liveBtn.hidden = true; // the live view only exists next to the dev server
else fetch('/', { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok).catch(() => false).then((ok) => {
  if (ok) return;
  setLive(false); liveBtn.hidden = true; open.hidden = true; offMsg.hidden = false;
  pill('down', 'Not running right now');
});
$$('.tabs [role="tab"]').forEach((t, i, all) => {
  t.addEventListener('click', () => {
    route = t.dataset.route;
    all.forEach((x) => { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1; });
    url.textContent = `${location.host}/#/${route}`; $('#dash-panel').setAttribute('aria-labelledby', t.id);
    open.href = `/#/${route}`; open.firstElementChild.textContent = t.dataset.label;
    shot.src = `img/dash-${route}.webp`; shot.alt = `Screenshot of the ${t.textContent} page`;
    if (live) frame.src = `${DASH}/#/${route}`; // only the hash changes, so the app routes without reloading
  });
  t.tabIndex = i ? -1 : 0;
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const to = all[e.key === 'Home' ? 0 : all.length - 1]; to.focus(); to.click(); }
    if (!d) return;
    e.preventDefault(); const to = all[(i + d + all.length) % all.length]; to.focus(); to.click();
  });
});

/* ---------- start ---------- */
// #mood=cozy freezes a look, for screenshots and links
const hashMood = new URLSearchParams(location.hash.slice(1)).get('mood');
if (MOODS[hashMood]) setMood(hashMood, true);
moveThumb();
settle(want(), true); // a reload halfway down the page puts the shell where it belongs, without a swim
