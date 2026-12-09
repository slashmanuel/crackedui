import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { HOTKEY, partOf, type Popup } from "./shell-draw";
import type { Theme } from "./schema/theme";
import { useOs } from "./computer";

/*
 * The full-size desktop (View full size and the 15-second trial) answers like a real one: Start opens the Start panel, the
 * tray opens Quick settings, an app opens a window and the launcher's keys open the launcher. The preview only draws; the
 * clicks land on real, named buttons laid over what it drew, so the keyboard and screen readers can do the same.
 */
export type Act = Popup | "close";
type Spot = { key: string; label: string; act: Act; box: CSSProperties };

/** The keys a launcher hotkey names ("alt+space"), pressed with no other modifier. */
export const launcherKeys = (e: KeyboardEvent, hotkey: string) => {
  const k = hotkey.split("+"), want = (m: string) => k.includes(m);
  return e.code === "Space" && e.altKey === want("alt") && e.ctrlKey === want("ctrl") && e.shiftKey === want("shift") && e.metaKey === want("win");
};

/** Says what can be clicked in this theme, and the launcher's keys. */
export function playHint(t: Theme, mac = false) { // drawn as on a Mac, only the apps answer: Start, quick settings and the launcher are Windows only
  const s = ["an app", !mac && partOf(t, "start") && "Start", !mac && partOf(t, "tray") && "Quick settings"].filter(Boolean) as string[], l = mac ? undefined : partOf(t, "launcher");
  const what = s.length === 1 ? `Click ${s[0]} to try it.` : `Click ${s.slice(0, -1).join(", ")} or ${s[s.length - 1]} to try them.`;
  return l ? `${what} ${HOTKEY[l.props.hotkey]} opens the launcher.` : what;
}

/** An open window shows the theme's border and corners, or Windows' plain ones when the theme sets none. Drawn only, never saved. */
export const withWindow = (t: Theme, pop?: Popup): Theme => (pop === "windows" && !t.windows ? { ...t, windows: { border: "{color.surface}", corners: "default" } } : t);

/** Real buttons over the drawn Start, tray, search, apps and window close, each at least 24 px. */
export function Spots({ t, pop, onPick }: { t: Theme; pop?: Popup; onPick: (act: Act, from: HTMLButtonElement) => void }) {
  const mac = useOs() === "mac";
  const [spots, setSpots] = useState<Spot[]>([]), [win, setWin] = useState<string>(), mark = useRef<HTMLSpanElement>(null); // win: the app that opened the window
  useLayoutEffect(() => {
    const el = mark.current?.parentElement; // the box around the preview: its ref would only be set after this runs
    if (!el) return;
    const find = () => {
      const o = el.getBoundingClientRect(), all = (s: string) => [...el.querySelectorAll(s)], out: Spot[] = [];
      const box = (els: Element[]): CSSProperties => { // around all of them, grown to 24 px from its centre
        const r = els.map((e) => e.getBoundingClientRect()), l = Math.min(...r.map((b) => b.left)), tp = Math.min(...r.map((b) => b.top));
        const rt = Math.max(...r.map((b) => b.right)), bt = Math.max(...r.map((b) => b.bottom)), w = Math.max(24, rt - l), h = Math.max(24, bt - tp);
        return { left: (l + rt - w) / 2 - o.left, top: (tp + bt - h) / 2 - o.top, width: w, height: h };
      };
      const add = (sel: string, key: string, label: string, act: Act, has = true) => { const e = all(sel); if (e.length && has) out.push({ key, label, act, box: box([e[0]]) }); };
      if (pop !== "start" && pop !== "tray" && pop !== "launcher") { // a panel sits on top: what's under it can't be pressed
        add('[data-part="taskbar"] [data-item="apps"]', "apps", "Open an app", "windows"); // the apps group or pill: any items can be unticked, so each is looked for
        all('[data-part="dock"] > span:not([aria-hidden])').forEach((e, i) => out.push({ key: `dock${i}`, label: `Dock icon ${i + 1}`, act: "windows", box: box([e]) }));
      }
      // drawn after the apps so they sit on top: in the pills look Start is an icon inside the apps pill
      add('[data-part="taskbar"] [data-item="start"]', "start", "Start", "start", !mac && !!partOf(t, "start"));
      add('[data-part="taskbar"] [data-item="search"]', "search", "Search", "launcher", !mac && !!partOf(t, "launcher"));
      add('[data-part="taskbar"] [data-item="tray"]', "tray", "Quick settings", "tray", !mac && !!partOf(t, "tray"));
      add('[data-part="window"] [data-item="close"]', "close", "Close window", "close");
      setSpots(out);
    };
    find();
    // the clock's text and a late font move the tray and apps without resizing the stage, so each drawn group is watched too
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(find) : null;
    [el, ...el.querySelectorAll('[data-part="taskbar"] > *, [data-part="dock"]')].forEach((e) => ro?.observe(e));
    document.fonts?.ready.then(find);
    return () => ro?.disconnect();
  }, [t, pop, mac]);
  return <>
    <span ref={mark} hidden />
    {spots.map((s) => (
    <button key={s.key} type="button" aria-label={s.label} aria-expanded={s.act === "start" || s.act === "tray" || s.act === "launcher" ? pop === s.act : s.act === "windows" ? pop === "windows" && win === s.key : undefined}
      onClick={(e) => { e.stopPropagation(); if (s.act === "windows") setWin(s.key); onPick(s.act, e.currentTarget); }}
      className="absolute cursor-pointer rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white focus-visible:shadow-[inset_0_0_0_4px_rgb(0_0_0/0.75)] forced-colors:focus-visible:outline-[Highlight]" style={s.box} />
    ))}
  </>;
}
