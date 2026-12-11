import type { Theme } from "./schema/theme";
import { sceneOf } from "./live-wall";

/*
 * How much a theme keeps the computer busy, estimated from what it does, not measured: the app that draws it on the real
 * desktop isn't built yet. A moving wallpaper is drawn every frame, along with every glass part over it (bars, docks, widget
 * cards and the Mac menu bar all blur what's behind them). Widgets update on their own: the weather every 10 minutes, the
 * others as the time or the battery changes. Nothing else in a theme moves by itself.
 */
export type Load = { level: "light" | "some" | "busy"; why: string[] };

/** `still` is why the wallpaper is held still right now ("" when it moves), from useStillReason. */
export function themeLoad(t: Theme, still: string): Load {
  const why: string[] = [], moving = !!sceneOf(t) && !still, widgets = t.components.filter((c) => c.type === "widget");
  if (moving) why.push("The wallpaper moves all the time, so the computer keeps drawing it, and every glass part over it.");
  if (widgets.length) why.push(`${widgets.length === 1 ? "A widget updates on its own" : `${widgets.length} widgets update on their own`}${widgets.some((w) => w.props.kind === "weather") ? ", the weather every 10 minutes" : ""}.`);
  return { level: moving ? "busy" : why.length ? "some" : "light", why };
}
