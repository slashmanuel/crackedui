import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Theme } from "./schema/theme";
import { assetOf, BUILT_IN, pictureUrl, usePictures } from "./pictures";
import { canAnimate, reduced } from "./motion";
import { useDraft } from "./theme-state";
import { slotsNow, useSchedule, withPicture, type Slot } from "./wall-schedule";

/** The theme asset for a slot's picture: one that ships with the app, or one of yours. null when it isn't on this computer. */
export const assetFor = (sha: string, mine = usePictures.getState().items) =>
  BUILT_IN.find((p) => p.asset.sha256 === sha)?.asset ?? (mine.find((p) => p.sha256 === sha) ? assetOf(mine.find((p) => p.sha256 === sha)!) : null);

/** The current time, moved on once at each slot boundary: one timer to the next one, not a poll. A computer that slept through
 *  a boundary is caught up when the window shows again. Nothing runs while the schedule is off. */
export function useSlotClock(on: boolean, slots: Slot[]) {
  const [now, setNow] = useState(() => new Date()), [wasOn, setWasOn] = useState(on);
  // turned on: the time is read again before anything draws, so a clock left from when the app opened never shows a wrong slot
  if (on !== wasOn) { setWasOn(on); if (on) setNow(new Date()); }
  useEffect(() => {
    if (!on) return;
    let timer = 0;
    const arm = () => {
      clearTimeout(timer);
      const d = new Date();
      setNow(d);
      timer = window.setTimeout(arm, slotsNow(slots, d).nextAt.getTime() - d.getTime() + 25); // a moment late, so it lands inside the new slot
    };
    const wake = () => { if (!document.hidden) arm(); };
    arm();
    document.addEventListener("visibilitychange", wake);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [on, slots]);
  return now;
}

/**
 * While the schedule is on, the picture for the current time, for the preview of the theme being edited (not for other
 * themes' cards). `url` is where to draw it from; `theme` is the theme with that picture, so a living wallpaper follows it.
 * null when the schedule is off or the slot's picture isn't on this computer: the theme's own picture shows then.
 */
export function useScheduledWall(t: Theme, small: boolean) {
  const draftId = useDraft((s) => s.draft.metadata.id), { on, slots } = useSchedule(), mine = usePictures((s) => s.items), urls = usePictures((s) => s.urls);
  const now = useSlotClock(on && t.metadata.id === draftId, slots);
  const asset = on && t.metadata.id === draftId ? assetFor(slots[slotsNow(slots, now).now].sha, mine) : null;
  const wall = useMemo(() => (asset ? withPicture(t, asset) : null), [t, asset?.sha256]); // eslint-disable-line react-hooks/exhaustive-deps
  return asset && wall ? { url: pictureUrl(asset, urls, small), theme: wall, sha: asset.sha256 } : null;
}

/** When the picture changes by the clock, the old one fades out over the new one (900 ms). Reduced motion: it simply changes.
 *  Keyed on the picture, not its address: the page opening, or the preview switching to the picture's small copy, is no change. */
export function useSlotFade(fig: RefObject<HTMLElement | null>, background: string, picture: string | null) {
  const was = useRef({ background, picture });
  useLayoutEffect(() => {
    const { background: from, picture: before } = was.current, el = fig.current;
    was.current = { background, picture };
    if (!picture || before === picture || from === background || !canAnimate(el) || reduced()) return;
    el.querySelectorAll("[data-slot-fade]").forEach((x) => x.remove());
    const old = document.createElement("div");
    old.dataset.slotFade = "";
    old.setAttribute("aria-hidden", "true");
    Object.assign(old.style, { position: "absolute", inset: "0", pointerEvents: "none", background: from });
    const live = el.querySelector(":scope > [data-live]");
    if (live) live.after(old); else el.prepend(old); // under the clock and the dock, over a living wallpaper's scene
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: "ease" }).onfinish = () => old.remove();
  });
}
