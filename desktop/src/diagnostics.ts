import { checkTheme, type Theme } from "./schema/theme";
import { templateById } from "./theme-state";
import { inside } from "./inside";
import type { SystemInfo } from "./prefs";
import type { Saved } from "./library";

/*
 * What "Copy diagnostics" puts on the clipboard: states and counts only, so it's safe to paste into a bug report.
 * Never a theme name (people name themes after themselves), a file name, a folder or a problem message (those can quote values).
 * Template names are fine: they ship with the app.
 */
export function diagnostics(o: { version: string; sys: SystemInfo | null; mode: string; draft: Theme; baseId: string; library: Saved[]; screen?: { w: number; h: number; scale: number } }) {
  const { draft: t, library } = o, check = checkTheme(t), s = inside(t);
  const pins = s.pins, files = t.assets.reduce<Record<string, number>>((n, a) => ({ ...n, [a.kind]: (n[a.kind] ?? 0) + 1 }), {});
  const fromLibrary = library.some((x) => x.id === t.metadata.id), edited = JSON.stringify(t) !== JSON.stringify(templateById(o.baseId));
  return [
    `CrackedUI ${o.version}`,
    `Running in: ${o.sys ? `${o.sys.os} ${o.sys.arch}, WebView ${o.sys.webview}` : "browser preview"}`,
    `Appearance: ${o.mode}`,
    ...(o.screen ? [`Window: ${o.screen.w} x ${o.screen.h}, scale ${o.screen.scale}`] : []),
    `Theme: ${fromLibrary ? "a saved theme" : edited ? "a changed copy" : "unchanged template"}, started from ${templateById(o.baseId).metadata.name}`,
    `Theme check: ${check.ok ? "passes" : `${check.problems.length} problem${check.problems.length === 1 ? "" : "s"}`}`,
    `Theme format: ${t.schemaVersion}`,
    `Parts: ${s.parts.join(", ")}`,
    `Files: ${Object.entries(files).map(([k, n]) => `${n} ${k}`).join(", ") || "none"}`,
    `Pinned apps: ${pins}`,
    `Library: ${library.length} theme${library.length === 1 ? "" : "s"}, ${library.reduce((n, x) => n + x.versions.length, 0)} earlier versions`,
  ].join("\n");
}
