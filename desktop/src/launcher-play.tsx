import { useId, useState, type CSSProperties } from "react";
import { Search } from "lucide-react";
import { px } from "./frame";
import { HOTKEY } from "./shell-draw";
import { resolve, type LauncherComponent, type Theme } from "./schema/theme";
import { MODULES } from "./modules";
import { SETTINGS, type Setting } from "./settings-index";

/*
 * The launcher in the full-size view answers: a real search box over the theme's own launcher, with commands that act in the
 * view (Start, Quick settings, Night light, the sound, a window) and, in View full size only, the settings Ctrl+K finds.
 * It is drawn from the theme's colours, radius and font as the drawn launcher is. Results are plain shapes, never apps.
 */
export type Cmd = { id: string; label: string; words?: string; run: () => void };
type Row = { id: string; label: string; hint?: string; run: () => void };

/** Every word typed must be in the label or its extra words. */
const matches = (q: string, hay: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.toLowerCase().includes(w));

export function LauncherSearch({ t, l, commands, onSetting }: { t: Theme; l: LauncherComponent; commands: Cmd[]; onSetting?: (s: Setting) => void }) {
  const [q, setQ] = useState(""), [at, setAt] = useState(0), uid = useId();
  const accent = resolve(t, l.style.accent), r = Number(resolve(t, l.style.radius));
  const text = t.designTokens.color.text ?? "#ffffff";
  // settings only once something is typed: an empty box offers the commands
  const rows: Row[] = [
    ...commands.filter((c) => matches(q, `${c.label} ${c.words ?? ""}`)),
    ...(onSetting && q.trim() ? SETTINGS.filter((s) => matches(q, `${s.name} ${s.row} ${s.words ?? ""}`)).map((s) => ({ id: `set-${s.page}-${s.row}-${s.nth ?? 0}`, label: s.name, hint: MODULES.find((m) => m.id === s.page)?.name, run: () => onSetting(s) })) : []),
  ].slice(0, l.props.results);
  const sel = Math.min(at, rows.length - 1), id = (i: string) => `${uid}-${i}`;
  const onKey = (e: React.KeyboardEvent) => {
    const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (step) { e.preventDefault(); setAt((sel + step + rows.length) % Math.max(rows.length, 1)); }
    else if (e.key === "Enter") { e.preventDefault(); rows[sel]?.run(); }
  };
  const tall: CSSProperties = { height: px(40), minHeight: 24 }; // the theme's size, and never under 24 px to press
  return (
    <>
      <div className="flex items-center focus-within:shadow-[inset_0_0_0_2px_var(--lc)]" style={{ "--lc": accent, gap: px(10), height: px(48), minHeight: 24, padding: `0 ${px(12)}`, borderRadius: px(r), background: `${text}0f` } as CSSProperties}>
        <Search aria-hidden style={{ width: px(18), height: px(18), flex: "none", color: accent }} />
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={onKey} maxLength={100} autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded={rows.length > 0} aria-controls={`${uid}-list`} aria-activedescendant={rows[sel] ? id(rows[sel].id) : undefined} aria-autocomplete="list"
          aria-label={onSetting ? "Search commands and settings" : "Search commands"} placeholder={onSetting ? "Search commands and settings" : "Search commands"}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-current placeholder:opacity-55" style={{ fontSize: `max(12px, ${px(17)})`, fontFamily: "inherit", color: "inherit", outline: "none" }} /> {/* the ring is drawn on the row in the theme's accent, not the app's */}
        <span aria-hidden style={{ fontSize: px(11), opacity: 0.6, padding: `${px(2)} ${px(6)}`, borderRadius: px(5), boxShadow: `inset 0 0 0 1px ${text}33`, whiteSpace: "nowrap" }}>{HOTKEY[l.props.hotkey]}</span>
      </div>
      {/* a press on a result must not take focus off the box, where the arrows and Enter live */}
      <div id={`${uid}-list`} role="listbox" aria-label="Results" hidden={!rows.length} onMouseDown={(e) => e.preventDefault()} style={{ marginTop: px(8) }}>
        {rows.map((o, i) => (
          <div key={o.id} id={id(o.id)} role="option" aria-selected={i === sel} onMouseMove={() => setAt(i)} onClick={o.run}
            className="flex cursor-pointer items-center forced-colors:aria-selected:outline-2 forced-colors:aria-selected:outline-[Highlight]"
            style={{ ...tall, gap: px(12), padding: `0 ${px(10)}`, borderRadius: px(Math.max(4, r - 4)), background: i === sel ? `${accent}2e` : undefined, fontSize: `max(12px, ${px(14)})` }}>
            <span aria-hidden style={{ width: px(24), height: px(24), minWidth: 8, flex: "none", borderRadius: px(6), background: i === sel ? accent : `${text}2e` }} />
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.hint && <span style={{ opacity: 0.6, fontSize: `max(11px, ${px(12)})`, whiteSpace: "nowrap" }}>{o.hint}</span>}
          </div>
        ))}
      </div>
      {!rows.length && <div role="status" style={{ ...tall, display: "flex", alignItems: "center", padding: `0 ${px(10)}`, opacity: 0.7, fontSize: `max(12px, ${px(14)})` }}>Nothing found</div>}
    </>
  );
}
