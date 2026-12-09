import { Row, Switch } from "./preview";
import { SCENE_WORDS, sceneOf, useLive, useStillReason } from "./live-wall";
import type { Theme } from "./schema/theme";

/** The Motion switch in the wallpaper's settings. Kept apart from live-wall.tsx so the preview doesn't import its own settings. */
export function MotionRow({ t }: { t: Theme }) {
  const kind = sceneOf(t), on = useLive((s) => s.on), set = useLive((s) => s.set), why = useStillReason();
  if (!kind) return <p className="border-t border-line py-3 text-[12px] text-ink-3">Only the templates' own pictures move, and only when Fit is Fill. This picture stays still.</p>;
  // the hint says what moves, or why it's held still; the switch points at it so a screen reader reads it too
  return <Row label="Motion" hint={on && why ? why : SCENE_WORDS[kind]} hintId="motion-why"><Switch label="Wallpaper motion" checked={on} onChange={set} describedBy="motion-why" /></Row>;
}
