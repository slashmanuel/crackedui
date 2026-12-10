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
});
