import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWidget, rawLink, readWidget } from "./widget-link";

const FILE = { format: "crackedui.widget", version: 1, name: "Sunny corner", author: "Ada", widget: { props: { kind: "weather", look: "bold", units: "c" }, style: { accent: "#ffcc00", radius: 20 } } };
afterEach(() => vi.unstubAllGlobals());

describe("widget from a link", () => {
  it("reads a good widget file", () => {
    const r = readWidget(JSON.stringify(FILE));
    expect(r.ok && r.file.widget.props).toEqual({ kind: "weather", look: "bold", units: "c" });
  });

  it("refuses anything that isn't plain settings, in plain words", () => {
    const bad = (x: unknown) => { const r = readWidget(typeof x === "string" ? x : JSON.stringify(x)); return r.ok ? "" : r.why; };
    expect(bad("not json")).toMatch(/isn't JSON/);
    expect(bad({ ...FILE, format: "other" })).toMatch(/isn't a CrackedUI widget/);
    expect(bad({ ...FILE, script: "alert(1)" })).toBe("It has settings this app can't read, in the file's top level, so it wasn't added. Nothing in it was run."); // extra fields: no room for code
    expect(bad({ ...FILE, widget: { ...FILE.widget, style: { background: "url(https://x.test/a.png)" } } })).toBe("It has settings this app can't read, in its colours, corners or font, so it wasn't added. Nothing in it was run.");
    expect(bad({ ...FILE, widget: { props: { kind: "html", look: "small" } } })).toBe("It has settings this app can't read, in the widget's own settings, so it wasn't added. Nothing in it was run.");
    expect(bad({ ...FILE, name: "" })).toMatch(/in its name, so/);
    for (const x of [{ ...FILE, script: 1 }, { ...FILE, name: "x".repeat(99) }]) expect(bad(x)).not.toMatch(/widget\.|Too big|expected|Unrecognized/);
    expect(bad(" ".repeat(64_001))).toMatch(/too big/);
  });

  it("takes https links only, and turns a GitHub page link into the raw file", () => {
    expect(rawLink("http://example.com/w.json")).toBeNull();
    expect(rawLink("javascript:alert(1)")).toBeNull();
    expect(String(rawLink("https://github.com/a/b/blob/main/w/sun.crackedui-widget.json"))).toBe("https://raw.githubusercontent.com/a/b/main/w/sun.crackedui-widget.json");
  });

  it("downloads without cookies and stops reading past 64 KB even when the site hides the size", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify(FILE)));
    vi.stubGlobal("fetch", f);
    expect((await fetchWidget("https://example.com/w.json")).ok).toBe(true);
    expect((f.mock.calls[0] as unknown[])[1]).toMatchObject({ credentials: "omit" });
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({ pull(c) { sent++; c.enqueue(new Uint8Array(16_000).fill(32)); } });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(endless)));
    const r = await fetchWidget("https://example.com/huge.json");
    expect(r.ok ? "" : r.why).toMatch(/too big/);
    expect(sent).toBeLessThan(10);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    const gone = await fetchWidget("https://example.com/w.json");
    expect(gone.ok ? "" : gone.why).toMatch(/404/);
  });

  it("never gets stuck or reads past https: redirects to http, passwords in links, broken downloads, big multi-byte files", async () => {
    const moved = new Response(JSON.stringify(FILE));
    Object.defineProperty(moved, "url", { value: "http://example.com/w.json" });
    vi.stubGlobal("fetch", vi.fn(async () => moved));
    const r1 = await fetchWidget("https://example.com/w.json");
    expect(r1.ok ? "" : r1.why).toMatch(/isn't https/);
    expect(rawLink("https://me:secret@example.com/w.json")).toBeNull();
    const broken = new ReadableStream<Uint8Array>({ pull(c) { c.error(new Error("connection dropped")); } });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(broken)));
    const r2 = await fetchWidget("https://example.com/w.json");
    expect(r2.ok ? "" : r2.why).toMatch(/Couldn't download it/);
    const r3 = readWidget("\u20ac".repeat(22_000)); // 66 KB in bytes, 22,000 letters
    expect(r3.ok ? "" : r3.why).toMatch(/too big/);
  });
});
