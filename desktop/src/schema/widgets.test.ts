import { describe, expect, it } from "vitest";
import { checkTheme, settleVersion, TEMPLATES, type Theme } from "./theme";
import { MAX_WIDGETS } from "./widgets";

const base = () => structuredClone(TEMPLATES[0]);
const widget = (n = 0, props: object = { kind: "note", look: "small", text: "Hi" }) => ({
  id: `w${n}`, display: base().displays[0].id, layer: "desktop", type: "widget",
  frame: { anchor: "top-left", x: 32, y: 32, width: 230, height: 86 },
  style: { background: "#101010", text: "#ffffff", accent: "#5cd2ff", radius: 12, font: "system" }, props,
});
const problems = (t: unknown) => { const r = checkTheme(t); return r.ok ? [] : r.problems; };

describe("widgets and the new fonts in a theme (format 3)", () => {
  it("a theme with a widget checks out as version 3, and is refused as version 2", () => {
    const t = base() as Theme & { components: unknown[] };
    t.components.push(widget());
    settleVersion(t);
    expect(t.schemaVersion).toBe(3);
    expect(problems(t)).toEqual([]);
    expect(problems({ ...t, schemaVersion: 2 })).toContain("schemaVersion: this theme uses theme format 3 parts, so schemaVersion must be 3");
  });

  it("a new font, as a part's font or as a token, also needs version 3", () => {
    const t = base();
    const clock = t.components.find((c) => c.type === "clock");
    if (clock?.type === "clock") clock.style.font = "handwritten";
    expect(settleVersion(t).schemaVersion).toBe(3);
    const u = base();
    u.designTokens.typography.ui = "display";
    expect(settleVersion(u).schemaVersion).toBe(3);
    expect(problems(u)).toEqual([]);
  });

  it("refuses widget kinds, fields and links that don't exist, and more than the limit", () => {
    const t = settleVersion(base()) as Theme & { components: unknown[]; schemaVersion: number };
    t.schemaVersion = 3;
    expect(problems({ ...t, components: [...t.components, widget(0, { kind: "html", look: "small" })] }).length).toBeGreaterThan(0);
    expect(problems({ ...t, components: [...t.components, { ...widget(), script: "x" }] }).length).toBeGreaterThan(0);
    expect(problems({ ...t, components: [...t.components, { ...widget(), style: { ...widget().style, accent: "{radius.md}" } }] }).join()).toMatch(/needs a color token/);
    expect(problems({ ...t, components: [...t.components, widget(0, { kind: "note", look: "small", text: "a\u0007b" })] }).length).toBeGreaterThan(0);
    expect(problems({ ...t, components: [...t.components, widget(0, { kind: "countdown", look: "small", label: "Trip", date: "2027-02-31" })] }).join()).toMatch(/exists on the calendar/);
    expect(problems({ ...t, components: [...t.components, widget(0, { kind: "note", look: "small", text: "safe\u202Egnp.exe" })] }).join()).toMatch(/hidden/);
    const many = Array.from({ length: MAX_WIDGETS + 1 }, (_, n) => widget(n));
    expect(problems({ ...t, components: [...t.components, ...many] })).toContain(`components: at most ${MAX_WIDGETS} widgets`);
  });
});
