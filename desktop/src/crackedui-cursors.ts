import { CURSOR_ROLES, type Theme } from "./schema/theme";
import { assign, MAX_FILES, useFiles, type Kept, type Stored } from "./files";
import { useDraft } from "./theme-state";
import { nameChange } from "./change-words";
import { useLibrary } from "./library";

/*
 * CrackedUI's own cursor set: all 13 pointer shapes, drawn in code as glass in one of three finishes, each with a rim that reads on any wallpaper.
 * Each one is a real .cur file (32 and 48 px, 32-bit with alpha), so it goes through the same checks and storage as a cursor you bring in.
 */
type Role = (typeof CURSOR_ROLES)[number];
type Part = { d: string; line?: true };
type Shape = { hot: [number, number]; parts: Part[]; badge?: "?" | "spin" };

export const BLUE = "#2d6bf3"; // --accent-fill, the cloud's blue
const ARROW: Part = { d: "M6 3.5 L6 23 L10.6 18.9 L13.8 26.2 L16.9 24.9 L13.8 17.7 L20 17.6 Z" }; // slim, with a sharp tip
const ring = (cx: number, cy: number, r: number) => `M${cx} ${cy - r} A${r} ${r} 0 1 1 ${cx - r} ${cy}`; // three quarters of a circle
// drawn on a 32 × 32 grid; hot is the point that clicks
export const SHAPES: Record<Role, Shape> = {
  arrow: { hot: [6, 4], parts: [ARROW] },
  help: { hot: [6, 4], parts: [ARROW], badge: "?" },
  working: { hot: [6, 4], parts: [ARROW], badge: "spin" },
  busy: { hot: [16, 16], parts: [{ d: ring(16, 16, 9), line: true }] },
  precision: { hot: [16, 16], parts: [{ d: "M16 5 V12 M16 20 V27 M5 16 H12 M20 16 H27", line: true }, { d: "M17.5 16 A1.5 1.5 0 1 1 14.5 16 A1.5 1.5 0 1 1 17.5 16 Z" }] },
  text: { hot: [16, 16], parts: [{ d: "M12 6 H20 M12 26 H20 M16 6 V26", line: true }] },
  unavailable: { hot: [16, 16], parts: [{ d: "M25 16 A9 9 0 1 1 7 16 A9 9 0 1 1 25 16 M9.6 9.6 L22.4 22.4", line: true }] },
  "resize-vertical": { hot: [16, 16], parts: [{ d: "M16 5 V27 M11 10 L16 5 L21 10 M11 22 L16 27 L21 22", line: true }] },
  "resize-horizontal": { hot: [16, 16], parts: [{ d: "M5 16 H27 M10 11 L5 16 L10 21 M22 11 L27 16 L22 21", line: true }] },
  "resize-diagonal-1": { hot: [16, 16], parts: [{ d: "M8 8 L24 24 M8 15 V8 H15 M17 24 H24 V17", line: true }] },
  "resize-diagonal-2": { hot: [16, 16], parts: [{ d: "M24 8 L8 24 M17 8 H24 V15 M8 17 V24 H15", line: true }] },
  move: { hot: [16, 16], parts: [{ d: "M16 4 V28 M4 16 H28 M12 8 L16 4 L20 8 M12 24 L16 28 L20 24 M8 12 L4 16 L8 20 M24 12 L28 16 L24 20", line: true }] },
  link: { hot: [14, 3], parts: [{ d: "M12 5 A2 2 0 0 1 16 5 V14 H17 A2 2 0 0 1 21 14 V15 A2 2 0 0 1 25 15 V22.5 C25 25.5 22.5 28 19.5 28 H15.5 C13.5 28 12 27 11 25.5 L7 19.5 A2 2 0 0 1 10 16.9 L12 18.9 Z" }] },
};

/** The three finishes: clear white glass, dark navy glass, or glass tinted with the theme's own accent. */
export type Finish = "frost" | "ink" | "tint";
export const FINISHES: { v: Finish; label: string; file: string }[] = [{ v: "frost", label: "Frost", file: "Frost" }, { v: "ink", label: "Ink", file: "Ink" }, { v: "tint", label: "Theme colour", file: "Tint" }];
type Look = { hair?: string; top: string; bottom: string; rim: string; line: string; shine: number; edge: string; badge: string; mark: string };
const rgb = (hex: string) => /^#[0-9a-f]{6}$/i.test(hex) ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : [45, 107, 243]; // a token link falls back to the cloud's blue
const mix = (c: number[], to: number, t: number) => c.map((x) => Math.round(x + (to - x) * t)).join(", ");
export function look(finish: Finish, accent = BLUE): Look {
  const a = rgb(accent);
  if (finish === "frost") return { top: "rgba(255, 255, 255, 0.97)", bottom: "rgba(222, 231, 246, 0.93)", rim: "rgba(15, 23, 42, 0.86)", line: "rgba(15, 23, 42, 0.86)", shine: 0.55, edge: "rgba(255, 255, 255, 0.9)", badge: BLUE, mark: "#fff" };
  if (finish === "ink") return { hair: "rgba(15, 23, 42, 0.6)", top: "rgba(58, 66, 92, 0.96)", bottom: "rgba(10, 14, 28, 0.97)", rim: "rgba(255, 255, 255, 0.92)", line: "rgba(255, 255, 255, 0.92)", shine: 0.28, edge: "rgba(255, 255, 255, 0.22)", badge: BLUE, mark: "#fff" };
  return { hair: "rgba(15, 23, 42, 0.55)", top: `rgba(${mix(a, 255, 0.5)}, 0.95)`, bottom: `rgba(${mix(a, 0, 0.18)}, 0.97)`, rim: "rgba(255, 255, 255, 0.95)", line: "rgba(255, 255, 255, 0.95)", shine: 0.5, edge: "rgba(255, 255, 255, 0.45)", badge: "#fff", mark: `rgb(${mix(a, 0, 0.18)})` };
}

/** Draw one shape at `px` pixels on a canvas context, in one finish. */
export function drawShape(g: CanvasRenderingContext2D, role: Role, px: number, finish: Finish = "frost", accent = BLUE) {
  const s = SHAPES[role], k = px / 32, L = look(finish, accent);
  g.clearRect(0, 0, px, px); g.save(); g.scale(k, k); g.lineJoin = "round"; g.lineCap = "round";
  // a cursor can't blur what's behind it, so the glass is drawn: a light top settling into a deeper bottom, slightly see-through
  const body = g.createLinearGradient(0, 3, 0, 29); body.addColorStop(0, L.top); body.addColorStop(1, L.bottom);
  const shine = g.createLinearGradient(0, 2, 0, 16); shine.addColorStop(0, `rgba(255, 255, 255, ${L.shine})`); shine.addColorStop(1, "rgba(255, 255, 255, 0)");
  const paint = (p: Part) => {
    const path = new Path2D(p.d);
    // the rim, lifted by a soft shadow: dark on the light finish, light on the others, so it reads on any wallpaper
    // a light rim also gets a dark hairline outside it, so it doesn't melt into a white page
    g.save(); g.shadowColor = "rgba(8, 15, 40, 0.42)"; g.shadowBlur = 2.4 * k; g.shadowOffsetY = 1.1 * k;
    if (L.hair) { g.strokeStyle = L.hair; g.lineWidth = p.line ? 5.6 : 3.1; g.stroke(path); g.restore(); g.save(); }
    g.strokeStyle = p.line ? L.line : L.rim; g.lineWidth = p.line ? 4.4 : 1.9; g.stroke(path); g.restore();
    if (p.line) { // a slim glass tube with a thin light along its top
      g.strokeStyle = body; g.lineWidth = 2.6; g.stroke(path);
      g.save(); g.translate(0, -0.5); g.strokeStyle = `rgba(255, 255, 255, ${L.shine})`; g.lineWidth = 0.7; g.stroke(path); g.restore();
      return;
    }
    g.fillStyle = body; g.fill(path);
    g.save(); g.clip(path); g.fillStyle = shine; g.fillRect(0, 0, 32, 16); // the shine stays inside the shape
    g.strokeStyle = L.edge; g.lineWidth = 1; g.stroke(path); g.restore(); // an inner edge catching light
  };
  s.parts.forEach(paint);
  if (s.badge === "?") {
    const dot = new Path2D("M27.5 23 A4.5 4.5 0 1 1 18.5 23 A4.5 4.5 0 1 1 27.5 23 Z");
    g.save(); g.shadowColor = "rgba(8, 15, 40, 0.42)"; g.shadowBlur = 2 * k; if (L.hair) { g.strokeStyle = L.hair; g.lineWidth = 3.1; g.stroke(dot); } g.restore();
    g.strokeStyle = L.rim; g.lineWidth = 1.9; g.stroke(dot);
    g.fillStyle = L.badge; g.fill(dot);
    g.fillStyle = L.mark; g.font = "700 7px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", 23, 23.4);
  }
  if (s.badge === "spin") paint({ d: ring(23, 23, 4), line: true });
  g.restore();
}

/** A .cur file: one 32-bit image with alpha per size, each with its own hotspot. `rgba` is top-down, straight alpha, as getImageData gives it. */
export function encodeCur(images: { px: number; hot: [number, number]; rgba: Uint8ClampedArray }[]): Uint8Array<ArrayBuffer> {
  const mask = (px: number) => Math.ceil(px / 32) * 4 * px; // the 1-bit AND mask, rows padded to 4 bytes; all clear, alpha does the work
  const sizes = images.map(({ px }) => 40 + px * px * 4 + mask(px));
  const out = new Uint8Array(6 + 16 * images.length + sizes.reduce((a, b) => a + b, 0)), v = new DataView(out.buffer);
  v.setUint16(2, 2, true); v.setUint16(4, images.length, true); // type 2: a cursor
  let at = 6 + 16 * images.length;
  images.forEach(({ px, hot, rgba }, i) => {
    const e = 6 + 16 * i, k = px / 32;
    out[e] = px % 256; out[e + 1] = px % 256;
    v.setUint16(e + 4, Math.round(hot[0] * k), true); v.setUint16(e + 6, Math.round(hot[1] * k), true);
    v.setUint32(e + 8, sizes[i], true); v.setUint32(e + 12, at, true);
    v.setUint32(at, 40, true); v.setInt32(at + 4, px, true); v.setInt32(at + 8, px * 2, true); // height counts the mask too
    v.setUint16(at + 12, 1, true); v.setUint16(at + 14, 32, true); v.setUint32(at + 20, px * px * 4 + mask(px), true);
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { // bottom-up rows, BGRA
      const src = (y * px + x) * 4, dst = at + 40 + ((px - 1 - y) * px + x) * 4;
      out[dst] = rgba[src + 2]; out[dst + 1] = rgba[src + 1]; out[dst + 2] = rgba[src]; out[dst + 3] = rgba[src + 3];
    }
    at += sizes[i];
  });
  return out;
}

const PREFIX = "CrackedUI"; // every set's files carry it, which is how a new set finds the old one to replace
const NAMES: Record<Role, string> = {
  arrow: "Normal select", help: "Help select", working: "Working in background", busy: "Busy", precision: "Precision select", text: "Text select",
  unavailable: "Unavailable", "resize-vertical": "Vertical resize", "resize-horizontal": "Horizontal resize", "resize-diagonal-1": "Diagonal resize 1",
  "resize-diagonal-2": "Diagonal resize 2", move: "Move", link: "Link select",
};

/** Make the 13 files in one finish. Null when this window can't draw. */
export function makeSet(finish: Finish = "frost", accent = BLUE): File[] | null {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  return CURSOR_ROLES.map((role) => {
    const images = [32, 48].map((px) => { c.width = c.height = px; drawShape(g, role, px, finish, accent); return { px, hot: SHAPES[role].hot, rgba: g.getImageData(0, 0, px, px).data }; });
    return new File([encodeCur(images)], `${PREFIX} ${NAMES[role]}.cur`, { type: "image/x-icon" });
  });
}

const sha = async (f: File) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await f.arrayBuffer()))].map((x) => x.toString(16).padStart(2, "0")).join("");

/* Undo history lasts this session, so the files a new set replaced are kept here for the session too. When the theme names one again
 * (Undo, Redo, or opening a version), it goes straight back into your cursors instead of showing as missing. */
const replaced = new Map<string, Stored>(), putting = new Set<string>();
function restore(assets: Theme["assets"]) {
  for (const a of assets) {
    const f = a.kind === "cursor" && !putting.has(a.sha256) && replaced.get(a.sha256);
    if (!f) continue;
    putting.add(f.sha256); // kept until it's really stored, so a failed put-back can try again on the next change
    void useFiles.getState().putBack(f).then((ok) => { putting.delete(f.sha256); if (ok) replaced.delete(f.sha256); });
  }
}
useDraft.subscribe((s) => restore(s.draft.assets));

/* The files the app drew, remembered by hash, so a new set only ever replaces those: a file of yours named "CrackedUI Busy.cur" is safe. */
const MADE_KEY = "crackedui.cursor-made";
const made = (): Set<string> => { try { const v = JSON.parse(localStorage.getItem(MADE_KEY) ?? "[]"); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); } };
const remember = (hashes: string[]) => { try { localStorage.setItem(MADE_KEY, JSON.stringify([...new Set([...made(), ...hashes])])); } catch { /* blocked storage: the old set stays in your list */ } };

/** The CrackedUI cursors a new set replaces: drawn by the app, not in the new set, and not used by a saved theme. */
export const staleCursors = (items: Kept[], fresh: Set<string>, saved: Set<string>, drawn: Set<string>) =>
  items.filter((f) => f.kind === "cursor" && drawn.has(f.sha256) && !fresh.has(f.sha256) && !saved.has(f.sha256));

/** Give every pointer shape its CrackedUI cursor in one finish, as one undo step, and delete the CrackedUI cursors it replaces.
 *  A file a saved theme still uses is kept, so nothing in your library loses its cursor. */
export async function applyCrackedUISet(edit: (fn: (d: Theme) => void) => void, finish: Finish = "frost", accent = BLUE): Promise<string> {
  const files = makeSet(finish, accent);
  if (!files) return "This window can't draw the CrackedUI cursors.";
  const hashes = await Promise.all(files.map(sha)), have = new Set(useFiles.getState().items.map((f) => f.sha256));
  const room = MAX_FILES - have.size, need = new Set(hashes.filter((h) => !have.has(h))).size;
  if (need > room) return `The CrackedUI cursors need ${need} free places and there ${room === 1 ? "is 1" : `are ${Math.max(room, 0)}`}. Delete some cursors, sounds or icons and try again.`; // checked first, so a full list never ends up half swapped
  remember(hashes);
  await useFiles.getState().add(files, "cursor");
  const items = useFiles.getState().items, kept = hashes.map((h) => items.find((f) => f.sha256 === h));
  if (kept.some((k) => !k)) return "Not every CrackedUI cursor could be stored. This computer's storage for the app may be full.";
  const name = FINISHES.find((f) => f.v === finish)!.label;
  edit((d) => { const before = structuredClone(d); CURSOR_ROLES.forEach((role, i) => assign(d, "cursor", role, kept[i]!)); nameChange(before, d, `Used the ${name} CrackedUI cursors`); });
  const fresh = new Set(hashes), saved = new Set(useLibrary.getState().items.flatMap((s) => [s.theme, ...s.versions.map((v) => v.theme)]).flatMap((t) => t.assets.map((x) => x.sha256)));
  const old = staleCursors(useFiles.getState().items, fresh, saved, made());
  const gone = (await Promise.all(old.map((f) => useFiles.getState().remove(f.sha256)))).filter((f): f is Stored => !!f);
  for (const f of gone) replaced.set(f.sha256, f);
  restore(useDraft.getState().draft.assets); // an Undo pressed while they were being deleted gets its files back too
  return `Every pointer shape now uses the ${name} CrackedUI cursors.${gone.length ? ` Replaced the ${gone.length} CrackedUI cursors from before.` : ""}`;
}
