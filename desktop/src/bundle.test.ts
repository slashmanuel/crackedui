import { beforeEach, describe, expect, it, vi } from "vitest";
import { crc32, exportTheme, importBundle, packTheme, plainNames, readBundle, writeZip } from "./bundle";
import { templateById } from "./theme-state";
import { setWallpaperTo, usePictures, knownPicture } from "./pictures";
import { assign, knownFile, useFiles, type Kept } from "./files";
import { useLibrary } from "./library";
import { settleVersion, type Asset, type Theme } from "./schema/theme";

const hex = async (b: Uint8Array<ArrayBuffer>) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");
const enc = (s: string) => new TextEncoder().encode(s);
/** A PNG the picture checks accept: signature and IHDR header, 1920 × 1080. */
function png(size = 64, seed = 7) {
  const b = new Uint8Array(size).fill(seed);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0); b.set(enc("IHDR"), 12);
  new DataView(b.buffer).setUint32(16, 1920); new DataView(b.buffer).setUint32(20, 1080);
  return b;
}
const cur = () => new Uint8Array([0, 0, 2, 0, 1, 0, 32, 32, 0, 0, 1, 0, 1, 0, 9, 9, 9, 9]);
const wav = () => { const b = new Uint8Array(48).fill(1); b.set(enc("RIFF"), 0); b.set(enc("WAVE"), 8); return b; };

/** Study OS with a picture, a cursor and a sound of your own, and the bytes of each. */
async function studyWithFiles(pic = png()) {
  const t: Theme = structuredClone(templateById("study-os"));
  const files: Record<string, Uint8Array<ArrayBuffer>> = {};
  const p = await hex(pic), pname = `pic-${p.slice(0, 12)}.png`;
  setWallpaperTo(t, { id: `pic-${p.slice(0, 12)}`, kind: "image", file: pname, sha256: p, bytes: pic.length }); files[pname] = pic;
  for (const [kind, bytes, ext, group, slot] of [["cursor", cur(), "cur", "cursor", "arrow"], ["sound", wav(), "wav", "sounds", "click"]] as const) {
    const sha = await hex(bytes), file = `${kind === "cursor" ? "cur" : "snd"}-${sha.slice(0, 12)}.${ext}`;
    const k: Kept = { sha256: sha, kind, file, name: file, bytes: bytes.length, type: "", animated: false, addedAt: 0 };
    assign(t, group, slot, k); files[file] = bytes;
  }
  return { t, files };
}
const bundle = (t: Theme, files: Record<string, Uint8Array<ArrayBuffer>>, extra: { name: string; data: Uint8Array<ArrayBuffer> }[] = []) =>
  writeZip([{ name: "theme.json", data: enc(JSON.stringify(settleVersion(structuredClone(t)))) }, ...Object.entries(files).map(([name, data]) => ({ name, data })), ...extra]);

/** A zip whose entries are packed with deflate, as other zip tools write them; `claim` lies about the unpacked size. */
async function deflated(entries: { name: string; data: Uint8Array<ArrayBuffer>; claim?: number }[]) {
  const squash = async (b: Uint8Array<ArrayBuffer>) => new Uint8Array(await new Response(new ReadableStream<BufferSource>({ start(c) { c.enqueue(b as BufferSource); c.close(); } }).pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  const parts: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;
  for (const e of entries) {
    const name = enc(e.name), z = await squash(e.data), size = e.claim ?? e.data.length, crc = crc32(e.data);
    const l = new Uint8Array(30 + name.length), lv = new DataView(l.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(8, 8, true); lv.setUint32(14, crc, true); lv.setUint32(18, z.length, true); lv.setUint32(22, size, true); lv.setUint16(26, name.length, true); l.set(name, 30);
    const c = new Uint8Array(46 + name.length), cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, 8, true); cv.setUint32(16, crc, true); cv.setUint32(20, z.length, true); cv.setUint32(24, size, true); cv.setUint16(28, name.length, true); cv.setUint32(42, at, true); c.set(name, 46);
    parts.push(l, z); central.push(c); at += l.length + z.length;
  }
  const cdSize = central.reduce((n, x) => n + x.length, 0), end = new Uint8Array(22), d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true); d.setUint16(8, entries.length, true); d.setUint16(10, entries.length, true); d.setUint32(12, cdSize, true); d.setUint32(16, at, true);
  const out = new Uint8Array(at + cdSize + 22);
  let o = 0; for (const p of [...parts, ...central, end]) { out.set(p, o); o += p.length; }
  return out;
}
const refused = async (b: Uint8Array<ArrayBuffer>) => { const r = await readBundle(b); expect(r.ok).toBe(false); return r.ok ? "" : r.say; };

describe("reading a theme bundle", () => {
  it("round trip: the theme and every file come back byte for byte", async () => {
    const { t, files } = await studyWithFiles();
    const r = await readBundle(bundle(t, files));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.theme.metadata.id).toBe("study-os");
    expect(Object.fromEntries(r.files.map((f) => [f.asset.file, f.bytes]))).toEqual(files);
  });

  it("refuses a file changed after the theme was made", async () => {
    const { t, files } = await studyWithFiles();
    const [name] = Object.keys(files).filter((n) => n.startsWith("pic-"));
    const swapped = files[name].slice(); swapped[40] ^= 0xff; // same size, valid zip, different picture
    expect(await refused(bundle(t, { ...files, [name]: swapped }))).toBe(`has ${name} inside, which was changed after the theme was made, so nothing was added`);
  });

  it("refuses a file bigger than its kind allows, before unpacking it", async () => {
    const big = png(26_000_000);
    const { t, files } = await studyWithFiles(big);
    expect(await refused(bundle(t, files))).toMatch(/at 26 MB\. Pictures can be up to 25 MB$/);
  });

  it("refuses folders inside", async () => {
    const { t, files } = await studyWithFiles();
    expect(await refused(bundle(t, files, [{ name: "../evil.png", data: png() }]))).toMatch(/plain names and no folders/);
    expect(await refused(bundle(t, files, [{ name: "pics/a.png", data: png() }]))).toMatch(/plain names and no folders/);
  });

  it("refuses a file the theme doesn't use", async () => {
    const { t, files } = await studyWithFiles();
    expect(await refused(bundle(t, files, [{ name: "notes.txt", data: enc("hi") }]))).toBe("has notes.txt inside, which the theme doesn't use");
  });

  it("reads entries packed with deflate", async () => {
    const { t, files } = await studyWithFiles();
    const r = await readBundle(await deflated([{ name: "theme.json", data: enc(JSON.stringify(settleVersion(structuredClone(t)))) }, ...Object.entries(files).map(([name, data]) => ({ name, data }))]));
    expect(r.ok && r.files.length).toBe(3);
  });

  it("stops a file that unpacks to more than it claims (a zip bomb)", async () => {
    const { t } = await studyWithFiles();
    const json = enc(JSON.stringify(settleVersion(structuredClone(t))) + " ".repeat(3_000_000)); // 3 MB of spaces packs into a few KB
    const Real = DecompressionStream;
    let seen = 0; // how much gets unpacked before the reader gives up
    globalThis.DecompressionStream = class { readable: ReadableStream; writable: WritableStream;
      constructor(f: CompressionFormat) { const d = new Real(f); this.writable = d.writable; this.readable = d.readable.pipeThrough(new TransformStream({ transform(c, out) { seen += c.length; out.enqueue(c); } })); } } as never;
    try { expect(await refused(await deflated([{ name: "theme.json", data: json, claim: 1000 }]))).toBe("has a damaged theme.json"); }
    finally { globalThis.DecompressionStream = Real; }
    expect(seen).toBeLessThan(500_000); // stopped near the claimed size, not after all 3 MB
  });

  it("refuses a bundle whose files together would unpack to more than 64 MB, before unpacking any", async () => {
    const { t } = await studyWithFiles();
    const json = { name: "theme.json", data: enc(JSON.stringify(settleVersion(structuredClone(t)))) };
    const big = ["a", "b", "c"].map((x) => ({ name: `pic-${x}.png`, data: png(), claim: 25_000_000 }));
    // without this check theme.json would be read and the first unknown picture refused instead
    expect(await refused(await deflated([json, ...big]))).toMatch(/^would unpack to 75 MB\. A theme with its files can be up to 64 MB$/);
  });

  it("says what's wrong with the theme inside in plain words, not the checker's", async () => {
    const { t, files } = await studyWithFiles();
    (t.metadata as { id: string }).id = "Not An Id!";
    const say = await refused(bundle(t, files));
    expect(say).toMatch(/^has a theme inside with a problem\. It .*its name and details.*can't be opened\. Nothing in it was run$/); // the wording itself is import-words' to test
    expect(say).not.toMatch(/metadata|Too big|Invalid/);
  });

  it("keeps a theme whose name is too long, shortened, and says so", async () => {
    const { t, files } = await studyWithFiles();
    t.metadata.name = "A study desk for long quiet evenings in the library";
    const r = await readBundle(bundle(t, files));
    expect(r.ok && r.theme.metadata.name).toBe("A study desk for long quiet evenings in");
    expect(r.ok && r.notes).toEqual(['Its name was longer than 40 characters, so it\'s kept as "A study desk for long quiet evenings in".']);
  });

  it("refuses something that isn't a zip theme", async () => {
    expect(await refused(enc("PK\x03\x04 not really"))).toBe("is damaged, or isn't a CrackedUI theme");
    expect(await refused(writeZip([{ name: "readme.txt", data: enc("hi") }]))).toBe("has no theme.json inside, so it isn't a CrackedUI theme");
  });
});

describe("importing a bundle", () => {
  beforeEach(() => { localStorage.clear(); useLibrary.setState({ items: [] }); });

  it("keeps the theme's own picture, cursor and sound, then adds the theme with nothing missing", async () => {
    const { t, files } = await studyWithFiles(png(80, 3));
    const said = await importBundle(bundle(t, files), "study.crackedui");
    expect(said).toMatch(/^Imported Study OS\. It brought its 3 files along\.$/);
    for (const a of t.assets.filter((x) => x.kind !== "image")) expect(knownFile(a.sha256)).toBe(true);
    expect(knownPicture(t.assets.find((a) => a.kind === "image")!.sha256)).toBe(true);
    expect(useLibrary.getState().items[0].theme.cursor).toEqual(t.cursor);
  });

  it("says which file didn't come along when the picture checks refuse it, and keeps the rest", async () => {
    const wide = png(70, 4); new DataView(wide.buffer).setUint32(16, 20000); // 20000 px wide: past the 16384 px limit
    const { t, files } = await studyWithFiles(wide);
    const said = await importBundle(bundle(t, files), "wide.crackedui");
    expect(said).toMatch(/^Imported Study OS\. .*It brought 2 of its 3 files along\. Study OS\.png is 20000 × 1080 pixels\./);
    expect(knownPicture(t.assets.find((x) => x.kind === "image")!.sha256)).toBe(false);
  });

  it("a theme the library refuses takes its files back with it", async () => {
    const { t, files } = await studyWithFiles(png(75, 6));
    const own = t.assets.filter((x) => Object.keys(files).includes(x.file));
    const known = (x: Asset) => (x.kind === "image" ? knownPicture(x.sha256) : knownFile(x.sha256));
    const before = own.map(known); // the cursor and sound may already be here from an earlier test: those must stay
    const spy = vi.spyOn(useLibrary.getState(), "importBytes").mockReturnValue({ ok: false, say: "The library holds 50 themes. Delete or export one to make room." });
    try { expect(await importBundle(bundle(t, files), "full.crackedui")).toBe("The library holds 50 themes. Delete or export one to make room."); }
    finally { spy.mockRestore(); }
    expect(own).toHaveLength(3);
    expect(before[own.findIndex((x) => x.kind === "image")]).toBe(false);
    expect(own.map(known)).toEqual(before);
  });

  it("a step that throws partway takes back the files already kept, then lets the error through", async () => {
    const { t, files } = await studyWithFiles(png(85, 7));
    const own = t.assets.filter((x) => Object.keys(files).includes(x.file));
    const known = (x: Asset) => (x.kind === "image" ? knownPicture(x.sha256) : knownFile(x.sha256));
    const before = own.map(known);
    const real = useFiles.getState().add;
    const spy = vi.spyOn(useFiles.getState(), "add").mockImplementation((f, kind) => (kind === "sound" ? Promise.reject(new Error("disk full")) : real(f, kind)));
    try { await expect(importBundle(bundle(t, files), "study.crackedui")).rejects.toThrow("disk full"); }
    finally { spy.mockRestore(); }
    expect(before[own.findIndex((x) => x.kind === "image")]).toBe(false);
    expect(own.map(known)).toEqual(before);
    expect(useLibrary.getState().items).toHaveLength(0);
  });

  it("a refused bundle keeps nothing", async () => {
    const { t, files } = await studyWithFiles(png(90, 5));
    const name = Object.keys(files).find((n) => n.startsWith("snd-"))!;
    const swapped = files[name].slice(); swapped[30] ^= 1;
    const before = [usePictures.getState().items.length, useFiles.getState().items.length];
    expect(await importBundle(bundle(t, { ...files, [name]: swapped }), "study.crackedui")).toBe(`study.crackedui wasn't opened: it has ${name} inside, which was changed after the theme was made, so nothing was added.`);
    expect([usePictures.getState().items.length, useFiles.getState().items.length]).toEqual(before);
    expect(useLibrary.getState().items).toHaveLength(0);
  });
});

describe("exporting names", () => {
  it("gives files a bundle would refuse plain names, and never the same name twice", () => {
    const a = (file: string, sha: string, kind: Asset["kind"] = "image") => ({ id: file, kind, file, sha256: sha.repeat(64), bytes: 1 }) as Asset;
    const own = [a("My_Wall.PNG", "a"), a("pic-ok.png", "b"), a("pic-ok.png", "c"), a("click.wav", "d", "sound")];
    plainNames(own);
    expect(own.map((x) => x.file)).toEqual(["pic-aaaaaaaaaaaa.png", "pic-ok.png", "pic-cccccccccccc.png", "click.wav"]);
  });

  it("leaves out pinned apps in the user's own folder when exporting, since their paths show the Windows user name", async () => {
    const t: Theme = structuredClone(templateById("study-os")), dock = t.components.find((c) => c.type === "dock")!;
    if (dock.type !== "dock") throw new Error("no dock");
    dock.props.pinned = [{ name: "Notes", path: "C:\\Users\\sam\\AppData\\Local\\Notes\\notes.exe" }, { name: "Paint", path: "C:\\Program Files\\Paint\\paint.exe" }];
    const files: Blob[] = [], was = URL.createObjectURL;
    URL.createObjectURL = ((b: Blob) => { files.push(b); return "blob:test"; }) as never;
    const said = await exportTheme(t);
    URL.createObjectURL = was;
    const out = JSON.parse(await files[0].text()) as Theme, d = out.components.find((c) => c.type === "dock")!;
    expect(d.type === "dock" && d.props.pinned.map((p) => p.name)).toEqual(["Paint"]);
    expect(said).toContain("1 pinned app in your user folder was left out");
    expect(dock.props.pinned).toHaveLength(2); // the theme you're editing keeps it
  });

  it("publishing draws each picture again, so what else it carried stays behind, and keeps the theme pointing at it", async () => {
    const { t, files } = await studyWithFiles(), wall = t.assets.find((a) => a.kind === "image")!, clean = png(64, 3);
    const byUrl: Record<string, Uint8Array> = {};
    usePictures.setState({ ready: true, urls: { [wall.sha256]: "blob:pic" } }); byUrl["blob:pic"] = files[wall.file];
    const kept = t.assets.filter((a) => a.kind !== "image");
    useFiles.setState({ ready: true, urls: Object.fromEntries(kept.map((a) => [a.sha256, `blob:${a.file}`])) });
    for (const a of kept) byUrl[`blob:${a.file}`] = files[a.file];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => new Response(byUrl[u] as BlobPart)));
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4, height: 4 })));
    vi.stubGlobal("OffscreenCanvas", class { getContext() { return { drawImage() {} }; } async convertToBlob() { return new Blob([clean]); } });
    const p = await packTheme(t, true), a = p.t.assets.find((x) => x.kind === "image")!;
    vi.unstubAllGlobals();
    expect(a.sha256).toBe(await hex(clean)); // the redrawn picture, under its own fingerprint and name
    expect(p.files.find((f) => f.name === a.file)!.data).toEqual(clean);
    expect(p.t.displays[0].wallpaper.asset).toBe(a.id);
    expect(p.lost).toEqual([]);
    const r = await readBundle(writeZip([{ name: "theme.json", data: enc(JSON.stringify(p.t)) }, ...p.files]));
    expect(r.ok).toBe(true); // the published file still passes every check
    expect(t.assets.find((x) => x.kind === "image")!.sha256).toBe(wall.sha256); // the theme you're editing is untouched
  });

  it("publishing refuses a picture that grows past what an install accepts once drawn again", async () => {
    const { t, files } = await studyWithFiles(), wall = t.assets.find((a) => a.kind === "image")!;
    usePictures.setState({ ready: true, urls: { [wall.sha256]: "blob:pic" } });
    useFiles.setState({ ready: true, urls: Object.fromEntries(t.assets.filter((a) => a.kind !== "image").map((a) => [a.sha256, `blob:${a.file}`])) });
    vi.stubGlobal("fetch", vi.fn(async (u: string) => new Response((u === "blob:pic" ? files[wall.file] : files[u.slice(5)]) as BlobPart)));
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4, height: 4 })));
    vi.stubGlobal("OffscreenCanvas", class { getContext() { return { drawImage() {} }; } async convertToBlob() { return new Blob([new Uint8Array(30_000_000)]); } });
    const p = await packTheme(t, true);
    vi.unstubAllGlobals();
    expect(p.bad).toEqual([wall.file]);
    expect(p.lost).toEqual([]); // it's here; it just can't be published as it is
  });
});
