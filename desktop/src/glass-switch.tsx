import { useEffect, useId, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { lite, usePrefs } from "./prefs";

/*
 * Dark/light switch with a liquid-glass knob (refs/dribbble-glass-switch-*.png, refs/direction.md).
 * The knob is a lens: an SVG displacement map bends whatever sits under its rim (WebView2 is Chromium, which supports
 * backdrop-filter: url(#…)); elsewhere it falls back to plain frosted glass.
 * Click it, press Space, or drag the knob and let go: a flick carries it to the side it was thrown toward.
 */
const TRACK = { w: 100, h: 32 }, LENS = { w: 44, h: 36 }; // sidebar size: the knob rises 2 px past the rail, no more
const X = { light: -2, dark: TRACK.w - LENS.w + 2 }; // the lens overhangs the pill's ends a little
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const current = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
// follows the page itself, so a Windows switch while on "Match Windows" moves the knob too
const watch = (cb: () => void) => { const o = new MutationObserver(cb); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => o.disconnect(); };

/** Turns the app dark or light; the new look spreads in a circle from (x, y). */
export function switchTheme(to: "dark" | "light", x: number, y: number) {
  const set = () => flushSync(() => usePrefs.getState().setMode(to));
  if (!document.startViewTransition || reduced() || lite()) return set();
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const s = document.documentElement.style;
  s.setProperty("--vt-x", `${x}px`); s.setProperty("--vt-y", `${y}px`); s.setProperty("--vt-r", `${r}px`);
  document.startViewTransition(set).ready.catch(() => {}); // a second click mid-reveal skips the first one; that is fine
}

/** Displacement map for a rounded lens: neutral grey inside, pulling inward near the rim so the edge magnifies.
 *  Built once per run, on a CPU canvas: a GPU canvas makes toDataURL wait for the compositor, which stalled startup. */
let built = "";
function lensMap(w: number, h: number, edge = 9) {
  if (built) return built;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return "";
  try { return (built = draw(g, c, w, h, edge)); } catch { return ""; } // a canvas that can't draw leaves plain frosted glass, never a broken page
}
function draw(g: CanvasRenderingContext2D, c: HTMLCanvasElement, w: number, h: number, edge: number) {
  const img = g.createImageData(w, h), r = Math.min(w, h) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
    const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; // negative inside
    const bend = (1 - Math.min(1, Math.max(0, -dist) / edge)) ** 2;
    const i = (y * w + x) * 4;
    img.data[i] = 128 - (px / (w / 2)) * bend * 127;
    img.data[i + 1] = 128 - (py / (h / 2)) * bend * 127;
    img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

export function GlassThemeSwitch({ compact = false }: { compact?: boolean }) {
  const mode = useSyncExternalStore(watch, current), dark = mode === "dark";
  const id = useId().replace(/:/g, "");
  const [map, setMap] = useState("");
  const [drag, setDrag] = useState<number | null>(null); // the lens's x while it is being dragged
  const lens = useRef<HTMLSpanElement>(null), body = useRef<HTMLSpanElement>(null);
  const grab = useRef({ x: 0, at: 0, moved: false, trail: [] as { x: number; t: number }[] });
  useEffect(() => { if (!compact) setMap(lensMap(LENS.w, LENS.h)); }, [compact]);

  const flip = (to: "dark" | "light") => {
    if (to === mode) return; // the knob just settles back; someone on "Match Windows" stays on it
    const r = lens.current!.getBoundingClientRect();
    if (!reduced()) // the glass stretches as it travels, like a drop of liquid
      body.current?.animate?.([{ scale: "1 1" }, { scale: "1.22 0.9", offset: 0.35 }, { scale: "0.97 1.03", offset: 0.75 }, { scale: "1 1" }], { duration: 560, easing: "ease-out" });
    switchTheme(to, r.left + r.width / 2, r.top + r.height / 2);
  };

  if (compact) {
    return (
      <button role="switch" aria-checked={dark} aria-label="Dark mode" title={dark ? "Dark mode" : "Light mode"} onClick={() => flip(dark ? "light" : "dark")}
        className="glass-mini grid size-11 place-items-center rounded-full">
        <span ref={lens} className="grid place-items-center">{dark ? <Moon size={16} /> : <Sun size={16} />}</span>
      </button>
    );
  }

  // pointer drag: 1:1 with the pointer from where it was grabbed, then projected forward by the release speed
  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { x: e.clientX - X[mode], at: e.clientX, moved: false, trail: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const move = (e: PointerEvent) => {
    const g = grab.current;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (!g.moved && Math.abs(e.clientX - g.at) < 4) return; // a small wobble is still a click
    g.moved = true;
    g.trail = [...g.trail.slice(-4), { x: e.clientX, t: e.timeStamp }];
    const raw = e.clientX - g.x, lo = X.light, hi = X.dark;
    const over = raw < lo ? raw - lo : raw > hi ? raw - hi : 0;
    setDrag(over ? (over < 0 ? lo : hi) + over / (1 + Math.abs(over) / 18) : raw); // rubber band past the ends
  };
  const up = (e: PointerEvent) => {
    const g = grab.current;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (!g.moved) return flip(dark ? "light" : "dark");
    const a = g.trail[0], b = g.trail[g.trail.length - 1];
    const v = b.t > a.t && e.timeStamp - b.t < 80 ? (b.x - a.x) / (b.t - a.t) : 0; // px per ms; a pause before letting go means no fling
    const projected = (drag ?? X[mode]) + v * 120;
    setDrag(null);
    flip(projected > (X.light + X.dark) / 2 ? "dark" : "light");
  };

  const x = drag ?? X[mode];
  return (
    <button
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setDrag(null)}
      onLostPointerCapture={() => setDrag(null)}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); flip(e.key === "ArrowRight" ? "dark" : "light"); } }}
      onClick={(e) => { if (e.detail === 0) flip(dark ? "light" : "dark"); }} // keyboard Space/Enter; pointer clicks are handled on release
      className={`glass-switch relative block touch-none select-none ${dark ? "is-dark" : "is-light"}`}
      style={{ width: TRACK.w, height: TRACK.h }}
    >
      <span className="glass-track absolute inset-0 rounded-full" />
      <span aria-hidden className="glass-label absolute inset-y-0 grid place-items-center text-[13px] font-medium"
        style={dark ? { left: 0, width: X.dark + 2 } : { right: 0, width: TRACK.w - LENS.w }}>
        <span key={mode} className="glass-word">{dark ? "Dark" : "Light"}</span>
      </span>
      {map && (
        <svg aria-hidden width="0" height="0" className="absolute">
          <filter id={`${id}lens`} x="0" y="0" width={LENS.w} height={LENS.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width={LENS.w} height={LENS.h} result="map" preserveAspectRatio="none" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="16" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <span
        ref={lens}
        className={`glass-lens absolute ${drag === null ? "" : "is-dragging"}`}
        style={{ width: LENS.w, height: LENS.h, top: (TRACK.h - LENS.h) / 2, translate: `${x}px 0`, ...(map && { backdropFilter: `url(#${id}lens) saturate(1.2)` }) }}
      >
        <span ref={body} className="glass-body absolute inset-0 grid place-items-center rounded-[inherit]">
          <Moon size={16} className={`glass-icon ${dark ? "" : "is-gone"}`} />
          <Sun size={16} className={`glass-icon ${dark ? "is-gone" : ""}`} />
        </span>
      </span>
    </button>
  );
}
