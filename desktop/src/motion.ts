/*
 * Shared motion rules for the small details: the strong ease-out for things that appear, the in-out for things that move
 * across the screen, transform and opacity only. A change made from the keyboard doesn't move at all, and reduced motion gets a
 * plain fade. WAAPI is used so a new change can cancel one still running.
 */
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const EASE_MOVE = "cubic-bezier(0.77, 0, 0.175, 1)";

// how the last action came: a key press (not a lone modifier) or a pointer press, and where that press was
let keyed = false, at: { x: number; y: number } | null = null, pressing = false;
const waiting = new Map<unknown, () => void>(); // work held back until a drag or a slider is let go
if (typeof addEventListener === "function") {
  addEventListener("keydown", (e) => { if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) keyed = true; }, true);
  addEventListener("pointerdown", (e) => { keyed = false; pressing = true; at = { x: e.clientX, y: e.clientY }; }, true);
  const up = () => { pressing = false; const all = [...waiting.values()]; waiting.clear(); all.forEach((f) => f()); };
  addEventListener("pointerup", up, true);
  addEventListener("pointercancel", up, true);
  addEventListener("blur", up); // a press that never comes back up (the window lost focus mid-drag) must not hold work forever
}
/** Runs f now, or once the pointer that is held down is let go. A later call with the same key replaces the one waiting. */
export const afterPress = (key: unknown, f: () => void) => { if (pressing) waiting.set(key, f); else f(); };
export const byKeyboard = () => keyed;
/** Where the last pointer press was, in window coordinates. */
export const lastPress = () => at;
export const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Elements can't animate in this browser (jsdom, very old WebViews): every detail falls back to the plain change. */
export const canAnimate = (el: Element | null | undefined): el is HTMLElement => !!el && typeof (el as HTMLElement).animate === "function";
