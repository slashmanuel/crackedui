import { lazy, Suspense, useEffect, useState } from "react";
import { useTrial } from "./trial";

/*
 * Ctrl+K's code loads when the browser is idle, or as soon as someone asks for it (Ctrl+K, or the "open-palette" event from the
 * sidebar's button), so it isn't part of the first load. Until it arrives this keeps a Ctrl+K and what is typed after it.
 */
const Palette = lazy(() => import("./palette").then((m) => ({ default: m.CommandPalette })));

/** What happened before the palette's code arrived. `live` is set while the real palette is mounted, which then answers keys itself. */
export const early = { live: false, open: false, typed: "", back: null as HTMLElement | null };

export const isPaletteKey = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === "k" || e.code === "KeyK") && !useTrial.getState().open; // code: Ctrl+K on non-Latin layouts too

export function PaletteGate({ built }: { built: Set<string> }) {
  const [load, setLoad] = useState(false);
  useEffect(() => {
    const ask = () => { if (early.live) return; if (!early.open) early.back = document.activeElement as HTMLElement; early.open = true; setLoad(true); };
    const onKey = (e: KeyboardEvent) => {
      if (early.live) return;
      if (isPaletteKey(e)) {
        e.preventDefault();
        if (early.open) { early.open = false; early.typed = ""; } else if (!document.querySelector('[aria-modal="true"]')) ask();
      } else if (early.open) { // the box isn't there yet: keep what's typed for it
        if (e.key === "Escape") { early.open = false; early.typed = ""; }
        else if (e.key === "Backspace") early.typed = early.typed.slice(0, -1);
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) early.typed += e.key;
        else if (e.key !== "Enter" && e.key !== "Tab") return; // those would press or leave whatever the page has focused
        e.preventDefault();
      }
    };
    const ric = typeof requestIdleCallback === "function"; // Safari has none
    const idle = ric ? requestIdleCallback(() => setLoad(true), { timeout: 3000 }) : setTimeout(() => setLoad(true), 1500);
    addEventListener("keydown", onKey); addEventListener("open-palette", ask);
    return () => {
      removeEventListener("keydown", onKey); removeEventListener("open-palette", ask);
      if (ric) cancelIdleCallback(idle as number); else clearTimeout(idle);
    };
  }, []);
  return load ? <Suspense fallback={null}><Palette built={built} /></Suspense> : null;
}
