import { useLayoutEffect, useRef, type RefObject } from "react";
import { afterPress, byKeyboard, canAnimate, EASE_OUT, lastPress, reduced } from "./motion";

/*
 * Two details of the desktop preview:
 * - a change lights up: a soft accent ring pulses once around the part that changed, so you never hunt for it;
 * Changes made from the keyboard don't animate at all.
 * - a new template opens from where you clicked: its wallpaper spreads out from that side, and the dock's slots settle one
 *   after another. Picked from the keyboard, it simply appears.
 * `parts` maps a part's name (its data-part in the drawing, or "wallpaper") to anything that changes when the part's look does.
 */
export function usePreviewMotion(fig: RefObject<HTMLElement | null>, id: string, background: string, parts: Record<string, string>) {
  const was = useRef<{ id: string; background: string; parts: Record<string, string> } | null>(null), pend = useRef(new Set<string>());
  useLayoutEffect(() => {
    const prev = was.current, el = fig.current;
    was.current = { id, background, parts };
    if (!prev || !canAnimate(el)) return;
    if (prev.id !== id) { if (prev.background !== background) spread(el, prev.background, background); return; } // a save renames the theme: nothing moved
    const changed = Object.keys(parts).filter((k) => parts[k] !== prev.parts[k]);
    if (!changed.length) return;
    changed.forEach((k) => pend.current.add(k));
    // mid-drag the part is already moving under your eyes: ring once, when it is let go
    afterPress(pend, () => { pend.current.forEach((k) => locate(el, k)); pend.current.clear(); });
  });
}

/** The soft ring around one part, 450 ms. A new change to the same part restarts it. Changed from the keyboard, nothing animates. */
export function locate(fig: HTMLElement, part: string) {
  if (byKeyboard()) return;
  const target = part === "wallpaper" ? fig : fig.querySelector<HTMLElement>(`[data-part="${part}"]`);
  if (!target) return; // drawn only when open (a panel, the launcher)
  fig.querySelector(`[data-ring="${part}"]`)?.remove();
  const f = fig.getBoundingClientRect(), r = target.getBoundingClientRect(), pad = part === "wallpaper" ? -4 : 4;
  const ring = document.createElement("div");
  ring.dataset.ring = part;
  ring.setAttribute("aria-hidden", "true");
  Object.assign(ring.style, {
    position: "absolute", pointerEvents: "none", zIndex: "20", borderRadius: "10px", border: "2px solid var(--color-accent-fill)", opacity: "0",
    left: `${r.left - f.left - pad}px`, top: `${r.top - f.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px`,
  });
  fig.append(ring);
  ring.animate(reduced()
    ? [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }]
    : [{ opacity: 0, transform: "scale(1.06)" }, { opacity: 1, transform: "scale(1)", offset: 0.35 }, { opacity: 0, transform: "scale(1)" }],
  { duration: 450, easing: EASE_OUT }).onfinish = () => ring.remove();
}

/** The new wallpaper spreads out in a circle from where you clicked (clamped to the preview's edge), then the dock settles. */
export function spread(fig: HTMLElement, from: string, to: string) {
  if (byKeyboard()) return;
  fig.querySelectorAll("[data-spread]").forEach((x) => x.remove()); // a second quick switch finishes the first at once
  fig.querySelectorAll<HTMLElement>('[data-part="dock"] > span').forEach((t) => t.getAnimations?.().forEach((a) => a.finish()));
  const layer = (bg: string) => {
    const d = document.createElement("div");
    d.dataset.spread = "";
    d.setAttribute("aria-hidden", "true");
    Object.assign(d.style, { position: "absolute", inset: "0", pointerEvents: "none", background: bg });
    const live = fig.querySelector(":scope > [data-live]");
    if (live) live.after(d); else fig.prepend(d); // under the clock and the dock, over a living wallpaper's scene
    return d;
  };
  if (reduced()) { // a short cross-fade instead of the circle
    const old = layer(from);
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease" }).onfinish = () => old.remove();
    return;
  }
  const f = fig.getBoundingClientRect(), p = lastPress();
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  const x = p && f.width ? clamp(((p.x - f.left) / f.width) * 100) : 50, y = p && f.height ? clamp(((p.y - f.top) / f.height) * 100) : 50;
  const next = layer(to), old = layer(from); // each goes first, so the old one ends up underneath and the new one opens over it
  next.animate([{ clipPath: `circle(0% at ${x}% ${y}%)` }, { clipPath: `circle(150% at ${x}% ${y}%)` }], { duration: 560, easing: EASE_OUT })
    .onfinish = () => { next.remove(); old.remove(); };
  fig.querySelectorAll<HTMLElement>('[data-part="dock"] > span:not([aria-hidden])').forEach((tile, i) =>
    tile.animate([{ opacity: 0, transform: "translateY(8px) scale(0.96)" }, { opacity: 1, transform: "none" }],
      { duration: 240, delay: 140 + i * 40, easing: EASE_OUT, fill: "backwards" }));
}
