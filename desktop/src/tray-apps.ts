import { create } from "zustand";
import "./zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";

/*
 * Other apps' tray icons, with pin and hide (feature demand 7). Real ones need the native app, so for now these are sample
 * icons: plain shapes, never real apps' names or icons. Where each one sits is an app setting kept on this computer, not part
 * of the theme file, like the window layout (layouts.ts).
 */
export const PLACES = [
  { v: "taskbar", label: "On the taskbar" }, { v: "overflow", label: "In the overflow" }, { v: "hidden", label: "Hidden" },
] as const;
export type Place = (typeof PLACES)[number]["v"];
const Placement = z.enum(["taskbar", "overflow", "hidden"]);

export type Shape = "circle" | "square" | "triangle" | "diamond";
export const TRAY_APPS: { id: string; label: string; shape: Shape; start: Place }[] = [
  { id: "app1", label: "Sample app 1", shape: "circle", start: "taskbar" },
  { id: "app2", label: "Sample app 2", shape: "square", start: "taskbar" },
  { id: "app3", label: "Sample app 3", shape: "triangle", start: "overflow" },
  { id: "app4", label: "Sample app 4", shape: "diamond", start: "overflow" },
];
type Places = Record<string, Place>;
const defaults = (): Places => Object.fromEntries(TRAY_APPS.map((a) => [a.id, a.start]));

const KEY = "tray-apps";
export const saved = (): Places => {
  const d = defaults();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v === "object") for (const a of TRAY_APPS) d[a.id] = Placement.catch(a.start).parse(v[a.id]); // a bad value goes back to its default
  } catch { /* unreadable: start fresh */ }
  return d;
};
export const useTrayApps = create<{ place: Places; set: (id: string, p: Place) => void }>((set, get) => ({
  place: saved(),
  set: (id, p) => {
    set({ place: { ...get().place, [id]: p } });
    try { localStorage.setItem(KEY, JSON.stringify(get().place)); } catch { /* blocked storage: it still applies now */ }
  },
}));
/** The sample apps set to one place, in their usual order. */
export const trayAppsAt = (place: Places, p: Place) => TRAY_APPS.filter((a) => place[a.id] === p);
