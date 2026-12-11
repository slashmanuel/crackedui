import { expect, it } from "vitest";
import { wantsMaking } from "./premium";
it("tells asks to make something from edits", () => {
  for (const y of ["generate a wallpaper", "Draw me an icon", "create some icons", "generate wallpapers", "generate a forest wallpaper", "draw me a set of pastel icons",
    "ai generated wallpaper", "generating icons", "an ai wallpaper please"]) expect([y, wantsMaking(y)]).toEqual([y, "sure"]);
  for (const m of ["make me a cute wallpaper", "make a new icon", "make wallpapers", "design a new theme", "paint my wallpaper blue", "make some icons bigger"]) expect([m, wantsMaking(m)]).toEqual([m, "maybe"]);
  for (const n of ["make it pink", "dock on the left", "arena", "a new theme please", "create", "make the dock bigger"]) expect([n, wantsMaking(n)]).toEqual([n, null]);
});
