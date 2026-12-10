import { create } from "zustand";
import type AnthropicClient from "@anthropic-ai/sdk";
import { answer, type Reply } from "./assistant";
import { CLOCK, clockOf, dockAt, dockOf, moveDock, setDock, type ClockAt, type DockAt } from "./preview";
import { TEMPLATES } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";

/*
 * Cloudy Agent: the cloud's brain, shared by the Cloudy Agent page and the floating cloud.
 * With no key it is the built-in phrase helper (answer). With the person's own Claude key it asks Claude, which answers
 * with tool calls that change the theme being edited, through the same store as Quick edit, so every change shows in the
 * preview and can be undone. Same shape as the website's agent (server.mjs): screen state in, tool calls out.
 * The key lives only in memory: it is never written to disk, a file, a log or localStorage, and it goes only to Anthropic.
 */
export const MODELS = [
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5", inUsd: 2, outUsd: 10 },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", inUsd: 0.1, outUsd: 0.5 },
  { id: "claude-opus-5-5", name: "Opus 5.5", inUsd: 4, outUsd: 20 },
] as const;
export type ModelId = (typeof MODELS)[number]["id"];
export const modelName = (id: ModelId) => MODELS.find((m) => m.id === id)!.name;
const KEY_SHAPE = /^sk-ant-[\w-]{20,300}$/;
const MAX_PER_MINUTE = 8; // the key's owner pays for every message: a runaway loop of clicks can't burn through it
const MAX_TURNS = 12; // the conversation Claude sees: the last few messages, enough for "now make it darker"

type Turn = { role: "user" | "assistant"; content: string };
type AgentState = { key: string | null; model: ModelId; history: Turn[]; hits: number[] };
export const useAgent = create<AgentState>(() => ({ key: null, model: "claude-sonnet-5-5", history: [], hits: [] }));

/** Keeps the key for this run of the app, or says why it can't. */
export function saveKey(raw: string, model: ModelId): string | null {
  const key = raw.trim();
  if (!KEY_SHAPE.test(key)) return "That doesn't look like a Claude API key. It starts with sk-ant-.";
  useAgent.setState({ key, model, history: [] });
  return null;
}
export const forgetKey = () => useAgent.setState({ key: null, history: [] });

const TPL_IDS = TEMPLATES.map((t) => t.metadata.id);
const CLOCK_AT = Object.keys(CLOCK) as ClockAt[];
const tool = (name: string, description: string, properties: Record<string, unknown>) =>
  ({ name, description, strict: true, input_schema: { type: "object" as const, additionalProperties: false, required: Object.keys(properties), properties } });
const TOOLS = [
  tool("apply_template", `Switch the whole theme to a template. ${TEMPLATES.map((t) => `${t.metadata.id} = ${t.metadata.name}`).join(", ")}.`, { template: { type: "string", enum: TPL_IDS } }),
  tool("move_dock", "Move the dock to the bottom, left or right edge.", { side: { type: "string", enum: ["bottom", "left", "right"] } }),
  tool("set_dock_icons", "Set the dock icon size in px, 32 to 80. The templates use 48.", { size: { type: "integer" } }),
  tool("set_dock_hiding", "true: the dock hides until you point at it. false: it stays visible.", { hide: { type: "boolean" } }),
  tool("set_clock", "Turn the desktop clock on or off.", { show: { type: "boolean" } }),
  tool("place_clock", "Move the desktop clock (turns it on if it is off).", { where: { type: "string", enum: CLOCK_AT } }),
  tool("set_clock_hours", "12-hour or 24-hour time on the clock.", { hours: { type: "string", enum: ["12", "24"] } }),
  tool("set_accent", "Set the accent colour, a 6-digit hex like #ff5fa2.", { color: { type: "string" } }),
  tool("say", "One or two short, plain sentences back to the person about what you did or why you couldn't. Call exactly once.", { message: { type: "string" } }),
];
const SYSTEM = `You are Cloudy Agent, the cloud inside CrackedUI, a desktop app where people design the look of their Windows or Mac desktop. The person describes what they want; you change the theme they are editing by calling tools, all in one reply, then call say once. Each request comes with the current theme state.

- Do everything the request needs in one reply, using as many tool calls as it takes.
- For a mood or style ("calm", "like macOS", "gaming"), pick the closest template and adjust the dock, clock and accent to fit.
- Keep the accent readable and tasteful; no neon unless asked.
- You can only change what the tools cover: template, dock, clock and accent. Wallpapers, fonts and widgets are in Quick edit and the Studio; say so when asked.
- Questions about CrackedUI: answer briefly in say, without changing anything.`;

/** What Claude sees about the theme, so "bigger" and "the other side" mean something. */
function themeNow() {
  const { baseId, draft } = useDraft.getState(), dock = dockOf(draft), clock = clockOf(draft);
  return {
    template: baseId, accent: draft.designTokens.color.accent,
    dock: { side: dockAt(dock.frame), icon_size: dock.props.iconSize, auto_hide: dock.props.autoHide },
    clock: clock ? { at: clock.frame.anchor, hour12: clock.props.hour12 } : "off",
  };
}

type Call = { name: string; input: Record<string, unknown> };
/** Runs Claude's tool calls on the draft. Every input is checked again here: a tool call is untrusted input. */
export function runCalls(calls: Call[]): { said: string; changed: boolean } {
  const store = useDraft.getState, before = store().draft;
  let said = "";
  const edit = (fn: Parameters<ReturnType<typeof store>["edit"]>[0]) => store().edit(fn);
  for (const { name, input: i } of calls) {
    if (name === "say" && typeof i.message === "string") said = i.message.slice(0, 600);
    else if (name === "apply_template" && TPL_IDS.includes(i.template as string)) store().pick(i.template as string);
    else if (name === "move_dock" && ["bottom", "left", "right"].includes(i.side as string)) edit((d) => moveDock(d, i.side as DockAt));
    else if (name === "set_dock_icons" && Number.isFinite(i.size)) edit((d) => setDock(dockOf(d), undefined, Math.round(Math.min(80, Math.max(32, i.size as number)))));
    else if (name === "set_dock_hiding" && typeof i.hide === "boolean") edit((d) => { dockOf(d).props.autoHide = i.hide as boolean; });
    else if (name === "set_clock" && typeof i.show === "boolean") store().setClock(i.show);
    else if (name === "place_clock" && CLOCK_AT.includes(i.where as ClockAt)) {
      if (!clockOf(store().draft)) store().setClock(true);
      edit((d) => { clockOf(d)!.frame = { ...CLOCK[i.where as ClockAt].frame }; });
    } else if (name === "set_clock_hours" && (i.hours === "12" || i.hours === "24")) {
      if (!clockOf(store().draft)) store().setClock(true);
      edit((d) => { clockOf(d)!.props.hour12 = i.hours === "12"; });
    } else if (name === "set_accent" && typeof i.color === "string" && /^#[0-9a-f]{6}$/i.test(i.color)) edit((d) => { d.designTokens.color.accent = (i.color as string).toLowerCase(); });
  }
  const changed = store().draft !== before;
  return { said: said || (changed ? `Done. You're on ${templateById(store().baseId).metadata.name}.` : "I couldn't change anything for that."), changed };
}

const money = (usd: number) => (usd < 0.01 ? "under $0.01" : `about $${usd.toFixed(2)}`);

function trouble(e: unknown, A: typeof AnthropicClient): string {
  if (e instanceof A.AuthenticationError) return "Anthropic rejected that key. Check it, or press Forget key and paste it again.";
  if (e instanceof A.PermissionDeniedError) return "This key isn't allowed to use that model. Try another model.";
  if (e instanceof A.RateLimitError) return "Too many messages for this key right now. Wait a minute and try again.";
  if (e instanceof A.APIConnectionError) return "I couldn't reach Anthropic. Check the internet connection.";
  if (e instanceof A.APIError) return `Claude couldn't answer (error ${e.status ?? "unknown"}). Try again in a moment.`;
  return "Something went wrong asking Claude. Try again in a moment.";
}

/**
 * Reads one message. Returns the change to make, ready to run: the caller takes its undo snapshot, runs it and squashes
 * it into one undo step. With no key the answer is immediate (the built-in helper); with a key it's a promise.
 */
export function think(raw: string): (() => Reply) | Promise<() => Reply> {
  const q = raw.trim().slice(0, 600), { key, model, history, hits } = useAgent.getState();
  if (!key) return () => ({ ...answer(q), via: "helper" });
  const now = Date.now(), recent = hits.filter((t) => now - t < 60_000);
  if (recent.length >= MAX_PER_MINUTE) return () => ({ say: `That's ${MAX_PER_MINUTE} messages in a minute, the most I send to Claude. Wait a moment.`, changed: false, via: "claude" });
  useAgent.setState({ hits: [...recent, now] });
  const content = `<theme>${JSON.stringify(themeNow())}</theme>\n\n${q}`;
  return (async () => {
    let A: typeof AnthropicClient | undefined;
    try {
      const { default: Anthropic } = await import("@anthropic-ai/sdk"); // loaded on the first Claude message, not with the app
      A = Anthropic;
      const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 }); // a stalled connection frees the chat after a minute // the person's own key, in their own app
      const msg = await client.beta.messages.create({
        model, max_tokens: 16000, output_config: { effort: "low" }, system: SYSTEM, tools: TOOLS, tool_choice: { type: "auto" },
        messages: [...history, { role: "user", content }],
        ...(model !== "claude-haiku-5-5" && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      });
      const price = MODELS.find((m) => m.id === msg.model) ?? MODELS.find((m) => m.id === model)!, u = msg.usage; // a fallback answers at its own price
      const cost = money((u.input_tokens * price.inUsd + u.output_tokens * price.outUsd) / 1e6);
      if (msg.stop_reason === "refusal") return () => ({ say: "Claude declined that one. Try saying it another way.", changed: false, via: "claude", cost });
      const calls = msg.content.flatMap((b) => (b.type === "tool_use" ? [{ name: b.name, input: (b.input ?? {}) as Record<string, unknown> }] : []));
      const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").trim();
      if (!calls.some((c) => c.name === "say") && text) calls.push({ name: "say", input: { message: text } });
      return () => {
        if (useAgent.getState().key !== key) return { say: "You forgot the key while I was thinking, so I left the theme as it was.", changed: false, via: "claude" };
        const r = runCalls(calls);
        useAgent.setState((s) => ({ history: [...s.history, { role: "user" as const, content: q }, { role: "assistant" as const, content: r.said }].slice(-MAX_TURNS) }));
        return { say: r.said, changed: r.changed, via: "claude", cost };
      };
    } catch (e) {
      const say = A ? trouble(e, A) : "I couldn't load the part that talks to Claude. Restart CrackedUI and try again.";
      return () => ({ say, changed: false, via: "claude" });
    }
  })();
}
