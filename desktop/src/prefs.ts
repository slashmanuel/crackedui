import { create } from "zustand";
import "./zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";
import { invoke, isTauri } from "@tauri-apps/api/core";

/* ---------- theme mode, saved with tauri-plugin-store (localStorage when running in a plain browser) ---------- */
export const ThemeMode = z.enum(["system", "dark", "light"]);
export type ThemeMode = z.infer<typeof ThemeMode>;

const KEY = "theme";
async function readMode(): Promise<ThemeMode> {
  try {
    const raw = isTauri() ? await (await import("@tauri-apps/plugin-store")).load("settings.json").then((s) => s.get(KEY)) : localStorage.getItem(KEY);
    return ThemeMode.catch("light").parse(raw); // nothing saved, or anything unknown or hand-edited: the main look, light
  } catch {
    return "light";
  }
}
async function writeMode(mode: ThemeMode) {
  try { localStorage.setItem(KEY, mode); } catch { /* blocked storage: the choice still applies now */ } // fast copy that index.html reads before first paint
  if (!isTauri()) return;
  const store = await (await import("@tauri-apps/plugin-store")).load("settings.json");
  await store.set(KEY, mode);
  await store.save();
}

const dark = window.matchMedia("(prefers-color-scheme: dark)");
const paint = (mode: ThemeMode) => {
  document.documentElement.dataset.theme = mode === "system" ? (dark.matches ? "dark" : "light") : mode;
};

let touched = false;
export const usePrefs = create<{ mode: ThemeMode; setMode: (m: ThemeMode) => void }>((set) => ({
  mode: "light",
  setMode: (mode) => {
    touched = true;
    set({ mode });
    paint(mode);
    writeMode(mode).catch((e) => console.error("could not save the theme mode", e));
  },
}));

paint(ThemeMode.catch("light").parse((() => { try { return localStorage.getItem(KEY); } catch { return null; } })()));
dark.addEventListener("change", () => paint(usePrefs.getState().mode));
readMode().then((mode) => { if (touched) return; usePrefs.setState({ mode }); paint(mode); });

/* ---------- system check: one real Rust command, proves the IPC works ---------- */
export const SystemInfo = z.object({ os: z.string(), arch: z.string(), webview: z.string(), app: z.string() });
export type SystemInfo = z.infer<typeof SystemInfo>;

export async function systemCheck(): Promise<SystemInfo | null> {
  if (!isTauri()) return null; // plain browser preview: there is no Rust side to ask
  return SystemInfo.parse(await invoke("system_check"));
}

/* ---------- effects: everything, or a light version for slower computers ---------- */
export const Effects = z.enum(["auto", "full", "light"]);
export type Effects = z.infer<typeof Effects>;
const FX = "effects";

/** Why this computer looks slow, in words for Settings, or "" if nothing says so. Cores and memory are free to read, so now. */
function slowSign(): string {
  const cores = navigator.hardwareConcurrency, memory = (navigator as { deviceMemory?: number }).deviceMemory;
  if (cores && cores <= 2) return `this computer has ${cores} processor threads`;
  if (memory && memory <= 4) return `this computer has ${memory} GB of memory or less`;
  return "";
}
/** The graphics check opens a WebGL context, which blocked startup for about half a second, so it runs once the first page is up. */
/** null: no answer (no WebGL, or the card won't say its name), so cores, memory and the frame timing decide. */
function gpuSign(): string | null {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const gpu = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    if (!gpu) return null;
    return /swiftshader|llvmpipe|basic render|software/i.test(gpu) ? "no graphics card is helping to draw the app" : "";
  } catch { return null; }
}
/** The graphics card rarely changes, so a real answer is kept for a week: opening WebGL stalls whichever start pays for it.
 *  No answer isn't kept, so a WebGL hiccup at boot is retried next start; a clock set back doesn't keep it longer. */
const GPU = "effects-gpu", WEEK = 7 * 864e5;
export function gpuVerdict(sign: () => string | null = gpuSign, now = Date.now()): string {
  try { const c = JSON.parse(localStorage.getItem(GPU) ?? "null"); if (typeof c?.why === "string" && now >= c.at && now - c.at < WEEK) return c.why; } catch { /* unreadable: check again */ }
  const why = sign();
  if (why === null) return "";
  try { localStorage.setItem(GPU, JSON.stringify({ why, at: now })); } catch { /* blocked storage: checks every start, as before */ }
  return why;
}
export const slowReason = slowSign();

const fxRead = () => { try { return Effects.catch("auto").parse(localStorage.getItem(FX)); } catch { return "auto" as const; } };
/** Light mode is on: no blur, no endless or full-screen animation. Plain function, so drawing code can ask without subscribing. */
export const lite = () => document.documentElement.hasAttribute("data-lite");
const applyFx = (fx: Effects, slow: boolean) => document.documentElement.toggleAttribute("data-lite", fx === "light" || (fx === "auto" && slow));
// what Auto found last time, so the next start is painted light from the first frame (index.html reads it)
const SLOW = "effects-slow";
const measured = (() => { try { return localStorage.getItem(SLOW) ?? ""; } catch { return ""; } })();
const remember = (why: string) => { try { if (why) localStorage.setItem(SLOW, why); else localStorage.removeItem(SLOW); } catch { /* blocked storage */ } };

export const useEffects = create<{ effects: Effects; slow: boolean; slowWhy: string; setEffects: (e: Effects) => void }>((set, get) => ({
  effects: fxRead(),
  slow: !!(slowReason || measured),
  slowWhy: slowReason || measured,
  setEffects: (effects) => {
    set({ effects });
    applyFx(effects, get().slow);
    try { localStorage.setItem(FX, effects); } catch { /* blocked storage: the choice still applies now */ }
  },
}));
applyFx(useEffects.getState().effects, useEffects.getState().slow);
remember(slowReason || measured);

let gpuWhy = "";
const decide = (why: string) => {
  remember(why);
  useEffects.setState({ slow: !!why, slowWhy: why });
  applyFx(useEffects.getState().effects, !!why);
};
if (import.meta.env.MODE !== "test") {
  const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1000 }) : setTimeout(fn, 600)); // done before the frame timing below starts at 2.5 s
  idle(() => { gpuWhy = gpuVerdict(); if (gpuWhy && !slowReason) decide(gpuWhy); });
}

// Hardware can look fine and still stutter (an old graphics driver, a busy machine). On Auto, time the frames for a few
// seconds once the first page has settled. Under about 22 a second with nothing moving, switch to light; a 30 Hz screen
// or a battery saver cap stays above that. Each start measures again, so one busy moment doesn't stick for good.
if (typeof requestAnimationFrame === "function" && !slowReason && import.meta.env.MODE !== "test" && useEffects.getState().effects === "auto") {
  const gaps: number[] = [];
  let last = 0;
  const tick = (t: number) => {
    const gap = t - last;
    if (last && gap < 500) gaps.push(gap); // a longer gap is the window being hidden, not slowness
    last = t;
    if (gaps.length < 90) { requestAnimationFrame(tick); return; }
    const median = gaps.sort((a, b) => a - b)[45];
    decide(gpuWhy || (median > 45 ? "the app was drawing fewer than 22 frames a second" : "")); // the graphics check, if it spoke, wins
  };
  setTimeout(() => requestAnimationFrame(tick), 2500);
}
