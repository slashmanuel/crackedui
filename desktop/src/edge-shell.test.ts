import { describe, expect, it } from "vitest";
import { checkTheme, TEMPLATES } from "./schema/theme";
import { clearRail, hasEdgeShell, setEdgeShell } from "./edge-shell";
import { partOf } from "./shell-draw";

describe("the Edge shell switch", () => {
  it.each(TEMPLATES.map((t) => [t.metadata.id, t] as const))("turns on and off cleanly for %s", (_, t) => {
    const on = setEdgeShell(structuredClone(t), true);
    expect(checkTheme(on)).toMatchObject({ ok: true });
    expect([hasEdgeShell(on), on.schemaVersion]).toEqual([true, 4]);
    const off = setEdgeShell(on, false);
    expect(hasEdgeShell(off)).toBe(false);
    // nothing else changed and the file goes back to its own format; only a clock or widget moved clear of the rail stays moved
    const still = (x: typeof t) => ({ ...x, components: x.components.map((c) => (c.type === "clock" || c.type === "widget" ? { ...c, frame: { ...c.frame, x: 0 } } : c)) });
    expect(still(off)).toEqual(still(t));
  });

  it("moves a clock and widgets on the rail's side clear of it, and the rail leaves out its clock when the theme has one", () => {
    const t = setEdgeShell(structuredClone(TEMPLATES.find((x) => x.metadata.id === "catppuccin-mocha")!), true), r = partOf(t, "rail")!;
    const near = t.components.filter((c) => (c.type === "clock" || c.type === "widget") && c.frame.anchor.endsWith(r.props.side));
    expect(near.length).toBeGreaterThan(0);
    for (const c of near) expect(Math.abs(c.frame.x)).toBeGreaterThanOrEqual(t.edge!.thickness + r.props.width + 12);
    expect(r.props.clock).toBe(false);
    // the rail changes side: the parts on the new side move clear too
    r.props.side = r.props.side === "left" ? "right" : "left";
    clearRail(t);
    for (const c of t.components.filter((c) => (c.type === "clock" || c.type === "widget") && c.frame.anchor.endsWith(r.props.side))) expect(Math.abs(c.frame.x)).toBeGreaterThanOrEqual(t.edge!.thickness + r.props.width + 12);
  });
});
