import { settleVersion, type Asset, type Theme } from "./schema/theme";
import { checkImported } from "./import-words";
import { MAX_THEME_BYTES } from "./schema/raw";
import { BUILT_IN, MAX_BYTES, usePictures } from "./pictures";
import { MAX, useFiles } from "./files";
import { exportFile, useLibrary } from "./library";

/*
 * A theme with its own files, as one file to share: a `.crackedui` zip holding theme.json and one entry per picture,
 * cursor or sound the theme uses that doesn't ship with the app, each named exactly as the theme names it.
 * Flat, no folders. Everything inside is checked before anything is kept: names, sizes, and each file's fingerprint
 * against the one theme.json gives it, so a file swapped after the theme was made is refused, not trusted.
 * The files then go through the same checks as files you add yourself (what kind of file it really is, its size, that it opens).
 */
export const MAX_BUNDLE = 64_000_000;
const MAX_ENTRIES = 65;
const NAME = /^[a-z0-9-]+\.[a-z0-9]+$/; // no slashes or backslashes, so no folders and no way out of one
const capFor = (a: Asset) => (a.kind === "image" ? MAX_BYTES : MAX[a.kind]);
const builtIn = new Set(BUILT_IN.map((p) => p.asset.sha256));
/** The files a theme uses that don't ship with the app: what a bundle has to carry. */
export const ownAssets = (t: Theme) => t.assets.filter((a) => !builtIn.has(a.sha256));
type Bytes = Uint8Array<ArrayBuffer>;
export const isZip = (b: Bytes) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/* ---------- zip, the small part of it a bundle needs ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(b: Bytes) { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1 Jan 1980: no clock in the file, so the same theme always makes the same bytes

/** Write a zip with every entry stored as it is (pictures are already compressed). */
export function writeZip(entries: { name: string; data: Bytes }[]): Bytes {
  const enc = new TextEncoder(), parts: Bytes[] = [], central: Bytes[] = [];
  let at = 0;
  for (const e of entries) {
    const name = enc.encode(e.name), crc = crc32(e.data);
    const local = new Uint8Array(30 + name.length), l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(12, DOS_DATE, true); l.setUint32(14, crc, true);
    l.setUint32(18, e.data.length, true); l.setUint32(22, e.data.length, true); l.setUint16(26, name.length, true); local.set(name, 30);
    const cd = new Uint8Array(46 + name.length), c = new DataView(cd.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, DOS_DATE, true); c.setUint32(16, crc, true);
    c.setUint32(20, e.data.length, true); c.setUint32(24, e.data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, at, true); cd.set(name, 46);
    parts.push(local, e.data); central.push(cd); at += local.length + e.data.length;
  }
  const cdSize = central.reduce((n, x) => n + x.length, 0), end = new Uint8Array(22), d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true); d.setUint16(8, entries.length, true); d.setUint16(10, entries.length, true); d.setUint32(12, cdSize, true); d.setUint32(16, at, true);
  const out = new Uint8Array(at + cdSize + 22);
  let o = 0; for (const p of [...parts, ...central, end]) { out.set(p, o); o += p.length; }
  return out;
}

type Entry = { name: string; method: number; crc: number; size: number; data: Bytes };
/** The entries of a zip, from its central directory, or why it can't be opened. */
function entries(b: Bytes): Entry[] | string {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 0xffff); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) return "damaged";
  const count = v.getUint16(end + 10, true), cdSize = v.getUint32(end + 12, true), cdAt = v.getUint32(end + 16, true);
  if (count > MAX_ENTRIES) return `has ${count} files inside. A theme carries at most ${MAX_ENTRIES - 1}`;
  if (cdAt + cdSize > end) return "damaged";
  const out: Entry[] = [], dec = new TextDecoder("utf-8", { fatal: true });
  for (let i = 0, p = cdAt; i < count; i++) {
    if (p + 46 > end || v.getUint32(p, true) !== 0x02014b50) return "damaged";
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true);
    const csize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    let name: string;
    try { name = dec.decode(b.subarray(p + 46, p + 46 + nl)); } catch { return "damaged"; }
    if (flags & 1) return `has a locked (encrypted) file inside, ${name}`;
    if (!NAME.test(name)) return `has a file named "${[...name].slice(0, 60).join("")}" inside. A theme's files have plain names and no folders`;
    if (method !== 0 && method !== 8) return `packs ${name} in a way this app can't read`;
    if (out.some((e) => e.name === name)) return `has ${name} inside twice`;
    if (local + 30 > b.length || v.getUint32(local, true) !== 0x04034b50) return "damaged";
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    if (start + csize > cdAt) return "damaged";
    out.push({ name, method, crc, size, data: b.subarray(start, start + csize) });
    p += 46 + nl + xl + cl;
  }
  return out;
}

/** An entry's bytes, unpacked with a hard cap so a file that claims to be small can't grow without end. */
async function unpack(e: Entry): Promise<Bytes | null> {
  if (e.method === 0) return e.data.length === e.size && crc32(e.data) === e.crc ? e.data : null;
  const stream = new ReadableStream<BufferSource>({ start(c) { c.enqueue(e.data); c.close(); } }).pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader(), parts: Bytes[] = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > e.size) { await reader.cancel().catch(() => {}); return null; } // bigger than it said: stop now
      parts.push(value);
    }
  } catch { return null; }
  if (n !== e.size) return null;
  const out = new Uint8Array(n);
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return crc32(out) === e.crc ? out : null;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
const mb = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

export type Read = { ok: true; theme: Theme; themeBytes: Bytes; files: { asset: Asset; bytes: Bytes }[]; notes: string[] } | { ok: false; say: string };
/**
 * Open a bundle and check all of it. Nothing is kept here: the caller keeps the files only once this says ok.
 * `say` finishes the sentence "<file name> wasn't opened: it ...".
 */
export async function readBundle(b: Bytes): Promise<Read> {
  if (b.length > MAX_BUNDLE) return { ok: false, say: `is ${mb(b.length)}. A theme with its files can be up to ${mb(MAX_BUNDLE)}` };
  const all = entries(b);
  if (typeof all === "string") return { ok: false, say: all === "damaged" ? "is damaged, or isn't a CrackedUI theme" : all };
  // each entry is held to the size it claims, so capping the claims caps what unpacking can take in memory
  const unpacked = all.reduce((n, e) => n + e.size, 0);
  if (unpacked > MAX_BUNDLE) return { ok: false, say: `would unpack to ${mb(unpacked)}. A theme with its files can be up to ${mb(MAX_BUNDLE)}` };
  const json = all.find((e) => e.name === "theme.json");
  if (!json) return { ok: false, say: "has no theme.json inside, so it isn't a CrackedUI theme" };
  if (json.size > MAX_THEME_BYTES) return { ok: false, say: "has a theme.json larger than 256 KB" };
  const themeBytes = await unpack(json);
  if (!themeBytes) return { ok: false, say: "has a damaged theme.json" };
  const checked = checkImported(themeBytes);
  if (!checked.ok) return { ok: false, say: `has a theme inside with a problem. ${checked.say.replace(/\.$/, "")}` }; // the caller adds the full stop
  const named = new Map(ownAssets(checked.theme).map((a) => [a.file, a]));
  const files: { asset: Asset; bytes: Bytes }[] = [];
  for (const e of all) {
    if (e === json) continue;
    const asset = named.get(e.name);
    if (!asset) return { ok: false, say: `has ${e.name} inside, which the theme doesn't use` };
    if (e.size > capFor(asset)) return { ok: false, say: `has ${e.name} inside at ${mb(e.size)}. ${{ image: "Pictures", cursor: "Cursors", sound: "Sounds", icon: "Icons" }[asset.kind]} can be up to ${mb(capFor(asset))}` };
    const bytes = await unpack(e);
    const changed = { ok: false as const, say: `has ${e.name} inside, which was changed after the theme was made, so nothing was added` };
    if (!bytes || bytes.length !== asset.bytes) return bytes ? changed : { ok: false, say: `has a damaged ${e.name} inside` };
    if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== asset.sha256) return changed;
    files.push({ asset, bytes });
  }
  return { ok: true, theme: checked.theme, themeBytes, files, notes: checked.notes };
}

/* ---------- sharing from the Themes page ---------- */
const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob), a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const urlOf = (a: Asset) => (a.kind === "image" ? usePictures.getState().urls[a.sha256] : useFiles.getState().urls[a.sha256]);
type Store = { getState(): { ready: boolean }; subscribe(f: (s: { ready: boolean }) => void): () => void };
/** Wait until a store has read what's already on this computer, so "not here" means not here. */
const settled = (s: Store) => new Promise<void>((done) => {
  if (s.getState().ready) return done();
  const stop = s.subscribe((st) => { if (st.ready) { stop(); done(); } });
});
const prefix = { image: "pic", cursor: "cur", sound: "snd", icon: "ico" } as const;
/** A theme that came as a plain file may name its files in ways a bundle refuses (capitals, underscores, the same name twice): give those plain names. */
export function plainNames(own: Asset[]) {
  const taken = new Set<string>();
  for (const a of own) {
    if (!NAME.test(a.file) || taken.has(a.file)) {
      const base = `${prefix[a.kind]}-${a.sha256.slice(0, 12)}`, ext = a.file.slice(a.file.lastIndexOf(".")).toLowerCase();
      a.file = taken.has(base + ext) ? `${base}-${taken.size}${ext}` : base + ext;
    }
    taken.add(a.file);
  }
}
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * Export a theme. With pictures, cursors or sounds of your own it's a `.crackedui` file that carries them;
 * with only the app's own pictures it stays the plain theme file any version of the app reads. Returns what to say.
 */
const USER_DIR = /^[a-z]:\\users\\/i;
const sha = async (b: Bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("");
/** A picture drawn again, which leaves behind what the file carried besides the picture, such as where a phone took it. */
async function redrawn(b: Bytes): Promise<Bytes | null> {
  const type = b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[8] === 0x57 && b[9] === 0x45 ? "image/webp" : null;
  if (!type) return null; // cursors, sounds and .ico icons carry no location
  const img = await createImageBitmap(new Blob([b], { type })), c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d")!.drawImage(img, 0, 0);
  return new Uint8Array(await (await c.convertToBlob({ type, quality: 0.92 })).arrayBuffer());
}

export type Packed = { t: Theme; files: { name: string; data: Bytes }[]; total: number; mine: number; lost: string[]; bad: string[] };
/**
 * A theme and its own files, ready to share. Exporting leaves out pins in the user's folder; publishing leaves out every pin
 * (a stranger's file shouldn't start programs) and draws each picture again, so no location travels with it.
 */
export async function packTheme(theme: Theme, publish = false): Promise<Packed> {
  const t = settleVersion(structuredClone(theme)), own = ownAssets(t), got: { a: Asset; data: Bytes }[] = [], lost: string[] = [], bad: string[] = [];
  let mine = 0; // a pin under C:\Users\<name> shows that name to whoever gets the file
  for (const c of t.components) if (c.type === "dock" || c.type === "start") { const n = c.props.pinned.length; c.props.pinned = c.props.pinned.filter((p) => !publish && !USER_DIR.test(p.path)); mine += n - c.props.pinned.length; }
  await Promise.all([settled(usePictures), settled(useFiles)]);
  for (const a of own) {
    const url = urlOf(a);
    try {
      if (url) {
        let data = new Uint8Array(await (await fetch(url)).arrayBuffer());
        // shortcut: an animated WebP keeps only its first frame; refuse animated pictures here if people publish them
        const clean = publish ? await redrawn(data).catch(() => undefined) : null;
        if (clean === undefined || (clean && clean.length > capFor(a))) { bad.push(a.file); continue; } // won't open, or grew past what an install accepts
        if (clean) { data = clean; a.sha256 = await sha(data); a.bytes = data.length; a.file = `${prefix[a.kind]}-${a.sha256.slice(0, 12)}${a.file.slice(a.file.lastIndexOf(".")).toLowerCase()}`; }
        got.push({ a, data }); continue;
      }
    } catch { /* counted as not here */ }
    lost.push(a.file);
  }
  plainNames(own);
  const files = got.map(({ a, data }) => ({ name: a.file, data }));
  return { t, files, total: files.reduce((n, p) => n + p.data.length, JSON.stringify(t, null, 2).length + 1), mine, lost, bad };
}
export const zipOf = ({ t, files }: Packed) => writeZip([{ name: "theme.json", data: new TextEncoder().encode(JSON.stringify(t, null, 2) + "\n") }, ...files]);

export async function exportTheme(theme: Theme): Promise<string> {
  const p = await packTheme(theme), { t, files: packed, mine, lost } = p;
  const left = (mine ? ` ${mine} pinned app${mine === 1 ? "" : "s"} in your user folder ${mine === 1 ? "was" : "were"} left out, because ${mine === 1 ? "its path shows" : "their paths show"} your Windows user name.` : "")
    + (lost.length ? ` ${list(lost)} ${lost.length === 1 ? "isn't" : "aren't"} on this computer, so the theme was exported without ${lost.length === 1 ? "it" : "them"}.` : "");
  if (!packed.length) { exportFile(t); return `Exported ${t.metadata.id}.crackedui.json. Send it to anyone with CrackedUI.${left}`; }
  if (p.total > MAX_BUNDLE) return `${t.metadata.name} with its files comes to ${mb(p.total)}. A theme file can carry up to ${mb(MAX_BUNDLE)}, so use smaller pictures and export again.`;
  const zip = zipOf(p);
  download(new Blob([zip], { type: "application/octet-stream" }), `${t.metadata.id}.crackedui`);
  return `Exported ${t.metadata.id}.crackedui with its ${packed.length === 1 ? "file" : `${packed.length} files`}. Send it to anyone with CrackedUI.${left}`;
}

/** Import a bundle: check everything, keep its files through the usual checks, then add the theme. Returns what to say. */
export async function importBundle(b: Bytes, fileName: string): Promise<string> {
  const r = await readBundle(b);
  if (!r.ok) return `${fileName} wasn't opened: it ${r.say}.`;
  const name = r.theme.metadata.name, ext = (f: string) => f.slice(f.lastIndexOf("."));
  const asFile = ({ asset, bytes }: { asset: Asset; bytes: Bytes }) => new File([bytes], `${name}${asset.kind === "image" ? "" : ` ${asset.id}`}${ext(asset.file)}`);
  await Promise.all([settled(usePictures), settled(useFiles)]);
  const had = new Set(r.files.filter((f) => urlOf(f.asset)).map((f) => f.asset.sha256));
  const order = (["image", "cursor", "sound", "icon"] as const).map((k) => r.files.filter((f) => f.asset.kind === k));
  const all = order.flat(), lines: string[] = []; // the stores say one line per file, in the order given
  const takeBack = async () => { // the theme wasn't added, so take back the files it brought; one failed removal mustn't stop the rest
    for (const { asset } of all) if (!had.has(asset.sha256)) await (asset.kind === "image" ? usePictures : useFiles).getState().remove(asset.sha256).catch(() => null);
  };
  let done: ReturnType<ReturnType<typeof useLibrary.getState>["importBytes"]>;
  try {
    if (order[0].length) lines.push(...(await usePictures.getState().add(order[0].map(asFile))).lines);
    if (order[1].length) lines.push(...(await useFiles.getState().add(order[1].map(asFile), "cursor")));
    if (order[2].length) lines.push(...(await useFiles.getState().add(order[2].map(asFile), "sound")));
    if (order[3].length) lines.push(...(await useFiles.getState().add(order[3].map(asFile), "icon")));
    done = useLibrary.getState().importBytes(r.themeBytes, fileName);
  } catch (e) { await takeBack(); throw e; }
  if (!done.ok) { await takeBack(); return done.say; }
  const missing = all.flatMap((f, i) => (urlOf(f.asset) ? [] : [lines[i] ?? `${f.asset.file} wasn't kept.`]));
  const n = all.length, carried = !n ? "" : missing.length ? ` It brought ${n - missing.length} of its ${n} files along.` : ` It brought ${n === 1 ? "its file" : `its ${n} files`} along.`;
  return [done.say + carried, ...missing].join(" ");
}
