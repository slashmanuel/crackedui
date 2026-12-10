import { useEffect, type RefObject } from "react";
import { reduced } from "./motion";
import type { Theme } from "./schema/theme";

/*
 * Dock magnification, as a Mac's dock does it: the icon under the pointer grows to `magnify` percent, its neighbours a little
 * less, and the rest stay. Only the full-size view uses it, where there is a pointer to follow. Each frame sets a transform on the
 * drawn icons and on the buttons laid over them (desktop-play.tsx), the same one on both, so a click always lands on what it
 * shows. Transforms never move the layout, so nothing reflows.
 */
export const REACH = 2.5; // how far the swell reaches, in icon widths from the pointer

/** How big an icon is (1 = resting) when the pointer is `dist` px from its centre. Peak at the pointer, smooth fall, 1 beyond the reach. */
export function dockScale(dist: number, magnify: number, icon: number) {
  const x = Math.abs(dist) / (REACH * icon);
  return x >= 1 ? 1 : 1 + (magnify / 100 - 1) * (0.5 + 0.5 * Math.cos(Math.PI * x));
}

/** How far each icon slides along the dock so grown icons make room for each other and the row stays centred. */
export function dockShifts(scales: number[], icon: number) {
  const extra = scales.map((s) => (s - 1) * icon), total = extra.reduce((a, b) => a + b, 0);
  let before = 0;
  return extra.map((e) => { const shift = before + e / 2 - total / 2; before += e; return shift; });
}

export const MAGNIFY_ON = 150; // where the slider starts when it is switched on

/** Sets how big the icon under the pointer grows; `undefined` deletes it, so the file keeps its older format. */
export function setMagnify(dock: Theme["components"][number], percent: number | undefined) {
  if (dock.type !== "dock") return;
  if (percent === undefined) delete dock.props.magnify; else dock.props.magnify = percent;
}

const ICONS = '[data-part="dock"] > span:not([aria-hidden])', BUTTONS = 'button[aria-label^="Dock icon"]';
const SETTLE = "transform 180ms cubic-bezier(0.23, 1, 0.32, 1)";

/** Magnifies the dock inside `stage` while the pointer moves over it or an icon's button has the keyboard. */
export function useDockMagnify(stage: RefObject<HTMLElement | null>, t: Theme, on: boolean) {
  const dock = t.components.find((c) => c.type === "dock"), magnify = dock?.type === "dock" ? dock.props.magnify : undefined;
  const anchor = dock?.frame.anchor ?? "", side = /(left|right)$/.test(anchor);
  useEffect(() => {
    const el = stage.current;
    if (!on || !el || !magnify || reduced()) return; // reduced motion: no growing, the buttons keep their plain focus ring
    // icons grow out from the dock's edge: up from a bottom dock, down from a top one, sideways from a side dock
    const origin = side ? (anchor.endsWith("left") ? "0% 50%" : "100% 50%") : anchor.startsWith("top") ? "50% 0%" : "50% 100%";
    let hover: { x: number; y: number } | null = null, focus = -1, frame = 0, shifts: number[] = [];
    const all = (s: string) => [...el.querySelectorAll<HTMLElement>(s)];
    const rest = (how: string) => { all(`${ICONS}, ${BUTTONS}`).forEach((e) => { e.style.transition = how; e.style.transform = ""; }); shifts = []; };
    const apply = () => {
      frame = 0;
      const tiles = all(ICONS), dock = el.querySelector<HTMLElement>('[data-part="dock"]')?.getBoundingClientRect();
      if (!tiles.length || !dock) return;
      const icon = (side ? tiles[0].offsetHeight : tiles[0].offsetWidth) || 1, room = icon * (magnify / 100) + 8; // the pointer is "on the dock" as far out as grown icons reach, so it can't flicker at their tops
      const l = dock.left - (side && anchor.endsWith("right") ? room : 8), r = dock.right + (side && anchor.endsWith("left") ? room : 8);
      const tp = dock.top - (!side && !anchor.startsWith("top") ? room : 8), b = dock.bottom + (!side && anchor.startsWith("top") ? room : 8);
      const near = !!hover && hover.x >= l && hover.x <= r && hover.y >= tp && hover.y <= b;
      // a grown icon's centre along the dock hasn't moved except by its slide, so its resting centre is known
      const centres = tiles.map((tile, i) => { const q = tile.getBoundingClientRect(); return (side ? q.top + q.height / 2 : q.left + q.width / 2) - (shifts[i] ?? 0); });
      const at = near ? (side ? hover!.y : hover!.x) : centres[focus];
      if (at === undefined) return rest(SETTLE);
      const scales = centres.map((c) => dockScale(c - at, magnify, icon)), buttons = all(BUTTONS);
      shifts = dockShifts(scales, icon);
      tiles.forEach((tile, i) => [tile, buttons[i]].forEach((e) => { // 1:1 with the pointer: no transition while it follows
        if (!e) return;
        e.style.transition = "none"; e.style.transformOrigin = origin;
        e.style.transform = `translate${side ? "Y" : "X"}(${shifts[i].toFixed(2)}px) scale(${scales[i].toFixed(4)})`;
      }));
    };
    const ask = () => { frame ||= requestAnimationFrame(apply); };
    const move = (e: PointerEvent) => { if (e.pointerType !== "touch") { hover = { x: e.clientX, y: e.clientY }; ask(); } };
    const leave = () => { hover = null; ask(); };
    const focused = (e: FocusEvent) => {
      const b = e.target as HTMLElement;
      let visible = true; try { visible = b.matches(":focus-visible"); } catch { /* an old engine: any focus counts */ }
      focus = e.type === "focusin" && visible && b.matches(BUTTONS) ? all(BUTTONS).indexOf(b) : -1; ask();
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", focused); el.addEventListener("focusout", focused);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", focused); el.removeEventListener("focusout", focused);
      rest("none");
    };
  }, [stage, on, magnify, side, anchor]);
}
