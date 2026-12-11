import { beforeEach, describe, expect, it } from "vitest";
import { checkTheme, resolve, settleVersion, TEMPLATES, type Theme } from "./schema/theme";
import { applyMood, fromHsl, MOODS, toHsl, type MoodId } from "./moods";
import { ratio } from "./dock-fit";
import { describe as words, nameChange } from "./change-words";
import { templateById, useDraft } from "./theme-state";

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mood = (t: Theme, id: MoodId, times = 1) => { const d = structuredClone(t); for (let i = 0; i < times; i++) { applyMood(d, id); settleVersion(d); } return d; };
const dockBg = (t: Theme) => resolve(t, t.components.find((c) => c.type === "dock")!.style.background as string);

describe("moods", () => {
  it("colour maths goes there and back", () => {
    for (const h of ["#5cd2ff", "#ff6fb5", "#1c1c1e", "#b4ff39", "#ffffff", "#000000"]) {
      const back = rgb(fromHsl(toHsl(h))), want = rgb(h);
      back.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(1));
    }
  });

  it("every mood, pressed many times, leaves every template passing the theme check", () => {
    for (const t of TEMPLATES) for (const { id } of MOODS) {
      const r = checkTheme(mood(t, id, 8));
      expect(r.ok, `${t.metadata.id} ${id}: ${r.ok ? "" : r.problems.join("; ")}`).toBe(true);
    }
  });

  it("an accent that was readable on the dock stays readable (3:1)", () => {
    for (const t of TEMPLATES) for (const id of ["calmer", "cosier", "bolder"] as MoodId[]) {
      const before = ratio(rgb(t.designTokens.color.accent), rgb(dockBg(t)));
      const after = mood(t, id, 4);
      if (before >= 3) expect(ratio(rgb(after.designTokens.color.accent), rgb(dockBg(after))), `${t.metadata.id} ${id}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("darker and lighter keep the accent readable on the dock, whatever colour the dock takes", () => {
    for (const base of TEMPLATES) for (const link of [undefined, "{color.background}", "{color.surface}"]) {
      const t = structuredClone(base);
      if (link) (t.components.find((c) => c.type === "dock")!.style as Record<string, string>).background = link;
      const before = ratio(rgb(t.designTokens.color.accent), rgb(dockBg(t)));
      for (const id of ["darker", "lighter"] as MoodId[]) {
        const after = mood(t, id, 30);
        if (before >= 3) expect(ratio(rgb(after.designTokens.color.accent), rgb(dockBg(after))), `${t.metadata.id} ${link} ${id}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("a theme already low on contrast can still be moved toward readable", () => {
    const t = structuredClone(templateById("midnight-city"));
    t.designTokens.color.text = "#5a5a5a"; // grey on a dark background: under 4.5:1
    const r = (x: Theme) => ratio(rgb(x.designTokens.color.background), rgb(x.designTokens.color.text));
    expect(r(t)).toBeLessThan(4.5);
    const darker = mood(t, "darker");
    expect(r(darker)).toBeGreaterThan(r(t));
  });

  it("calmer on a very round theme makes it rounder, not squarer", () => {
    const t = structuredClone(templateById("midnight-city"));
    t.designTokens.radius.md = 40;
    expect(mood(t, "calmer").designTokens.radius.md).toBe(44);
    expect(checkTheme(mood(t, "cosier", 3)).ok).toBe(true);
  });

  it("calmer softens the accent and rounds the corners; bolder does the opposite", () => {
    const t = templateById("midnight-city");
    const calm = mood(t, "calmer"), bold = mood(t, "bolder");
    expect(toHsl(calm.designTokens.color.accent)[1]).toBeLessThan(toHsl(t.designTokens.color.accent)[1]);
    expect(calm.designTokens.radius.md).toBeGreaterThan(t.designTokens.radius.md);
    expect(bold.designTokens.radius.md).toBeLessThan(t.designTokens.radius.md);
    const icons = (x: Theme) => (x.components.find((c) => c.type === "dock") as { props: { iconSize: number } }).props.iconSize;
    expect(icons(bold)).toBe(icons(t) + 8);
    expect(icons(mood(t, "bolder", 20))).toBeLessThanOrEqual(80);
  });

  it("darker and lighter cancel out, keep text readable, and stop at a limit", () => {
    for (const t of TEMPLATES) {
      const c = t.designTokens.color;
      for (const id of ["darker", "lighter"] as MoodId[]) {
        const far = mood(t, id, 30).designTokens.color;
        expect(ratio(rgb(far.background), rgb(far.text)), `${t.metadata.id} ${id}`).toBeGreaterThanOrEqual(4.5);
        expect(ratio(rgb(far.surface), rgb(far.text))).toBeGreaterThanOrEqual(4.5);
      }
      // any step that happens is cancelled by the opposite one (a refused step at the end changes nothing at all)
      for (const [go, undo] of [["darker", "lighter"], ["lighter", "darker"]] as MoodId[][]) {
        const step = mood(t, go);
        if (JSON.stringify(step) === JSON.stringify(t)) continue;
        const back = mood(step, undo).designTokens.color;
        for (const k of ["background", "surface"] as const) rgb(back[k]).forEach((v, i) => expect(Math.abs(v - rgb(c[k])[i]), `${t.metadata.id} ${go} ${k}`).toBeLessThanOrEqual(2));
      }
    }
    expect(mood(templateById("midnight-city"), "darker").designTokens.color.surface).not.toBe(templateById("midnight-city").designTokens.color.surface);
  });

  it("no mood adds a part or changes the file format", () => {
    for (const t of TEMPLATES) for (const { id } of MOODS) {
      const after = mood(t, id, 3);
      expect(after.schemaVersion, `${t.metadata.id} ${id}`).toBe(t.schemaVersion);
      expect(after.components.map((c) => c.type)).toEqual(t.components.map((c) => c.type));
      expect("desktop" in after).toBe("desktop" in t);
    }
  });

  it("cosier warms the accent (more red, less blue) instead of turning it green", () => {
    for (const t of TEMPLATES) {
      const [r0, , b0] = rgb(t.designTokens.color.accent), [r1, , b1] = rgb(mood(t, "cosier").designTokens.color.accent);
      if (r0 < 250) expect(r1, t.metadata.id).toBeGreaterThan(r0);
      if (b0 > 100) expect(b1, t.metadata.id).toBeLessThan(b0);
    }
  });

  it("less busy hides the dock until pointed at and drops the date", () => {
    const t = mood(templateById("study-os"), "quieter");
    const dock = t.components.find((c) => c.type === "dock") as { props: { autoHide: boolean } };
    const clock = t.components.find((c) => c.type === "clock") as { props: { showDate: boolean } };
    expect(dock.props.autoHide).toBe(true);
    expect(clock.props.showDate).toBe(false);
  });

  it("a part that held the old accent as a plain colour follows the new one", () => {
    const t = structuredClone(templateById("arena"));
    const dock = t.components.find((c) => c.type === "dock")!;
    (dock.style as Record<string, string>).accent = t.designTokens.color.accent;
    const after = mood(t, "calmer");
    expect((after.components.find((c) => c.type === "dock")!.style as Record<string, string>).accent).toBe(after.designTokens.color.accent);
  });
});

describe("the change note names the mood", () => {
  const press = (id: MoodId, did: string) => useDraft.getState().edit((d) => { const b = structuredClone(d); applyMood(d, id); nameChange(b, d, did); });
  beforeEach(() => { localStorage.clear(); useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] }); });

  it("one press is one undo step, named the same both ways", () => {
    const before = useDraft.getState().draft;
    press("calmer", "Made it calmer");
    const after = useDraft.getState().draft;
    expect(useDraft.getState().past).toHaveLength(1);
    expect(words(before, after)).toBe("Made it calmer");
    useDraft.getState().back();
    expect(useDraft.getState().draft).toBe(before);
    // a plain edit afterwards is described as usual, not as the mood
    useDraft.getState().edit((d) => { d.designTokens.color.accent = "#ff0000"; });
    expect(words(before, useDraft.getState().draft)).toBe("Accent colour changed");
  });

  it("saving or renaming the theme keeps the mood's name for Undo", () => {
    const before = useDraft.getState().draft;
    press("cosier", "Made it cosier");
    const id = useDraft.getState().draft.metadata.id;
    useDraft.getState().relabel(id, "My cosy desk");
    expect(words(before, useDraft.getState().draft)).toBe("Made it cosier");
  });

  it("a hand edit that lands on a mood's look is still named as itself", () => {
    press("quieter", "Made it less busy");
    const dock = () => useDraft.getState().draft.components.find((c) => c.type === "dock") as { props: { autoHide: boolean } };
    useDraft.getState().edit((d) => { (d.components.find((c) => c.type === "dock") as { props: { autoHide: boolean } }).props.autoHide = false; });
    const off = useDraft.getState().draft;
    useDraft.getState().edit((d) => { (d.components.find((c) => c.type === "dock") as { props: { autoHide: boolean } }).props.autoHide = true; });
    expect(dock().props.autoHide).toBe(true);
    expect(words(off, useDraft.getState().draft)).toBe("Dock hides until pointed at");
  });
});
