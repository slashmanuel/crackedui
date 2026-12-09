import { useRef, useState, type PointerEvent } from "react";
import type { Frame, Screen } from "./frame";
import type { Theme } from "./schema/theme";
import { WIDGET_NAME } from "./schema/widgets";
import { altWord } from "./keys";
import { useDraft } from "./theme-state";
import { forgetName, nameChange } from "./change-words";
import { keepOn, pinNearest } from "./screen-fit";
import type { Rect } from "./dock-fit";
import { dockAt, dockOf, moveDock, type DockAt } from "./preview";
import { partOf } from "./shell-draw";
import { moveTaskbar } from "./taskbar-edge";
import { moveShortcut } from "./desktop-draw";

/*
 * Dragging parts in a preview, the same on every page that has one (the part pages and the Studio): the clock and the widgets
 * go anywhere on the screen, a shortcut to the nearest place on its grid, the dock to the left, right or bottom edge, and the
 * taskbar to the top or bottom. Positions are worked out on screen `s`, from each part's drawn box, so "auto" sizes move right too.
 * Render `overlay` inside the same positioned box as the preview: it shows where the dock or taskbar will land.
 */
export const DRAGS = '[data-part="clock"], [data-part="widget"], [data-part="shortcut"][data-id], [data-part="dock"], [data-part="taskbar"]';
const sideAt = (fx: number): DockAt => (fx < 0.25 ? "left" : fx > 0.75 ? "right" : "bottom");
const barAt = (fy: number): "top" | "bottom" => (fy < 0.5 ? "top" : "bottom");

/** How close, in screen px, an edge or centre must come to a line to snap to it. */
export const SNAP = 12;
export type Guides = { x: number[]; y: number[] };

/**
 * Snap a dragged box to the screen's centre and to the edges and centres of the other parts, one line per axis, the nearest
 * within SNAP. Returns the moved box and the lines it now sits on (in screen px), for the guides drawn while dragging.
 */
export function snapBox(b: Rect, others: Rect[], s: Screen): { box: Rect; guides: Guides } {
  const axis = (pos: number, len: number, lines: number[]) => {
    let best: { d: number; at: number } | null = null;
    for (const at of lines) for (const edge of [pos, pos + len / 2, pos + len]) {
      const d = at - edge;
      if (Math.abs(d) <= SNAP && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at };
    }
    return best;
  };
  const sx = axis(b.x, b.w, [s.w / 2, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])]);
  const sy = axis(b.y, b.h, [s.h / 2, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])]);
  const box = keepOn({ ...b, x: b.x + (sx?.d ?? 0), y: b.y + (sy?.d ?? 0) }, s);
  // a snap the screen's edge pushed back is no longer on its line: draw only the lines the box really touches
  const on = (pos: number, len: number, at: number) => [pos, pos + len / 2, pos + len].some((e) => Math.abs(e - at) < 0.5);
  return { box, guides: { x: sx && on(box.x, box.w, sx.at) ? [sx.at] : [], y: sy && on(box.y, box.h, sy.at) ? [sy.at] : [] } };
}

/** What can be dragged in this theme's preview, in words: "Drag the clock, a widget, the dock or the taskbar to move it." */
export function dragHint(t: Theme) {
  const has = (type: string) => t.components.some((c) => c.type === type);
  const what = [...(has("clock") ? ["the clock"] : []), ...(has("widget") ? ["a widget"] : []), ...(t.desktop && t.shortcuts?.length ? ["a shortcut"] : []),
    ...(has("dock") ? ["the dock"] : []), ...(has("taskbar") ? ["the taskbar"] : [])];
  if (!what.length) return "";
  const free = has("clock") || has("widget") ? ` The clock and widgets line up with the screen's centre, each other, the dock and the taskbar; hold ${altWord()} to place them freely.` : "";
  return `Drag ${what.length > 1 ? `${what.slice(0, -1).join(", ")} or ` : ""}${what[what.length - 1]} to move it.${free}`;
}

/** `grab` takes a press and says whether it started a drag; `done` is told what a finished drag did, in words. */
export function useDragParts(screen: Screen, done: (words: string) => void) {
  const edit = useDraft((x) => x.edit);
  const busy = useRef(false), [guides, setGuides] = useState<(Guides & { ox: number; oy: number; k: number; h: number; w: number }) | null>(null), [drop, setDrop] = useState<DockAt | null>(null), [barDrop, setBarDrop] = useState<"top" | "bottom" | null>(null), [areaTop, setAreaTop] = useState(0);
  const grab = (e: PointerEvent<HTMLElement>, only?: string[]): boolean => {
    const el = e.button === 0 && !e.ctrlKey ? (e.target as HTMLElement).closest<HTMLElement>(DRAGS) : null, fig = el?.closest("figure");
    if (!el || !fig || busy.current) return false; // one drag at a time
    const d0 = useDraft.getState().draft, part = el.dataset.part!;
    if (only && !only.includes(part)) return false;
    const c0 = part === "shortcut" ? null : d0.components.find((c) => (part === "widget" ? c.id === el.dataset.id : c.type === part));
    const cut = part === "shortcut" ? d0.shortcuts?.find((c) => c.id === el.dataset.id) : null;
    if (!c0 && !cut) return false;
    e.preventDefault(); // no text selection or image drag while moving
    // parts sit inside the figure's border, and its inner width is the screen's width. Drawn as on a Mac, they sit in the area under
    // the menu bar and CrackedUI's bar (data-screen), which is the screen they're placed on, so it's what a drag measures from
    const area = el.closest<HTMLElement>("[data-screen]"), inset = Number(area?.dataset.inset ?? 0), s = inset ? { ...screen, h: screen.h - inset } : screen;
    const fb = fig.getBoundingClientRect(), fr = { left: fb.left + fig.clientLeft, top: area ? area.getBoundingClientRect().top : fb.top + fig.clientTop, width: fig.clientWidth || fb.width };
    const k = s.w / fr.width, er = el.getBoundingClientRect();
    const r0 = { x: (er.left - fr.left) * k, y: (er.top - fr.top) * k, w: er.width * k, h: er.height * k };
    const name = cut ? `the ${cut.label} shortcut` : part === "widget" ? `the ${WIDGET_NAME[(c0!.props as { kind: keyof typeof WIDGET_NAME }).kind].toLowerCase()} widget` : `the ${part}`;
    const x0 = e.clientX, y0 = e.clientY, at = (ev: globalThis.PointerEvent) => keepOn({ ...r0, x: r0.x + (ev.clientX - x0) * k, y: r0.y + (ev.clientY - y0) * k }, s);
    // the clock and widgets snap to the other parts as drawn when the drag starts; Alt (Option) lets one go anywhere
    const others = [...fig.querySelectorAll<HTMLElement>('[data-part="clock"], [data-part="widget"], [data-part="dock"], [data-part="taskbar"]')].filter((o) => o !== el).map((o) => {
      const q = o.getBoundingClientRect(); return { x: (q.left - fr.left) * k, y: (q.top - fr.top) * k, w: q.width * k, h: q.height * k };
    });
    const wrap = fig.parentElement?.closest<HTMLElement>(".drag-parts")?.getBoundingClientRect();
    setAreaTop(area && wrap ? Math.round(area.getBoundingClientRect().top - wrap.top) : 0); // on a Mac the desktop starts under the menu bar
    let shown = ""; // the lines drawn now, so a frame that keeps them doesn't redraw the page
    const show = (g: Guides | null) => {
      const key = g && (g.x.length || g.y.length) ? JSON.stringify(g) : "";
      if (key === shown) return;
      shown = key;
      setGuides(key ? { ...g!, ox: fr.left - (wrap?.left ?? fr.left), oy: fr.top - (wrap?.top ?? fr.top), k, w: fr.width, h: area ? area.getBoundingClientRect().height : (fig.clientHeight || fb.height) } : null);
    };
    const place = (ev: globalThis.PointerEvent, lines = true) => {
      if (ev.altKey) { show(null); return at(ev); }
      const r = snapBox(at(ev), others, s);
      if (lines) show(r.guides);
      return r.box;
    };
    const id = (c0 ?? cut)!.id, start = c0?.frame, key = `gesture:drag-${id}-${e.timeStamp}`;
    // the Undo note is worded the moment the pointer is let go, and again for the last frame that lands after it,
    // so each frame carries the drag's name, both from before the drag and from the frame before it
    let named: [Theme, Theme] | null = null;
    const put = (f: (from: Frame) => Partial<Frame>) => { const cur = useDraft.getState().draft; edit((d) => {
      const c = d.components.find((x) => x.id === id);
      if (!c) return;
      c.frame = { ...c.frame, ...f(start!) };
      if (named) { forgetName(d0, named[1]); forgetName(...named); }
      nameChange(d0, d, `Moved ${name}`); nameChange(cur, d, `Moved ${name}`); named = [cur, d];
    }, key); };
    const follows = part === "dock" || part === "taskbar" || part === "shortcut"; // these move as a picture, and land when let go
    let moved = false, frame = 0, last: globalThis.PointerEvent | null = null;
    el.setPointerCapture?.(e.pointerId);
    busy.current = true;
    fig.parentElement?.closest(".drag-parts")?.setAttribute("data-dragging", "");
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return; // another finger
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; // a press that doesn't move does nothing
      moved = true;
      if (part === "dock") { el.style.translate = `${ev.clientX - x0}px ${ev.clientY - y0}px`; setDrop(sideAt((ev.clientX - fr.left) / fr.width)); return; }
      if (part === "taskbar") { el.style.translate = `0 ${ev.clientY - y0}px`; setBarDrop(barAt((ev.clientY - fr.top) / (fig.clientHeight || fb.height))); return; } // it only goes up or down
      if (part === "shortcut") { el.style.translate = `${ev.clientX - x0}px ${ev.clientY - y0}px`; el.style.opacity = "0.85"; return; }
      last = ev; // pinned as it goes, so letting go changes nothing more and the Undo note is worded once
      frame ||= requestAnimationFrame(() => { frame = 0; if (last) { const b = place(last); put((f) => pinNearest(f, b, s)); } }); // at most once a frame
    };
    const pastAt = useDraft.getState().past.length;
    const keys = (ev: KeyboardEvent) => {
      if (!/^(Escape|Arrow)/.test(ev.key)) return;
      ev.preventDefault(); ev.stopPropagation(); // arrow keys would move the part a second way at once
      if (ev.key !== "Escape") return;
      cancelled = true;
      end({ pointerId: e.pointerId, type: "pointercancel" } as globalThis.PointerEvent);
      // the clock and widgets moved as they went: take back the drag's one undo step, and leave nothing to redo
      if (!follows && useDraft.getState().past.length > pastAt) { useDraft.getState().back(); useDraft.setState({ future: [] }); }
    };
    let cancelled = false;
    const end = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); window.removeEventListener("keydown", keys, true);
      const pending = frame !== 0;
      cancelAnimationFrame(frame); frame = 0;
      busy.current = false;
      fig.parentElement?.closest(".drag-parts")?.removeAttribute("data-dragging");
      show(null);
      if (follows) { el.style.translate = ""; el.style.opacity = ""; setDrop(null); setBarDrop(null); }
      if (!moved || cancelled || ev.type === "pointercancel" || !el.isConnected) return; // undone or swapped away mid-drag: nothing to put down
      let did = "";
      if (part === "dock") { const side = sideAt((ev.clientX - fr.left) / fr.width); if (side !== dockAt(dockOf(useDraft.getState().draft).frame)) { edit((d) => moveDock(d, side)); did = `Moved the dock to the ${side}`; } }
      else if (part === "taskbar") { const to = barAt((ev.clientY - fr.top) / (fig.clientHeight || fb.height)); if (to !== partOf(useDraft.getState().draft, "taskbar")?.props.position) { edit((d) => moveTaskbar(d, to)); did = `Moved the taskbar to the ${to}`; } }
      else if (cut) {
        const was = useDraft.getState().draft;
        edit((d) => { const before = structuredClone(d); moveShortcut(d, id, at(ev), s); nameChange(before, d, `Moved ${name}`); });
        if (useDraft.getState().draft !== was) did = `Moved ${name}`; // let go in its own place: nothing changed
      }
      else { // the whole drag is one undo step; a frame still waiting lands now
        if (pending) { const b = place(ev, false); put((f) => pinNearest(f, b, s)); } // let go: no lines left behind
        did = `Moved ${name}`;
      }
      if (did) done(`${did}.`);
    };
    // on the window, so the drag still ends if the part is redrawn or removed under the pointer
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", keys, true); // first, before the canvas's own arrow keys
    return true;
  };
  const overlay = (
    <>
      {guides && <div aria-hidden data-guides>
        {guides.x.map((x) => <div key={`x${x}`} className="pointer-events-none absolute w-px bg-accent-fill" style={{ left: guides.ox + x / guides.k, top: guides.oy, height: guides.h }} />)}
        {guides.y.map((y) => <div key={`y${y}`} className="pointer-events-none absolute h-px bg-accent-fill" style={{ top: guides.oy + y / guides.k, left: guides.ox, width: guides.w }} />)}
      </div>}
      {barDrop && <div aria-hidden className={`pointer-events-none absolute inset-x-2 h-[10%] rounded-[8px] border-2 border-dashed border-accent-fill bg-accent-fill/15 ${barDrop === "top" ? "top-2" : "bottom-2"}`} />}
      {drop && <div aria-hidden className={`pointer-events-none absolute rounded-[8px] border-2 border-dashed border-accent-fill bg-accent-fill/15 ${drop === "left" ? "bottom-2 left-2 w-[12%]" : drop === "right" ? "bottom-2 right-2 w-[12%]" : "inset-x-2 bottom-2 h-[18%]"}`} style={drop === "bottom" ? undefined : { top: areaTop + 8 }} />}
    </>
  );
  return { grab, overlay, busy };
}
