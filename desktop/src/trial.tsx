import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { Check, Pause, Undo2, X } from "lucide-react";
import { useNavigate } from "react-router";
import type { LauncherComponent, Theme } from "./schema/theme";
import { useDraft } from "./theme-state";
import { goToSetting } from "./settings-index";
import { LauncherSearch, type Cmd } from "./launcher-play";
import { Preview } from "./preview";
import { LauncherPlayCtx, partOf, TOGGLES_ON, TogglesCtx, type Popup, type Toggle } from "./shell-draw";
import { launcherKeys, playHint, Spots, withWindow, type Act } from "./desktop-play";
import { useOs } from "./computer";
import { useDockMagnify } from "./dock-magnify";

export { TRIAL_MS, useTrial } from "./trial-state";
import { focusBefore, TRIAL_MS, useTrial, type Open } from "./trial-state";

function useLeft(o: Open | null) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (o?.mode !== "trial" || o.paused !== null) return;
    setNow(Date.now()); // the last reading may be from long ago
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [o]);
  if (o?.mode !== "trial") return 0;
  return o.paused ?? Math.max(0, o.endsAt - now);
}

/** The full-window view and its bar. Mounted once, in the app's shell. */
export function TrialLayer() {
  const { open, said, keep, goBack, close, pause, hold } = useTrial(), t = useDraft((s) => s.draft);
  const left = useLeft(open), first = useRef<HTMLButtonElement>(null), mac = useOs() === "mac"; // a Mac has no launcher, Start or quick settings of ours
  // the desktop answers like a real one (desktop-play.tsx): what's open, and the button that opened it, for focus to go back to
  const [pop, setPop] = useState<Popup>(), [bar, setBar] = useState(false), opener = useRef<HTMLElement | null>(null);
  // the Quick settings switches, as pressed in this view: drawn only, and fresh each time the view opens
  const [ons, setOns] = useState<ReadonlySet<Toggle>>(TOGGLES_ON);
  const flip = (k: Toggle, on?: boolean) => setOns((o) => { const n = new Set(o); if (on ?? !n.has(k)) n.add(k); else n.delete(k); return n; });
  useEffect(() => { if (!open) { setPop(undefined); setBar(false); setOns(TOGGLES_ON); } }, [open]);
  const putAway = () => { setPop(undefined); requestAnimationFrame(() => { if (opener.current?.isConnected) opener.current.focus(); }); };
  const pick = (act: Act, from: HTMLElement) => { if (act === "close") return putAway(); opener.current = from; setPop((now) => (now === act ? undefined : act)); };
  // what the launcher can do here: act in the view, then put itself away (or switch to the panel it opened)
  const go = useNavigate(), say = (text: string) => useTrial.setState((s) => ({ said: { text, n: s.said.n + 1 } }));
  const done = (text: string, f: () => void): Cmd["run"] => () => { f(); putAway(); say(text); };
  // a panel the launcher opens gets focus on its own button, as after a click: once the spots are redrawn for it (two frames)
  const show = (p: Popup, button: string): Cmd["run"] => () => { setPop(p); requestAnimationFrame(() => requestAnimationFrame(() => stage.current?.querySelector<HTMLElement>(`button[aria-label="${button}"]`)?.focus())); };
  const night = ons.has("night-light"), sound = ons.has("volume");
  const commands: Cmd[] = [
    ...(partOf(t, "start") ? [{ id: "start", label: "Open Start", words: "menu", run: show("start", "Start") }] : []),
    ...(partOf(t, "tray") ? [{ id: "tray", label: "Open Quick settings", words: "tray switches", run: show("tray", "Quick settings") }] : []),
    { id: "night", label: `Turn Night light ${night ? "off" : "on"}`, words: "warm screen", run: done(`Night light ${night ? "off" : "on"}.`, () => flip("night-light")) },
    { id: "sound", label: `Turn the sound ${sound ? "off" : "on"}`, words: "volume mute speaker", run: done(`Sound ${sound ? "off" : "on"}.`, () => flip("volume")) },
    { id: "window", label: "Open a window", words: "app", run: show("windows", "Close window") },
  ];
  // settings only in View full size: picking one leaves the view for that page and row, as Ctrl+K does
  const search = (t: Theme, l: LauncherComponent) => <LauncherSearch t={t} l={l} commands={commands} onSetting={open?.mode === "view" ? (s) => { close(); goToSetting(go, s); } : undefined} />;
  const desk = (e: MouseEvent) => { if (!(e.target as Element).closest('[data-part="start"], [data-part="tray"], [data-part="launcher"], [data-part="notifications"], [data-part="window"], [data-part="overflow"]')) setPop(undefined); }; // the desktop itself puts it away
  // the countdown waits while something is open on the desktop, the bar is being read (pointer or keyboard), or the window
  // is hidden (minimised, or the browser reports it covered), so none of them costs the choice
  const [away, setAway] = useState(() => document.hidden);
  useEffect(() => { const seen = () => setAway(document.hidden); document.addEventListener("visibilitychange", seen); return () => document.removeEventListener("visibilitychange", seen); }, []);
  useEffect(() => { if (open?.mode === "trial") pause(!!pop || bar || away); }, [pop, bar, away, open?.mode, pause]);

  useEffect(() => { if (open?.mode === "trial" && left === 0) goBack("timeout"); }, [open, left, goBack]);
  useEffect(() => { // Escape works wherever focus is, even after a click on the picture
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      const l = mac ? undefined : partOf(t, "launcher");
      if (l && launcherKeys(e, l.props.hotkey)) { e.preventDefault(); if (e.repeat) return; if (!pop) opener.current = document.activeElement as HTMLElement; setPop((now) => (now === "launcher" ? undefined : "launcher")); return; }
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (pop) putAway(); // what's open on the desktop goes first, back to the button that opened it; the view on the next press
      else if (open.mode === "trial") goBack(); else close();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, goBack, close, pop, t, mac]);
  const shown = !!open;
  useEffect(() => {
    const page = document.getElementById("root");
    if (shown) { page?.setAttribute("inert", ""); requestAnimationFrame(() => first.current?.focus()); }
    else {
      page?.removeAttribute("inert");
      // the Try button can be redrawn while the trial is open: find its new copy by name
      const { el, label } = focusBefore();
      (el?.isConnected ? el : label ? document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]`) : null)?.focus();
    }
    return () => page?.removeAttribute("inert");
  }, [shown]);

  // a taskbar at the top of the desktop would sit under the bar, Start and the apps with it: the bar goes 8 px below it, or to
  // the bottom while Start, Quick settings or the launcher is open under the taskbar (the dock can't be pressed then)
  const stage = useRef<HTMLDivElement>(null), [barTop, setBarTop] = useState<number | "bottom">(), panel = pop === "start" || pop === "tray" || pop === "launcher" || pop === "overflow" || pop === "notifications"; // the overflow hangs below a top taskbar, where the bar would cover it
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return setBarTop(undefined);
    const fit = () => {
      const s = el.getBoundingClientRect(), tb = el.querySelector('[data-part="taskbar"]')?.getBoundingClientRect();
      setBarTop(tb && tb.top < s.top + s.height / 2 ? (panel ? "bottom" : tb.bottom + 8) : undefined);
    };
    fit();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    [el, ...el.querySelectorAll('[data-part="taskbar"], [data-part="taskbar"] > *')].forEach((e) => ro?.observe(e)); // a late font or the clock's text resizes the taskbar, not the stage
    document.fonts?.ready.then(fit);
    return () => ro?.disconnect();
  }, [t, shown, mac, panel]);

  useDockMagnify(stage, t, shown);
  const secs = Math.ceil(left / 1000), btn = "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium focus-visible:outline-white";
  // keyboard focus in the bar holds the countdown too (focus the app moved there after a click doesn't count)
  const keyboardIn = (el: Element) => { try { return el.matches(":has(:focus-visible)"); } catch { return false; } }; // an old engine: hover still pauses
  // the status region stays at one place in the tree, so screen readers hear each message once
  return createPortal(
    <>
      <span role="status" className="sr-only"><span key={said.n}>{said.text}</span></span>
      {open && <div role="dialog" aria-modal="true" aria-label={open.mode === "trial" ? `Trying ${open.name}` : `${open.name} at full size`} aria-describedby="trial-what" className="trial fixed inset-0 z-50 grid place-items-center overflow-hidden bg-black">
        {/* the whole 16:9 desktop, as big as the window allows: cropping it would hide the dock or the clock */}
        <div ref={stage} data-stage onClick={desk} className="relative w-[min(100vw,calc(100vh*16/9))]"><TogglesCtx.Provider value={ons}>
          <LauncherPlayCtx.Provider value={mac ? null : search}><Preview t={withWindow(t, pop)} open={pop} /></LauncherPlayCtx.Provider>
          {/* Night light warms the whole screen, open panels too, as Windows does; the bar here isn't part of the desktop */}
          <div aria-hidden data-night-light={ons.has("night-light") || undefined} className={`pointer-events-none absolute inset-0 z-20 bg-[#ffb070] mix-blend-multiply transition-opacity duration-500 motion-reduce:transition-none ${ons.has("night-light") ? "opacity-60" : "opacity-0"}`} />
          <Spots t={t} pop={pop} onPick={pick} onToggle={flip} />
        </TogglesCtx.Provider></div>
        <div onPointerEnter={() => setBar(true)} onPointerLeave={(e) => { if (!keyboardIn(e.currentTarget)) setBar(false); }}
          onFocus={(e) => { if (keyboardIn(e.currentTarget)) setBar(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setBar(false); }}
          style={barTop === undefined ? undefined : barTop === "bottom" ? { top: "auto", bottom: 16 } : { top: barTop }} className="trial-bar absolute top-4 left-1/2 flex w-[min(720px,calc(100vw-2rem))] -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border border-white/15 bg-black/70 p-3 pl-4 text-white shadow-2xl backdrop-blur-xl">
          {open.mode === "trial" ? (
            <>
              <svg aria-hidden viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90">
                <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
                <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray={`${(left / TRIAL_MS) * 100} 100`} className="trial-ring" />
                <text x="18" y="18" dy=".35em" textAnchor="middle" className="rotate-90 fill-current text-[12px] font-semibold" style={{ transformOrigin: "18px 18px" }}>{secs}</text>
              </svg>
              <div className="min-w-0 flex-1 text-[13px] leading-snug">
                <div className="truncate font-semibold">Trying {open.name}</div>
                <div id="trial-what" className="text-white/80">{open.held ? "Countdown stopped. Keep it or go back." : pop ? "Paused while it's open." : away ? "Paused while this window is hidden." : open.paused !== null ? `Paused. Goes back to ${open.backTo} when you leave this bar` : `Goes back to ${open.backTo} in ${secs} s`}</div>
              </div>
              {!open.held && <button onClick={() => { hold(); first.current?.focus(); }} // its name shows, not only in a tooltip
                className={`${btn} border border-white/25 hover:bg-white/10`}><Pause size={14} aria-hidden /> Stop the countdown</button>}
              <button ref={first} onClick={keep} className={`${btn} bg-white text-black hover:bg-white/90`}><Check size={14} aria-hidden /> Keep it</button>
              <button onClick={() => goBack()} className={`${btn} border border-white/25 hover:bg-white/10`}><Undo2 size={14} aria-hidden /> Go back</button>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1 text-[13px] leading-snug">
                <div className="truncate font-semibold">{open.name}</div>
                <div id="trial-what" className="text-white/80">At the size of this window. {playHint(t, mac)} {mac ? "Applying it to your Mac comes later." : "Apply to Windows is coming."}</div>
              </div>
              <button ref={first} onClick={close} className={`${btn} border border-white/25 hover:bg-white/10`}><X size={14} aria-hidden /> Close</button>
            </>
          )}
        </div>
      </div>}
    </>,
    document.body,
  );
}
