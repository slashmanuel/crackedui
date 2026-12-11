import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";
import { clockOf, dockOf } from "./preview";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });

// a stand-in for Anthropic: no network, and every request it got is kept to look at
const sdk = vi.hoisted(() => ({ create: (async () => undefined) as (p: unknown) => Promise<unknown>, calls: [] as unknown[], opts: [] as unknown[] }));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status?: number; constructor(status?: number) { super("api"); this.status = status; } }
  class AuthenticationError extends APIError {}
  class PermissionDeniedError extends APIError {}
  class RateLimitError extends APIError {}
  class APIConnectionError extends APIError {}
  class Anthropic {
    static APIError = APIError; static AuthenticationError = AuthenticationError; static PermissionDeniedError = PermissionDeniedError;
    static RateLimitError = RateLimitError; static APIConnectionError = APIConnectionError;
    beta = { messages: { create: (p: unknown) => { sdk.calls.push(p); return sdk.create(p); } } };
    constructor(o: unknown) { sdk.opts.push(o); }
  }
  return { default: Anthropic };
});

import { forgetKey, runCalls, saveKey, useAgent } from "./agent";
import { KeyPanel } from "./ai";

const KEY = "sk-ant-test-0000000000000000000000000000"; // made up
const reply = (content: unknown[], stop = "tool_use") => ({ content, stop_reason: stop, usage: { input_tokens: 2000, output_tokens: 300 }, model: "claude-sonnet-5-5" });
const use = (name: string, input: unknown) => ({ type: "tool_use", id: name, name, input });
const openPage = async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/ai"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Cloudy Agent" });
};
const say = (text: string) => {
  fireEvent.change(screen.getByLabelText("Describe your desktop"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
};

beforeEach(() => {
  localStorage.clear(); sdk.calls = []; sdk.opts = [];
  useAgent.setState({ key: null, model: "claude-sonnet-5-5", history: [], hits: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

describe("Cloudy Agent with your own Claude key", () => {
  it("turns down something that isn't a key, and keeps a real one in memory only", () => {
    expect(saveKey("hello", "claude-sonnet-5-5")).toMatch(/sk-ant-/);
    expect(useAgent.getState().key).toBeNull();
    expect(saveKey(`  ${KEY} `, "claude-haiku-5-5")).toBeNull();
    expect(useAgent.getState()).toMatchObject({ key: KEY, model: "claude-haiku-5-5" });
    expect(JSON.stringify(localStorage)).not.toContain("sk-ant"); // never on disk
    forgetKey();
    expect(useAgent.getState().key).toBeNull();
  });

  it("asks Claude, applies its tool calls as one undo step, and shows what the reply cost", async () => {
    sdk.create = async () => reply([use("apply_template", { template: "arena" }), use("move_dock", { side: "left" }), use("set_accent", { color: "#FF5FA2" }), use("say", { message: "Arena with the dock on the left, in pink." })]);
    await openPage();
    render(<KeyPanel />); // in Developer tools, for testing; the chat is the Cloudy Agent page's
    fireEvent.change(screen.getByLabelText("Claude API key"), { target: { value: KEY } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((screen.getByLabelText("Claude API key") as HTMLInputElement).value).toBe(""); // not left on screen
    expect(screen.getByText("Your Claude key · Sonnet 5.5")).toBeTruthy();

    say("make it look like macOS with a dark theme");
    expect((await screen.findAllByText("Arena with the dock on the left, in pink.")).length).toBeGreaterThan(0);
    const s = useDraft.getState();
    expect(s.baseId).toBe("arena");
    expect(dockOf(s.draft).frame.anchor).toBe("center-left");
    expect(s.draft.designTokens.color.accent).toBe("#ff5fa2");
    expect(s.past).toHaveLength(1);
    expect(screen.getByText("Cost under $0.01")).toBeTruthy(); // 2000 in, 300 out on Sonnet 5.5 = $0.007

    const sent = sdk.calls[0] as { model: string; tools: { name: string }[]; messages: { content: string }[]; fallbacks: string };
    expect(sent.model).toBe("claude-sonnet-5-5");
    expect(sent.fallbacks).toBe("default");
    expect(sent.messages[sent.messages.length - 1].content).toContain('"template":"midnight-city"'); // Claude sees the theme as it is
    expect((sdk.opts[0] as { apiKey: string }).apiKey).toBe(KEY);
    expect(useAgent.getState().history).toHaveLength(2); // remembered for "now make it darker"
  });

  it("says plainly when Anthropic turns the key down, and changes nothing", async () => {
    const { default: A } = await import("@anthropic-ai/sdk");
    sdk.create = async () => { throw new (A as unknown as { AuthenticationError: new (s: number) => Error }).AuthenticationError(401); };
    useAgent.setState({ key: KEY });
    await openPage();
    const before = useDraft.getState().draft;
    say("make it calm");
    expect((await screen.findAllByText(/Anthropic rejected that key/)).length).toBeGreaterThan(0);
    expect(useDraft.getState().draft).toBe(before);
  });

  it("without a key, the built-in helper answers and nothing goes to Anthropic", async () => {
    await openPage();
    say("arena");
    expect(useDraft.getState().baseId).toBe("arena");
    expect(sdk.calls).toHaveLength(0);
  });
});

describe("what goes to Anthropic, and replies that come back late", () => {
  const ask = async (model: "claude-haiku-5-5" | "claude-sonnet-5-5") => {
    const { think } = await import("./agent");
    useAgent.setState({ key: KEY, model });
    const next = think("calm please");
    return (typeof next === "function" ? next : await next)();
  };

  it("sends strict tools, auto tool choice and low effort; fallbacks on Sonnet, none on Haiku", async () => {
    sdk.create = async () => reply([use("say", { message: "ok" })], "end_turn");
    await ask("claude-sonnet-5-5");
    await ask("claude-haiku-5-5");
    const [sonnet, haiku] = sdk.calls as Record<string, unknown>[];
    expect(sonnet).toMatchObject({ tool_choice: { type: "auto" }, output_config: { effort: "low" }, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    expect((sonnet.tools as { strict: boolean }[]).every((t) => t.strict)).toBe(true);
    expect(haiku).not.toHaveProperty("fallbacks");
    expect(haiku).not.toHaveProperty("betas");
  });

  it("a refusal changes nothing and says so", async () => {
    sdk.create = async () => reply([use("apply_template", { template: "arena" })], "refusal");
    const before = useDraft.getState().draft;
    const r = await ask("claude-sonnet-5-5");
    expect(r.say).toMatch(/declined/);
    expect(useDraft.getState().draft).toBe(before);
  });

  it("forgetting the key while Claude thinks leaves the theme alone", async () => {
    const { think } = await import("./agent");
    sdk.create = async () => reply([use("apply_template", { template: "arena" })]);
    useAgent.setState({ key: KEY });
    const next = think("arena");
    forgetKey();
    const r = (typeof next === "function" ? next : await next)();
    expect(useDraft.getState().baseId).toBe("midnight-city");
    expect(r.changed).toBe(false);
  });

  it("closing the floating chat drops a reply still on its way", async () => {
    let land!: (v: unknown) => void;
    sdk.create = () => new Promise((r) => { land = r; });
    useAgent.setState({ key: KEY });
    const { createMemoryRouter, RouterProvider } = await import("react-router");
    const { routes } = await import("./App");
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/dashboard"] })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Cloudy Agent chat" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message Cloudy Agent" }), { target: { value: "arena" } });
    fireEvent.submit(document.querySelector("#cloud-chat form")!);
    await vi.waitFor(() => expect(sdk.calls).toHaveLength(1), { timeout: 3000 });
    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));
    land(reply([use("apply_template", { template: "arena" })]));
    await new Promise((r) => setTimeout(r, 50));
    expect(useDraft.getState().baseId).toBe("midnight-city");
  });
});

describe("Claude's tool calls are checked before they touch the theme", () => {
  it("ignores unknown templates, broken colours, odd sizes and tools that don't exist", () => {
    const before = useDraft.getState().draft;
    const r = runCalls([
      { name: "apply_template", input: { template: "../etc" } }, { name: "set_accent", input: { color: "red; drop" } },
      { name: "move_dock", input: { side: "top" } }, { name: "delete_everything", input: {} },
    ]);
    expect(useDraft.getState().draft).toBe(before);
    expect(r.changed).toBe(false);
  });

  it("keeps dock icons between 32 and 80 px and turns the clock on to place it", () => {
    useDraft.getState().setClock(false);
    runCalls([{ name: "set_dock_icons", input: { size: 500 } }, { name: "place_clock", input: { where: "center" } }]);
    const d = useDraft.getState().draft;
    expect(dockOf(d).props.iconSize).toBe(80);
    expect(clockOf(d)!.frame.anchor).toBe("center");
  });
});
