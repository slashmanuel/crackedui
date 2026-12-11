import { useEffect, useState } from "react";
import { resolve, type DockComponent, type Theme } from "./schema/theme";
import { partOf, taskbarLift } from "./shell-draw";
import { useWallUrl } from "./pictures";
import { SCREEN, type Screen } from "./frame";

/*
 * The dock as it really sits on the screen the previews draw (1280 × 720 unless Screen fit picks another):
 * - a dock on the left or right never runs off the screen: its icons shrink to fit the height left;
 * - its icons are checked against what is really behind them, the wallpaper under the dock seen through the dock's 80% surface.
 * Kept apart from customize.tsx so the edit bar can use it without an import loop.
 */
export type Rect = { x: number; y: number; w: number; h: number };
const W = 1280, H = 720, dockOf = (t: Theme) => t.components.find((c): c is DockComponent => c.type === "dock")!;
const onSide = (t: Theme) => /(left|right)$/.test(dockOf(t).frame.anchor);

/** The icon size the dock is drawn at, how many slots it shows, and (for a side dock) how far it moves off a taskbar's way.
 *  A side dock keeps 16 px clear of the screen's ends and of a taskbar, wherever its y puts it; the theme's icon size is kept. */
export function dockIcons(t: Theme, s: Screen = SCREEN) {
  const d = dockOf(t), slots = Math.max(d.props.pinned.length, 5), side = onSide(t); // the format allows 24 pinned apps at most
  if (!side) return { side, slots, icon: d.props.iconSize, shift: 0 };
  const bar = partOf(t, "taskbar"), h = bar && !bar.props.autoHide ? bar.props.height : 0, top = 16 + (bar?.props.position === "top" ? h : 0), bottom = s.h - 16 - (bar?.props.position === "bottom" ? h : 0);
  const icon = Math.max(8, Math.min(d.props.iconSize, Math.floor((bottom - top - 22 - (slots - 1) * 10) / slots))); // 10 px padding and gaps, 1 px border
  const long = slots * icon + (slots - 1) * 10 + 22, want = s.h / 2 + d.frame.y - long / 2; // where the theme puts its top edge
  return { side, slots, icon, shift: Math.min(Math.max(want, top), bottom - long) - want }; // moved only as far as it takes to stay clear
}

/** The dock's box on the screen, as the preview draws it. */
export function dockRect(t: Theme, s: Screen = SCREEN): Rect {
  const f = dockOf(t).frame, { side, slots, icon, shift } = dockIcons(t, s), long = slots * icon + (slots - 1) * 10 + 22;
  if (!side) {
    const h = f.height === "auto" ? icon + 24 : f.height;
    const y = f.anchor.startsWith("top") ? f.y : f.anchor === "center" ? s.h / 2 + f.y - h / 2 : s.h + f.y - taskbarLift(t) - h;
    return { x: s.w / 2 + f.x - long / 2, y, w: long, h };
  }
  const w = icon + 24;
  return { x: f.anchor.endsWith("left") ? f.x : s.w + f.x - w, y: s.h / 2 + f.y + shift - long / 2, w, h: long };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: number[]) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast between two colours given as [r, g, b]. */
export const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// pictures that loaded, newest last; a failed or stuck load isn't kept, so the next change tries again
const pics = new Map<string, Promise<HTMLImageElement | null>>();
const picture = (url: string) => {
  let p = pics.get(url);
  if (!p) {
    pics.set(url, p = new Promise((ok) => {
      const i = new Image(), fail = () => { pics.delete(url); ok(null); }, late = setTimeout(fail, 10_000);
      i.crossOrigin = "anonymous"; // a picture from elsewhere can only be read if its server allows it
      i.onload = () => { clearTimeout(late); ok(i); };
      i.onerror = () => { clearTimeout(late); fail(); };
      i.src = url;
    }));
    if (pics.size > 8) pics.delete(pics.keys().next().value!); // a few wallpapers' worth, not every one ever opened
  }
  return p;
};
let canvas: HTMLCanvasElement | undefined;

/** The average colour inside a box of the screen: the wallpaper drawn as the theme fits it, at a tenth of the size (which also stands
 *  in for the dock's blur), over the background colour. Null where pixels can't be read. */
export async function under(t: Theme, url: string | null, r: Rect): Promise<number[] | null> {
  const s = await screenPixels(t, url);
  return s && average(s, r);
}

/** The whole screen's wallpaper as the preview draws it, at a tenth of the size (128 × 72), or null where pixels can't be read. */
export async function screenPixels(t: Theme, url: string | null, needPicture = false): Promise<ImageData | null> {
  const img = url ? await picture(url) : null;
  if (needPicture && !img) return null; // the picture didn't load: the background alone isn't its colours
  try { return paint(t, img, 0.1); } catch { return null; } // a picture from another site taints the canvas
}

/** Each pixel of a screen box, as [r, g, b], from the tenth-size screen; empty when none of the box is on the screen. */
export function inBox(s: ImageData, r: Rect): number[][] {
  const k = s.width / W, x0 = Math.max(0, Math.round(r.x * k)), y0 = Math.max(0, Math.round(r.y * k));
  const x1 = Math.min(s.width, Math.round((r.x + r.w) * k)), y1 = Math.min(s.height, Math.round((r.y + r.h) * k)), out: number[][] = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * s.width + x) * 4; out.push([s.data[i], s.data[i + 1], s.data[i + 2]]); }
  return out;
}
const average = (s: ImageData, r: Rect) => {
  const px = inBox(s, r);
  return px.length ? [0, 1, 2].map((c) => px.reduce((n, p) => n + p[c], 0) / px.length) : null; // none of it on screen, nothing to measure
};

function paint(t: Theme, img: HTMLImageElement | null, k: number): ImageData | null {
  canvas ??= Object.assign(document.createElement("canvas"), { width: W * k, height: H * k });
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.fillStyle = t.designTokens.color.background ?? "#000000";
  g.fillRect(0, 0, W * k, H * k);
  if (img?.naturalWidth) {
    const fit = t.displays[0].wallpaper.fit, iw = img.naturalWidth, ih = img.naturalHeight;
    if (fit === "tile") { // tiles start from the screen's centre, as the preview draws them
      const p = g.createPattern(img, "repeat"), mod = (a: number, b: number) => ((a % b) + b) % b;
      if (p?.setTransform) { p.setTransform(new DOMMatrix().scale(k).translate(mod((W - iw) / 2, iw), mod((H - ih) / 2, ih))); g.fillStyle = p; g.fillRect(0, 0, W * k, H * k); }
    } else {
      const s = fit === "cover" ? Math.max(W / iw, H / ih) : fit === "contain" ? Math.min(W / iw, H / ih) : 1;
      g.drawImage(img, ((W - iw * s) / 2) * k, ((H - ih * s) / 2) * k, iw * s * k, ih * s * k);
    }
  }
  return { width: W * k, height: H * k, data: g.getImageData(0, 0, W * k, H * k).data } as ImageData; // the size we drew, whatever the canvas reports
}

export const ICON_CONTRAST = 3; // WCAG's minimum for icons and other graphics

/** How well the dock's icons (the accent) stand out from what is behind them. Worked out when the theme changes, never per frame;
 *  null while a new answer is worked out, or where the pixels can't be read, so an old number never stands for a new theme. */
export function useDockContrast(t: Theme): number | null {
  const url = useWallUrl(t), d = dockOf(t), accent = resolve(t, d.style.accent), surface = resolve(t, d.style.background), rect = dockRect(t);
  const key = JSON.stringify([url, t.displays[0].wallpaper.fit, t.designTokens.color.background, rect, accent, surface]);
  const [out, setOut] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    setOut(null);
    under(t, url, rect).then((avg) => {
      if (live) setOut(avg && ratio(rgb(accent), rgb(surface).map((v, i) => v * 0.8 + avg[i] * 0.2))); // the dock's surface is drawn at 80%
    }, () => live && setOut(null));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- key holds everything the answer depends on
  return out;
}
