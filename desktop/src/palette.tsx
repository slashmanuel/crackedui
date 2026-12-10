import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { ArrowRight, Clock3, CornerDownLeft, Droplet, Image, Keyboard, Laptop, Maximize2, Monitor, Moon, Palette, Redo2, Save, Search, SlidersHorizontal, Sparkles, Sun, Timer, Undo2, Wand2, type LucideIcon } from "lucide-react";
import { useTrial } from "./trial";
import { MODULES } from "./modules";
import { TEMPLATES } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { usePrefs } from "./prefs";
import { assetOf, BUILT_IN, setWallpaperTo, usePictures } from "./pictures";
import { clockOf } from "./preview";
import { answer } from "./assistant";
import { applyMood, MOODS } from "./moods";
import { nameChange } from "./change-words";
import { matchNow, useMatchWall } from "./match-wall";
import { SHAPES, useScreenFit, yourScreen, type Shape } from "./screen-fit";
import { focusRow, SETTINGS } from "./settings-index";
import { early, isPaletteKey } from "./palette-gate";
import { combo, redoKeys } from "./keys";
import { hereOs } from "./computer";

/*
 * Ctrl+K: one box for the whole app. Go to a page, run an action (a template, a mood, a saved theme, a wallpaper, appearance,
 * the screen the preview is drawn for, undo), or find a setting: that opens its page with focus on the control. What matches nothing goes to the built-in phrase helper, so "dock on the left" works here too.
 * Focus stays in the box (a combobox with a list), Tab can't leave the dialog, Escape closes and puts focus back.
 */
type Item = { id: string; group: string; label: string; hint?: string; icon: LucideIcon; words?: string; run: () => string | void };
const GROUPS = ["Actions", "Pages", "Settings", "Moods", "Templates", "Your themes", "Wallpaper", "Cloudy Agent"];

function useItems(built: Set<string>, q: string): Item[] {
  const go = useNavigate();
  const { past, future, draft, baseId } = useDraft(), lib = useLibrary((s) => s.items), mode = usePrefs((s) => s.mode), mine = usePictures((s) => s.items);
  const matching = useMatchWall((s) => s.on), shape = useScreenFit((s) => s.shape);
  return useMemo(() => {
    const d = useDraft.getState, inLib = lib.some((s) => s.id === draft.metadata.id);
    const items: Item[] = [
      ...(past.length ? [{ id: "undo", group: "Actions", label: "Undo", hint: combo("Ctrl", "Z"), icon: Undo2, run: () => { d().back(); return "Undone."; } }] : []),
      ...(future.length ? [{ id: "redo", group: "Actions", label: "Redo", hint: redoKeys(), icon: Redo2, run: () => { d().forward(); return "Redone."; } }] : []),
      { id: "save", group: "Actions", label: inLib ? `Save a new version of ${draft.metadata.name}` : "Save to library", icon: Save, words: "keep store",
        run: () => {
          const r = useLibrary.getState().save(draft, baseId, inLib ? undefined : `My ${templateById(baseId).metadata.name}`.slice(0, 40));
          if (r.ok) useDraft.setState({ draft: useLibrary.getState().items.find((s) => s.id === r.id)!.theme }); // the draft now is that saved theme, as with the Save button
          return r.say;
        } },
      ...(clockOf(draft) ? [{ id: "clock-off", group: "Actions", label: "Hide the clock", icon: Clock3, run: () => { d().setClock(false); return `Clock off. Undo with ${combo("Ctrl", "Z")}.`; } }]
        : [{ id: "clock-on", group: "Actions", label: "Show the clock", icon: Clock3, run: () => { d().setClock(true); return "Clock on."; } }]),
      ...([["dark", "Dark appearance", Moon], ["light", "Light appearance", Sun], ["system", `Match ${hereOs() === "mac" ? "macOS" : "Windows"} appearance`, Laptop]] as const)
        .filter(([v]) => v !== mode).map(([v, label, icon]) => ({ id: `mode-${v}`, group: "Actions", label, icon, words: "theme mode night day", run: () => { usePrefs.getState().setMode(v); return `${label} on.`; } })),
      matching ? { id: "match-off", group: "Actions", label: "Stop matching the accent to the wallpaper", icon: Droplet, words: "colour color wallpaper",
          run: () => { useMatchWall.getState().set(false); return "The accent stays as it is now when the wallpaper changes."; } }
        : { id: "match-on", group: "Actions", label: "Match the accent to the wallpaper", icon: Droplet, words: "colour color wallpaper",
          run: () => { useMatchWall.getState().set(true); void matchNow(false); return `The accent now follows the wallpaper. Undo with ${combo("Ctrl", "Z")}.`; } },
      ...([...(yourScreen() ? [["yours", "your screen"]] : []), ...Object.entries(SHAPES).map(([k, v]) => [k, `a ${v.label}`])] as [Shape, string][])
        .filter(([k]) => k !== shape).map(([k, words]) => ({ id: `screen-${k}`, group: "Actions", label: `Preview on ${words}`, icon: Monitor, words: "screen shape monitor display",
          run: () => { useScreenFit.getState().pick({ shape: k }); return `The preview is drawn for ${words} now.`; } })),
      ...MOODS.map((m) => ({ id: `mood-${m.id}`, group: "Moods", label: `Make it ${m.name.toLowerCase()}`, icon: Wand2, words: "mood feel",
        run: () => {
          let changed = false;
          d().edit((x) => { const before = structuredClone(x); applyMood(x, m.id); changed = JSON.stringify(x) !== JSON.stringify(before); if (changed) nameChange(before, x, m.did); });
          return changed ? `${m.did}. Undo with ${combo("Ctrl", "Z")}.` : `It's already as ${m.name.toLowerCase()} as this mood makes it.`;
        } })),
      ...SETTINGS.map((s, n) => ({ id: `set-${n}`, group: "Settings", label: s.name, hint: MODULES.find((m) => m.id === s.page)?.name, icon: SlidersHorizontal, words: `${s.row} ${s.words ?? ""} setting`,
        run: () => { go(`/${s.page}`); focusRow(s.row, s.nth, s.gate, MODULES.find((m) => m.id === s.page)?.name); } })),
      ...MODULES.map((m) => ({ id: `go-${m.id}`, group: "Pages", label: m.name, hint: built.has(m.id) ? undefined : "Coming soon", icon: m.icon, words: m.section,
        run: () => { go(`/${m.id}`); } })),
      ...TEMPLATES.map((t) => ({ id: `tpl-${t.metadata.id}`, group: "Templates", label: `Start from ${t.metadata.name}`, icon: Palette, words: "template switch",
        run: () => { d().pick(t.metadata.id); return `Switched to ${t.metadata.name}. Undo with ${combo("Ctrl", "Z")}.`; } })),
      ...TEMPLATES.filter((t) => t.metadata.id !== baseId).map((t) => ({ id: `try-${t.metadata.id}`, group: "Templates", label: `Try ${t.metadata.name} for 15 seconds`, icon: Timer, words: "template preview full size",
        run: () => { requestAnimationFrame(() => useTrial.getState().start(t.metadata.name, () => d().pick(t.metadata.id))); } })), // after the palette has closed
      { id: "keys", group: "Actions", label: "Keyboard shortcuts", hint: "?", icon: Keyboard, words: "keys help list", run: () => { requestAnimationFrame(() => dispatchEvent(new Event("open-shortcuts"))); } },
      { id: "view-full", group: "Actions", label: "View the theme full size", icon: Maximize2, words: "preview fullscreen big", run: () => { requestAnimationFrame(() => useTrial.getState().view()); } },
      ...lib.map((s) => ({ id: `lib-${s.id}`, group: "Your themes", label: `Open ${s.theme.metadata.name}`, hint: s.id === draft.metadata.id ? "Open now" : undefined, icon: Palette, words: "saved library",
        run: () => { d().open(s.baseId, s.theme); return `Now working on ${s.theme.metadata.name}. Undo with ${combo("Ctrl", "Z")}.`; } })),
      ...[...BUILT_IN.map((p) => ({ name: p.name, asset: p.asset })), ...mine.map((p) => ({ name: p.name, asset: assetOf(p) }))].map((p) => ({
        id: `wall-${p.asset.sha256}`, group: "Wallpaper", label: `Use ${p.name} as wallpaper`, icon: Image, words: "picture background",
        run: () => { d().edit((x) => setWallpaperTo(x, p.asset)); return `${p.name} is the wallpaper now.`; } })),
    ];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = !words.length ? items.filter((i) => i.group === "Actions" || (i.group === "Pages" && !i.hint))
      : items.map((i) => {
          const hay = `${i.label} ${i.words ?? ""}`.toLowerCase();
          if (!words.every((w) => hay.includes(w))) return null;
          return { i, score: i.label.toLowerCase().startsWith(q.toLowerCase().trim()) ? 0 : hay.split(/\s+/).some((w) => w.startsWith(words[0])) ? 1 : 2 };
        }).filter((x): x is { i: Item; score: number } => !!x).sort((a, b) => GROUPS.indexOf(a.i.group) - GROUPS.indexOf(b.i.group) || a.score - b.score).map((x) => x.i);
    if (words.length) hits.push({ id: "describe", group: "Cloudy Agent", label: `“${q.trim().slice(0, 60)}”`, hint: "Built-in helper", icon: Sparkles, run: () => {
      const from = d().past.length, r = answer(q); d().squash(from); return r.say;
    } });
    return hits;
  }, [built, q, past.length, future.length, draft, baseId, lib, mode, mine, go, matching, shape]);
}

export function CommandPalette({ built }: { built: Set<string> }) {
  const [open, setOpen] = useState(early.open), [q, setQ] = useState(early.typed), [at, setAt] = useState(0), [reply, setReply] = useState({ text: "", n: 0 });
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null), back = useRef<HTMLElement | null>(early.open ? early.back : null);
  const items = useItems(built, q);
  const sel = Math.min(at, items.length - 1);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (isPaletteKey(e)) {
        e.preventDefault();
        // never on top of another dialog: closing this one would wake the page behind that one
        setOpen((o) => { if (o) return false; if (document.querySelector('[aria-modal="true"]')) return o; back.current = document.activeElement as HTMLElement; return true; });
      }
    };
    const onAsk = () => { back.current = document.activeElement as HTMLElement; setOpen(true); }; // the sidebar's Ctrl K button
    addEventListener("keydown", onKey); addEventListener("open-palette", onAsk);
    return () => { removeEventListener("keydown", onKey); removeEventListener("open-palette", onAsk); };
  }, []);
  // before the first paint, so no key lands in the gate after its text was copied in above (palette-gate.tsx)
  useLayoutEffect(() => { early.live = true; early.open = false; early.typed = ""; return () => { early.live = false; }; }, []);
  useEffect(() => {
    const page = document.getElementById("root");
    page?.toggleAttribute("inert", open); // the dialog sits outside it, so only the page behind goes quiet
    if (open) requestAnimationFrame(() => input.current?.focus());
    else { back.current?.focus?.(); setQ(""); setAt(0); setReply({ text: "", n: 0 }); } // cleared on the way out, so text typed before the code arrived survives the first open
    return () => page?.removeAttribute("inert");
  }, [open]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" }); }, [sel, open]);

  const run = (i: Item | undefined) => {
    if (!i) return;
    const said = i.run();
    if (typeof said === "string") { setReply((r) => ({ text: said, n: r.n + 1 })); setQ(""); setAt(0); }
    else setOpen(false); // went to a page
  };
  const onKey = (e: KeyboardEvent) => {
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (step) { e.preventDefault(); setAt((sel + step + items.length) % Math.max(items.length, 1)); }
    else if (e.key === "Home" && !q) { e.preventDefault(); setAt(0); }
    else if (e.key === "End" && !q) { e.preventDefault(); setAt(items.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); run(items[sel]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "Tab") e.preventDefault(); // the box is the only stop: the dialog keeps focus
  };

  if (!open) return null;
  const groups = GROUPS.map((g) => ({ g, rows: items.map((i, n) => ({ i, n })).filter((x) => x.i.group === g) })).filter((x) => x.rows.length);
  return createPortal(
    <div className="palette scrim fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" className="palette-panel flex max-h-[min(560px,76vh)] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--edge),0_40px_100px_-20px_rgba(0,0,0,.6)] backdrop-blur-2xl backdrop-saturate-150">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={17} aria-hidden className="shrink-0 text-ink-3" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={onKey} maxLength={200}
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={items[sel] ? `pal-${items[sel].id}` : undefined} aria-autocomplete="list"
            aria-label="Search pages, actions and settings, or describe a change" placeholder="Go to a page, run an action, find a setting, or describe a change" autoComplete="off" spellCheck={false}
            className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3" />
          <kbd className="rounded border border-control px-1.5 py-0.5 text-[12px] text-ink-3">Esc</kbd>
        </div>
        {/* mouse down would move focus off the box, where Escape, Enter and the arrows live */}
        <div ref={list} id="palette-list" role="listbox" aria-label="Results" onMouseDown={(e) => e.preventDefault()} className="flex-1 overflow-y-auto p-2">
          {groups.map(({ g, rows }, gi) => (
            <div key={g} role="group" aria-labelledby={`palg-${gi}`}>
              <div id={`palg-${gi}`} role="presentation" className={`px-2.5 pb-1 text-[12px] font-medium text-ink-3 ${gi ? "pt-3" : "pt-1"}`}>{g}</div>
              {rows.map(({ i, n }) => (
                <div key={i.id} id={`pal-${i.id}`} role="option" aria-selected={n === sel} onMouseMove={() => setAt(n)} onClick={() => run(i)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] ${n === sel ? "bg-surface-2 text-ink forced-colors:outline-2 forced-colors:-outline-offset-2 forced-colors:outline-[Highlight]" : "text-ink-2"}`}>
                  <i.icon size={16} aria-hidden className={n === sel ? "text-accent" : "text-ink-3"} />
                  <span className="min-w-0 flex-1 truncate">{i.label}</span>
                  {i.hint && <span className="text-[12px] text-ink-3">{i.hint}</span>}
                  {n === sel && (i.group === "Pages" || i.group === "Settings" ? <ArrowRight size={14} aria-hidden className="text-ink-3" /> : <CornerDownLeft size={14} aria-hidden className="text-ink-3" />)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p aria-hidden={!reply.text ? undefined : true} className={`border-t border-line px-4 py-2.5 text-[12px] ${reply.text ? "text-ink" : "text-ink-3"}`}>
          {reply.text || "↑ ↓ to choose, Enter to run. Anything that doesn't match goes to the built-in helper."}
        </p>
        <p role="status" className="sr-only"><span key={reply.n}>{reply.text}</span></p>
      </div>
    </div>,
    document.body,
  );
}
