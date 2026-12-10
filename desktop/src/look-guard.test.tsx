import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const calls: string[] = [];
let drift: string[] = [];
vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: async (cmd: string) => { calls.push(cmd); if (cmd === "look_drift") return drift; if (cmd === "look_fix") { drift = []; return null; } return null; },
}));
const { LookGuard, LOOK_CHANGED, partsSaid } = await import("./look-guard");
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));
afterEach(() => { cleanup(); calls.length = 0; drift = []; });

describe("Look Guard", () => {
  it("names what changed in plain words", () => {
    expect(partsSaid(["wallpaper"])).toBe("wallpaper");
    expect(partsSaid(["wallpaper", "mode", "accent"])).toBe("wallpaper, light or dark setting and accent colour");
  });

  it("stays out of the way while Windows still shows the applied look", async () => {
    render(<LookGuard />);
    await settle();
    expect(calls).toEqual(["look_drift"]);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says what Windows changed and puts it back on one click", async () => {
    drift = ["wallpaper", "accent"];
    render(<LookGuard />);
    await settle();
    expect(screen.getByRole("status").textContent).toContain("Your wallpaper and accent colour changed since you applied your theme.");
    fireEvent.click(screen.getByRole("button", { name: "Put it back" }));
    await settle();
    expect(calls).toContain("look_fix");
    expect(screen.getByRole("status").textContent).toContain("Put back.");
  });

  it("can keep Windows' version instead, and checks again after an apply and when the app comes back into view", async () => {
    drift = ["mode"];
    render(<LookGuard />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Keep it as it is" }));
    await settle();
    expect(calls).toContain("look_accept");
    expect(screen.queryByRole("status")).toBeNull();
    calls.length = 0;
    window.dispatchEvent(new Event(LOOK_CHANGED));
    window.dispatchEvent(new Event("focus"));
    await settle();
    expect(calls).toEqual(["look_drift", "look_drift"]);
  });
});
