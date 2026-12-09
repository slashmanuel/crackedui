import { resolve, type ClockComponent, type Component, type DockComponent, type Theme, type UiFont } from "./schema/theme";
import { inBox, ratio, dockRect, type Rect } from "./dock-fit";
import { partOf } from "./shell-draw";
import { SCREEN, type Screen } from "./frame";
import { fromHsl, toHsl } from "./moods";
import { PART_NAME } from "./inside";
import { WIDGET_NAME } from "./schema/widgets";

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

/*
 * Look check: what makes a theme look "off" to people without a designer's eye (user research, pain point 12), measured, not guessed.
 * Text and icons are checked against what is really behind them: the wallpaper as the preview draws it, at a tenth of the size.
 * Each problem comes with one fix that changes the least it can, so one press is one undo step and the rest of the theme stays as it was.
 */
export const FONT_NAME: Record<UiFont, string> = { system: "Segoe UI", rounded: "Nunito", serif: "Georgia", mono: "Cascadia Code", tech: "Bahnschrift", display: "Playfair Display", handwritten: "Caveat", condensed: "Oswald", modern: "Space Grotesk", geometric: "Outfit" };

export type Fix = { label: string; did: string; apply: (t: Theme) => void };
export type Finding = { id: "clock" | "dock" | "taskbar" | "widgets" | "fonts" | "accents"; ok: boolean; say: string; fix?: Fix };

/* ---------- colour ---------- */
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const mix = (a: number[], b: number[], part: number) => a.map((v, i) => v * part + b[i] * (1 - part));
/** Shown as the edit bar shows it: 2.98 reads 2.9, never 3. */
export const said = (r: number) => `${(Math.floor(r * 10) / 10).toFixed(1)}:1`;
const LIGHT = "#ffffff", DARK = "#14161a";
const NEAR_HUE = 30; // degrees: closer than this to a palette colour reads as the same colour
const TEXT = 4.5, BIG_TEXT = 3, ICONS = 3; // WCAG: body text, large text (the clock's time), and graphics

/** The contrast that 80% of the pixels behind something reach: a busy patch of picture counts, a few stray pixels don't. */
export function mostlyReaches(color: string, px: number[][]): number {
  if (!px.length) return Infinity;
  const c = rgb(color), all = px.map((p) => ratio(c, p)).sort((a, b) => a - b);
  return all[Math.floor(all.length * 0.2)];
}

/** The nearest colour of the same hue and saturation that reaches `need` against `bg`, going lighter or darker, whichever is closer. Null if neither gets there. */
export function standOut(hex: string, bg: number[], need: number): string | null {
  if (ratio(rgb(hex), bg) >= need) return hex;
  const [h, s, l] = toHsl(hex);
  for (let k = 1; k <= 50; k++) for (const dir of [1, -1]) {
    const nl = l + dir * k * 0.02;
    if (nl < 0 || nl > 1) continue;
    const c = fromHsl([h, s, nl]);
    if (ratio(rgb(c), bg) >= need) return c;
  }
  return null;
}

const NAMES: [number, string][] = [[15, "Red"], [40, "Orange"], [65, "Yellow"], [100, "Lime"], [150, "Green"], [185, "Teal"], [210, "Cyan"], [250, "Blue"], [280, "Indigo"], [320, "Violet"], [345, "Pink"], [360, "Red"]];
/** The colour family a person would name ("Blue" for light, deep and plain blue alike), or null for a grey. */
const family = (hex: string) => { const [h, s] = toHsl(hex); return s < 0.12 ? null : NAMES.find(([end]) => h < end)![1]; };
/** A plain colour name for screen readers: "Deep blue", "Light teal". */
export function colourName(hex: string): string {
  const [h, s, l] = toHsl(hex);
  if (s < 0.12) return l > 0.7 ? "Light grey" : l < 0.3 ? "Dark grey" : "Grey";
  const name = NAMES.find(([end]) => h < end)![1];
  return l > 0.68 ? `Light ${name.toLowerCase()}` : l < 0.38 ? `Deep ${name.toLowerCase()}` : name;
}

/* ---------- where things sit on the 1280 × 720 screen ---------- */
/** The clock's box as the preview draws it: the time at 44 px (or 46% of a set height), the date under it at a third of that. */
export function clockRect(t: Theme, s: Screen = SCREEN): Rect | null {
  const c = t.components.find((x): x is ClockComponent => x.type === "clock");
  if (!c) return null;
  const f = c.frame, size = f.height === "auto" ? 44 : f.height * 0.46;
  const w = f.width === "auto" ? size * (c.props.showDate ? 4.2 : 2.7) : f.width, h = f.height === "auto" ? size * (c.props.showDate ? 1.5 : 1) : f.height;
  const [v, hz] = f.anchor === "center" ? ["center", "center"] : f.anchor.split("-");
  const x = hz === "left" ? f.x : hz === "right" ? s.w + f.x - w : s.w / 2 + f.x - w / 2;
  const y = v === "top" ? f.y : v === "bottom" ? s.h + f.y - h : s.h / 2 + f.y - h / 2;
  return { x, y, w, h };
}
export const taskbarRect = (t: Theme, s: Screen = SCREEN): Rect | null => {
  const b = partOf(t, "taskbar");
  return b ? { x: 0, y: b.props.position === "top" ? 0 : s.h - b.props.height, w: s.w, h: b.props.height } : null;
};
const avg = (px: number[][]) => (px.length ? [0, 1, 2].map((c) => px.reduce((n, p) => n + p[c], 0) / px.length) : null);

/* ---------- changing a colour everywhere it is used ---------- */
/** Point a style field at a new colour: through its token when it links to one (so every part on that token follows, and any part
 *  holding the old colour as a plain value too), otherwise on this part alone. */
function recolour(t: Theme, part: Component, field: string, next: string) {
  const style = part.style as Record<string, string>, raw = style[field], link = /^\{color\.([a-z0-9-]+)\}$/i.exec(raw);
  if (!link) { style[field] = next; return; }
  const before = t.designTokens.color[link[1]];
  t.designTokens.color[link[1]] = next;
  for (const c of t.components) for (const [k, v] of Object.entries(c.style)) if (typeof v === "string" && v.toLowerCase() === before.toLowerCase()) (c.style as Record<string, unknown>)[k] = next;
}
/** Text colour on one part only: white or near-black, whichever stands out more, so a shared text token isn't changed for everything. */
const ownText = (part: Component, field: string, colour: string) => { (part.style as Record<string, string>)[field] = colour; };
const better = (bg: number[] | number[][]) => {
  const score = (c: string) => (Array.isArray(bg[0]) ? mostlyReaches(c, bg as number[][]) : ratio(rgb(c), bg as number[]));
  const [a, b] = [score(LIGHT), score(DARK)];
  return a >= b ? { colour: LIGHT, word: "white", r: a } : { colour: DARK, word: "near-black", r: b };
};

/* ---------- the checks ---------- */
/** Everything the look check finds for a theme. `s` is the screen's wallpaper at a tenth of the size, or null where it can't be read:
 *  then the clock and dock aren't judged (no guessing), and panels are judged against their own colour. */
export function findings(t: Theme, s: ImageData | null): Finding[] {
  const out: Finding[] = [];
  const behind = (r: Rect | null) => (s && r ? inBox(s, r) : []);

  // the clock's time is large text, so 3:1; it is measured against the patch of picture under it
  const clock = t.components.find((x): x is ClockComponent => x.type === "clock"), cr = clockRect(t);
  if (clock && cr && s) {
    const px = behind(cr), colour = resolve(t, clock.style.color);
    if (px.length && isHex(colour)) {
      const now = mostlyReaches(colour, px);
      if (now >= BIG_TEXT) out.push({ id: "clock", ok: true, say: `The clock is easy to read on its part of the picture (${said(now)}).` });
      else {
        const b = better(px);
        out.push({ id: "clock", ok: false, say: `The clock is hard to read on its part of the picture (${said(now)}, it needs ${BIG_TEXT}:1).`,
          ...(b.r > now && { fix: { label: `Make the clock ${b.word}`, did: "Made the clock easier to read", apply: (d) => { const c = d.components.find((x) => x.id === clock.id); if (c) ownText(c, "color", b.colour); } } }) });
        if (b.r < BIG_TEXT) out[out.length - 1].say += " The picture is busy there, so moving the clock in Studio helps most.";
      }
    }
  }

  // dock icons in the accent, on the dock's surface drawn at 80% over the picture
  const dock = t.components.find((x): x is DockComponent => x.type === "dock");
  if (dock && s) {
    const under = avg(behind(dockRect(t))), accent = resolve(t, dock.style.accent), surface = resolve(t, dock.style.background);
    if (under && isHex(accent) && isHex(surface)) {
      const bg = mix(rgb(surface), under, 0.8), now = ratio(rgb(accent), bg);
      if (now >= ICONS) out.push({ id: "dock", ok: true, say: `The dock's icons stand out (${said(now)}).` });
      else {
        const next = standOut(accent, bg, ICONS);
        out.push({ id: "dock", ok: false, say: `The dock's icons barely show (${said(now)}, they need ${ICONS}:1).`,
          ...(next && { fix: { label: toHsl(next)[2] > toHsl(accent)[2] ? "Lighten the accent" : "Deepen the accent", did: "Made the dock icons stand out", apply: (d) => { const p = d.components.find((x) => x.id === dock.id); if (p) recolour(d, p, "accent", next); } } }) });
      }
    }
  }

  // taskbar labels on the bar, drawn at 85% over the picture
  const bar = partOf(t, "taskbar"), br = taskbarRect(t);
  if (bar && br) {
    const text = resolve(t, bar.style.text), fill = resolve(t, bar.style.background), under = avg(behind(br));
    if (isHex(text) && isHex(fill)) {
      const bg = under ? mix(rgb(fill), under, 0.85) : rgb(fill), now = ratio(rgb(text), bg);
      if (now >= TEXT) out.push({ id: "taskbar", ok: true, say: `The taskbar's text is easy to read (${said(now)}).` });
      else {
        const b = better(bg);
        out.push({ id: "taskbar", ok: false, say: `The taskbar's text is hard to read (${said(now)}, it needs ${TEXT}:1).`,
          ...(b.r > now && { fix: { label: `Make its text ${b.word}`, did: "Made the taskbar text easier to read", apply: (d) => { const p = partOf(d, "taskbar"); if (p) ownText(p, "text", b.colour); } } }) });
      }
    }
  }

  // widget text on the widget's own panel (drawn at 95%, so the picture barely shows through)
  const all = t.components.filter((c) => c.type === "widget"), text = (w: Component) => resolve(t, (w.style as Record<string, string>).text), fill = (w: Component) => resolve(t, (w.style as Record<string, string>).background);
  const low = all.filter((w) => isHex(text(w)) && isHex(fill(w)) && ratio(rgb(text(w)), rgb(fill(w))) < TEXT);
  const mendable = low.filter((w) => better(rgb(fill(w))).r >= TEXT); // a mid-grey panel: neither white nor black text gets to 4.5:1
  if (low.length) {
    const n = low.length === 1 ? "one widget" : `${low.length} widgets`;
    out.push({ id: "widgets", ok: false, say: `Text on ${n} is hard to read (under ${TEXT}:1 on ${low.length === 1 ? "its" : "their"} panel).${mendable.length < low.length ? ` ${mendable.length ? "Some panels are" : low.length === 1 ? "Its panel is" : "Their panels are"} a middle shade that no text colour reads well on, so change the panel colour on the Widgets page.` : ""}`,
      ...(mendable.length > 0 && { fix: { label: mendable.length === 1 ? "Fix the text colour on one widget" : `Fix the text colour on ${mendable.length} widgets`, did: "Made the widget text easier to read", apply: (d: Theme) => {
        for (const w of mendable) { const p = d.components.find((x) => x.id === w.id); if (p) ownText(p, "text", better(rgb(resolve(d, (p.style as Record<string, string>).background))).colour); }
      } } }) });
  } else if (all.length) out.push({ id: "widgets", ok: true, say: `Widget text is easy to read.` });

  // fonts: the clock, launcher and widgets each pick one; more than two reads as mismatched
  const fonted = t.components.filter((c) => "font" in c.style), used = fonted.map((c) => resolve(t, (c.style as Record<string, string>).font) as UiFont);
  const count = new Map<UiFont, number>(); used.forEach((f) => count.set(f, (count.get(f) ?? 0) + 1));
  if (count.size > 2) {
    const clockFont = clock ? (resolve(t, clock.style.font) as UiFont) : used[0];
    const keep = [...count].sort((a, b) => b[1] - a[1] || (a[0] === clockFont ? -1 : b[0] === clockFont ? 1 : 0))[0][0];
    const names = [...count.keys()].map((f) => FONT_NAME[f]);
    out.push({ id: "fonts", ok: false, say: `It uses ${count.size} fonts: ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}. A theme looks calmer with one or two.`,
      fix: { label: `Use ${FONT_NAME[keep]} for all of them`, did: `Used ${FONT_NAME[keep]} for the clock, launcher and widgets`, apply: (d) => {
        const token = Object.entries(d.designTokens.typography).find(([, f]) => f === keep)?.[0];
        for (const c of d.components) if ("font" in c.style) (c.style as Record<string, string>).font = token ? `{typography.${token}}` : keep;
      } } });
  } else if (count.size) out.push({ id: "fonts", ok: true, say: count.size === 1 ? `One font, ${FONT_NAME[used[0]]}, throughout.` : `Two fonts, ${[...count.keys()].map((f) => FONT_NAME[f]).join(" and ")}.` });

  // accents: a part unlinked from the palette (Studio lets it take its own) in a hue the palette has nowhere near. A palette with
  // many colours is a choice (Catppuccin gives each widget its own), so only colours from outside it count. Hue distance, not
  // named bands, so a colour a few degrees off a palette colour is never called a mismatch.
  const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
  const tinted = (hex: string) => toHsl(hex)[1] >= 0.12; // greys aren't accents
  const palette = Object.values(t.designTokens.color).filter(isHex), hues = palette.filter(tinted).map((v) => toHsl(v)[0]);
  const stray = hues.length ? t.components.filter((c) => {
    const raw = (c.style as Record<string, string>).accent;
    return isHex(raw) && tinted(raw) && !palette.some((v) => v.toLowerCase() === raw.toLowerCase()) && hues.every((h) => hueGap(h, toHsl(raw)[0]) > NEAR_HUE);
  }) : [];
  if (stray.length) {
    const name = (c: Component) => (c.type === "widget" ? `the ${WIDGET_NAME[c.props.kind]} widget` : `the ${PART_NAME[c.type].toLowerCase()}`);
    const list = (xs: string[]) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
    const named = [...new Set(stray.map((c) => family((c.style as Record<string, string>).accent)!.toLowerCase()))];
    const who = list(stray.map(name)), one = stray.length === 1, accent = t.designTokens.color.accent;
    const say = (one ? `The ${named[0]} accent on ${who} matches none of the theme's colours, so it can look out of place.`
      : `${cap(who)} have accents that match none of the theme's colours (${list(named)}), so they can look out of place.`)
      + (isHex(accent) ? "" : ` Pick ${one ? "its colour" : "their colours"} in Studio.`);
    const where = one ? who : `${stray.length} parts`;
    out.push({ id: "accents", ok: false, say, ...(isHex(accent) && { fix: { label: `Use the theme's accent on ${where}`, did: `Used the theme's accent on ${where}`, apply: (d) => {
      for (const c of d.components) if (stray.some((x) => x.id === c.id)) (c.style as Record<string, string>).accent = "{color.accent}";
    } } }) });
  }

  return out;
}

/* ---------- accents from the wallpaper ---------- */
/** Up to five accents taken from the picture's own colours, most present first, each made to reach 3:1 on the dock as the dock
 *  check measures it. Empty for a picture with almost no colour in it (ink on paper, a grey photo). */
export function wallAccents(t: Theme, s: ImageData): string[] {
  const BINS = 24, weight = new Array(BINS).fill(0), sum = Array.from({ length: BINS }, () => [0, 0, 0]);
  let colourful = 0;
  for (let i = 0; i < s.data.length; i += 4) {
    const p = [s.data[i], s.data[i + 1], s.data[i + 2]], [h, sat, l] = toHsl("#" + p.map((v) => v.toString(16).padStart(2, "0")).join(""));
    if (sat < 0.2 || l < 0.12 || l > 0.92) continue;
    const b = Math.floor(h / (360 / BINS)) % BINS, w = sat * (1 - Math.abs(l - 0.5));
    weight[b] += w; colourful++;
    for (let c = 0; c < 3; c++) sum[b][c] += p[c] * w;
  }
  if (colourful < (s.data.length / 4) * 0.04) return [];
  const total = weight.reduce((a, b) => a + b, 0), picked: number[] = [];
  for (const b of weight.map((w, i) => [w, i]).sort((a, c) => c[0] - a[0]).map(([, i]) => i)) {
    if (picked.length === 5 || weight[b] < total * 0.03) break;
    if (picked.some((p) => Math.min(Math.abs(p - b), BINS - Math.abs(p - b)) < 2)) continue; // at least 30° from one already taken
    picked.push(b);
  }
  const dock = t.components.find((x): x is DockComponent => x.type === "dock"), surface = dock ? resolve(t, dock.style.background) : t.designTokens.color.surface;
  const under = dock ? avg(inBox(s, dockRect(t))) : null, bg = isHex(surface) ? (under ? mix(rgb(surface), under, 0.8) : rgb(surface)) : [0, 0, 0];
  const out: string[] = [];
  for (const b of picked) {
    const c = sum[b].map((v) => v / weight[b]), [h, sat, l] = toHsl("#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""));
    const tidy = fromHsl([h, Math.min(0.85, Math.max(0.35, sat)), Math.min(0.72, Math.max(0.35, l))]); // vivid enough to read as an accent, never neon
    const ok = standOut(tidy, bg, ICONS);
    if (ok && !out.includes(ok)) out.push(ok);
  }
  return out;
}

/** Names for a row of swatches, each one different: two that would both be "Green" also say their colour code. */
export const swatchNames = (hexes: string[]) => { const names = hexes.map(colourName); return names.map((n, i) => (names.indexOf(n) !== names.lastIndexOf(n) ? `${n}, ${hexes[i]}` : n)); };

/** Use a colour from the wallpaper as the accent: the dock's accent and everything that follows it. */
export function takeAccent(t: Theme, hex: string) {
  const dock = t.components.find((x): x is DockComponent => x.type === "dock");
  if (dock) recolour(t, dock, "accent", hex);
  else t.designTokens.color.accent = hex;
}
