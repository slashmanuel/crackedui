import { parseThemeBytes } from "./schema/raw";
import { checkTheme, type Theme } from "./schema/theme";

/*
 * A theme file someone sent you, checked the way every import checks it, with what's wrong said in plain words.
 * The checker's own words ("metadata.name: Too big…", a JSON column number) are for theme authors: Developer tools shows them.
 * The schema stays exactly as strict as the Rust one; only a name over 40 characters is shortened first, and said so.
 */
export type Imported = { ok: true; theme: Theme; notes: string[] } | { ok: false; say: string };

const NAME_MAX = 40;
const SAFE = "Nothing in it was run.";

// which part of a theme a problem is in, by the first step of its path
const PART: Record<string, string> = {
  metadata: "its name and details", designTokens: "its colours, fonts and sizes", displays: "its wallpaper and screen", components: "the parts of its desktop",
  assets: "its list of files", windows: "its window style", cursor: "its cursor", sounds: "its sounds", desktop: "its desktop icons", shortcuts: "its shortcuts",
  edge: "its edge shell", motion: "its motion", layout: "its window layout", system: "its Windows look", widgets: "its widgets", compatibility: "its version details", schemaVersion: "its version details",
  file: "the file's top level", // an unknown key at the top, or a rule over the whole theme
};

/** The checker's problems, as one or two sentences someone can act on. */
export function plainProblems(problems: string[]): string {
  const first = problems[0] ?? "";
  const raw = (p: RegExp) => p.test(first);
  if (raw(/^file: larger than/)) return `It's larger than 256 KB, so it can't be a theme file. ${SAFE}`;
  if (raw(/^file: not valid UTF-8/)) return `Its text isn't saved as UTF-8, the only kind a theme file can be. ${SAFE}`;
  if (raw(/^file: not valid JSON/)) return `Its text isn't laid out the way a theme is. It may be cut off or damaged. ${SAFE}`;
  if (raw(/^file: nested more than/)) return `It's built in a way no theme is, so it wasn't read any further. ${SAFE}`;
  if (raw(/^file: the key .* appears twice/)) return `It gives the same setting twice, so which one counts isn't clear. ${SAFE}`;
  if (raw(/^file: contains invalid Unicode/)) return `Some of its text has broken characters. ${SAFE}`;
  if (raw(/^(file: not a theme|format:)/)) return `It isn't a CrackedUI theme. ${SAFE}`;
  if (raw(/^schemaVersion: made for a newer/)) return "It was made for a newer CrackedUI. Update CrackedUI to open it.";
  const needs = /^compatibility\.minimumAppVersion: needs CrackedUI (\S+) or newer/.exec(first);
  if (needs) return `It needs CrackedUI ${needs[1]} or newer. Update CrackedUI to open it.`;
  const parts = [...new Set(problems.map((p) => PART[p.split(/[.:]/)[0]] ?? PART.file))];
  const where = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `It has settings this app can't read, in ${where}, so it can't be opened. ${SAFE}`;
}

/** A name past 40 characters, cut at 40 without splitting a character or leaving a space at the end. */
export function shortenName(n: string): string {
  let s = n.slice(0, NAME_MAX);
  if (/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1);
  return s.trimEnd();
}

/** Check an imported theme file's bytes. Never throws for a bad file. */
export function checkImported(bytes: Uint8Array): Imported {
  if (!bytes.length) return { ok: false, say: `It's empty. ${SAFE}` };
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return { ok: false, say: `It starts with a hidden mark some editors add (a byte-order mark), which a theme file can't have. Save it as UTF-8 without one. ${SAFE}` };
  const p = parseThemeBytes(bytes);
  if (!p.ok) return { ok: false, say: plainProblems(p.problems) };
  const notes: string[] = [], meta = (p.json as { metadata?: { name?: unknown } } | null)?.metadata;
  if (meta && typeof meta.name === "string" && meta.name.length > NAME_MAX) {
    meta.name = shortenName(meta.name);
    notes.push(`Its name was longer than ${NAME_MAX} characters, so it's kept as "${meta.name}".`);
  }
  const c = checkTheme(p.json);
  return c.ok ? { ok: true, theme: c.theme, notes } : { ok: false, say: plainProblems(c.problems) };
}
