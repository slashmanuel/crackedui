import { create } from "zustand";
import type { Asset, Theme } from "./schema/theme";
import { headerSize } from "./pictures";

/*
 * Your cursor (.cur, .ani), sound (.wav) and shortcut icon (.png, .webp, .ico) files, kept the way pictures are: once each on this computer, keyed by the
 * sha256 a theme file uses to name them. A separate IndexedDB database from pictures, so adding these never has to
 * upgrade the pictures one. Files are checked by their first bytes, not their names.
 */
export type FileKind = "cursor" | "sound" | "icon";
export type Kept = { sha256: string; kind: FileKind; file: string; name: string; bytes: number; type: string; animated: boolean; addedAt: number };
export type Stored = Kept & { blob: Blob };

/** The largest file of each kind a theme may name (schema/theme.ts). */
export const MAX: Record<FileKind, number> = { cursor: 1_000_000, sound: 2_000_000, icon: 512_000 };
const ICON_SIDE = 256;
const PREFIX: Record<FileKind, string> = { cursor: "cur", sound: "snd", icon: "ico" };
const PLURAL: Record<FileKind, string> = { cursor: "Cursors", sound: "Sounds", icon: "Icons" };
export const MAX_FILES = 100;
const WORD: Record<FileKind, string> = { cursor: "a .cur or .ani cursor", sound: "a WAV sound", icon: "a PNG, WebP or ICO icon" };

/* ---------- storage ---------- */
const mem = new Map<string, Stored>();
let opened: Promise<IDBDatabase | null> | null = null;
function db() {
  opened ??= new Promise((ok) => {
    try {
      if (typeof indexedDB === "undefined") return ok(null);
      const r = indexedDB.open("crackedui-files", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "sha256" });
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  return opened;
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  if (!d) throw new Error("no IndexedDB");
  return new Promise((ok, no) => {
    const tx = d.transaction("files", mode), r = fn(tx.objectStore("files"));
    tx.oncomplete = () => ok(r.result); // done only when it commits, so a full disk can't say Added
    tx.onabort = tx.onerror = () => no(tx.error ?? r.error);
  });
}
const store = {
  all: async (): Promise<Stored[]> => ((await db()) ? run("readonly", (s) => s.getAll() as IDBRequest<Stored[]>) : [...mem.values()]),
  put: async (p: Stored) => { if (await db()) await run("readwrite", (s) => s.put(p)); else mem.set(p.sha256, p); },
  del: async (sha: string) => { if (await db()) await run("readwrite", (s) => s.delete(sha)); else mem.delete(sha); },
};

/* ---------- checking a file ---------- */
/** What a file is, from its first bytes: a static cursor (ICO layout, type 2), an animated cursor (RIFF ACON), a WAV sound (RIFF WAVE),
 *  or an icon (ICO layout type 1, PNG or WebP). */
export function sniff(b: Uint8Array): { kind: FileKind; ext: string; type: string; animated: boolean } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0 && b[1] === 0 && b[2] === 2 && b[3] === 0 && (b[4] | (b[5] << 8)) > 0) return { kind: "cursor", ext: "cur", type: "image/x-icon", animated: false };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "ACON") return { kind: "cursor", ext: "ani", type: "application/x-navi-animation", animated: true };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return { kind: "sound", ext: "wav", type: "audio/wav", animated: false };
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 && (b[4] | (b[5] << 8)) > 0) return { kind: "icon", ext: "ico", type: "image/x-icon", animated: false };
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return { kind: "icon", ext: "png", type: "image/png", animated: false };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { kind: "icon", ext: "webp", type: "image/webp", animated: false };
  return null;
}
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
const showName = (f: string) => [...f.replace(/\.[^.]*$/, "").replace(/[\u0000-\u001f]/g, "").trim()].slice(0, 40).join("") || "File";
export const size = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

// shortcut: sounds are checked by header, not decoded; a damaged WAV is caught when Play fails. Decode on add if that proves confusing.
async function check(f: File, want: FileKind, taken: Set<string>): Promise<{ ok: true; file: Stored } | { ok: false; say: string }> {
  if (!f.size) return { ok: false, say: `${f.name} is empty.` };
  if (f.size > MAX[want]) return { ok: false, say: `${f.name} is too big (${size(f.size)}). ${PLURAL[want]} can be up to ${size(MAX[want])}.` };
  const bytes = new Uint8Array(await f.arrayBuffer()), s = sniff(bytes);
  if (!s || s.kind !== want) return { ok: false, say: `${f.name} isn't ${WORD[want]}.` };
  const sha256 = hex(await crypto.subtle.digest("SHA-256", bytes));
  if (taken.has(sha256)) return { ok: false, say: `${f.name} is already here.` };
  if (s.kind === "icon" && s.ext !== "ico") { // an .ico says its size in a byte, so it can't be over 256; PNG and WebP are read
    const d = headerSize(bytes, s.type as "image/png" | "image/webp");
    if (!d || !d.width || !d.height) return { ok: false, say: `${f.name} looks like an icon but its size can't be read. It may be damaged.` };
    if (d.width > ICON_SIDE || d.height > ICON_SIDE) return { ok: false, say: `${f.name} is ${d.width} × ${d.height} pixels. Icons can be up to ${ICON_SIDE} × ${ICON_SIDE}.` };
  }
  if (s.kind === "icon" && typeof createImageBitmap === "function") { // the app's window always has it; tests don't
    try { (await createImageBitmap(new Blob([bytes], { type: s.type }))).close(); }
    catch { return { ok: false, say: `${f.name} looks like an icon but couldn't be opened. It may be damaged.` }; }
  }
  // the stored file name goes into theme files people share, so it's made from the hash, never from what you called it
  return { ok: true, file: { sha256, kind: s.kind, file: `${PREFIX[want]}-${sha256.slice(0, 12)}.${s.ext}`, name: showName(f.name), bytes: bytes.length, type: s.type, animated: s.animated, addedAt: Date.now(), blob: new Blob([bytes], { type: s.type }) } };
}

/* ---------- the store the pages read ---------- */
export const useFiles = create<{
  items: Kept[]; // newest first
  urls: Record<string, string>;
  ready: boolean;
  persistent: boolean;
  add: (files: File[], kind: FileKind) => Promise<string[]>;
  remove: (sha: string) => Promise<Stored | null>;
  putBack: (f: Stored) => Promise<boolean>;
}>((set, get) => {
  const show = (all: Stored[]) => {
    const urls = { ...get().urls };
    for (const p of all) urls[p.sha256] ??= URL.createObjectURL(p.blob);
    set({ urls, items: [...get().items.filter((x) => !all.some((p) => p.sha256 === x.sha256)), ...all.map(({ blob: _, ...p }) => p)].sort((a, b) => b.addedAt - a.addedAt) });
  };
  const blobs = new Map<string, Blob>();
  const loaded = Promise.all([db(), store.all().catch(() => [] as Stored[])]).then(([d, all]) => {
    for (const p of all) blobs.set(p.sha256, p.blob);
    show(all); set({ ready: true, persistent: !!d });
  });
  return {
    items: [], urls: {}, ready: false, persistent: true,
    add: async (files, kind) => {
      await loaded;
      const lines: string[] = [];
      for (const f of files) {
        if (get().items.length >= MAX_FILES) { lines.push(`${f.name} wasn't added: the app keeps up to ${MAX_FILES} cursor, sound and icon files.`); continue; }
        const r = await check(f, kind, new Set(get().items.map((x) => x.sha256)));
        if (!r.ok) { lines.push(r.say); continue; }
        try { await store.put(r.file); } catch { lines.push(`${f.name} couldn't be stored. This computer's storage for the app may be full.`); continue; }
        blobs.set(r.file.sha256, r.file.blob); show([r.file]);
        lines.push(`Added ${r.file.name}.`);
      }
      return lines;
    },
    remove: async (sha) => {
      await loaded;
      const p = get().items.find((x) => x.sha256 === sha), blob = blobs.get(sha);
      if (!p || !blob) return null;
      try { await store.del(sha); } catch { return null; }
      blobs.delete(sha);
      const url = get().urls[sha], { [sha]: _, ...urls } = get().urls;
      set({ items: get().items.filter((x) => x.sha256 !== sha), urls });
      if (url) URL.revokeObjectURL(url);
      return { ...p, blob };
    },
    putBack: async (p) => {
      await loaded;
      try { await store.put(p); } catch { return false; }
      blobs.set(p.sha256, p.blob); show([p]);
      return true;
    },
  };
});

/** Where a theme's cursor, sound or icon file comes from, in words. */
export function fileSource(sha: string, kind: FileKind): { here: boolean; label: string } {
  const f = useFiles.getState().items.find((x) => x.sha256 === sha);
  return f ? { here: true, label: `Your ${kind} (${f.name})` } : { here: false, label: `Not on this computer; ${kind === "cursor" ? "Windows' own cursor" : kind === "sound" ? "no sound" : "a plain tile"} is used instead` };
}
export const knownFile = (sha: string) => useFiles.getState().items.some((f) => f.sha256 === sha);

/* ---------- putting files in a theme ---------- */
export const assetFor = (k: Kept): Asset => ({ id: k.file.replace(/\.\w+$/, ""), kind: k.kind, file: k.file, sha256: k.sha256, bytes: k.bytes });

/** Give a cursor role or sound event a file, or none. The theme keeps only the cursor, sound and icon files it uses. */
export function assign(d: Theme, group: "cursor" | "sounds", slot: string, k: Kept | null) {
  const g: Record<string, string | undefined> = { ...d[group] };
  if (k) {
    let a = d.assets.find((x) => x.sha256 === k.sha256 && x.kind === k.kind); // already in the theme, under whatever id it came with
    if (!a) { a = assetFor(k); while (d.assets.some((x) => x.id === a!.id)) a.id = `${a.id}-x`; d.assets.push(a); }
    g[slot] = a.id;
  }
  else delete g[slot];
  if (Object.values(g).some(Boolean)) (d as Record<string, unknown>)[group] = g;
  else delete d[group];
  const used = new Set([...Object.values(d.cursor ?? {}), ...Object.values(d.sounds ?? {}), ...(d.shortcuts ?? []).map((s) => s.icon)]);
  d.assets = d.assets.filter((a) => a.kind === "image" || used.has(a.id));
}
