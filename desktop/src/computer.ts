import { create } from "zustand";
import { isMac } from "./keys";

/*
 * Which computer the person is designing for. It changes how every preview is drawn (a Mac keeps Apple's menu bar and Dock;
 * Windows gets CrackedUI's own taskbar and Start panel), not the theme file: a theme looks the same wherever it's opened.
 * Kept on this computer only. null until the person picks; until then the system the app runs on is the guess.
 */
export type Os = "windows" | "mac";
const KEY = "crackedui.computer";

export const readOs = (): Os | null => { try { const v = localStorage.getItem(KEY); return v === "windows" || v === "mac" ? v : null; } catch { return null; } };

export const useComputer = create<{ os: Os | null; set: (os: Os) => void }>((set) => ({
  os: readOs(),
  set: (os) => { try { localStorage.setItem(KEY, os); } catch { /* private mode: kept for this visit */ } set({ os }); },
}));

/** The system the app is running on, as far as the browser says. */
export const hereOs = (): Os => (isMac() ? "mac" : "windows");
/** The computer previews are drawn for: the one picked, or else this one. */
export const useOs = (): Os => useComputer((s) => s.os) ?? hereOs();

/** What CrackedUI can change on each system, in plain words (from the platform plan: docs/platform-plan.md in the crackedui repo). */
export const OS_INFO: Record<Os, { name: string; line: string; keeps: string }> = {
  windows: { name: "Windows", line: "Your own taskbar, dock, Start panel, quick settings and launcher, drawn in your theme.", keeps: "The Windows taskbar and Start menu stay as they are." },
  mac: { name: "Mac", line: "Wallpaper, widgets, window style and a CrackedUI bar under the menu bar.", keeps: "Apple's menu bar and Dock stay as they are." },
};

/** Which computers a theme file says it was made for, in plain words. */
export const madeFor = (platforms: readonly string[]) =>
  `Made for ${platforms.includes("windows") && platforms.includes("macos") ? "Windows and Mac" : platforms.includes("macos") ? "Mac" : "Windows"}`;
