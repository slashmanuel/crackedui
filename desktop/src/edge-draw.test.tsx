import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { EdgeLayer } from "./edge-draw";
import { rowsFit } from "./desktop-draw";
import type { Theme } from "./schema/theme";
import f4 from "../resources/theme-fixtures/valid/format-4-every-part.json";
import f3 from "../resources/theme-fixtures/valid/format-3-every-part.json";

afterEach(cleanup);
const now = new Date(2026, 11, 8, 9, 5);

describe("the Edge shell in a preview", () => {
  it("draws nothing for a theme without a frame or rail", () => {
    const { container } = render(<EdgeLayer t={f3 as Theme} now={now} />);
    expect(container.innerHTML).toBe("");
  });

  it("draws the frame and a rail with one dot per workspace and a stacked clock", () => {
    const t = f4 as Theme, rail = t.components.find((c) => c.type === "rail")!;
    const { container } = render(<EdgeLayer t={t} now={now} />);
    const el = container.querySelector("[data-part=rail]")!;
    expect(container.querySelector("[data-part=edge]")).not.toBeNull();
    expect(el.firstElementChild!.children).toHaveLength((rail.props as { workspaces: number }).workspaces);
    expect(el.textContent).toContain("09");
    expect(el.textContent).toContain("05");
  });

  it("keeps desktop shortcuts clear of the frame band", () => {
    const t = f4 as Theme;
    expect(rowsFit({ ...t, edge: { ...t.edge!, thickness: 24 } })).toBeLessThanOrEqual(rowsFit({ ...t, edge: undefined }));
  });
});
