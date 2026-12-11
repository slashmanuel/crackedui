import { MODULES } from "./modules";

/*
 * Every setting Ctrl+K can find, by the label its row shows, so "icon size" opens the page that has it, puts focus on the
 * control and lights the row for a moment. Rows carry data-row={label} (Row in preview.tsx); `nth` picks between rows
 * with the same label on one page, such as the dock's and the clock's Position on Quick edit.
 */
/** `gate`: the row that turns the part on, focused instead while the part is off (no taskbar, no start panel...). */
export type Setting = { name: string; page: string; row: string; nth?: number; gate?: string; words?: string };

export const SETTINGS: Setting[] = [
  { name: "Accent colour", page: "customize", row: "Accent", words: "color highlight" },
  { name: "Dock position", page: "customize", row: "Position", words: "left right bottom move" },
  { name: "Dock icon size", page: "customize", row: "Icon size", words: "bigger smaller" },
  { name: "Hide the dock until pointed at", page: "customize", row: "Hide until pointed at", words: "auto-hide autohide" },
  { name: "Grow dock icons under the pointer", page: "dock", row: "Grow icons under the pointer", words: "magnify magnification zoom hover mac" },
  { name: "Show the clock", page: "customize", row: "Show the clock", words: "time" },
  { name: "Clock position", page: "customize", row: "Position", nth: 1, words: "time move" },
  { name: "Clock face", page: "customize", row: "Clock face", words: "analog digital ring stacked style" },
  { name: "Time format", page: "customize", row: "Time format", words: "12 24 hour clock" },
  { name: "Gap between the dock and the edge", page: "dock", row: "Gap from the edge", words: "margin space" },
  { name: "Light or dark mode for Windows", page: "system", row: "Light or dark", words: "dark mode light mode windows apps" },
  { name: "Windows accent colour", page: "system", row: "Set the Windows accent", words: "color highlight system" },
  { name: "Save as Windows theme", page: "system", row: "Save as Windows theme", words: "export apply deskthemepack theme file download" },
  { name: "Lock screen picture", page: "system", row: "Set the lock screen picture", words: "sign in login background wallpaper" },
  { name: "How the wallpaper fills the screen", page: "wallpaper", row: "Fit", words: "cover contain stretch picture" },
  { name: "Taskbar position", page: "taskbar", row: "Position", gate: "Show the taskbar", words: "top bottom" },
  { name: "Taskbar look", page: "taskbar", row: "Look", gate: "Show the taskbar", words: "pills bar" },
  { name: "Taskbar height", page: "taskbar", row: "Height", gate: "Show the taskbar", words: "size" },
  { name: "Centre the taskbar icons", page: "taskbar", row: "Centre the icons", gate: "Show the taskbar", words: "center middle" },
  { name: "Show app names on the taskbar", page: "taskbar", row: "Show app names", gate: "Show the taskbar", words: "labels" },
  { name: "Hide the taskbar until pointed at", page: "taskbar", row: "Hide until pointed at", gate: "Show the taskbar", words: "auto-hide autohide" },
  { name: "Launcher shortcut", page: "launcher", row: "Opens with", gate: "Show the launcher", words: "hotkey keys search" },
  { name: "Launcher width", page: "launcher", row: "Width", gate: "Show the launcher", words: "size search" },
  { name: "Launcher results shown", page: "launcher", row: "Results shown", gate: "Show the launcher", words: "search count" },
  { name: "Offer a web search in the launcher", page: "launcher", row: "Offer a web search", gate: "Show the launcher", words: "internet" },
  { name: "Start panel apps per row", page: "start", row: "Apps per row", gate: "Show the start panel", words: "columns grid" },
  { name: "Start panel width", page: "start", row: "Width", gate: "Show the start panel", words: "size" },
  { name: "Show recent files in the start panel", page: "start", row: "Show recent files", gate: "Show the start panel", words: "documents" },
  { name: "Where quick settings open", page: "tray", row: "Opens", gate: "Show quick settings", words: "tray position" },
  { name: "Quick settings width", page: "tray", row: "Width", gate: "Show quick settings", words: "tray size" },
  { name: "Show what's playing in quick settings", page: "tray", row: "Show what's playing", gate: "Show quick settings", words: "media music tray" },
  { name: "Show the island", page: "island", row: "Show the island", words: "pill dynamic notch volume battery" },
  { name: "What the island reacts to", page: "island", row: "Reacts to", gate: "Show the island", words: "music media volume battery" },
  { name: "Island grows when pointed at", page: "island", row: "Grow when pointed at", gate: "Show the island", words: "hover expand pill" },
  { name: "Island distance from the top", page: "island", row: "Distance from the top", gate: "Show the island", words: "pill position move" },
  { name: "Show the calendar in the notification panel", page: "notifications", row: "Show the calendar", gate: "Show the notification panel", words: "month date clock" },
  { name: "Style the app's windows", page: "windows", row: "Style the app's windows", words: "window border title bar" },
  { name: "Window corners", page: "windows", row: "Corners", gate: "Style the app's windows", words: "rounded square radius" },
  { name: "Show the desktop grid", page: "desktop", row: "Show the desktop grid", words: "icons shortcuts" },
  { name: "Shadow under desktop labels", page: "desktop", row: "Shadow under labels", gate: "Show the desktop grid", words: "icons readable" },
  { name: "Space between windows", page: "layouts", row: "Space between windows", words: "gap layout snap" },
  { name: "Save the window layout with the theme", page: "layouts", row: "Save this layout with the theme", words: "share export file keep" },
];

const reduced = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

let latest = 0;
/** Waits until page `heading` is the one on screen (pages load lazily, and the page being left may have a row with the same
 *  label) and the page isn't inert (the palette closing hands focus back first), then focuses the row's control and lights the row.
 *  A newer call cancels an older one; it gives up after 8 s. */
/** Opens a setting's page and puts focus on its row: what Ctrl+K and the full-size launcher both do. */
export function goToSetting(go: (to: string) => void, s: Setting) {
  go(`/${s.page}`); focusRow(s.row, s.nth, s.gate, MODULES.find((m) => m.id === s.page)?.name);
}

export function focusRow(row: string, nth = 0, gate?: string, heading?: string) {
  const me = ++latest, until = performance.now() + 8000; // a page opened for the first time loads its code first
  const find = (r: string, n: number) => document.querySelectorAll<HTMLElement>(`[data-row="${CSS.escape(r)}"]`)[n];
  const tick = () => {
    if (me !== latest || performance.now() > until) return;
    const here = !heading || document.querySelector("h1")?.textContent?.trim() === heading, quiet = !document.getElementById("root")?.inert;
    const el = here && quiet ? find(row, nth) ?? (gate ? find(gate, 0) : undefined) : undefined;
    if (el) land(el); else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function land(el: HTMLElement) {
  el.scrollIntoView?.({ block: "center", behavior: reduced() ? "auto" : "smooth" });
  const control = el.querySelector<HTMLElement>("input:checked") ?? el.querySelector<HTMLElement>("input:not([type=hidden]):not(:disabled), select:not(:disabled), button:not(:disabled), textarea");
  control?.focus({ preventScroll: true });
  // a soft glow that fades out: colour only, so it stays under reduced motion too
  const lit = "color-mix(in oklab, var(--accent) 16%, transparent)";
  el.animate?.([{ backgroundColor: lit, boxShadow: `0 0 0 8px ${lit}`, borderRadius: "6px" }, { backgroundColor: "transparent", boxShadow: "0 0 0 8px transparent", borderRadius: "6px" }], { duration: 1800, easing: "cubic-bezier(.3,.7,.2,1)" });
}
