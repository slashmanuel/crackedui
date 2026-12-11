import { describe, expect, it } from "vitest";
import { cabinet, packName, themeBytes, themeText } from "./windows-theme";
import { TEMPLATES, type Theme } from "./schema/theme";

const theme = (system?: Theme["system"], fit?: Theme["displays"][number]["wallpaper"]["fit"]): Theme => {
  const t = structuredClone(TEMPLATES.find((x) => x.metadata.id === "cloud-nine")!);
  if (system) { t.system = system; t.schemaVersion = 7; }
  if (fit) t.displays[0].wallpaper.fit = fit;
  return t;
};
const lines = (s: string) => s.split("\r\n");
const value = (s: string, key: string) => lines(s).find((l) => l.startsWith(`${key}=`))?.slice(key.length + 1);

/** A reader for the parts of the CAB format the writer uses, so the test checks bytes, not the writer's own idea of them. */
function readCab(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u16 = (o: number) => v.getUint16(o, true), u32 = (o: number) => v.getUint32(o, true);
  const head = { sig: String.fromCharCode(...b.slice(0, 4)), size: u32(8), firstFile: u32(16), minor: b[24], major: b[25], folders: u16(26), files: u16(28) };
  const folder = { firstData: u32(36), blocks: u16(40), compress: u16(42) };
  const files: { name: string; size: number; at: number; folder: number }[] = [];
  let o = head.firstFile;
  for (let i = 0; i < head.files; i++) {
    const end = b.indexOf(0, o + 16);
    files.push({ size: u32(o), at: u32(o + 4), folder: u16(o + 8), name: new TextDecoder().decode(b.slice(o + 16, end)) });
    o = end + 1;
  }
  const chunks: Uint8Array[] = [], sizes: number[] = [];
  o = folder.firstData;
  for (let i = 0; i < folder.blocks; i++) {
    const n = u16(o + 4), raw = u16(o + 6);
    expect(n).toBe(raw); // stored, not compressed
    sizes.push(n); chunks.push(b.slice(o + 8, o + 8 + n)); o += 8 + n;
  }
  const data = new Uint8Array(sizes.reduce((a, x) => a + x, 0)); let at = 0;
  for (const c of chunks) { data.set(c, at); at += c.length; }
  return { head, folder, files, sizes, data, end: o };
}

describe("the Windows theme file", () => {
  it("names the wallpaper inside the pack, fits it the theme's way, and uses Windows' line endings", () => {
    const s = themeText(theme(), "wallpaper.jpg");
    expect(s).not.toMatch(/(^|[^\r])\n/); // every line ends in CRLF, as Windows' own .theme files do
    expect(value(s, "DisplayName")).toBe("Cloud Nine");
    expect(value(s, "Wallpaper")).toBe("DesktopBackground\\wallpaper.jpg");
    expect(lines(s)).toContain("[MasterThemeSelector]");
    const fit = (f: Parameters<typeof theme>[1]) => { const x = themeText(theme(undefined, f), "wallpaper.jpg"); return [value(x, "WallpaperStyle"), value(x, "TileWallpaper")]; };
    expect([fit("cover"), fit("contain"), fit("center"), fit("tile")]).toEqual([["10", "0"], ["6", "0"], ["0", "0"], ["0", "1"]]);
  });

  it("writes light or dark and the accent only when the theme sets them, and leaves the rest to Windows", () => {
    const plain = themeText(theme(), "wallpaper.jpg");
    for (const k of ["SystemMode", "AppMode", "ColorizationColor", "AutoColorization"]) expect(value(plain, k), k).toBeUndefined();
    const set = themeText(theme({ appearance: { windows: "dark", apps: "light" }, accent: "{color.accent}" }), "wallpaper.jpg");
    expect([value(set, "SystemMode"), value(set, "AppMode")]).toEqual(["Dark", "Light"]);
    expect(value(set, "ColorizationColor")).toBe("0XC4EC2F8A"); // the linked token, resolved, in Windows' own form
    expect(value(set, "AutoColorization")).toBe("0");
  });

  it("keeps a name to one plain line, so a theme can't add its own lines to the file", () => {
    const t = theme(); t.metadata.name = "Night\r\n[Control Panel\\Cursors] x";
    const s = themeText(t, "wallpaper.jpg");
    expect(value(s, "DisplayName")).toBe("Night [Control Panel\\Cursors] x");
    expect(lines(s).filter((l) => l === "[Control Panel\\Cursors]")).toHaveLength(0);
    expect(packName(t)).toBe("cloud-nine.deskthemepack");
  });

  it("checks every value again where it's written, even ones the format already checked", () => {
    const t = theme({ appearance: { windows: "dark\r\n[x]" as "dark", apps: "dark" }, accent: "#12345g\r\nx" });
    const s = themeText(t, "wallpaper.png");
    for (const k of ["SystemMode", "AppMode", "ColorizationColor"]) expect(value(s, k), k).toBeUndefined();
    expect(() => themeText(t, "wallpaper.jpg\r\n[x]")).toThrow();
    expect(() => themeText(t, "..\\evil.jpg")).toThrow();
    t.metadata.id = "..\\up"; expect(packName(t)).toBe("crackedui-theme.deskthemepack");
  });

  it("shows a name only as text: no pointer into another computer's files, no %NAME% for Windows to fill in", () => {
    const t = theme(); t.metadata.name = "@\\\\203.0.113.5\\s\\x.dll,-1";
    expect(value(themeText(t, "wallpaper.jpg"), "DisplayName")).toBe("\\\\203.0.113.5\\s\\x.dll,-1");
    t.metadata.name = " @@%USERPROFILE% night";
    expect(value(themeText(t, "wallpaper.jpg"), "DisplayName")).toBe("USERPROFILE night");
  });

  it("takes a literal accent as well as a linked one, and writes the file as UTF-16 so names like Café survive", () => {
    expect(value(themeText(theme({ accent: "#0a7cff" }), "wallpaper.jpg"), "ColorizationColor")).toBe("0XC40A7CFF");
    const b = themeBytes("[Theme]\r\nDisplayName=Café 夜");
    expect([b[0], b[1]]).toEqual([0xff, 0xfe]);
    expect(new TextDecoder("utf-16le").decode(b.slice(2))).toBe("[Theme]\r\nDisplayName=Café 夜");
  });
});

describe("the cabinet", () => {
  it("stores each file whole, in 32 KB blocks, with offsets and sizes another reader agrees with", () => {
    const big = new Uint8Array(70_000).map((_, i) => i % 251), small = new TextEncoder().encode("[Theme]\r\n");
    const b = cabinet([{ name: "cloud-nine.theme", data: small }, { name: "DesktopBackground\\wallpaper.jpg", data: big }], new Date(2026, 11, 10, 12, 30, 8));
    const r = readCab(b);
    expect(r.head).toMatchObject({ sig: "MSCF", size: b.length, minor: 3, major: 1, folders: 1, files: 2 });
    expect(r.end).toBe(b.length);
    expect(r.folder.compress).toBe(0);
    expect(r.sizes.every((n) => n <= 32768)).toBe(true);
    expect(r.files.map((f) => [f.name, f.size, f.at, f.folder])).toEqual([["cloud-nine.theme", small.length, 0, 0], ["DesktopBackground\\wallpaper.jpg", big.length, small.length, 0]]);
    expect(Array.from(r.data.slice(0, small.length))).toEqual(Array.from(small));
    expect(Array.from(r.data.slice(small.length))).toEqual(Array.from(big));
    const v = new DataView(b.buffer), file0 = r.head.firstFile;
    expect(v.getUint16(file0 + 10, true)).toBe(((2026 - 1980) << 9) | (12 << 5) | 10); // the date, in the format's packed form
    expect(v.getUint16(file0 + 12, true)).toBe((12 << 11) | (30 << 5) | 4);
  });
});
