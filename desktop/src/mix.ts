import { checkTheme, resolve, settleVersion, TEMPLATES, type Theme } from "./schema/theme";
import { templateById } from "./theme-state";
import { findings } from "./look-check";

/*
 * Mix and match: each part of the desktop comes from the template you pick for it.
 * The wallpaper's template is the base, so anything only it has (a taskbar, widgets) comes along with the picture.
 * Colours can follow the wallpaper: they're the ones picked by eye for that picture, so the mix still fits together.
 */
export const PARTS = ["wallpaper", "colours", "font", "dock", "clock"] as const;
export type Part = (typeof PARTS)[number];
export type Picks = Record<Part, string>;
export const FOLLOW = "wallpaper"; // colours "wallpaper": whatever template the wallpaper comes from

const known = (id: string) => (TEMPLATES.some((x) => x.metadata.id === id) ? id : TEMPLATES[0].metadata.id);
const fontOf = (id: string) => templateById(id).designTokens.typography.ui;
/** Picks the page can show: every id a template's, and the font named by the first template with that font, the one the Font row lists. */
export const tidy = (p: Picks): Picks => ({
  wallpaper: known(p.wallpaper), colours: p.colours === FOLLOW ? FOLLOW : known(p.colours), dock: known(p.dock), clock: known(p.clock),
  font: TEMPLATES.find((x) => fontOf(x.metadata.id) === fontOf(known(p.font)))!.metadata.id,
});
export const startPicks = (id = TEMPLATES[0].metadata.id): Picks => tidy({ wallpaper: id, colours: FOLLOW, font: id, dock: id, clock: id });
const colourFrom = (p: Picks) => (p.colours === FOLLOW ? p.wallpaper : p.colours);

export function mix(p: Picks): Theme {
  const t = structuredClone(templateById(p.wallpaper)), c = templateById(colourFrom(p)), f = templateById(p.font);
  const one = (id: string, type: "dock" | "clock") => structuredClone(templateById(id).components.find((x) => x.type === type) ?? t.components.find((x) => x.type === type));
  const tk = t.designTokens;
  // merged, not replaced: a part brought from another template may link a token only its own template had
  for (const s of [templateById(p.dock), templateById(p.clock)]) {
    tk.color = { ...s.designTokens.color, ...tk.color }; tk.radius = { ...s.designTokens.radius, ...tk.radius }; tk.typography = { ...s.designTokens.typography, ...tk.typography };
  }
  tk.color = { ...tk.color, ...c.designTokens.color };
  tk.radius = { ...tk.radius, ...c.designTokens.radius };
  tk.typography = { ...tk.typography, ...f.designTokens.typography };
  // a template without that part keeps the wallpaper template's own, or none
  t.components = [...t.components.filter((x) => x.type !== "dock" && x.type !== "clock"), ...[one(p.dock, "dock"), one(p.clock, "clock")].filter((x) => x !== undefined)];
  t.metadata = { ...t.metadata, id: "my-mix", name: "My mix", description: `Mixed from ${[...new Set(PARTS.map((k) => templateById(k === "colours" ? colourFrom(p) : p[k]).metadata.name))].join(", ")}.` };
  return settleVersion(t);
}

/** The mix measured on its own wallpaper (`px`, the screen at a tenth of the size): any part that would be hard to read gets the
 *  look check's own fix. Returns what was fixed, in the look check's words. Fonts and accents are taste, so they're left alone. */
const READ = ["clock", "dock", "taskbar", "widgets"];
export function readable(t: Theme, px: ImageData | null): { t: Theme; fixed: string[]; left: string[] } {
  const out = structuredClone(t), fixed: string[] = [];
  for (const f of findings(t, px)) if (!f.ok && f.fix && READ.includes(f.id)) {
    // the dock's fix recolours the accent token for everything; here only the dock's own icons change, so your Colours stay yours
    const dock = out.components.find((x) => x.type === "dock");
    if (f.id === "dock" && dock) dock.style.accent = resolve(out, dock.style.accent);
    f.fix.apply(out); fixed.push(f.fix.did);
  }
  // what still reads badly after the fixes, said as the look check says it
  const left = findings(out, px).filter((f) => !f.ok && READ.includes(f.id)).map((f) => f.say);
  return { t: settleVersion(out), fixed, left };
}

/** Random picks, never the same as `now`, so Surprise me always changes something. Locked parts keep what `now` has. */
export function surprise(now?: Picks, locked: Part[] = [], rand = Math.random): Picks {
  const ids = TEMPLATES.map((x) => x.metadata.id), any = () => ids[Math.floor(rand() * ids.length)];
  if (now && PARTS.every((k) => locked.includes(k))) return tidy(now); // everything kept: nothing left to change
  for (let i = 0; i < 200; i++) { // capped: if the unlocked parts can't change (one template left), the picks stay as they are
    const p = tidy({ wallpaper: any(), colours: rand() < 0.5 ? FOLLOW : any(), font: any(), dock: any(), clock: any() });
    if (now) for (const k of locked) p[k] = now[k];
    const q = tidy(p);
    if (!now || JSON.stringify(q) !== JSON.stringify(tidy(now))) return q;
  }
  return tidy(now!);
}

/** True when `name` is a name a theme may have, checked on its own, so nothing else about a mix can hide or cause a name problem. */
const SAMPLE = mix(startPicks());
export const nameFits = (name: string) => checkTheme({ ...SAMPLE, metadata: { ...SAMPLE.metadata, name } }).ok;

/** Mixes picked by hand for a feeling, as a place to start. */
export const MOODS: { id: string; name: string; feel: string; picks: Picks }[] = [
  { id: "morning", name: "Quiet morning", feel: "Pale paper and a serif clock, for a slow start.", picks: { wallpaper: "ink-paper", colours: FOLLOW, font: "ink-paper", dock: "ink-paper", clock: "cloud-nine" } },
  { id: "focus", name: "Deep focus", feel: "Still water and plain type. Nothing pulls at your eyes.", picks: { wallpaper: "study-os", colours: FOLLOW, font: "lofi-room", dock: "study-os", clock: "ink-paper" } },
  { id: "late", name: "Late night", feel: "Neon rain with soft pastel panels, for work after dark.", picks: { wallpaper: "midnight-city", colours: "catppuccin-mocha", font: "catppuccin-mocha", dock: "midnight-city", clock: "arena" } },
  { id: "golden", name: "Golden hour", feel: "A sunlit room and round letters, for slow afternoons.", picks: { wallpaper: "lofi-room", colours: FOLLOW, font: "cloud-nine", dock: "lofi-room", clock: "lofi-room" } },
].map((m) => ({ ...m, picks: tidy(m.picks) }));
