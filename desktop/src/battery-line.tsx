import type { Theme } from "./schema/theme";
import { themeLoad } from "./theme-load";
import { sceneOf, useLive, useStillReason } from "./live-wall";

/* ---------- how hard the theme makes the computer work, with the one fix that matters ---------- */
const LEVEL = { light: "Light. Nothing moves on its own.", some: "Light. Small updates now and then.", busy: "Heavier. Likely to use more battery." } as const;
export default function Battery({ t }: { t: Theme }) {
  const still = useStillReason(), load = themeLoad(t, still), live = useLive();
  const moves = !!sceneOf(t);
  return (
    <span className="block">
      <span className={load.level === "busy" ? "text-warn" : "text-ink"}>{LEVEL[load.level]}</span>
      {load.why.map((w) => <span key={w} className="block text-ink-2">{w}</span>)}
      {moves && still && <span className="block text-ink-3">{still}</span>}
      <span className="block text-[12px] text-ink-3">An estimate from what the theme does.</span>
      {load.level === "busy" && <button type="button" onClick={() => live.set(false)} className="btn btn-secondary btn-sm mt-1.5">Hold the wallpaper still</button>}
      {moves && !live.on && <button type="button" onClick={() => live.set(true)} className="mt-1 block text-[12px] text-accent hover:underline">Let it move again</button>}
    </span>
  );
}

