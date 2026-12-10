import { create } from "zustand";
import { TEMPLATES, type Theme } from "./schema/theme";

/*
 * Your own pictures. Each one is stored once on this computer, keyed by its sha256, the same hash a theme file uses
 * to name its pictures, so a theme points at a picture without carrying it.
 * Stored in IndexedDB (a Map when there is none, as in tests); this file is the only place that knows, so the desktop
 * runtime can swap in a folder later. Files are checked by their first bytes, not their names, and decoded once
 * before they are kept.
 */
export type Picture = { sha256: string; file: string; name: string; bytes: number; type: string; width: number; height: number; addedAt: number };
type Stored = Picture & { blob: Blob };
type Asset = Theme["assets"][number];

export const MAX_BYTES = 25_000_000;
const MAX_PICTURES = 100;
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
type Kind = keyof typeof EXT;

/** The pictures that ship with the app: one per template. */
export const BUILT_IN = TEMPLATES.map((t) => ({ name: t.metadata.name, asset: t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)! }));
const builtIn = new Map(BUILT_IN.map((p) => [p.asset.sha256, p]));

/* ---------- storage ---------- */
const mem = new Map<string, Stored>();
let opened: Promise<IDBDatabase | null> | null = null;
function db() {
  opened ??= new Promise((ok) => {
    try {
      if (typeof indexedDB === "undefined") return ok(null);
      const r = indexedDB.open("crackedui", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pictures", { keyPath: "sha256" });
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null); // blocked or broken: pictures last until the app closes, and the page says so
    } catch { ok(null); }
  });
  return opened;
}
// done only when the transaction commits: a full disk fails at commit, after the request itself succeeded
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  if (!d) throw new Error("no IndexedDB");
  return new Promise((ok, no) => {
    const tx = d.transaction("pictures", mode), r = fn(tx.objectStore("pictures"));
    tx.oncomplete = () => ok(r.result);
    tx.onabort = tx.onerror = () => no(tx.error ?? r.error);
  });
}
const store = {
  all: async (): Promise<Stored[]> => ((await db()) ? run("readonly", (s) => s.getAll() as IDBRequest<Stored[]>) : [...mem.values()]),
  put: async (p: Stored) => { if (await db()) await run("readwrite", (s) => s.put(p)); else mem.set(p.sha256, p); },
  del: async (sha: string) => { if (await db()) await run("readwrite", (s) => s.delete(sha)); else mem.delete(sha); },
};

/* ---------- checking a file ---------- */
export function sniff(b: Uint8Array): Kind | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
/** Width and height read from the file's header, before anything is decoded, so a huge picture is refused without filling memory. */
export function headerSize(b: Uint8Array, kind: Kind): { width: number; height: number } | null {
  const at = (i: number) => b[i] ?? 0, be = (i: number) => (at(i) << 8) | at(i + 1);
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (kind === "image/png") return ascii(12, 16) === "IHDR" ? { width: ((be(16) << 16) | be(18)) >>> 0, height: ((be(20) << 16) | be(22)) >>> 0 } : null;
  if (kind === "image/webp") {
    const chunk = ascii(12, 16);
    if (chunk === "VP8 ") return { width: (at(26) | (at(27) << 8)) & 0x3fff, height: (at(28) | (at(29) << 8)) & 0x3fff };
    if (chunk === "VP8L") return { width: 1 + (((at(22) & 0x3f) << 8) | at(21)), height: 1 + (((at(24) & 0xf) << 10) | (at(23) << 2) | ((at(22) & 0xc0) >> 6)) };
    if (chunk === "VP8X") return { width: 1 + (at(24) | (at(25) << 8) | (at(26) << 16)), height: 1 + (at(27) | (at(28) << 8) | (at(29) << 16)) };
    return null;
  }
  for (let i = 2; i + 9 < b.length;) { // JPEG: walk the markers to the first frame header
    if (at(i) !== 0xff) return null;
    const m = at(i + 1);
    if (m === 0xff) { i++; continue; } // fill byte
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { width: be(i + 7), height: be(i + 5) };
    i += 2 + be(i + 2);
  }
  return null;
}
export const MAX_SIDE = 16384, MAX_PIXELS = 100_000_000; // also checked when a shared theme is looked over (import-review.ts)
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
const mb = (n: number) => `${(n / 1_000_000).toFixed(1)} MB`;
const showName = (f: string) => [...f.replace(/\.[^.]*$/, "").replace(/[\u0000-\u001f]/g, "").trim()].slice(0, 40).join("") || "Picture";

type Checked = { ok: true; pic: Stored } | { ok: false; say: string; sha?: string };
async function check(f: File, taken: Set<string>): Promise<Checked> {
  if (f.size > MAX_BYTES) return { ok: false, say: `${f.name} is ${mb(f.size)}. Pictures can be up to ${mb(MAX_BYTES)}.` };
  if (!f.size) return { ok: false, say: `${f.name} is empty.` };
  const bytes = new Uint8Array(await f.arrayBuffer()), type = sniff(bytes);
  if (!type) return { ok: false, say: `${f.name} isn't a JPEG, PNG or WebP picture.` };
  const sha256 = hex(await crypto.subtle.digest("SHA-256", bytes));
  if (taken.has(sha256) || builtIn.has(sha256)) return { ok: false, say: `${f.name} is already in your pictures.`, sha: sha256 };
  const dims = headerSize(bytes, type);
  if (!dims || !dims.width || !dims.height) return { ok: false, say: `${f.name} looks like a picture but its size can't be read. It may be damaged.` };
  if (dims.width > MAX_SIDE || dims.height > MAX_SIDE || dims.width * dims.height > MAX_PIXELS) return { ok: false, say: `${f.name} is ${dims.width} × ${dims.height} pixels. Pictures can be up to ${MAX_SIDE} pixels on a side.` };
  const blob = new Blob([bytes], { type });
  if (typeof createImageBitmap === "function") { // the app's window always has it; tests don't
    try { (await createImageBitmap(blob)).close(); }
    catch { return { ok: false, say: `${f.name} looks like a picture but couldn't be opened. It may be damaged.` }; }
  }
  // the file name goes into theme files people share, so it's made from the hash, never from what you called the file
  return { ok: true, pic: { sha256, file: `pic-${sha256.slice(0, 12)}.${EXT[type]}`, name: showName(f.name), bytes: bytes.length, type, ...dims, addedAt: Date.now(), blob } };
}

/* ---------- the store the pages read ---------- */
export const usePictures = create<{
  items: Picture[]; // newest first
  urls: Record<string, string>;
  ready: boolean;
  /** False when this computer won't let the app store pictures: they last until the app closes. */
  persistent: boolean;
  /** Check and keep each file. One line per file for the page to show; the shas added, and the ones already here. */
  add: (files: File[]) => Promise<{ lines: string[]; added: string[]; already: string[] }>;
  remove: (sha: string) => Promise<Stored | null>;
  putBack: (p: Stored) => Promise<boolean>;
}>((set, get) => {
  const show = (all: Stored[]) => {
    const urls = { ...get().urls };
    for (const p of all) urls[p.sha256] ??= URL.createObjectURL(p.blob);
    const items = [...get().items.filter((x) => !all.some((p) => p.sha256 === x.sha256)), ...all.map(({ blob: _, ...p }) => p)].sort((a, b) => b.addedAt - a.addedAt);
    set({ items, urls });
  };
  const blobs = new Map<string, Blob>(); // the stored files, so a delete can hand Undo everything it needs
  // everything waits for the first load, so an early drop can't add a duplicate or a delete be undone by it
  const loaded = Promise.all([db(), store.all().catch(() => [] as Stored[])]).then(([d, all]) => {
    for (const p of all) blobs.set(p.sha256, p.blob);
    show(all); set({ ready: true, persistent: !!d });
  });

  return {
    items: [], urls: {}, ready: false, persistent: true,
    add: async (files) => {
      await loaded;
      const lines: string[] = [], added: string[] = [], already: string[] = [];
      for (const f of files) {
        const taken = new Set(get().items.map((p) => p.sha256)); // pictures added a moment ago are already in items
        if (get().items.length >= MAX_PICTURES) { lines.push(`${f.name} wasn't added: the library holds ${MAX_PICTURES} pictures.`); continue; }
        const r = await check(f, taken);
        if (!r.ok) { lines.push(r.say); if (r.sha) already.push(r.sha); continue; }
        try { await store.put(r.pic); } catch { lines.push(`${f.name} couldn't be stored. This computer's storage for the app may be full.`); continue; }
        blobs.set(r.pic.sha256, r.pic.blob); show([r.pic]); added.push(r.pic.sha256);
        lines.push(`Added ${r.pic.name}.`);
      }
      return { lines, added, already };
    },
    remove: async (sha) => {
      await loaded;
      const p = get().items.find((x) => x.sha256 === sha), blob = blobs.get(sha);
      if (!p || !blob) return null;
      try { await store.del(sha); } catch { return null; }
      blobs.delete(sha); // Undo gets the file in what this returns; nothing else keeps it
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

/** The theme asset for a picture, ready to put in a theme. */
export const assetOf = (p: Picture): Asset => ({ id: `pic-${p.sha256.slice(0, 12)}`, kind: "image", file: p.file, sha256: p.sha256, bytes: p.bytes });
const lockOf = (d: Theme) => d.assets.find((x) => x.kind === "image" && x.id === d.system?.lockScreen);
/** Make a picture the wallpaper. The theme keeps only the pictures it uses (this one and the lock screen's), and its cursor and sound files. */
export function setWallpaperTo(d: Theme, a: Asset) {
  const lock = lockOf(d), w = lock?.sha256 === a.sha256 ? lock : { ...a, id: lock?.id === a.id ? `pic-${a.sha256.slice(0, 12)}` : a.id }; // every shipped picture is called "wall"
  d.assets = [...d.assets.filter((x) => x.kind !== "image" || x === lock), ...(w === lock ? [] : [w])];
  d.displays[0].wallpaper.asset = w.id;
}
/** Make a picture the lock screen (format 7), or take the lock screen out with null. The same picture as the wallpaper is listed once. */
export function setLockTo(d: Theme, a: Asset | null) {
  const wall = d.assets.find((x) => x.id === d.displays[0].wallpaper.asset), lock = lockOf(d);
  if (lock && lock !== wall) d.assets = d.assets.filter((x) => x !== lock);
  const sys = { ...d.system };
  if (!a) delete sys.lockScreen;
  else if (wall?.sha256 === a.sha256) sys.lockScreen = wall.id;
  else { const id = `lock-${a.sha256.slice(0, 12)}`; d.assets.push({ ...a, id }); sys.lockScreen = id; }
  if (Object.values(sys).some((v) => v !== undefined)) d.system = sys; else delete d.system;
}

/** A wallpaper that ships with the app, at full size (1280 px) or as its 480 px copy for anything drawn small.
 *  The copies are made from the originals with: ffmpeg -i x.jpg -vf scale=480:-2:flags=lanczos -c:v libwebp -quality 78 small/x.webp */
export const shippedWall = (file: string, small = false) => small ? `${import.meta.env.BASE_URL}wallpapers/small/${file.replace(/\.jpe?g$/i, ".webp")}` : `${import.meta.env.BASE_URL}wallpapers/${file}`; // BASE_URL: "/" in the app, "/app/" on the website
/** For an <img> whose width changes with the window: the browser picks the copy that's big enough. */
export const shippedSrcSet = (file: string) => `${shippedWall(file, true)} 480w, ${shippedWall(file)} 1280w`;

/** Where to draw a theme picture from: the app's own folder, your pictures, or nowhere (the background colour shows).
 *  `small` takes a shipped wallpaper's 480 px copy. Your own pictures have no copy, so they come at full size. */
export function pictureUrl(a: Asset | undefined, urls = usePictures.getState().urls, small = false): string | null {
  if (!a) return null;
  if (builtIn.has(a.sha256)) return shippedWall(builtIn.get(a.sha256)!.asset.file, small);
  return urls[a.sha256] ?? null;
}
/** The current wallpaper's address for a theme, kept up to date as pictures load. */
export const useWallUrl = (t: Theme, small = false) => {
  const a = t.assets.find((x) => x.id === t.displays[0].wallpaper.asset);
  return usePictures((s) => pictureUrl(a, s.urls, small));
};
/** Where a theme picture comes from, in words. */
export function pictureSource(sha: string): { here: boolean; label: string } {
  const b = builtIn.get(sha);
  if (b) return { here: true, label: `Ships with the app (${b.name})` };
  const p = usePictures.getState().items.find((x) => x.sha256 === sha);
  return p ? { here: true, label: `Your picture (${p.name})` } : { here: false, label: "Not on this computer; the background colour shows instead" };
}
export const knownPicture = (sha: string) => builtIn.has(sha) || usePictures.getState().items.some((p) => p.sha256 === sha);
