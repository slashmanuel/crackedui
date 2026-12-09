import { dockOf } from "./preview";
import { dockRect, ICON_CONTRAST, inBox, ratio, screenPixels } from "./dock-fit";
import { resolve, type Theme } from "./schema/theme";

/*
 * Colours from a wallpaper, for the accent. The picture is drawn small, as the theme fits it, and its pixels are sorted into
 * buckets by hue and lightness. The five biggest buckets are the swatches; the accent is the boldest of them that still reads at
 * 3:1 on the dock (the same check the theme check makes), nudged lighter or darker when none does.
 */

const hex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const rgbOf = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** [hue 0-360, saturation 0-1, lightness 0-1] */
export function hsl([r, g, b]: number[]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl([h, s, l]: number[]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => (v + m) * 255);
}
const vivid = (h: string) => { const [, s, l] = hsl(rgbOf(h)); return s * (1 - Math.abs(2 * l - 1)); };

/** Up to n colours that make up most of the picture, biggest share first. Greys only count when the picture has little colour. */
export function palette(px: number[][], n = 5): string[] {
  const buckets = new Map<string, { n: number; sum: number[] }>();
  for (const p of px) {
    const [h, s, l] = hsl(p);
    if (l < 0.04 || l > 0.97) continue; // near black or white: background, not a colour
    const key = s < 0.15 ? `grey${Math.floor(l * 4)}` : `${Math.floor(h / 30)}-${Math.floor(l * 3)}`;
    const b = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
    b.n++; p.forEach((v, i) => (b.sum[i] += v));
    buckets.set(key, b);
  }
  const all = [...buckets].map(([key, b]) => ({ grey: key.startsWith("grey"), n: b.n, c: b.sum.map((v) => v / b.n) })).sort((a, b) => b.n - a.n);
  const coloured = all.filter((b) => !b.grey && b.n >= px.length * 0.01); // a speck isn't the picture's colour
  const out: number[][] = [];
  for (const b of coloured.length ? coloured : all) {
    const [h, , l] = hsl(b.c);
    if (out.some((c) => { const [h2, , l2] = hsl(c); return Math.min(Math.abs(h - h2), 360 - Math.abs(h - h2)) < 20 && Math.abs(l - l2) < 0.2; })) continue; // too close to one already in
    out.push(b.c);
    if (out.length === n) break;
  }
  return out.map(hex);
}

/** The colour, made just light or dark enough to read at 3:1 on what's behind it (kept as it is when it already does). */
export function readable(colour: string, behind: number[]): string {
  const [h, s, l] = hsl(rgbOf(colour)), up = ratio([255, 255, 255], behind) >= ratio([0, 0, 0], behind); // lighten on dark, darken on light
  for (let i = 0; i <= 20; i++) {
    const c = hex(fromHsl([h, s, Math.max(0, Math.min(1, l + (up ? 1 : -1) * i * 0.05))]));
    if (ratio(rgbOf(c), behind) >= ICON_CONTRAST) return c;
  }
  return up ? "#ffffff" : "#000000";
}

/** The accent for these colours: the boldest one that reads on what's behind the dock, or the boldest made readable. */
export function pickAccent(colours: string[], behind: number[]): string | null {
  if (!colours.length) return null;
  const bold = [...colours].sort((a, b) => vivid(b) - vivid(a));
  return bold.find((c) => ratio(rgbOf(c), behind) >= ICON_CONTRAST) ?? readable(bold[0], behind);
}

/** A plain name for a colour, for screen readers: "Light blue", "Deep red", "Grey". */
export function colourName(colour: string): string {
  const [h, s, l] = hsl(rgbOf(colour));
  const shade = l > 0.7 ? "Light " : l < 0.3 ? "Deep " : "";
  if (s < 0.15) return l > 0.85 ? "White" : l < 0.12 ? "Black" : `${shade}grey`.replace(/^./, (c) => c.toUpperCase());
  const ranges: [number, string][] = [[15, "red"], [40, "orange"], [68, "yellow"], [85, "lime"], [150, "green"], [175, "teal"], [198, "cyan"], [250, "blue"], [275, "violet"], [300, "purple"], [340, "pink"], [361, "red"]];
  const name = ranges.find(([to]) => h < to)![1]; // uneven, as people name colours: blue covers far more hues than lime
  return (shade + name).replace(/^./, (c) => c.toUpperCase());
}

/** The swatches and the accent for a theme's wallpaper, or null where its pixels can't be read. */
export async function wallColours(t: Theme, url: string | null, known?: string[]): Promise<{ colours: string[]; accent: string } | null> {
  const s = url ? await screenPixels(t, url, true) : null;
  if (!s) return null;
  const under = inBox(s, dockRect(t)), surface = rgbOf(resolve(t, dockOf(t).style.background));
  const avg = under.length ? [0, 1, 2].map((i) => under.reduce((n, p) => n + p[i], 0) / under.length) : surface;
  const behind = surface.map((v, i) => v * 0.8 + avg[i] * 0.2); // the dock's surface is drawn at 80% over the picture
  // colours picked by eye when the picture has them; worked-out ones are made readable on the dock, like the hand-picked ones, and
  // two that end up with the same name ("Deep blue", "Deep blue") are one choice
  const colours = known ?? palette(inBox(s, { x: 0, y: 0, w: 1280, h: 720 })).map((c) => readable(c, behind)).filter((c, i, all) => all.findIndex((d) => colourName(d) === colourName(c)) === i);
  const accent = pickAccent(colours, behind);
  return accent ? { colours, accent } : null;
}
