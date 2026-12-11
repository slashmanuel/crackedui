// Moodshell landing: the shell agent, the mood switch that pours a new desktop out of the shell, the first-visit and mood demos,
// and the live dashboard view. Plain JS, no libraries.
import { spiralGeo, spiralSVG } from './mascot.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// mood → the dashboard template that wears it (real templates, real wallpapers from /public/wallpapers)
const MOODS = {
  study: { name: 'Study', tpl: 'Study OS', wall: 'study-os' },
  gaming: { name: 'Gaming', tpl: 'Arena', wall: 'arena' },
  cozy: { name: 'Cozy', tpl: 'Lo-fi Room', wall: 'lofi-room' },
  anime: { name: 'Anime', tpl: 'Cloud Nine', wall: 'cloud-nine' },
};
const wallUrl = (id) => `/wallpapers/${id}.jpg`;
Object.values(MOODS).forEach((m) => { new Image().src = wallUrl(m.wall); }); // warm the cache so a switch never waits

// static mascots: logo tiles, the closing shell, the agent avatar
$$('[data-mascot]').forEach((el) => { el.innerHTML = spiralSVG(JSON.parse(el.dataset.mascot)); });
$('#favicon').href = 'data:image/svg+xml,' + encodeURIComponent(spiralSVG({ tile: true, tiny: true }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));

/* ---------- the hero shell ---------- */
const geo = spiralGeo(), EX = (geo.eye[0] + 18) / 1024, EY = (geo.eye[1] - 4) / 1024;
const SX = 512 / 1024, SY = 446 / 1024; // centre of the spiral, where the new desktop pours out from

function makeAgent(bodyEl, eyesEl, opts = {}) {
  const a = { mood: 'study', face: 'pill', t: 0 };
  a.drawBody = () => { bodyEl.innerHTML = spiralSVG({ mood: a.mood, part: 'body', ...opts }); };
  a.drawEyes = () => { eyesEl.innerHTML = spiralSVG({ mood: a.mood, eyes: a.face, part: 'eyes', ...opts }); eyesEl.firstChild.style.transformOrigin = `${EX * 100}% ${EY * 100}%`; };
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
  // eyes ease toward the pointer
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

const shellBtn = $('#shell'), shellIn = $('#shell-in'), say = $('#say');
const hero = makeAgent($('#shell-body'), $('#shell-eyes'));
const agentBody = $('#agent-body'), agentEyes = $('#agent-eyes');
const agentEl = $('#agent'), agentBtn = $('#agent-btn'), panel = $('#agent-panel'), log = $('#agent-log');
const dock = makeAgent(agentBody, agentEyes, { small: false });

function squash(el, big = 1) {
  if (still) return;
  el.animate([{ transform: 'scale(1,1)' }, { transform: `scale(${1 + .08 * big},${1 - .1 * big})`, offset: .18 }, { transform: `scale(${1 - .05 * big},${1 + .07 * big})`, offset: .45 },
    { transform: 'scale(1.02,.98)', offset: .72 }, { transform: 'scale(1,1)' }], { duration: 680, easing: 'cubic-bezier(.3,.7,.4,1)' });
}
function speak(text) { say.textContent = text; say.classList.remove('pop'); void say.offsetWidth; say.classList.add('pop'); }

/* ---------- mood switch: the desktop pours out of the shell ---------- */
const wall = $('#wall'), next = $('#wall-next'), screen = $('#screen');
let mood = 'study', picked = false, pour = 0;
wall.style.backgroundImage = `url(${wallUrl(MOODS.study.wall)})`;

function origin() {
  // the spiral's centre, in the screen's own coordinates
  const s = shellBtn.getBoundingClientRect(), r = screen.getBoundingClientRect();
  return [((s.left + SX * s.width - r.left) / r.width) * 100, ((s.top + SY * s.height - r.top) / r.height) * 100];
}
function setMood(m, quiet) {
  if (!MOODS[m]) return;
  const changed = m !== mood;
  mood = m; document.body.dataset.mood = m;
  $$('.moods button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mood === m)));
  $('#tpl-name').textContent = MOODS[m].tpl;
  hero.setMood(m); dock.setMood(m);
  if (changed) {
    const id = ++pour, url = `url(${wallUrl(MOODS[m].wall)})`;
    if (still) wall.style.backgroundImage = url;
    else {
      const [ox, oy] = origin();
      next.style.setProperty('--ox', `${ox}%`); next.style.setProperty('--oy', `${oy}%`);
      next.classList.remove('go'); next.style.backgroundImage = url; void next.offsetWidth; next.classList.add('go');
      setTimeout(() => { if (id !== pour) return; wall.style.backgroundImage = url; next.classList.remove('go'); }, 980);
    }
  }
  if (!quiet) { picked = true; squash(shellIn); hero.spin(); hero.setFace('happy', 900); speak(`${MOODS[m].name} it is. This is ${MOODS[m].tpl}.`); }
}
$$('.moods button').forEach((b) => b.addEventListener('click', () => setMood(b.dataset.mood)));
shellBtn.addEventListener('click', () => {
  squash(shellIn); hero.spin(); hero.setFace('happy', 1200);
  if (!picked) speak('Hey! Pick a look and I\'ll dress your desktop.');
  else { const ids = Object.keys(MOODS), n = ids[(ids.indexOf(mood) + 1) % ids.length]; setMood(n); }
});

// live clock on the preview
const clock = $('#clock');
const tickClock = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); };
tickClock(); setInterval(tickClock, 15000);

// one shared frame loop for both sets of eyes, and the pointer
let px = innerWidth / 2, py = innerHeight / 2;
addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; }, { passive: true });
let heroOn = true;
(function loop() {
  if (heroOn) { hero.look(px, py, shellBtn.getBoundingClientRect()); hero.tick(); }
  if (!agentEl.hidden) { dock.look(px, py, agentBtn.getBoundingClientRect()); dock.tick(); }
  requestAnimationFrame(loop);
})();
(function blink() { setTimeout(() => { hero.blink(); dock.blink(); blink(); }, 2600 + Math.random() * 2800); })();

// the one page-load moment: the shell lands, its spiral winds, and the desktop opens out of it
if (!still) {
  shellIn.animate([{ transform: 'translateY(-60px) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1.08,.9)', opacity: 1, offset: .55 }, { transform: 'scale(.97,1.04)', offset: .78 }, { transform: 'none', opacity: 1 }],
    { duration: 900, delay: 150, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' });
  setTimeout(() => hero.spin(), 450);
  const [ox, oy] = origin();
  wall.animate([{ clipPath: `circle(0% at ${ox}% ${oy}%)` }, { clipPath: `circle(150% at ${ox}% ${oy}%)` }], { duration: 1100, delay: 500, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  $$('.hero h1 .line, .lede, .cta-row, .moods').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 80 + i * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}

/* ---------- nav gets a frosted bar once the page moves ---------- */
const nav = $('#nav');
const onScroll = () => nav.classList.toggle('solid', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* ---------- the agent docks in the corner once the hero is out of view ---------- */
new IntersectionObserver(([e]) => {
  heroOn = e.isIntersecting;
  if (!e.isIntersecting) agentEl.hidden = false;
  else if (panel.hidden) agentEl.hidden = true;
}, { threshold: .15 }).observe($('.hero-stage'));
const ANSWERS = {
  windows: ['Does it change Windows itself?', 'Some parts will: your cursor and still wallpapers go through Windows settings, and the taskbar, dock, launcher and widgets are drawn by Moodshell on top. Today the dashboard previews them, and every part is labeled so you know which is which.'],
  account: ['Do I need an account?', 'No. Only the marketplace will need one, and it isn\'t here yet.'],
  data: ['Does anything leave my computer?', 'The first-theme questions and the Describe it helper both run on your computer, with no account and no key.'],
};
function openPanel(open) {
  panel.hidden = !open; agentBtn.setAttribute('aria-expanded', String(open));
  if (open) { squash(agentBtn, .6); dock.setFace('happy', 700); $('#agent-qs button')?.focus(); }
  else if (heroOn) { agentEl.hidden = true; shellBtn.focus(); } else agentBtn.focus();
}
agentBtn.addEventListener('click', () => openPanel(panel.hidden));
$('#agent-x').addEventListener('click', () => openPanel(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) openPanel(false); });
$$('#agent-qs button').forEach((b) => b.addEventListener('click', async () => {
  const [q, a] = ANSWERS[b.dataset.q];
  log.insertAdjacentHTML('beforeend', `<p class="msg me">${q}</p>`);
  log.scrollTop = log.scrollHeight; dock.spin();
  await sleep(still ? 0 : 450);
  log.insertAdjacentHTML('beforeend', `<p class="msg bot">${a}</p>`);
  log.scrollTop = log.scrollHeight;
}));

/* ---------- how it starts: the dashboard's own answer → template table ---------- */
const PICK = { focus: { dark: 'study-os', light: 'ink-paper' }, work: { dark: 'midnight-city', light: 'ink-paper' }, code: { dark: 'catppuccin-mocha', light: 'ink-paper' },
  play: { dark: 'arena', light: 'cloud-nine' }, unwind: { dark: 'lofi-room', light: 'cloud-nine' } };
const NAMES = { 'study-os': 'Study OS', 'ink-paper': 'Ink & Paper', 'midnight-city': 'Midnight City', 'catppuccin-mocha': 'Catppuccin Mocha', arena: 'Arena', 'cloud-nine': 'Cloud Nine', 'lofi-room': 'Lo-fi Room' };
const ans = { for: 'focus', tone: 'dark' }, pickImg = $('#pick-img'), run = $('#trial-run'), trialN = $('#trial-n');
let trialT = 0, trialRaf = 0;
function trial() {
  // a 15-second ring, as in the dashboard's try; here it just shows the idea
  clearTimeout(trialT); cancelAnimationFrame(trialRaf);
  if (still) { run.style.strokeDashoffset = 0; trialN.textContent = '15'; return; }
  const t0 = performance.now(), D = 15000;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D);
    run.style.strokeDashoffset = String(94.25 * k); trialN.textContent = String(Math.ceil(15 * (1 - k)));
    if (k < 1) trialRaf = requestAnimationFrame(step);
  };
  trialRaf = requestAnimationFrame(step);
}
function showPick() {
  const id = PICK[ans.for][ans.tone];
  $('#pick-name').textContent = NAMES[id];
  pickImg.classList.add('swap');
  setTimeout(() => { pickImg.src = wallUrl(id); pickImg.onload = () => pickImg.classList.remove('swap'); if (pickImg.complete) pickImg.classList.remove('swap'); }, still ? 0 : 180);
  trial();
}
[['#q-for', 'for'], ['#q-tone', 'tone']].forEach(([sel, key]) => $$(`${sel} button`).forEach((b) => b.addEventListener('click', () => {
  ans[key] = b.dataset.v;
  $$(`${sel} button`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  showPick();
})));
// the ring starts when the section comes into view, not before
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { trial(); o.disconnect(); } }, { threshold: .4 }).observe($('.pick'));

/* ---------- moods demo: each press is one undo step, and goes a little further ---------- */
const feel = $('#feel'), did = $('#feel-did'), undo = $('#feel-undo');
const START = { sat: 1, warm: 0, light: 1, r: 14, dock: 1, busy: 1 };
const LIMIT = { sat: [.35, 1.7], warm: [0, .55], light: [.55, 1.35], r: [2, 30], dock: [.85, 1.25] };
const STEP = {
  calmer: (s) => ({ sat: s.sat - .18, r: s.r + 4 }), cosier: (s) => ({ warm: s.warm + .14, r: s.r + 3 }), bolder: (s) => ({ sat: s.sat + .2, dock: s.dock + .08, r: s.r - 3 }),
  darker: (s) => ({ light: s.light - .1 }), lighter: (s) => ({ light: s.light + .1 }), quieter: () => ({ busy: 0 }),
};
const SAID = { calmer: 'Made it calmer', cosier: 'Made it cosier', bolder: 'Made it bolder', darker: 'Made the colours darker', lighter: 'Made the colours lighter', quieter: 'Made it less busy' };
let feelState = { ...START }; const past = [];
const clampTo = (k, v) => (LIMIT[k] ? Math.min(LIMIT[k][1], Math.max(LIMIT[k][0], v)) : v);
function paint() {
  const s = feelState;
  feel.style.cssText = `--m-sat:${s.sat};--m-warm:${s.warm};--m-light:${s.light};--m-r:${s.r}px;--m-dock:${s.dock};--m-busy:${s.busy}`;
  undo.disabled = !past.length; undo.textContent = past.length ? `Undo (${past.length})` : 'Undo';
}
$$('[data-feel]').forEach((b) => b.addEventListener('click', () => {
  const change = STEP[b.dataset.feel](feelState), nextState = { ...feelState };
  for (const [k, v] of Object.entries(change)) nextState[k] = clampTo(k, v);
  if (JSON.stringify(nextState) === JSON.stringify(feelState)) { did.textContent = `${b.textContent} is as far as it goes.`; return; } // at the limit nothing changes, so there's no undo step
  past.push(feelState); feelState = nextState; did.textContent = `${SAID[b.dataset.feel]}.`; paint();
}));
undo.addEventListener('click', () => { if (!past.length) return; feelState = past.pop(); did.textContent = past.length ? 'Undid one step.' : 'Midnight City, unchanged.'; paint(); });

/* ---------- the live dashboard ---------- */
const frame = $('#dash-frame'), view = $('#dash-view'), status = $('#dash-status'), open = $('#dash-open'), url = $('#dash-url'), off = $('#dash-off');
const fit = () => { frame.style.transform = `scale(${view.clientWidth / 1440})`; };
new ResizeObserver(fit).observe(view); fit();
let route = 'dashboard', up = null;
fetch('/', { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok).catch(() => false).then((ok) => {
  up = ok;
  status.classList.add(ok ? 'up' : 'down');
  status.lastElementChild.textContent = ok ? `Running at ${location.host}` : 'Not running right now';
  if (!ok) { off.hidden = false; open.hidden = true; }
});
// load the dashboard only when its section is close, so the landing page itself stays light
new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  frame.addEventListener('load', () => frame.classList.add('ready'), { once: true });
  frame.src = `/#/${route}`;
}, { rootMargin: '600px 0px' }).observe(view);
$$('.tabs [role="tab"]').forEach((t, i, all) => {
  t.addEventListener('click', () => {
    route = t.dataset.route;
    all.forEach((x) => { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1; });
    url.textContent = `${location.host}/#/${route}`; $('#dash-panel').setAttribute('aria-labelledby', t.id);
    open.href = `/#/${route}`; open.firstElementChild.textContent = t.dataset.label;
    try { if (frame.contentWindow && frame.src) frame.contentWindow.location.hash = `#/${route}`; else frame.src = `/#/${route}`; } catch { frame.src = `/#/${route}`; }
  });
  t.tabIndex = i ? -1 : 0;
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const to = all[e.key === 'Home' ? 0 : all.length - 1]; to.focus(); to.click(); }
    if (!d) return;
    e.preventDefault(); const to = all[(i + d + all.length) % all.length]; to.focus(); to.click();
  });
});

/* ---------- describe it: a short scripted conversation that plays when it comes into view ---------- */
const chat = $('#chat-log');
const SCRIPT = [['dock on the left', 'Moved the dock to the left.'], ['make it pink', 'Made the accent pink.'], ['calmer', 'Made it calmer. Press again to go further.']];
const avatar = () => `<span class="av">${spiralSVG({ mood: 'anime', small: true, tile: true })}</span>`;
async function play() {
  for (const [me, bot] of SCRIPT) {
    chat.insertAdjacentHTML('beforeend', `<p class="msg me">${me}</p>`);
    await sleep(still ? 0 : 700);
    chat.insertAdjacentHTML('beforeend', `<div class="bot-row">${avatar()}<p class="msg bot">${bot}</p></div>`);
    await sleep(still ? 0 : 1100);
  }
}
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); play(); } }, { threshold: .35 }).observe($('.chat'));

// #mood=cozy freezes a mood, for screenshots and links
const h = new URLSearchParams(location.hash.slice(1));
if (MOODS[h.get('mood')]) setMood(h.get('mood'), true);
