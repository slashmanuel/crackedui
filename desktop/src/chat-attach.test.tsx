import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { templateById, useDraft } from "./theme-state";

vi.hoisted(() => { window.matchMedia ||= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never; });
URL.createObjectURL ||= (() => "blob:test") as never; URL.revokeObjectURL ||= (() => {}) as never;

// a stand-in for Anthropic: no network, and every request it got is kept to look at
const sdk = vi.hoisted(() => ({ create: (async () => undefined) as (p: unknown) => Promise<unknown>, calls: [] as unknown[] }));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class Anthropic {
    static APIError = APIError; static AuthenticationError = APIError; static PermissionDeniedError = APIError; static RateLimitError = APIError; static APIConnectionError = APIError;
    beta = { messages: { create: (p: unknown) => { sdk.calls.push(p); return sdk.create(p); } } };
  }
  return { default: Anthropic };
});

import { useAgent } from "./agent";
import { readAttachment } from "./attach";
import { usePictures } from "./pictures";
import { wallOf } from "./preview";

const KEY = "sk-ant-test-0000000000000000000000000000"; // made up
const png = (seed: number, name = `photo-${seed}.png`) => { // a PNG header: enough for the checks (jsdom can't decode pictures)
  const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, 1920); new DataView(b.buffer).setUint32(20, 1080); b[32] = seed;
  return new File([b], name, { type: "image/png" });
};
const pdf = () => new File(["%PDF-1.7 a tiny pdf"], "brief.pdf", { type: "application/pdf" });
const reply = (content: unknown[]) => ({ content, stop_reason: "tool_use", usage: { input_tokens: 2000, output_tokens: 300 }, model: "claude-sonnet-5-5" });
const use = (name: string, input: unknown) => ({ type: "tool_use", id: name, name, input });

const openPage = async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const { routes } = await import("./App");
  const r = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/ai"] })} />);
  await screen.findByRole("heading", { level: 1, name: "Cloudy Agent" });
  return r.container.querySelector("[data-ai-stage] input[type=file]") as HTMLInputElement;
};
const attach = async (picker: HTMLInputElement, ...files: File[]) => {
  fireEvent.change(picker, { target: { files } });
  for (const f of files) await screen.findByRole("button", { name: `Remove ${f.name}` });
};
const send = (text = "") => {
  fireEvent.change(screen.getByLabelText("Describe your desktop"), { target: { value: text } });
  fireEvent.click(screen.getAllByRole("button", { name: "Send" })[0]);
};

beforeEach(async () => {
  sdk.calls = [];
  for (const p of usePictures.getState().items) await usePictures.getState().remove(p.sha256);
  useAgent.setState({ key: null, model: "claude-sonnet-5-5", history: [], hits: [] });
  useDraft.setState({ baseId: "midnight-city", draft: templateById("midnight-city"), undo: null, parkedClock: null, past: [], future: [] });
});
afterEach(cleanup);

describe("files in a Cloudy Agent message", () => {
  it("checks each file by its bytes, not its name", async () => {
    expect(await readAttachment(png(1))).toMatchObject({ kind: "image", mime: "image/png", name: "photo-1.png" });
    expect(await readAttachment(pdf())).toMatchObject({ kind: "pdf", mime: "application/pdf" });
    expect(await readAttachment(new File(["calm, warm, clock big"], "notes.md"))).toMatchObject({ kind: "text", data: "calm, warm, clock big" });
    expect(await readAttachment(new File(["MZ\u0090 not a picture"], "cat.png", { type: "image/png" }))).toMatch(/can't be sent/); // a program called .png
    expect(await readAttachment(new File([new Uint8Array([0xc3, 0x28])], "odd.txt"))).toMatch(/isn't plain text/);
    expect(await readAttachment(new File([], "empty.pdf"))).toMatch(/is empty/);
    const huge = new Uint8Array(await png(9).arrayBuffer()); new DataView(huge.buffer).setUint32(16, 30000); new DataView(huge.buffer).setUint32(20, 30000);
    expect(await readAttachment(new File([huge], "huge.png"))).toMatch(/30000 × 30000 pixels/); // refused before it is decoded
  });

  it("with a key, Claude sees the picture and can make it the wallpaper; later turns keep only its name", async () => {
    useAgent.setState({ key: KEY });
    sdk.create = async () => reply([use("use_picture_as_wallpaper", { picture: 1 }), use("set_accent", { color: "#3366ff" }), use("say", { message: "Your photo is the wallpaper now." })]);
    const picker = await openPage();
    await attach(picker, png(2, "lake.png"));
    send("use this");
    expect((await screen.findAllByText("Your photo is the wallpaper now.")).length).toBeGreaterThan(0);

    const sent = sdk.calls[0] as { messages: { content: { type: string; source?: { media_type: string; data: string }; text?: string }[] }[] };
    const blocks = sent.messages[sent.messages.length - 1].content;
    expect(blocks[0]).toMatchObject({ type: "image", source: { media_type: "image/png" } });
    expect(blocks[1].text).toContain("<attached>Picture 1: lake.png</attached>");
    const s = useDraft.getState(), pic = usePictures.getState().items[0];
    expect(wallOf(s.draft)?.sha256).toBe(pic.sha256); // the picture joined your pictures and is the wallpaper
    expect(s.past).toHaveLength(1); // one undo step
    expect(useAgent.getState().history[0].content).toBe("use this [attached: lake.png]"); // not the picture again on every turn
    expect(screen.queryByRole("button", { name: "Remove lake.png" })).toBeNull(); // the tray empties once sent
  });

  it("of several pictures, only the one Claude picks joins your pictures", async () => {
    useAgent.setState({ key: KEY });
    sdk.create = async () => reply([use("use_picture_as_wallpaper", { picture: 2 }), use("say", { message: "The second one it is." })]);
    const picker = await openPage();
    await attach(picker, png(11, "one.png"), png(12, "two.png"));
    send("use the second one");
    await screen.findAllByText("The second one it is.");
    const items = usePictures.getState().items;
    expect(items.map((p) => p.name)).toEqual(["two"]);
    expect(wallOf(useDraft.getState().draft)?.sha256).toBe(items[0].sha256);
  });

  it("a reply that lands after the key is forgotten adds nothing to your pictures", async () => {
    useAgent.setState({ key: KEY });
    let answer!: (v: unknown) => void;
    sdk.create = () => new Promise((ok) => { answer = ok; });
    const picker = await openPage();
    await attach(picker, png(13));
    send("use this");
    await waitFor(() => expect(sdk.calls).toHaveLength(1));
    useAgent.setState({ key: null });
    answer(reply([use("use_picture_as_wallpaper", { picture: 1 }), use("say", { message: "Done." })]));
    await screen.findAllByText(/forgot the key/);
    expect(usePictures.getState().items).toHaveLength(0);
  });

  it("a picture Claude only looks at stays out of your pictures, and a wallpaper call for a picture not sent changes nothing", async () => {
    useAgent.setState({ key: KEY });
    sdk.create = async () => reply([use("use_picture_as_wallpaper", { picture: 3 }), use("say", { message: "Done." })]);
    const picker = await openPage();
    await attach(picker, png(3), pdf());
    send("make it look like this");
    await screen.findAllByText(/Done\.|couldn't/);
    const sent = sdk.calls[0] as { messages: { content: { type: string; title?: string }[] }[] };
    expect(sent.messages[0].content.map((b) => b.type)).toEqual(["image", "document", "text"]);
    expect(sent.messages[0].content[1].title).toBe("brief.pdf");
    expect(wallOf(useDraft.getState().draft)?.sha256).toBe(wallOf(templateById("midnight-city"))?.sha256);
  });

  it("without a key, a picture becomes the wallpaper and a PDF asks for the key; nothing goes to Anthropic", async () => {
    const picker = await openPage();
    await attach(picker, pdf());
    send();
    expect((await screen.findAllByText(/I can't read files here\. Reading them with AI will come with Cloudy Premium\./)).length).toBeGreaterThan(0);

    await attach(picker, png(4, "beach.png"), pdf());
    send("dock on the left");
    expect((await screen.findAllByText(/That's your wallpaper now\..*I can't read brief\.pdf here/)).length).toBeGreaterThan(0);
    await waitFor(() => expect(wallOf(useDraft.getState().draft)?.sha256).toBe(usePictures.getState().items[0]?.sha256));
    expect(sdk.calls).toHaveLength(0);
  });

  it("takes at most four files, and a file can be taken off before sending", async () => {
    const picker = await openPage();
    fireEvent.change(picker, { target: { files: [png(5), png(6), png(7), png(8), png(9)] } });
    expect(await screen.findByText("Up to 4 files go with one message.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Remove photo-/ })).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Remove photo-5.png" }));
    expect(screen.getAllByRole("button", { name: /^Remove photo-/ })).toHaveLength(3);
  });
});

describe("voice typing", () => {
  type Rec = { start: () => void; stop: () => void; onresult: ((e: unknown) => void) | null; onend: (() => void) | null; onerror: ((e: unknown) => void) | null };
  afterEach(() => { delete (window as { SpeechRecognition?: unknown }).SpeechRecognition; });

  it("fills the box with what you say, and leaves sending to you", async () => {
    const made: Rec[] = [];
    (window as { SpeechRecognition?: unknown }).SpeechRecognition = class {
      onresult = null; onend = null; onerror = null; lang = ""; interimResults = false; continuous = false;
      constructor() { made.push(this as unknown as Rec); }
      start() {} stop() { (this as unknown as Rec).onend?.(); } abort() {}
    };
    await openPage();
    const box = screen.getByLabelText("Describe your desktop") as HTMLInputElement;
    fireEvent.click(screen.getAllByRole("button", { name: "Type with your voice" })[0]);
    expect(made).toHaveLength(1);
    made[0].onresult!({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "make it" } }] });
    await waitFor(() => expect(box.value).toBe("make it"));
    made[0].onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "make it pink" } }] });
    await waitFor(() => expect(box.value).toBe("make it pink"));
    made[0].onresult!({ resultIndex: 1, results: [{ isFinal: true, 0: { transcript: "make it pink" } }, { isFinal: false, 0: { transcript: " with a big clock" } }] }); // the next phrase keeps the finished one
    await waitFor(() => expect(box.value).toBe("make it pink with a big clock"));
    fireEvent.click(screen.getByRole("button", { name: "Stop voice typing" }));
    made[0].onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "late words" } }] }); // after Stop: ignored
    await act(() => new Promise((ok) => setTimeout(ok, 30))); // let React draw whatever it was going to
    expect(box.value).toBe("make it pink with a big clock");
    expect(screen.getAllByRole("button", { name: "Type with your voice" }).length).toBeGreaterThan(0);
    expect(useDraft.getState().draft.designTokens.color.accent).toBe(templateById("midnight-city").designTokens.color.accent); // not sent by itself
  });

  it("sending while listening empties the box for good", async () => {
    const made: Rec[] = [];
    (window as { SpeechRecognition?: unknown }).SpeechRecognition = class {
      onresult = null; onend = null; onerror = null; lang = ""; interimResults = false; continuous = false;
      constructor() { made.push(this as unknown as Rec); }
      start() {} stop() {} abort() {}
    };
    await openPage();
    const box = screen.getByLabelText("Describe your desktop") as HTMLInputElement;
    fireEvent.click(screen.getAllByRole("button", { name: "Type with your voice" })[0]);
    made[0].onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "arena" } }] });
    await waitFor(() => expect(box.value).toBe("arena"));
    fireEvent.click(screen.getAllByRole("button", { name: "Send" })[0]);
    made[0].onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "arena" } }] }); // the browser's last word, after Send
    await act(() => new Promise((ok) => setTimeout(ok, 30))); // let React draw whatever it was going to
    expect(box.value).toBe("");
    expect(useDraft.getState().baseId).toBe("arena");
  });

  it("where the window has no speech service, points to the voice typing built into the computer", async () => {
    await openPage();
    fireEvent.click(screen.getAllByRole("button", { name: "Type with your voice" })[0]);
    expect((await screen.findAllByText(/press the Windows key and H/)).length).toBeGreaterThan(0);
  });
});
