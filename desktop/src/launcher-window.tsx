import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Globe, Search } from "lucide-react";
import { FONT, place } from "./frame";
import { HOTKEY, partOf } from "./shell-draw";
import { inWindow, savedParts, stage } from "./part-windows";
import { resolve, type Theme, type UiFont } from "./schema/theme";

/*
 * The launcher on the real screen (docs/plans/native-apply.md, order of work, step 4). The theme's hotkey shows this window
 * (src-tauri/src/launcher.rs); it lists the apps in your Start menu, finds them as you type and opens the one you pick.
 * It looks like the preview's launcher (shell-draw.tsx), with real names where the preview draws bars.
 */

/** The apps whose name matches what was typed: names that start with it first, then names with a word that does, then the rest. */
export function matches(names: string[], q: string, n: number): number[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const rank = (name: string) => { const l = name.toLowerCase(); return l.startsWith(s) ? 0 : l.split(/[\s\-_.]+/).some((w) => w.startsWith(s)) ? 1 : l.includes(s) ? 2 : 3; };
  return names.map((name, i) => ({ i, r: rank(name) })).filter((x) => x.r < 3).sort((a, b) => a.r - b.r).slice(0, n).map((x) => x.i);
}

export function LauncherWindow() {
  const [t] = useState(savedParts), l = t && partOf(t, "launcher");
  const [names, setNames] = useState<string[] | null>(null), [q, setQ] = useState(""), [at, setAt] = useState(0), [say, setSay] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const read = () => invoke<string[]>("find_apps").then((n) => { setNames(n); setSay(""); }, (e) => { setNames((was) => was ?? []); setSay(`The Start menu couldn't be read: ${String(e)}`); });
    read();
    // the hotkey calls this as it shows the window (src-tauri/src/launcher.rs, toggle): the page stays loaded, so it opens at once
    // with an empty search; the list is read again behind it, keeping the last one meanwhile (clicking elsewhere hides it in Rust)
    (window as { launcherReset?: () => void }).launcherReset = () => { setQ(""); setAt(0); setSay(""); box.current?.focus(); read(); };
    return () => { delete (window as { launcherReset?: () => void }).launcherReset; };
  }, []);
  const found = useMemo(() => (names && l ? matches(names, q, l.props.results) : []), [names, q, l]);
  if (!t || !l) return null;
  const rows = found.length + (l.props.webSearch && q.trim() ? 1 : 0), sel = Math.min(at, Math.max(0, rows - 1));
  const go = (k: number) => (k < found.length ? invoke("open_app", { i: found[k] }) : invoke("search_web", { q })).then(() => setSay(""), (e) => setSay(String(e)));
  const bg = resolve(t, l.style.background), accent = resolve(t, l.style.accent), r = Number(resolve(t, l.style.radius)), text = t.designTokens.color.text ?? "#ffffff";
  const row = (k: number) => ({ display: "flex", alignItems: "center", gap: 12, height: 40, padding: "0 10px", borderRadius: Math.max(4, r - 4), background: k === sel ? `${accent}2e` : undefined, cursor: "pointer" });
  return (
    // the window is the panel's full height; the panel fits what it shows, and a click on the empty rest puts it away
    <div data-stage style={stage(t as Theme)} onPointerDown={(e) => { if (e.target === e.currentTarget) invoke("hide_launcher").catch(() => {}); }}>
      <div data-part="launcher" role="dialog" aria-label="Find an app" style={{
        ...place({ ...inWindow(l.frame), width: l.props.width, height: "auto" }), boxSizing: "border-box", textAlign: "left", fontFamily: FONT[resolve(t, l.style.font) as UiFont], color: text,
        background: `${bg}f2`, borderRadius: r + 6, padding: 10, boxShadow: `inset 0 0 0 1px ${text}24, 0 12px 24px rgba(0,0,0,.35)`,
      }}>
        <label style={{ display: "flex", alignItems: "center", gap: 10, height: 48, padding: "0 12px", borderRadius: r, background: `${text}0f` }}>
          <Search aria-hidden style={{ width: 18, height: 18, flex: "none", color: accent }} />
          <input ref={box} autoFocus value={q} aria-autocomplete="list" placeholder="Search apps" aria-label="Search apps" role="combobox" aria-expanded={rows > 0} aria-controls="found"
            aria-activedescendant={rows ? `found-${sel}` : undefined}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (rows) setAt((sel + (e.key === "ArrowDown" ? 1 : rows - 1)) % rows); }
              else if (e.key === "Enter" && rows) { e.preventDefault(); go(sel); }
              else if (e.key === "Escape") { e.preventDefault(); invoke("hide_launcher").catch(() => {}); }
            }}
            style={{ flex: 1, minWidth: 0, background: "none", border: 0, outline: "none", color: text, font: "inherit", fontSize: 17 }} />
          <span style={{ fontSize: 11, opacity: 0.6, padding: "2px 6px", borderRadius: 5, boxShadow: `inset 0 0 0 1px ${text}33`, whiteSpace: "nowrap" }}>{HOTKEY[l.props.hotkey]}</span>
        </label>
        <div id="found" role="listbox" aria-label="Apps found" style={{ marginTop: 8 }}>
          {found.map((i, k) => (
            <div key={i} id={`found-${k}`} role="option" aria-selected={k === sel} onPointerEnter={() => setAt(k)} onClick={() => go(k)} style={row(k)}>
              <span aria-hidden style={{ width: 24, height: 24, flex: "none", borderRadius: 6, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 600, background: k === sel ? accent : `${text}2e`, color: k === sel ? bg : text }}>{[...names![i]][0]?.toUpperCase()}</span>
              <span style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{names![i]}</span>
            </div>
          ))}
          {l.props.webSearch && q.trim() && (
            <div id={`found-${found.length}`} role="option" aria-selected={sel === found.length} onPointerEnter={() => setAt(found.length)} onClick={() => go(found.length)}
              style={{ ...row(found.length), marginTop: 4, borderTop: `1px solid ${text}1a` }}>
              <Globe aria-hidden style={{ width: 20, height: 20, flex: "none", color: accent }} />
              <span style={{ fontSize: 14, opacity: 0.85, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Search the web for "{q.trim()}"</span>
            </div>
          )}
        </div>
        <p role="status" style={{ margin: "0 10px", fontSize: 13, opacity: 0.75, lineHeight: "28px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={say || undefined}>
          {say || (names === null ? "Reading your Start menu…" : q.trim() && !found.length ? `No app called "${q.trim()}"` : "")}
        </p>
      </div>
    </div>
  );
}
