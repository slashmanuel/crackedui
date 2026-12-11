import { importBundle, isZip, MAX_BUNDLE, readBundle } from "./bundle";
import { knownFile, sniff, size } from "./files";
import { useLibrary } from "./library";
import { headerSize, knownPicture, MAX_PIXELS, MAX_SIDE, usePictures } from "./pictures";
import { ensureDock } from "./theme-state";
import { type Asset, type Theme } from "./schema/theme";
import { checkImported } from "./import-words";
import { MAX_THEME_BYTES } from "./schema/raw";

/*
 * Look before you keep: a theme file someone sent you is opened and checked here, and shown, before anything is saved.
 * Nothing is written to the library or the picture and file stores until keep() runs. The checks listed are the ones that ran.
 */
export type Carried = { role: string; file: string; what: string; size: string };
export type Lent = { sha256: string; bytes: Uint8Array; type: string };
export type Review =
  | { ok: true; fileName: string; theme: Theme; shown: Theme; carried: Carried[]; checks: string[]; notes: string[]; pictures: Lent[]; keep: () => Promise<string> }
  | { ok: false; fileName: string; problem: string }; // problem: a sentence about the file, which the sheet names above it

const WORD = { image: "picture", cursor: "cursor", sound: "sound", icon: "icon" } as const;
const ROLE = { image: "Picture", cursor: "Cursor", sound: "Sound", icon: "Icon" } as const;
const LIBRARY_MAX = 50; // library.ts MAX

/** What a file starts like, from its first bytes, in words ("JPEG picture"), or null when it doesn't start like the kind its theme says. */
export function realKind(b: Uint8Array, kind: Asset["kind"]): { what: string; type: string } | null {
  if (kind === "image") {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { what: "JPEG picture", type: "image/jpeg" };
    const s = sniff(b);
    if (s?.ext === "png") return { what: "PNG picture", type: "image/png" };
    if (s?.ext === "webp") return { what: "WebP picture", type: "image/webp" };
    return null;
  }
  const s = sniff(b);
  if (!s || s.kind !== kind) return null;
  return { what: `${s.ext.toUpperCase()} ${s.animated ? "animated " : ""}${WORD[kind]}`, type: s.type };
}

/** The theme as keeping would store it, for the preview: the same changes importBytes makes (library.ts). */
function asKept(t: Theme): Theme {
  const k = ensureDock(structuredClone(t)).theme;
  for (const c of k.components) if (c.type === "dock" || c.type === "start") c.props.pinned = [];
  for (const s of k.shortcuts ?? []) if (s.target.kind !== "page") s.enabled = false;
  return k;
}

/** What keeping changes, said before it happens: the same notes importBytes gives after (library.ts). `carried`: the files coming with it. */
function notesFor(t: Theme, carried: Set<string>): string[] {
  const out: string[] = [], d = ensureDock(structuredClone(t));
  if (d.added) out.push("It has no dock, so the standard one is added. Every theme in this version has one.");
  const pins = d.theme.components.reduce((n, c) => n + (c.type === "dock" || c.type === "start" ? c.props.pinned.length : 0), 0);
  if (pins) out.push(`${pins === 1 ? "Its pinned app is" : `Its ${pins} pinned apps are`} left out. A theme file shouldn't start programs on your computer.`);
  const off = (t.shortcuts ?? []).filter((s) => s.target.kind !== "page" && s.enabled).length;
  if (off) out.push(`${off === 1 ? "Its shortcut arrives" : `Its ${off} shortcuts arrive`} switched off, until you check where each one goes.`);
  const pics = t.assets.filter((a) => a.kind === "image" && !carried.has(a.sha256) && !knownPicture(a.sha256)).map((a) => a.file);
  if (pics.length) out.push(`It uses ${pics.join(", ")}, which this app doesn't have, so the background colour shows instead.`);
  const files = t.assets.filter((a) => a.kind !== "image" && !carried.has(a.sha256) && !knownFile(a.sha256)).map((a) => a.file);
  if (files.length) out.push(`${files.join(", ")} ${files.length === 1 ? "isn't" : "aren't"} on this computer, so the system's own cursor, no sound or a plain tile is used instead.`);
  return out;
}

const THEME_CHECK = "Passes the theme check. A theme holds settings and the names of its files, and no scripts.";
const unreadable = (fileName: string, e: unknown): Review => ({ ok: false, fileName, problem: e instanceof DOMException // the browser couldn't read the bytes: a folder, or a file moved since it was picked
  ? "It couldn't be read. If it's a folder, open it and pick the file inside."
  : "Something went wrong while it was checked, so nothing was kept. Open it again to try once more." });

/** Open and check one file. Never saves anything, and never throws: a file that can't be read is a refused review. */
export async function review(f: File): Promise<Review> {
  const fileName = f.name;
  try {
    if (useLibrary.getState().items.length >= LIBRARY_MAX) return { ok: false, fileName, problem: `Your library holds ${LIBRARY_MAX} themes. Delete or export one to make room, then open the file again.` };
    const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    if (isZip(head)) {
      if (f.size > MAX_BUNDLE) return { ok: false, fileName, problem: "It's larger than 64 MB, so it can't be a theme." };
      const bytes = new Uint8Array(await f.arrayBuffer()), r = await readBundle(bytes);
      if (!r.ok) return { ok: false, fileName, problem: `It ${r.say}.` };
      const carried: Carried[] = [], pictures: Lent[] = [];
      const wall = r.theme.assets.find((a) => a.id === r.theme.displays[0].wallpaper.asset)?.sha256;
      for (const { asset, bytes: b } of r.files) {
        const real = realKind(b, asset.kind);
        if (!real) return { ok: false, fileName, problem: `${asset.file} inside it is listed as a ${WORD[asset.kind]}, but doesn't start like one, so nothing was kept.` };
        if (asset.kind === "image") { // the pixel size from the header, before anything decodes it: the same limits the picture store has
          const d = headerSize(b, real.type as "image/jpeg");
          if (!d || !d.width || !d.height) return { ok: false, fileName, problem: `${asset.file} inside it looks like a picture, but its size can't be read, so nothing was kept.` };
          if (d.width > MAX_SIDE || d.height > MAX_SIDE || d.width * d.height > MAX_PIXELS) return { ok: false, fileName, problem: `${asset.file} inside it is ${d.width} × ${d.height} pixels. Pictures can be up to ${MAX_SIDE} on a side, so nothing was kept.` };
          pictures.push({ sha256: asset.sha256, bytes: b, type: real.type });
        }
        carried.push({ role: asset.kind === "image" && asset.sha256 === wall ? "Wallpaper" : ROLE[asset.kind], file: asset.file, what: real.what, size: size(b.length) });
      }
      const checks = [THEME_CHECK, "Nothing inside but the theme and the files it lists.",
        ...(r.files.length ? ["Every file inside matches the fingerprint the theme lists for it.", "Each file starts the way its kind does. Pictures are within the size limits, and are opened in full when you keep them."] : [])];
      const sha = new Set(r.files.map((x) => x.asset.sha256));
      return { ok: true, fileName, theme: r.theme, shown: asKept(r.theme), carried, checks, notes: [...r.notes, ...notesFor(r.theme, sha)], pictures, keep: () => importBundle(bytes, fileName) };
    }
    if (f.size > MAX_THEME_BYTES) return { ok: false, fileName, problem: "It's larger than 256 KB, so it can't be a theme file." };
    const bytes = new Uint8Array(await f.arrayBuffer()), c = checkImported(bytes);
    if (!c.ok) return { ok: false, fileName, problem: c.say };
    return { ok: true, fileName, theme: c.theme, shown: asKept(c.theme), carried: [], checks: [THEME_CHECK, "A plain theme file: it carries no files of its own."], notes: [...c.notes, ...notesFor(c.theme, new Set())], pictures: [], keep: async () => useLibrary.getState().importBytes(bytes, fileName).say };
  } catch (e) { return unreadable(fileName, e); }
}

/** Show a bundle's pictures in the preview while it's looked at, without keeping them. Returns the undo, which must run before
 *  keep(), so the picture store then adds them as new. Only while the store has finished loading, and never for a picture it has. */
export function lendPictures(p: Lent[]): () => void {
  const st = usePictures.getState();
  if (!st.ready) return () => {}; // a store still loading could take a lent address for its own picture
  const lent: [string, string][] = [], urls = { ...st.urls };
  for (const x of p) if (!urls[x.sha256] && !st.items.some((i) => i.sha256 === x.sha256)) { const u = URL.createObjectURL(new Blob([x.bytes as BlobPart], { type: x.type })); urls[x.sha256] = u; lent.push([x.sha256, u]); }
  if (lent.length) usePictures.setState({ urls });
  return () => {
    if (!lent.length) return;
    const now = { ...usePictures.getState().urls };
    for (const [sha, u] of lent) { if (now[sha] === u) delete now[sha]; URL.revokeObjectURL(u); }
    usePictures.setState({ urls: now });
    lent.length = 0;
  };
}
