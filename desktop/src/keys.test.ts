import { afterEach, describe, expect, it, vi } from "vitest";
import { altWord, combo, inOrder, isMac, keyName, redoKeys } from "./keys";

afterEach(() => vi.restoreAllMocks());
const asMac = () => vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");

describe("key names for this computer", () => {
  it("writes Windows keys as they're printed on the keys", () => {
    expect(isMac()).toBe(false);
    expect([combo("Ctrl", "Z"), combo("Ctrl", "Shift", "Z"), redoKeys(), keyName("Alt"), keyName("Control"), altWord()]).toEqual(["Ctrl+Z", "Ctrl+Shift+Z", "Ctrl+Y", "Alt", "Ctrl", "Alt"]);
    expect(inOrder(["Ctrl", "Shift", "Z"])).toEqual(["Ctrl", "Shift", "Z"]);
  });
  it("writes Mac keys as Mac menus do: symbols, modifiers in order, no plus", () => {
    asMac();
    expect(isMac()).toBe(true);
    expect([combo("Ctrl", "Z"), combo("Ctrl", "Shift", "Z"), combo("Shift", "Alt", "Ctrl", "K"), redoKeys()]).toEqual(["⌘Z", "⇧⌘Z", "⌥⇧⌘K", "⇧⌘Z"]);
    expect(inOrder(["Ctrl", "Shift", "Z"])).toEqual(["Shift", "Ctrl", "Z"]);
    expect([keyName("Ctrl"), keyName("Alt"), keyName("Shift"), keyName("Control"), keyName("F10"), altWord()]).toEqual(["⌘", "⌥", "⇧", "⌃", "F10", "Option"]);
  });
});
