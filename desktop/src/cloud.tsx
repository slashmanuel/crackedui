import { useEffect, useId, useRef } from "react";

/* The CrackedUI cloud: the same drawing as the app icon and the website's mascot (crackedui/landing.js).
   "tile" sits on a blue rounded square with the eyes cut out; "plain" is the bare cloud with live eyes that follow the pointer. */
const PUFFS = (
  <>
    <rect x="262" y="520" width="500" height="250" rx="125" /><circle cx="382" cy="530" r="132" /><circle cx="522" cy="452" r="170" />
    <circle cx="664" cy="530" r="134" /><circle cx="304" cy="640" r="112" /><circle cx="728" cy="644" r="108" />
  </>
);
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function Cloud({ kind = "plain", className = "" }: { kind?: "plain" | "tile"; className?: string }) {
  const u = useId().replace(/:/g, "");
  const eyes = useRef<SVGGElement>(null);
  const tile = kind === "tile";
  const eyeRects = tile
    ? <><rect x="418" y="500" width="70" height="140" rx="35" /><rect x="536" y="500" width="70" height="140" rx="35" /></>
    : <><rect x="432" y="510" width="48" height="112" rx="24" /><rect x="546" y="510" width="48" height="112" rx="24" /></>;

  useEffect(() => (tile ? undefined : followPointer(eyes.current!)), [tile]);

  return (
    <span aria-hidden className={`relative inline-block ${className}`}>
      <svg viewBox="0 0 1024 1024" className="block size-full overflow-visible">
        <defs>
          {tile && <>
            <linearGradient id={`${u}bg`} x1=".2" y1="1" x2=".8" y2="0"><stop offset="0" stopColor="#1E6BFF" /><stop offset="1" stopColor="#7AD7FF" /></linearGradient>
            <clipPath id={`${u}t`}><rect width="1024" height="1024" rx="230" /></clipPath>
          </>}
          <linearGradient id={`${u}b`} x1=".2" y1=".1" x2=".85" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#cfe0ff" /></linearGradient>
          <mask id={`${u}m`}><rect width="1024" height="1024" fill="#fff" />{tile && <g fill="#000">{eyeRects}</g>}</mask>
          <filter id={`${u}f`} x="-20%" y="-20%" width="140%" height="140%">
            <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0" /></feComponentTransfer>
            <feGaussianBlur in="inv" stdDeviation="20" result="invb" />
            <feOffset in="invb" dx="-16" dy="-22" result="sh" /><feComposite in="sh" in2="SourceAlpha" operator="in" result="shIn" />
            <feFlood floodColor="#1c46c9" floodOpacity=".42" /><feComposite in2="shIn" operator="in" result="shade" />
            <feOffset in="invb" dx="12" dy="16" result="hl" /><feComposite in="hl" in2="SourceAlpha" operator="in" result="hlIn" />
            <feFlood floodColor="#fff" floodOpacity=".95" /><feComposite in2="hlIn" operator="in" result="hilite" />
            <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="shade" /><feMergeNode in="hilite" /></feMerge>
          </filter>
        </defs>
        <g clipPath={tile ? `url(#${u}t)` : undefined}>
          {tile && <rect width="1024" height="1024" fill={`url(#${u}bg)`} />}
          <g filter={`url(#${u}f)`} opacity=".97"><g mask={`url(#${u}m)`} fill={`url(#${u}b)`}>{PUFFS}</g></g>
        </g>
      </svg>
      {!tile && (
        // the eyes live in their own layer, so moving them never re-runs the body's blur filters
        <svg viewBox="0 0 1024 1024" className="absolute inset-0 size-full will-change-transform">
          <defs><linearGradient id={`${u}e`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc0ff" /><stop offset="1" stopColor="#3a7bff" /></linearGradient></defs>
          <g ref={eyes} fill={`url(#${u}e)`}>{eyeRects}</g>
        </svg>
      )}
    </span>
  );
}

/** Cloudy Premium's mark: the same cloud in front of two small coloured ones, a coral and a gold, each in close shades of its own. */
export function PremiumCloud({ className = "" }: { className?: string }) {
  const u = useId().replace(/:/g, "");
  const puff = (id: string, a: string, b: string) => (
    <linearGradient id={`${u}${id}`} x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
  );
  return (
    <span aria-hidden className={`inline-block ${className}`}>
      <svg viewBox="0 0 1024 1024" className="block size-full overflow-visible drop-shadow-[0_2px_3px_rgba(30,70,160,.28)]">
        <defs>{puff("c", "#ffb59e", "#ff6f9c")}{puff("g", "#ffe58f", "#ffb43d")}{puff("w", "#ffffff", "#cfe0ff")}
          <linearGradient id={`${u}e`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc0ff" /><stop offset="1" stopColor="#3a7bff" /></linearGradient></defs>
        <g fill={`url(#${u}c)`} transform="translate(10 70) scale(.62)">{PUFFS}</g>
        <g fill={`url(#${u}g)`} transform="translate(450 60) scale(.56)">{PUFFS}</g>
        <g fill={`url(#${u}w)`} stroke="#fff" strokeWidth="18" transform="translate(70 120) scale(.9)">{PUFFS}</g>
        <g fill={`url(#${u}e)`} transform="translate(70 120) scale(.9)"><rect x="432" y="510" width="48" height="112" rx="24" /><rect x="546" y="510" width="48" height="112" rx="24" /></g>
      </svg>
    </span>
  );
}

/** Eyes ease toward the pointer and blink every few seconds. The frame loop runs only while something is moving. */
function followPointer(g: SVGGElement) {
  const w = { x: -14, y: 6, tx: -14, ty: 6, s: 1, blinkAt: 0 };
  const paint = () => g.setAttribute("transform", `translate(${w.x.toFixed(2)} ${w.y.toFixed(2)}) translate(513 566) scale(1 ${w.s.toFixed(3)}) translate(-513 -566)`);
  paint();
  if (reduced()) return; // eyes stay still, no blinking
  const blinkLater = () => { w.blinkAt = performance.now() + 2600 + Math.random() * 3900; };
  blinkLater();
  let raf = 0;
  const frame = (t: number) => {
    w.x += (w.tx - w.x) * 0.18; w.y += (w.ty - w.y) * 0.18;
    let busy = Math.abs(w.tx - w.x) > 0.05 || Math.abs(w.ty - w.y) > 0.05;
    const p = (t - w.blinkAt) / 180;
    if (p >= 0 && p <= 1) { w.s = 1 - 0.9 * Math.sin(Math.PI * p); busy = true; } else if (p > 1) { w.s = 1; blinkLater(); }
    paint();
    raf = busy ? requestAnimationFrame(frame) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const aim = (e: PointerEvent) => {
    const r = g.ownerSVGElement!.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.553);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(120, r.width * 0.9));
    w.tx = (dx / d) * 34 * k; w.ty = (dy / d) * 24 * k;
    kick();
  };
  addEventListener("pointermove", aim, { passive: true });
  const blink = setInterval(() => { if (!document.hidden && performance.now() >= w.blinkAt) kick(); }, 500);
  return () => { removeEventListener("pointermove", aim); clearInterval(blink); cancelAnimationFrame(raf); };
}
