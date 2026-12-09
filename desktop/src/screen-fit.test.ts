import { describe, expect, it } from "vitest";
import { fitProblems, screenOf, SHAPES, useScreenFit } from "./screen-fit";
import { shortcutRects } from "./desktop-draw";
import { templateById } from "./theme-state";
import { SCREEN } from "./frame";
import { TEMPLATES } from "./schema/theme";
describe("leaving Your screen", () => {
  it("drops a scaling only Your screen offers, and keeps one every screen offers", () => {
    useScreenFit.setState({ shape: "yours", scale: 2 });
    useScreenFit.getState().pick({ shape: "16:9" });
    expect(useScreenFit.getState()).toMatchObject({ shape: "16:9", scale: 1.5 });
    useScreenFit.setState({ shape: "yours", scale: 1.25 });
    useScreenFit.getState().pick({ shape: "16:10" });
    expect(useScreenFit.getState().scale).toBe(1.25);
    useScreenFit.setState({ shape: "16:9", scale: 2 }); // 200% picked on purpose for a fixed screen stays
    useScreenFit.getState().pick({ shape: "21:9" });
    expect(useScreenFit.getState().scale).toBe(2);
  });
});

describe("desktop shortcuts in Screen fit", () => {
  const onShortcut = () => { // Catppuccin's weather widget dropped right on its first shortcut
    const t = structuredClone(templateById("catppuccin-mocha")), s = shortcutRects(t)[0], w = t.components.find((c) => c.id === "weather")!;
    w.frame = { ...w.frame, anchor: "top-left", x: Math.round(s.r.x), y: Math.round(s.r.y - 10) };
    return t;
  };

  it("names a widget sitting on a shortcut and moves the widget, never the shortcut", () => {
    const t = onShortcut(), p = fitProblems(t, SCREEN).find((x) => x.key.includes("shortcut:studio"))!;
    expect(p.say).toBe("The weather widget and the Studio shortcut overlap.");
    expect(p.fix!.label).toBe("Move the weather widget");
    const d = structuredClone(t); p.fix!.apply(d);
    expect(d.shortcuts).toEqual(t.shortcuts);
    expect(fitProblems(d, SCREEN).filter((x) => x.key.includes("shortcut"))).toEqual([]);
  });

  it("has every template clear of its own shortcuts on every screen", () => {
    for (const { metadata: { id } } of TEMPLATES) for (const shape of [undefined, ...Object.keys(SHAPES)]) {
      const s = shape ? screenOf(shape as never, 1.5) : SCREEN;
      expect(fitProblems(templateById(id), s).filter((x) => x.key.includes("shortcut")), `${id} on ${shape ?? "the default screen"}`).toEqual([]);
    }
  });

  it("counts a name wrapped to two lines, which draws taller than the grid cell", () => {
    const t = structuredClone(templateById("catppuccin-mocha")), s = shortcutRects(t)[0], w = t.components.find((c) => c.id === "weather")!;
    const bottom = s.r.y + s.r.h, top = bottom - (t.desktop!.iconSize + 6 + 2 * 13 * 1.25); // where a two-line name's tile starts
    w.frame = { ...w.frame, anchor: "top-left", x: Math.round(s.r.x), y: Math.round(top + 6 - 86), width: 230, height: 86 }; // touching only that top 6 px
    expect(fitProblems(t, SCREEN).some((x) => x.key.includes("shortcut:studio"))).toBe(true);
  });

  it("points to the Desktop page when a shortcut meets a part that can't move, and never says shortcut twice", () => {
    const t = structuredClone(templateById("catppuccin-mocha"));
    t.shortcuts![1] = { ...t.shortcuts![1], col: 0, row: 0, label: "Notes shortcut" }; // an imported file with two in one place
    const p = fitProblems(t, SCREEN).find((x) => x.key.includes("shortcut:widgets"))!;
    expect(p.say).toBe("The Studio shortcut and the Notes shortcut overlap. Drag the Studio shortcut to a free place on the Desktop page.");
    expect(p.fix).toBeUndefined();
  });

  it("never calls the shortcut grid off an edge: it fills the screen it has", () => {
    const t = structuredClone(templateById("catppuccin-mocha"));
    t.shortcuts![0].col = 40; // far past the right edge on purpose
    expect(fitProblems(t, SCREEN).filter((x) => x.key.startsWith("shortcut:") && !x.key.includes("+"))).toEqual([]);
  });
});
