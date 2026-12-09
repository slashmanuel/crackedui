import { create } from "zustand";
import { checkTheme, settleVersion, TEMPLATES, type Theme } from "./schema/theme";
import { checkImported } from "./import-words";
import { ensureDock, useDraft } from "./theme-state";
import { knownPicture } from "./pictures";
import { knownFile } from "./files";

/*
 * The theme library: themes you saved, each with its last 10 versions.
 * Kept in localStorage for now; this file is the only place that knows, so the desktop runtime can swap in a file store later.
 * Everything read back is checked again, like an imported file, and anything that fails is dropped.
 * A saved theme is linked to the draft by metadata.id: the draft "is" a saved theme when their ids match.
 */
export type Version = { savedAt: number; theme: Theme };
export type Saved = { id: string; baseId: string; savedAt: number; theme: Theme; versions: Version[] };
type Result = { ok: true; id: string; say: string } | { ok: false; say: string };

const KEY = "theme-library", MAX = 50, VERSIONS = 10;
const isTemplate = (id: string) => TEMPLATES.some((t) => t.metadata.id === id);
const valid = (t: unknown): t is Theme => checkTheme(t).ok;

// versions get a dock the same way the newest does, so Open loads a version exactly as it's listed
export function loadLibrary(): Saved[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((s): s is Saved => !!s && typeof s.id === "string" && s.id === s.theme?.metadata?.id && valid(s.theme) && !isTemplate(s.id) && Number.isFinite(s.savedAt))
      .map((s) => ({ ...s, theme: ensureDock(s.theme).theme, baseId: isTemplate(s.baseId) ? s.baseId : "midnight-city", versions: Array.isArray(s.versions) ? s.versions.filter((v) => Number.isFinite(v?.savedAt) && valid(v.theme)).slice(0, VERSIONS).map((v) => ({ ...v, theme: ensureDock(v.theme).theme })) : [] }))
      .filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i)
      .slice(0, MAX);
  } catch { return []; }
}

/** A theme id nobody uses yet, made from its name: "Study Night" → "study-night", then "study-night-2". */
export function freeId(name: string, taken: string[]) {
  // cut first, then trim dashes, so the id never ends in one; 34 characters leave room for "-99"
  const base = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 34).replace(/^-+|-+$/g, "") || "theme";
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!taken.includes(id) && !isTemplate(id)) return id;
  }
}
/** Theme names follow the file format: 1 to 40 characters, no control characters, no space at either end. */
export function cleanName(s: string, max = 40) {
  // drop control characters and half emoji (a lone surrogate can't be written to a file), then cut on whole characters
  const t = s.replace(/[\u0000-\u001f]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "").trim();
  let out = "";
  for (const ch of t) { if (out.length + ch.length > max) break; out += ch; }
  return out.trim();
}
// the patch number as text, so a huge one from someone's file still counts up instead of turning into 1e+21
const bump = (v: string) => { const [a, b, c] = v.split("."); return `${a}.${b}.${(BigInt(c) + 1n).toString()}`; };
/** Ids in use: the library's, and the draft's, so a new entry never takes over the theme being worked on. */
const takenIds = (items: Saved[]) => [...items.map((s) => s.id), useDraft.getState().draft.metadata.id];

export const useLibrary = create<{
  items: Saved[];
  /** Save the draft: a new entry if its id isn't in the library (give a name), otherwise a new version of that entry. */
  save: (draft: Theme, baseId: string, name?: string) => Result;
  rename: (id: string, name: string) => Result;
  duplicate: (id: string) => Result;
  remove: (id: string) => { item: Saved; at: number } | null;
  putBack: (r: { item: Saved; at: number }) => boolean;
  importBytes: (bytes: Uint8Array, fileName: string) => Result;
  /** Replace the whole library (Settings > Start over, and its Undo). False if storage refused it. */
  replaceAll: (items: Saved[]) => boolean;
}>((set, get) => {
  // write first, then show: if storage is full the library on screen never claims a save that didn't happen
  const commit = (items: Saved[]) => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { return false; }
    set({ items });
    return true;
  };
  const full = { ok: false as const, say: "This computer's storage for the app is full. Remove a theme or export one to a file, then try again." };
  const ids = () => takenIds(get().items);
  const broken = { ok: false as const, say: "Nothing was saved because the file would be unreadable. Try again, or copy the theme file from Developer tools." };

  return {
    items: loadLibrary(),
    save: (draft, baseId, name) => {
      const items = get().items, i = items.findIndex((s) => s.id === draft.metadata.id), now = Date.now();
      if (i >= 0) {
        const old = items[i];
        if (JSON.stringify(old.theme) === JSON.stringify(draft)) return { ok: true, id: old.id, say: "Already saved." };
        const theme = { ...structuredClone(draft), metadata: { ...draft.metadata, version: bump(old.theme.metadata.version) } };
        if (!valid(theme)) return broken;
        const next = { ...old, baseId, savedAt: now, theme, versions: [{ savedAt: old.savedAt, theme: old.theme }, ...old.versions].slice(0, VERSIONS) };
        return commit(items.map((s, j) => (j === i ? next : s))) ? { ok: true, id: old.id, say: `Saved ${theme.metadata.name}, version ${theme.metadata.version}.` } : full;
      }
      if (items.length >= MAX) return { ok: false, say: `The library holds ${MAX} themes. Delete or export one to make room.` };
      const n = cleanName(name ?? draft.metadata.name);
      if (!n) return { ok: false, say: "Give the theme a name." };
      const theme = structuredClone(draft);
      theme.metadata = { ...theme.metadata, id: freeId(n, ids()), name: n, version: "1.0.0" };
      if (!valid(theme)) return broken;
      return commit([{ id: theme.metadata.id, baseId, savedAt: now, theme, versions: [] }, ...items]) ? { ok: true, id: theme.metadata.id, say: `Saved ${n} to your library.` } : full;
    },
    rename: (id, name) => {
      const n = cleanName(name), items = get().items;
      if (!n) return { ok: false, say: "A name needs at least one letter or number." };
      const next = items.map((s) => (s.id === id ? { ...s, theme: { ...s.theme, metadata: { ...s.theme.metadata, name: n } } } : s));
      return commit(next) ? { ok: true, id, say: `Renamed to ${n}.` } : full;
    },
    duplicate: (id) => {
      const items = get().items, s = items.find((x) => x.id === id);
      if (!s) return { ok: false, say: "That theme is gone." };
      if (items.length >= MAX) return { ok: false, say: `The library holds ${MAX} themes. Delete or export one to make room.` };
      const n = `${cleanName(s.theme.metadata.name, 35)} copy`, theme = structuredClone(s.theme);
      theme.metadata = { ...theme.metadata, id: freeId(n, ids()), name: n, version: "1.0.0" };
      if (!valid(theme)) return broken;
      return commit([{ id: theme.metadata.id, baseId: s.baseId, savedAt: Date.now(), theme, versions: [] }, ...items]) ? { ok: true, id: theme.metadata.id, say: `Made ${n}.` } : full;
    },
    remove: (id) => {
      const items = get().items, at = items.findIndex((s) => s.id === id);
      if (at < 0 || !commit(items.filter((s) => s.id !== id))) return null;
      return { item: items[at], at };
    },
    replaceAll: (items) => commit(items),
    putBack: ({ item, at }) => { const items = get().items.filter((s) => s.id !== item.id); return commit([...items.slice(0, at), item, ...items.slice(at)]); },
    importBytes: (bytes, fileName) => {
      const r = checkImported(bytes);
      if (!r.ok) return { ok: false, say: `${fileName} wasn't added. ${r.say}` };
      const items = get().items;
      if (items.length >= MAX) return { ok: false, say: `The library holds ${MAX} themes. Delete or export one to make room.` };
      const docked = ensureDock(structuredClone(r.theme)), theme = docked.theme, notes: string[] = r.notes.map((n) => n[0].toLowerCase() + n.slice(1, -1)); // the notes below are joined into one sentence
      if (docked.added) notes.push("it had no dock, so the standard one was added, because every theme in this version has one");
      // pinned apps start programs, so a file from someone else never brings them in unasked (decided 7 Dec 2026)
      let pins = 0;
      for (const c of theme.components) if (c.type === "dock" || c.type === "start") { pins += c.props.pinned.length; c.props.pinned = []; }
      if (pins) notes.push(`${pins} pinned app${pins === 1 ? " was" : "s were"} left out, because a theme file shouldn't start programs on your computer`);
      const missing = theme.assets.filter((a) => a.kind === "image" && !knownPicture(a.sha256)).map((a) => a.file);
      if (missing.length) notes.push(`it uses ${missing.join(", ")}, which this app doesn't have yet, so the background colour shows instead`);
      const files = theme.assets.filter((a) => a.kind !== "image" && !knownFile(a.sha256)).map((a) => a.file);
      if (files.length) notes.push(`its files ${files.join(", ")} aren't on this computer, so the system's own cursor, no sound or a plain tile is used for those until you add them`);
      // a shortcut opens something on this computer or online, so one from someone else stays off until you say yes to it (docs/format-v3-proposal.md)
      const off = (theme.shortcuts ?? []).filter((s) => s.target.kind !== "page" && s.enabled);
      for (const s of off) s.enabled = false;
      if (off.length) notes.push(`${off.length} desktop shortcut${off.length === 1 ? " arrives" : "s arrive"} switched off. Check where each one goes in Desktop shortcuts before turning it on`);
      if (isTemplate(theme.metadata.id) || takenIds(items).includes(theme.metadata.id)) theme.metadata.id = freeId(theme.metadata.name, takenIds(items));
      if (!valid(theme)) return { ok: false, say: `${fileName} couldn't be added without breaking it.` };
      const baseId = TEMPLATES.find((t) => t.assets.some((a) => a.sha256 === theme.assets.find((x) => x.id === theme.displays[0].wallpaper.asset)?.sha256))?.metadata.id ?? "midnight-city";
      if (!commit([{ id: theme.metadata.id, baseId, savedAt: Date.now(), theme, versions: [] }, ...items])) return full;
      return { ok: true, id: theme.metadata.id, say: `Imported ${theme.metadata.name}.${notes.length ? ` Note: ${notes.join("; ")}.` : ""}` };
    },
  };
});

/** The theme as a file to share: the same JSON the importer reads. */
export function exportFile(t: Theme) {
  t = settleVersion(structuredClone(t)); // a file says version 2 only when it needs to, so older builds can open the rest
  const url = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2) + "\n"], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${t.metadata.id}.crackedui.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
