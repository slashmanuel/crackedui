import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

let tauri = true, fail = false;
const START = [
  { name: "Notepad", path: "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Notepad.lnk" },
  { name: "Paint", path: "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Paint.lnk" },
  { name: "Spotify", path: "C:\\Users\\me\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Spotify.lnk" },
  { name: "Sneaky\u202egpj", path: "C:\\Apps\\sneaky.lnk" }, // a name that flips the text after it: never offered
];
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri,
  invoke: async (cmd: string) => { if (cmd !== "start_apps") return null; if (fail) throw "access denied"; return START; },
}));
const { DockPins } = await import("./dock-pins");
const { dockOf } = await import("./preview");
const { checkTheme, TEMPLATES } = await import("./schema/theme");
type Theme = (typeof TEMPLATES)[number];

let latest: Theme;
function Host() {
  const [t, setT] = useState(() => structuredClone(TEMPLATES.find((x) => x.components.some((c) => c.type === "dock"))!));
  latest = t;
  return <DockPins t={t} edit={(fn) => setT((p) => { const d = structuredClone(p); fn(d); return d; })} />;
}
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));
const pins = () => dockOf(latest).props.pinned.map((p) => p.name);
afterEach(() => { cleanup(); tauri = true; fail = false; });

describe("pinning apps to the dock", () => {
  it("finds Start menu apps by name and pins them at the end, keeping the theme valid", async () => {
    render(<Host />);
    expect(screen.getByText("No apps yet. Add the ones you open most.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add an app" }));
    await settle();
    expect(screen.queryByRole("button", { name: /Sneaky/ })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Find an app in your Start menu" }), { target: { value: "pai" } });
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toContain("Paint");
    expect(screen.queryByRole("button", { name: "Notepad" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Paint" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Spotify" }));
    expect(pins()).toEqual(["Paint", "Spotify"]);
    expect(screen.queryByRole("button", { name: "Paint" })).toBeNull(); // pinned apps leave the list to add from
    expect(checkTheme(latest).ok).toBe(true);
  });

  it("keeps an app taken off in the list, unticked, so it's one tick to put back", async () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Add an app" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Notepad" }));
    fireEvent.click(screen.getByRole("button", { name: "Paint" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Notepad" }));
    expect(pins()).toEqual(["Paint"]);
    expect((screen.getByRole("checkbox", { name: "Notepad" }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("checkbox", { name: "Notepad" }));
    expect(pins()).toEqual(["Paint", "Notepad"]);
    fireEvent.click(screen.getByRole("button", { name: "Move Notepad up" }));
    expect(pins()).toEqual(["Notepad", "Paint"]);
  });

  it("never holds more than 24 apps, even when one taken off is ticked back", async () => {
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Add an app" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Notepad" }));
    // fill the dock to 24 with made-up apps, past what the search offers
    const more = Array.from({ length: 23 }, (_, i) => ({ name: `App ${i}`, path: String.raw`C:\Apps\app${i}.lnk` }));
    cleanup();
    let full!: Theme;
    function Full() {
      const [t, setT] = useState(() => { const d = structuredClone(latest); dockOf(d).props.pinned = [...dockOf(d).props.pinned, ...more]; return d; });
      full = t;
      return <DockPins t={t} edit={(fn) => setT((p) => { const d = structuredClone(p); fn(d); return d; })} />;
    }
    render(<Full />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Notepad" })); // 23 now
    fireEvent.click(screen.getByRole("button", { name: "Add an app" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Paint" })); // 24 again
    expect(document.activeElement).toBe(screen.getByRole("searchbox")); // focus back on the search, not lost
    expect((screen.getByRole("checkbox", { name: "Notepad" }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Spotify" }) as HTMLButtonElement).disabled).toBe(true);
    expect(dockOf(full).props.pinned).toHaveLength(24);
    const r = checkTheme(full);
    expect(r.ok ? "" : JSON.stringify(r)).toBe("");
  });

  it("says when the Start menu can't be read, and lets you try again", async () => {
    fail = true;
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Add an app" }));
    await settle();
    expect(screen.getByRole("alert").textContent).toBe("Your Start menu couldn't be read: access denied");
    expect(screen.getByRole("button", { name: "Add an app" })).toBeTruthy();
  });

  it("in the browser, says pinning needs the desktop app", () => {
    tauri = false;
    render(<Host />);
    expect(screen.getByText(/Pinning apps needs the CrackedUI desktop app/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add an app" })).toBeNull();
  });
});
