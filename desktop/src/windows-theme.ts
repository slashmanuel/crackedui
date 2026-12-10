import { resolve, type Theme } from "./schema/theme";
import { pictureUrl, usePictures } from "./pictures";

/*
 * Save as Windows theme: a .deskthemepack, the file Windows itself uses to share themes. It's a CAB archive holding a .theme file
 * and the wallpaper under DesktopBackground\. Opening it makes Windows unpack it into its own Themes folder and apply it, so this
 * works without the native app. The .theme file is written only from checked theme fields, never from text a theme supplies as is.
 * Format: https://learn.microsoft.com/windows/win32/controls/themesfileformat-overview, and C:\Windows\Resources\Themes\dark.theme.
 * Not in it yet: the lock screen (a .theme file can't set it), cursors and sounds.
 */

// Windows' own values: WallpaperStyle 10 fills, 6 fits, 0 centres or tiles (with TileWallpaper=1)
const FIT: Record<Theme["displays"][number]["wallpaper"]["fit"], [style: number, tile: number]> = { cover: [10, 0], contain: [6, 0], center: [0, 0], tile: [0, 1] };
const cap = (m: "light" | "dark") => (m === "dark" ? "Dark" : "Light");
// one line of plain text: no line breaks of any kind, so a name can't start a section of its own
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();
// Windows reads "@file,-id" as a pointer into a file and expands %NAME%, so a shared theme's name could make it open a file on
// another computer (the CVE-2024-21320 kind of leak). A name is only ever shown as text.
const shownName = (s: string) => oneLine(s).replace(/%/g, "").replace(/^[@\s]+/, "") || "CrackedUI theme";

// the schema already allows only these; checked again here so the file never depends on its caller having checked
const SAFE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/, SAFE_WALL = /^wallpaper\.(jpg|png)$/, HEX = /^#[0-9a-f]{6}$/i;

/** The .theme file for a theme whose wallpaper is packed as DesktopBackground\<wallFile>. Lines end in CRLF, as Windows writes them. */
export function themeText(t: Theme, wallFile: string): string {
  if (!SAFE_WALL.test(wallFile)) throw new Error("the wallpaper's name in the pack is fixed: wallpaper.jpg or wallpaper.png");
  const [style, tile] = FIT[t.displays[0].wallpaper.fit] ?? FIT.cover, s = t.system;
  const hex = s?.accent === undefined ? "" : String(resolve(t, s.accent)), accent = HEX.test(hex) ? hex.slice(1).toUpperCase() : null;
  const mode = (m: unknown) => (m === "dark" || m === "light" ? cap(m) : null), sys = mode(s?.appearance?.windows), app = mode(s?.appearance?.apps);
  return [
    "; Made by CrackedUI from the theme " + shownName(t.metadata.name),
    "[Theme]", `DisplayName=${shownName(t.metadata.name)}`, "",
    "[Control Panel\\Desktop]", `Wallpaper=DesktopBackground\\${wallFile}`, `TileWallpaper=${tile}`, `WallpaperStyle=${style}`, "Pattern=", "",
    "[VisualStyles]", "Path=%ResourceDir%\\Themes\\Aero\\Aero.msstyles", "ColorStyle=NormalColor", "Size=NormalSize",
    // left out when the theme leaves them as they are
    ...(accent ? ["AutoColorization=0", `ColorizationColor=0XC4${accent}`] : []),
    ...(sys && app ? [`SystemMode=${sys}`, `AppMode=${app}`] : []), "",
    "[MasterThemeSelector]", "MTSM=RJSPBS", "",
  ].join("\r\n");
}

/** The file's bytes: UTF-16 with its byte-order mark, the way Windows reads names like "Café" or "夜" right in a .theme file. */
export function themeBytes(text: string) {
  const b = new Uint8Array(2 + text.length * 2), v = new DataView(b.buffer);
  v.setUint16(0, 0xfeff, true);
  for (let i = 0; i < text.length; i++) v.setUint16(2 + i * 2, text.charCodeAt(i), true);
  return b;
}

/** The file name the pack downloads as, from the theme's id (lowercase words and dashes, checked by the format). */
export const packName = (t: Theme) => `${SAFE_ID.test(t.metadata.id) ? t.metadata.id : "crackedui-theme"}.deskthemepack`;

/**
 * A CAB archive (MS-CAB) with one folder and the files stored as they are, in blocks of at most 32 KB. Checksums are left at 0,
 * which the format allows. Names use backslashes. Kept small on purpose: only what a theme pack needs.
 */
export function cabinet(files: { name: string; data: Uint8Array }[], when = new Date()): Uint8Array {
  const enc = new TextEncoder(), names = files.map((f) => enc.encode(f.name));
  const total = files.reduce((n, f) => n + f.data.length, 0), BLOCK = 32768, blocks = Math.max(1, Math.ceil(total / BLOCK));
  const fileBytes = files.reduce((n, _, i) => n + 16 + names[i].length + 1, 0);
  const firstFile = 36 + 8, firstData = firstFile + fileBytes, size = firstData + blocks * 8 + total;
  if (files.length > 0xffff || blocks > 0xffff) throw new Error("too big for one cabinet folder");
  const b = new Uint8Array(size), v = new DataView(b.buffer);
  // header
  b.set(enc.encode("MSCF"), 0); v.setUint32(8, size, true); v.setUint32(16, firstFile, true);
  b[24] = 3; b[25] = 1; v.setUint16(26, 1, true); v.setUint16(28, files.length, true);
  // the one folder: where its data starts, how many blocks, stored (0)
  v.setUint32(36, firstData, true); v.setUint16(40, blocks, true); v.setUint16(42, 0, true);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2);
  let o = firstFile, at = 0;
  files.forEach((f, i) => {
    v.setUint32(o, f.data.length, true); v.setUint32(o + 4, at, true); v.setUint16(o + 8, 0, true);
    v.setUint16(o + 10, date, true); v.setUint16(o + 12, time, true); v.setUint16(o + 14, 0x20, true); // archive
    b.set(names[i], o + 16); o += 16 + names[i].length + 1; at += f.data.length;
  });
  // the files back to back, cut into blocks
  const all = new Uint8Array(total); at = 0;
  for (const f of files) { all.set(f.data, at); at += f.data.length; }
  for (let i = 0; i < blocks; i++) {
    const part = all.subarray(i * BLOCK, Math.min(total, (i + 1) * BLOCK));
    v.setUint16(o + 4, part.length, true); v.setUint16(o + 6, part.length, true); b.set(part, o + 8); o += 8 + part.length;
  }
  return b;
}

/** The pack for a theme, with its wallpaper read from the app's own pictures. Null with a reason when the picture isn't here. */
export async function windowsThemePack(t: Theme): Promise<{ ok: true; name: string; blob: Blob } | { ok: false; reason: string }> {
  const wall = t.assets.find((a) => a.id === t.displays[0].wallpaper.asset)!, pics = usePictures.getState();
  if (!pics.ready) return { ok: false, reason: "Your pictures are still loading. Try again in a moment." };
  const url = pictureUrl(wall, pics.urls); // full size, not the small copy
  if (!url) return { ok: false, reason: `This theme's wallpaper, ${wall.file}, isn't on this computer. Pick another on the Wallpaper page first.` };
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    let pic = await res.blob(), ext = wall.file.split(".").pop()!.toLowerCase().replace(/^jpeg$/, "jpg");
    if (ext === "webp") { pic = await toJpeg(pic); ext = "jpg"; } // shortcut: not every Windows reads WebP wallpapers, so it goes as JPEG
    const wallFile = `wallpaper.${ext}`;
    const data = cabinet([
      { name: packName(t).replace(/\.deskthemepack$/, ".theme"), data: themeBytes(themeText(t, wallFile)) },
      { name: `DesktopBackground\\${wallFile}`, data: new Uint8Array(await pic.arrayBuffer()) },
    ]);
    return { ok: true, name: packName(t), blob: new Blob([data as BlobPart], { type: "application/vnd.ms-cab-compressed" }) };
  } catch {
    return { ok: false, reason: "The wallpaper couldn't be read. Try again, or pick it again on the Wallpaper page." };
  }
}

export async function toJpeg(pic: Blob) {
  const img = await createImageBitmap(pic), c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d")!.drawImage(img, 0, 0);
  return c.convertToBlob({ type: "image/jpeg", quality: 0.92 });
}
