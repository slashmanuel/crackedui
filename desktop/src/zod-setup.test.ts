import { describe, expect, it } from "vitest";
import { globalConfig } from "zod/v4/core";
import "./schema/theme";

// every file of the app, as text (tests aside)
const files = Object.entries(import.meta.glob(["./**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}"], { query: "?raw", import: "default", eager: true }) as Record<string, string>);

describe("zod never tests whether it may run generated code (the window's security policy forbids it)", () => {
  it("is set up before any schema is made", () => {
    expect(globalConfig.jitless).toBe(true);
  });

  it("every file that makes schemas imports the setup first", () => {
    const users = files.filter(([, src]) => /from ["']zod(\/[^"']*)?["']/.test(src)).map(([path]) => path).filter((p) => !p.endsWith("zod-setup.ts"));
    expect(users.length).toBeGreaterThan(4);
    for (const p of users) {
      const src = files.find(([q]) => q === p)![1];
      const setup = src.search(/import "(\.\.?\/)+zod-setup";/), zod = src.search(/from ["']zod(\/[^"']*)?["']/);
      expect(setup >= 0 && setup < zod, `${p} imports zod before ./zod-setup`).toBe(true);
    }
  });
});
