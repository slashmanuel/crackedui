/*
 * Key names as the person's own keyboard prints them: on a Mac the app's Ctrl shortcuts are pressed with ⌘ (App.tsx and the
 * palette accept either), Alt is ⌥ Option and Shift is ⇧. Read each time, not once, so tests and a changed user agent both get it right.
 */
export const isMac = () => {
  const n = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad/i.test(n.userAgentData?.platform || n.platform || n.userAgent || "");
};

// "Control" is the real Control key (a Mac's Ctrl+click), not the Ctrl the app's shortcuts use, which a Mac presses with ⌘
const MAC: Record<string, string> = { Ctrl: "⌘", Alt: "⌥", Shift: "⇧", Control: "⌃" };
const ORDER = ["⌃", "⌥", "⇧", "⌘"]; // the order Mac menus print modifiers in: ⇧⌘Z, not ⌘⇧Z

/** One key's name on this computer: on a Mac, Ctrl is ⌘, Alt is ⌥ and Shift is ⇧; every other name stays. */
export const keyName = (k: string) => (isMac() ? MAC[k] ?? k : k === "Control" ? "Ctrl" : k);

/** The words people type to search for a key, so "cmd z" finds Undo on a Mac and "ctrl z" on Windows. */
export const keyWords = (k: string) => `${k} ${keyName(k)} ${isMac() ? { Ctrl: "cmd command", Alt: "option opt", Control: "control ctrl", Shift: "shift" }[k] ?? "" : ""}`;

/** A combination's keys in the order this system prints them: ⇧ before ⌘ on a Mac, as written on Windows. */
export const inOrder = (keys: string[]) => (!isMac() ? keys : [...keys].sort((a, b) => rank(a) - rank(b)));
const rank = (k: string) => { const i = ORDER.indexOf(MAC[k] ?? ""); return i < 0 ? ORDER.length : i; };

/** A shortcut written out for text: "Ctrl+Shift+Z" on Windows, "⇧⌘Z" on a Mac, as each system's menus print it. */
export function combo(...keys: string[]) {
  if (!isMac()) return keys.join("+");
  const names = keys.map(keyName), mods = names.filter((k) => ORDER.includes(k)).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return [...mods, ...names.filter((k) => !ORDER.includes(k))].join("");
}

const SPOKEN: Record<string, string> = { "⌘": "Command", "⌥": "Option", "⇧": "Shift", "⌃": "Control" };
/** A key as a screen reader should say it: "Command" for ⌘ (NVDA and JAWS may skip the symbol); every word name stays. */
export const keySpoken = (k: string) => SPOKEN[keyName(k)] ?? keyName(k);
/** A shortcut in words, for an aria-label: "Ctrl+K" on Windows, "Command K" on a Mac. */
export const comboSpoken = (...keys: string[]) => (isMac() ? inOrder(keys).map(keySpoken).join(" ") : keys.join("+"));

/** The Alt key in a sentence: "Alt" on Windows, "Option" on a Mac. */
export const altWord = () => (isMac() ? "Option" : "Alt");

/** Redo as each system's apps write it: Ctrl+Y on Windows, ⇧⌘Z on a Mac (both work everywhere in the app). */
export const redoKeys = () => (isMac() ? combo("Ctrl", "Shift", "Z") : combo("Ctrl", "Y"));
