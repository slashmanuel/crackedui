import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

/*
 * What's playing and how loud, from Windows (src-tauri/src/media.rs). Only the island and desk windows may ask
 * (capabilities/parts.json): their pages call goLive() first. Everywhere else, in the preview and in the browser,
 * the hooks stay quiet and the parts say "Nothing playing", as before.
 */
export type Playing = { title: string; artist: string; playing: boolean };
export type Loudness = { level: number; muted: boolean };
export type MediaAction = "toggle" | "next" | "previous";

let LIVE = false;
/** The island's and desk's window pages say so before they draw. */
export const goLive = () => { LIVE = true; };
export const isLive = () => LIVE;

const same = (a: Playing | null, b: Playing | null) => a === b || (!!a && !!b && a.title === b.title && a.artist === b.artist && a.playing === b.playing);

/** Asks Windows every `ms`, and keeps the last answer. A failed ask keeps what was shown: one missed reading isn't news. */
function usePoll<T>(cmd: string, ms: number, eq: (a: T | null, b: T | null) => boolean): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => {
    if (!LIVE) return;
    let gone = false;
    const tick = () => invoke<T | null>(cmd).then((x) => { if (!gone) setV((p) => (eq(p, x) ? p : x)); }, () => {});
    tick();
    const id = window.setInterval(tick, ms);
    return () => { gone = true; clearInterval(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

export const useNowPlaying = () => usePoll<Playing>("media_now", 1500, same);
export const useLoudness = () => usePoll<Loudness>("volume_now", 600, (a, b) => a === b || (!!a && !!b && a.level === b.level && a.muted === b.muted));

/** Presses a music button on the app Windows names as current. A refusal changes nothing on screen, so it's dropped. */
export const press = (a: MediaAction) => { if (LIVE) invoke("media_act", { action: a }).catch(() => {}); };
