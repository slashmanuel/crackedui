import { describe, expect, it } from "vitest";
// @ts-expect-error no @types/node in this project; vitest runs in Node, so fs is there
import { existsSync, readdirSync, readFileSync } from "node:fs";
// @ts-expect-error same as above
import { execFileSync } from "node:child_process";
import { checkThemeBytes } from "./theme";

/*
 * The TypeScript and Rust checkers must give the same verdict on every shared file.
 * Needs the Rust tool built first:  cd crates\theme; cargo build --bin theme-check
 * (or point THEME_CHECK at it, for a build made in WSL). Skipped when it isn't there:
 * Smart App Control blocks cargo builds on the main dev PC.
 */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const exe = [env.THEME_CHECK, "crates/theme/target/debug/theme-check.exe", "crates/theme/target/debug/theme-check"].find((p) => p && existsSync(p));
const dirs = ["resources/default-themes", "resources/theme-fixtures/valid", "resources/theme-fixtures/invalid", "resources/theme-fixtures/raw-invalid"];
const files: string[] = dirs.flatMap((d) => readdirSync(d).filter((f: string) => f.endsWith(".json")).map((f: string) => `${d}/${f}`));

describe("TypeScript and Rust agree", () => {
  // CI sets THEME_CHECK_REQUIRED, so a missing tool fails there instead of skipping without a word
  it.runIf(env.THEME_CHECK_REQUIRED)("has the Rust tool to compare with", () => expect(exe, "theme-check not built").toBeTruthy());
  it.skipIf(!exe)("gives the same verdict on every shared file", () => {
    const out: string = execFileSync(exe, files, { encoding: "utf8" });
    const rust = Object.fromEntries(out.trim().split(/\r?\n/).map((l) => { const [verdict, path] = l.split("\t"); return [path, verdict]; }));
    for (const f of files) {
      const ts = checkThemeBytes(new Uint8Array(readFileSync(f))).ok ? "accept" : "reject";
      expect(`${f}: ${rust[f]}`).toBe(`${f}: ${ts}`);
    }
  });

  // The fixtures only test what someone thought of. These are thousands of broken copies of the richest valid files: every value
  // in turn swapped for one of the wrong things below, every object turned into a list, every key taken out, an unknown key added.
  it.skipIf(!exe)("gives the same verdict on thousands of broken variants", () => {
    const lines: string[] = [], what: string[] = [];
    for (const f of VARIANT_SOURCES) {
      const theme = JSON.parse(readFileSync(f, "utf8"));
      for (const [label, v] of variants(theme)) { lines.push(JSON.stringify(v)); what.push(`${f} ${label}`); }
    }
    const out: string[] = execFileSync(exe, ["-"], { input: lines.join("\n") + "\n", encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim().split(/\r?\n/);
    expect(out.length).toBe(lines.length);
    const differ = lines.flatMap((l, i) => {
      const ts = checkThemeBytes(new TextEncoder().encode(l)).ok ? "accept" : "reject";
      return ts === out[i] ? [] : [`${what[i]}: TypeScript ${ts}s, Rust ${out[i]}s`];
    });
    expect(differ.slice(0, 20)).toEqual([]);
    expect(lines.length).toBeGreaterThan(5000);
  }, 120_000);
});

export const VARIANT_SOURCES = ["resources/theme-fixtures/valid/format-7-every-part.json", "resources/theme-fixtures/valid/with-pinned.json", "resources/default-themes/midnight-city.json"];
const WRONG: [string, unknown][] = [["null", null], ["a list", []], ["an object", {}], ["0.5", 0.5], ["-1", -1], ["100000", 100000], ["empty text", ""], ["text", "x"], ["true", true]];

/** Every broken copy of a theme, each with a label that says what was changed where. */
export function* variants(theme: unknown): Generator<[string, unknown]> {
  const copy = () => structuredClone(theme);
  const at = (root: unknown, path: (string | number)[]) => path.reduce<unknown>((o, k) => (o as Record<string | number, unknown>)[k], root);
  const walk = function* (node: unknown, path: (string | number)[]): Generator<[string, (root: unknown) => void]> {
    const set = (v: unknown) => (root: unknown) => { const parent = at(root, path.slice(0, -1)) as Record<string | number, unknown>; parent[path[path.length - 1]] = structuredClone(v); };
    if (path.length) for (const [name, v] of WRONG) yield [`${path.join(".")} = ${name}`, set(v)];
    if (Array.isArray(node)) {
      if (node.length) yield [`${path.join(".")} with its first item twice`, (root) => { const a = at(root, path) as unknown[]; a.push(structuredClone(a[0])); }];
      for (let i = 0; i < node.length; i++) yield* walk(node[i], [...path, i]);
    } else if (node && typeof node === "object") {
      if (path.length) yield [`${path.join(".")} as a list of its values`, set(Object.values(node))];
      yield [`${path.join(".") || "the file"} with an unknown key`, (root) => { (at(root, path) as Record<string, unknown>).zz = 1; }];
      for (const k of Object.keys(node)) {
        yield [`${[...path, k].join(".")} taken out`, (root) => { delete (at(root, path) as Record<string, unknown>)[k]; }];
        yield* walk((node as Record<string, unknown>)[k], [...path, k]);
      }
    }
  };
  for (const [label, change] of walk(theme, [])) { const v = copy(); change(v); yield [label, v]; }
}
