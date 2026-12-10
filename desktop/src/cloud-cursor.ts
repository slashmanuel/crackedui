/* The pointer is a small glass cloud, the same one as the landing page's. It sits centred on the pointer (a click lands where
   the cloud is), stretches the way it moves, looks where it is going, grows and squints over anything you can press, squishes
   while pressed and puffs on click, and leaves a soft cloud trail as it moves. Still for a moment, it floats and blinks.
   Mouse and trackpad only: touch, pens, reduced motion and the Light effects setting keep the system cursor. So does every
   place where the exact cursor is the point: text fields, the Studio canvas, scrub labels, and the squares that try a cursor. */

const HOT = 'a, button, summary, label, select, [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], input[type="range"]';
const NATIVE = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="button"], [type="submit"]), textarea, [contenteditable="true"], [style*="cursor"], .cursor-grab, .cursor-grabbing, .cursor-ew-resize, .drag-parts';
// popovers and modal dialogs draw in the top layer, above the cloud, so inside them the system cursor takes over
const TOP = ':popover-open, dialog:modal';

/** a spring in Apple's terms, response (s) and damping ratio, as stiffness and damping for unit mass */
const spring = (response: number, damping: number) => ({ k: (2 * Math.PI / response) ** 2, c: 4 * Math.PI * damping / response });
const MOVE = spring(0.22, 0.72), GROW = spring(0.3, 0.62);
const SHAPES = '<rect x="4" y="13" width="30" height="13" rx="6.5"/><circle cx="11.5" cy="14" r="7.5"/><circle cx="19.5" cy="9" r="8.5"/><circle cx="27" cy="14.5" r="7"/>';
const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
const WISPS = 24;

export function startCloudCursor() {
  const fine = matchMedia("(hover: hover) and (pointer: fine)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const g = globalThis as { cloudCursor?: boolean };
  if (!fine.matches || g.cloudCursor) return; // once per page, even when a hot reload runs this module again
  g.cloudCursor = true;
  const root = document.documentElement;
  let cur: HTMLDivElement | null = null, eyes: HTMLElement | null = null, raf = 0, idle = 0, last = 0;
  let on = false, hot = false, native = false, down = false;
  const p = { x: 0, y: 0 }, r = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0 }; // r trails p only to measure motion: the cloud sits on p
  const off = () => calm.matches || root.hasAttribute("data-lite");

  function build() {
    cur = document.createElement("div");
    cur.className = "cur-cloud";
    cur.setAttribute("aria-hidden", "true");
    cur.innerHTML = `<svg viewBox="0 0 38 28" aria-hidden="true" focusable="false"><defs><linearGradient id="curG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".97"/><stop offset="1" stop-color="#d4e7ff" stop-opacity=".88"/></linearGradient></defs>`
      + `<g fill="none" stroke="rgba(37,99,235,.55)" stroke-width="2.2" stroke-linejoin="round">${SHAPES}</g><g fill="url(#curG)">${SHAPES}</g>`
      + `<ellipse cx="16" cy="5.4" rx="4.2" ry="1.8" fill="#fff" transform="rotate(-18 16 5.4)"/></svg><span class="cur-eyes"><i></i><i></i></span>`;
    eyes = cur.lastElementChild as HTMLElement;
    document.body.append(cur);
    Object.assign(r, p);
  }
  // the trail: soft puffs peel off behind the cloud as it moves, drift on with a little of its speed, rise like cloud in a
  // slow wind and dissolve. A pool of 24 reused divs, at most one every 45 ms, so each fades out fully before it is used again.
  const wisps: HTMLDivElement[] = [];
  let wi = 0, lx = NaN, ly = 0, lt = 0, qx = 0, qy = 0, qt = 0; // l: the last puff; q: the pointer's previous move
  function wisp(now: number) {
    // the pointer's own speed over its last move (the cloud's spring lags, and would point puffs the wrong way on a turn)
    const dt = Math.max(1, now - qt) / 1000, vx = (p.x - qx) / dt, vy = (p.y - qy) / dt, sp = Math.hypot(vx, vy);
    if (sp < 120) return; // a slow nudge leaves no trail
    let d = wisps[wi];
    if (!d) { d = wisps[wi] = document.createElement("div"); d.className = "cur-wisp"; d.setAttribute("aria-hidden", "true"); document.body.append(d); }
    wi = (wi + 1) % WISPS;
    d.getAnimations().forEach((a) => a.cancel());
    const ux = vx / sp, uy = vy / sp, j = (Math.random() - 0.5) * 9, s = Math.min(1.25, 0.65 + sp / 3000), tilt = (Math.random() - 0.5) * 0.6;
    const x = p.x - ux * 13 - uy * j, y = p.y - uy * 13 + ux * j; // behind the tail, a little to either side
    d.animate([{ transform: `translate3d(${x}px, ${y}px, 0) rotate(${tilt}rad) scale(${s * 0.5})`, opacity: 0.9 },
      { transform: `translate3d(${x + cl(vx * 0.05, 36) + 5}px, ${y + cl(vy * 0.05, 36) - 14}px, 0) rotate(${tilt * 1.6}rad) scale(${s * 1.5})`, opacity: 0 }],
      { duration: 850 + Math.random() * 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }
  // the system cursor comes back wherever the cloud steps aside, so nothing is ever without a pointer
  const paint = () => {
    const shown = on && !native && !off();
    root.classList.toggle("has-cursor", shown);
    if (cur) cur.style.opacity = shown ? "" : "0";
  };
  function settle() { // still: float and blink until the pointer moves again
    if (cur) cur.classList.add("is-idle");
  }
  function frame(now: number) {
    if (!cur || !eyes) return;
    const dt = Math.min(0.032, (now - (last || now)) / 1000) || 0.016;
    last = now;
    const ts = (hot ? 1.16 : 1) * (down ? 0.86 : 1);
    r.vx += (MOVE.k * (p.x - r.x) - MOVE.c * r.vx) * dt;
    r.vy += (MOVE.k * (p.y - r.y) - MOVE.c * r.vy) * dt;
    r.vs += (GROW.k * (ts - r.s) - GROW.c * r.vs) * dt;
    r.x += r.vx * dt; r.y += r.vy * dt; r.s += r.vs * dt;
    const speed = Math.hypot(r.vx, r.vy), st = Math.min(speed / 5000, 0.14), dir = Math.atan2(r.vy, r.vx), lean = cl(r.vx / 3200, 0.22);
    // stretched along the way it travels (turn to the heading, stretch, turn back), leaning into horizontal moves
    cur.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${lean}rad) rotate(${dir}rad) scale(${r.s * (1 + st)}, ${r.s * (1 - st * 0.6)}) rotate(${-dir}rad)`;
    eyes.style.transform = `translate(${cl(r.vx / 300, 3)}px, ${cl(r.vy / 300, 2.4)}px)`;
    const still = speed < 2 && Math.abs(p.x - r.x) < 0.3 && Math.abs(p.y - r.y) < 0.3 && Math.abs(ts - r.s) < 0.002 && Math.abs(r.vs) < 0.01;
    raf = still ? 0 : requestAnimationFrame(frame);
  }
  const kick = () => {
    clearTimeout(idle);
    cur?.classList.remove("is-idle");
    idle = window.setTimeout(settle, 1200);
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  };
  function aim(t: EventTarget | null) {
    const el = t instanceof Element ? t : null, h = !!el?.closest(HOT), n = !!el?.closest(NATIVE) || !!el?.closest(TOP);
    if (h !== hot || n !== native) { hot = h; native = n; cur?.classList.toggle("is-hot", hot); paint(); }
  }

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") { on = false; paint(); return; }
    p.x = e.clientX; p.y = e.clientY;
    if (off()) { on = false; paint(); return; }
    if (!cur) build();
    on = true; aim(e.target); paint(); kick();
    if (Number.isNaN(lx)) { lx = qx = p.x; ly = qy = p.y; lt = qt = e.timeStamp; }
    else if (Math.hypot(p.x - lx, p.y - ly) > 18 && e.timeStamp - lt > 45) { if (!native) wisp(e.timeStamp); lx = p.x; ly = p.y; lt = e.timeStamp; }
    qx = p.x; qy = p.y; qt = e.timeStamp;
  }, { passive: true });
  addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && cur) { down = true; kick(); } }, { passive: true });
  addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse" || !cur) return;
    down = false; kick();
    if (native || !on || off()) return;
    for (let i = 0; i < 5; i++) { // a little burst of cloud puffs where you clicked
      const d = document.createElement("div");
      d.className = "cur-puff";
      d.setAttribute("aria-hidden", "true");
      document.body.append(d);
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + (Math.random() - 0.5) * 0.5, dist = 18 + Math.random() * 10, s = 0.7 + Math.random() * 0.5;
      d.animate([{ transform: `translate3d(${p.x}px, ${p.y}px, 0) scale(${s * 0.4})`, opacity: 0.95 },
        { transform: `translate3d(${p.x + Math.cos(a) * dist}px, ${p.y + Math.sin(a) * dist}px, 0) scale(${s})`, opacity: 0 }],
        { duration: 560, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }).onfinish = () => d.remove();
    }
  }, { passive: true });
  document.addEventListener("pointerout", (e) => { if (!e.relatedTarget) { on = false; lx = NaN; paint(); } }); // back in, the trail starts afresh
  addEventListener("pointercancel", () => { down = false; if (cur) kick(); });
  addEventListener("blur", () => { down = false; on = false; paint(); });
  calm.addEventListener("change", paint);
  // a popover, drawer or dialog opening or closing under a still mouse (from the keyboard, say) changes what is under it
  const recheck = () => { if (on) requestAnimationFrame(() => aim(document.elementFromPoint(p.x, p.y))); };
  document.addEventListener("toggle", recheck, true);
  document.addEventListener("close", recheck, true);
}
