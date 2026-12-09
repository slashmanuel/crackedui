// @vitest-environment node
import { describe, expect, it } from "vitest";

// rules that only the browser can draw: jsdom ignores CSS, so this reads the stylesheet for the ones accessibility depends on
// Vitest hands CSS imports back empty, and the app has no Node types, so fs comes in untyped
const { readFileSync } = await import(/* @vite-ignore */ ["node", "fs"].join(":"));
const css = (readFileSync(new URL("./App.css", import.meta.url), "utf8") as string).replace(/\/\*[\s\S]*?\*\//g, "");
const block = (at: string) => { const i = css.indexOf(at); let d = 0, j = css.indexOf("{", i); for (let k = j; k < css.length; k++) { if (css[k] === "{") d++; if (css[k] === "}" && !--d) return css.slice(j, k); } return ""; };

describe("the stylesheet", () => {
  it("keeps swatch colours in Windows High Contrast, with an edge and a Highlight ring on the chosen one", () => {
    expect(css).toMatch(/@media \(forced-colors: active\)\s*\{\s*\[role="menuitem"\]:focus\s*\{[^}]*outline:\s*2px solid Highlight[^}]*\}\s*\[role="menuitem"\]\[aria-disabled="true"\]\s*\{[^}]*color:\s*GrayText/); // the part menu
    const hc = block("@media (forced-colors: active)");
    expect(hc).toMatch(/\[data-swatch\]\s*\{[^}]*forced-color-adjust:\s*none[^}]*border:\s*2px solid ButtonText/);
    expect(hc).toMatch(/\[data-swatch\]\[aria-pressed="true"\]\s*\{[^}]*outline:\s*2px solid Highlight/);
  });

  it("outlines the drawn Start panel's placeholder shapes in High Contrast, where their background colour is dropped", () => {
    expect(css).toMatch(/@media \(forced-colors: active\)\s*\{\s*\[data-part="start"\] span:empty\s*\{[^}]*outline:\s*1px solid CanvasText/);
  });

  it("gives a slider at least 24 px to press (WCAG 2.5.8)", () => {
    const h = /\.slider\s*\{[^}]*\sheight:\s*(\d+)px/.exec(css);
    expect(Number(h?.[1])).toBeGreaterThanOrEqual(24);
  });

  it("rings a focused text field, rings the box a search field sits in, and leaves the palette its underline", () => {
    expect(css).toMatch(/:is\(input:not\(\[type\]\), input\[type="text"\], input\[type="number"\], input\[type="search"\], textarea\):focus-visible\s*\{\s*outline:\s*2px solid var\(--accent\)/);
    expect(css).toMatch(/label:not\(\.palette label\):has\([^{]*:focus-visible\)\s*\{\s*outline:\s*2px solid var\(--accent\)/);
    expect(css).toMatch(/\.palette input:focus-visible\s*\{\s*outline:\s*none/);
  });
});
