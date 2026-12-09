import { describe, expect, it } from "vitest";
// @ts-expect-error no @types/node in this project; vitest runs in Node, so fs is there
import { readdirSync, readFileSync } from "node:fs";
import { findDuplicateKey, parseThemeBytes } from "./raw";

// the same files crates/theme reads in Rust
const dir = "resources/theme-fixtures/raw-invalid/"; // vitest runs from the project root
const files: string[] = readdirSync(dir).filter((f: string) => f.endsWith(".json"));
const bytes = (s: string) => new TextEncoder().encode(s);

describe("raw file checks", () => {
  it.each(files)("rejects %s before the schema runs", (f) => {
    const r = parseThemeBytes(new Uint8Array(readFileSync(dir + f)));
    expect(r.ok).toBe(false);
  });

  it("covers every raw rule", () => {
    expect(files.length).toBeGreaterThanOrEqual(9);
  });

  it("accepts plain JSON and returns it parsed", () => {
    expect(parseThemeBytes(bytes('{"a": [1, {"b": "x"}], "c": "é ✓ 😀"}'))).toEqual({ ok: true, json: { a: [1, { b: "x" }], c: "é ✓ 😀" } });
  });

  it("finds duplicates only within one object, not across objects or arrays", () => {
    expect(findDuplicateKey('{"a": {"x": 1}, "b": {"x": 2}, "c": [{"x": 1}, {"x": 2}]}')).toBeNull();
    expect(findDuplicateKey('{"a": 1, "b": {"c": 2}, "a": 3}')).toBe("a");
  });

  it("isn't fooled by colons, quotes or braces inside strings", () => {
    expect(findDuplicateKey('{"a": "x:{\\"a\\": 1}", "b": "]"}')).toBeNull();
  });

  it("says which key is doubled", () => {
    const r = parseThemeBytes(bytes('{"accent": 1, "accent": 2}'));
    expect(r.ok === false && r.problems[0]).toMatch(/"accent" appears twice/);
  });
});
