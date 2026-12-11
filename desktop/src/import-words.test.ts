import { describe, expect, it } from "vitest";
import { checkImported, plainProblems, shortenName } from "./import-words";
import { templateById } from "./theme-state";
import { settleVersion } from "./schema/theme";

const enc = (x: unknown) => new TextEncoder().encode(typeof x === "string" ? x : JSON.stringify(x));
const arena = () => settleVersion(structuredClone(templateById("arena")));

describe("a broken theme file, said in plain words", () => {
  it("never shows the checker's own words", () => {
    const t = arena() as unknown as { metadata: { author: unknown }; components: { props: Record<string, unknown> }[] };
    t.metadata.author = 7; t.components[0].props.iconSize = 9999;
    const r = checkImported(enc(t));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.say).toBe("It has settings this app can't read, in its name and details and the parts of its desktop, so it can't be opened. Nothing in it was run.");
    expect(r.say).not.toMatch(/metadata|components\.\d|Too big|expected/);
  });

  it.each([
    ["{", "Its text isn't laid out the way a theme is. It may be cut off or damaged. Nothing in it was run."],
    ["", "It's empty. Nothing in it was run."],
    ["﻿{}", "It starts with a hidden mark some editors add (a byte-order mark), which a theme file can't have. Save it as UTF-8 without one. Nothing in it was run."],
    ['{"a":1,"a":2}', "It gives the same setting twice, so which one counts isn't clear. Nothing in it was run."],
    ['{"format":"other"}', "It isn't a CrackedUI theme. Nothing in it was run."],
    ["[1]", "It isn't a CrackedUI theme. Nothing in it was run."],
  ])("%s", (text, said) => {
    const r = checkImported(enc(text));
    expect(!r.ok && r.say).toBe(said);
  });

  it("a setting this app doesn't know, at the top of the file, is said plainly", () => {
    const t = { ...arena(), extra: 1 };
    const r = checkImported(enc(t));
    expect(!r.ok && r.say).toBe("It has settings this app can't read, in the file's top level, so it can't be opened. Nothing in it was run.");
  });

  it("text in another encoding says so", () => {
    expect(checkImported(new Uint8Array([0x7b, 0xff, 0x7d]))).toEqual({ ok: false, say: "Its text isn't saved as UTF-8, the only kind a theme file can be. Nothing in it was run." });
  });

  it("a theme made for a newer CrackedUI says to update", () => {
    expect(plainProblems(["schemaVersion: made for a newer CrackedUI (theme format 9). Update CrackedUI to open it."])).toBe("It was made for a newer CrackedUI. Update CrackedUI to open it.");
    expect(plainProblems(["compatibility.minimumAppVersion: needs CrackedUI 9.0.0 or newer (this is 0.1.0)"])).toBe("It needs CrackedUI 9.0.0 or newer. Update CrackedUI to open it.");
  });
});

describe("a name longer than 40 characters", () => {
  it("is shortened and said so, instead of the whole file being refused", () => {
    const t = arena(); t.metadata.name = "A very long theme name that goes on and on past forty";
    const r = checkImported(enc(t));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.theme.metadata.name).toBe("A very long theme name that goes on and");
    expect(r.notes).toEqual(['Its name was longer than 40 characters, so it\'s kept as "A very long theme name that goes on and".']);
  });

  it("is cut without splitting a character or ending on a space", () => {
    expect(shortenName("a".repeat(39) + "😀tail")).toBe("a".repeat(39));
    expect(shortenName("b".repeat(39) + " and more")).toBe("b".repeat(39));
  });

  it("still refuses a file whose other problems the shorter name doesn't fix", () => {
    const t = arena() as unknown as { metadata: { name: string; author: unknown } }; t.metadata.name = "x".repeat(60); t.metadata.author = 7;
    expect(checkImported(enc(t)).ok).toBe(false);
  });
});
