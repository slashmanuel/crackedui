import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import { byId } from "./modules";
import { Header } from "./pages";
import { useDraft } from "./theme-state";
import { Preview, Stage } from "./preview";
import { EditBar } from "./edit-bar";
import { type Reply } from "./assistant";
import { Cloud } from "./cloud";
import { MOOD_HINT, MoodButtons } from "./moods-row";
import { forgetKey, MODELS, modelName, saveKey, think, useAgent, type ModelId } from "./agent";

/*
 * The Cloudy Agent page: the cloud's own page, a chat like the website's agent (localhost:4433/app).
 * Without a key it's the built-in phrase helper; with the person's Claude key, Claude reads whole descriptions and
 * changes the theme through tools (agent.ts). Each message is one undo step, so the bar's Undo takes back everything it did.
 */
const PHRASES: { part: string; items: string[] }[] = [
  { part: "Templates", items: ["Arena", "Cloud Nine", "Ink", "Lo-fi", "Midnight", "Study", "Surprise me"] },
  { part: "Dock", items: ["Dock on the left", "Dock on the bottom", "Bigger icons", "Smaller icons", "Hide the dock", "Keep the dock visible"] },
  { part: "Clock", items: ["Clock top right", "Clock in the middle", "12-hour clock", "24-hour clock", "No clock", "Show the clock"] },
  { part: "Colour", items: ["Make it pink", "Mint", "Amber", "Lavender", "#5fc8ff"] },
];
type Line = { id: number; who: "me" | "cloud"; text: string; cost?: string };
let nextId = 1;

function KeyPanel() {
  const key = useAgent((s) => s.key), model = useAgent((s) => s.model);
  const [draft, setDraft] = useState(""), [pick, setPick] = useState<ModelId>(model), [error, setError] = useState(""), [note, setNote] = useState("");
  const [open, setOpen] = useState(!key); // opens itself only when there's no key; never snaps shut under your focus
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (key && !draft.trim()) { useAgent.setState({ model: pick }); setNote(`Now using ${modelName(pick)}.`); return; } // only the model changed
    const why = saveKey(draft, pick);
    setError(why ?? "");
    if (!why) { setDraft(""); setNote(`Key saved. The cloud now answers with Claude ${modelName(pick)}.`); } // the field never keeps the key on screen
  };
  return (
    <details className="group rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer text-[13px] font-semibold text-ink-2">{key ? `Your Claude key · ${modelName(model)}` : "Add your Claude key to use the real AI"}</summary>
      <form onSubmit={save} className="mt-3 space-y-3">
        <label className="block text-[12px] text-ink-3">Claude API key
          <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" spellCheck={false} placeholder={key ? "Saved. Paste a new one to replace it" : "sk-ant-..."}
            className="mt-1 h-10 w-full rounded-lg border border-control bg-bg px-3 text-[13px] text-ink outline-none [-webkit-text-security:disc] placeholder:text-ink-3 focus:border-accent" />{/* dots without a password field, so the browser never offers to save the key */}
        </label>
        <label className="block text-[12px] text-ink-3">Model
          <select value={pick} onChange={(e) => setPick(e.target.value as ModelId)} className="mt-1 h-10 w-full rounded-lg border border-control bg-bg px-3 text-[13px] text-ink outline-none focus:border-accent">
            {MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-[12px] text-warn">{error}</p>}
        <p role="status" className="text-[12px] text-ink-2 empty:hidden">{error ? "" : note}</p>
        <div className="flex gap-2">
          <button className="btn btn-primary">Save</button>
          {key && <button type="button" onClick={() => { forgetKey(); setDraft(""); setNote("Key forgotten. The cloud is back to the built-in helper."); }} className="btn btn-secondary">Forget key</button>}
        </div>
        <p className="text-[12px] text-ink-3">Kept only while CrackedUI is open, never saved to a file. It goes only to Anthropic, and every message is billed to this key.</p>
      </form>
    </details>
  );
}

export function AiPage() {
  const m = byId("ai")!, t = useDraft((s) => s.draft), key = useAgent((s) => s.key), model = useAgent((s) => s.model);
  const [text, setText] = useState(""), [log, setLog] = useState<Line[]>([]), [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLOListElement>(null), alive = useRef(0);
  useEffect(() => () => { alive.current++; }, []); // leaving the page drops a reply still on its way
  useEffect(() => { list.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" }); }, [log, busy]);

  const send = (raw: string) => {
    const q = raw.trim().slice(0, 600);
    if (!q || busy) return;
    setLog((l) => [...l, { id: nextId++, who: "me" as const, text: q }].slice(-30));
    const trip = alive.current;
    const finish = (apply: () => Reply) => {
      if (trip !== alive.current) return;
      const from = useDraft.getState().past.length;
      let r: Reply;
      try { r = apply(); } catch { r = { say: "Something went wrong. Try again in a moment.", changed: false }; }
      useDraft.getState().squash(from); // a message that did three things is one undo step
      setLog((l) => [...l, { id: nextId++, who: "cloud" as const, text: r.say, cost: r.cost }].slice(-30));
      setBusy(false);
    };
    const next = think(q);
    if (typeof next === "function") finish(next);
    else { setBusy(true); void next.then(finish, () => finish(() => ({ say: "Something went wrong. Try again in a moment.", changed: false }))); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); setText(""); input.current?.focus(); };
  const last = [...log].reverse().find((l) => l.who === "cloud");

  return (
    <>
      <Header m={m}>
        <p className="mt-0.5 max-w-[68ch] text-ink-2">Tell the cloud how you want your desktop. With your Claude key it reads whole descriptions; without one it knows short phrases.</p>
      </Header>
      <div data-ai-stage className="@container space-y-4 px-8 py-6">
        <EditBar />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="stage-col space-y-3 @3xl:sticky @3xl:top-6 @3xl:self-start">
            <Stage><Preview t={t} /></Stage>
            <p className="text-[12px] text-ink-3">Each message is one step, so the Undo button above takes back everything it changed.</p>
          </div>

          <div className="space-y-4">
            <section aria-labelledby="ai-chat" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <div className="flex items-center gap-3">
                {/* where the cloud lands when you come to this page: it lives here while you're on it */}
                <span data-cloud-seat className="size-11 shrink-0"><Cloud className="size-full drop-shadow-[0_4px_8px_rgba(0,0,0,.25)]" /></span>
                <div className="min-w-0">
                  <h2 id="ai-chat" className="text-[13px] font-semibold text-ink-2">Chat with the cloud</h2>
                  <p className="mt-0.5 text-[12px] text-ink-3">{key ? `Claude ${modelName(model)} on your key. Try “make it look like macOS with a dark theme”.` : "The built-in helper: short phrases, no account, no key."}</p>
                </div>
              </div>
              <ol ref={list} aria-label="Chat with the cloud" className="mt-3 flex max-h-[340px] flex-col gap-2 overflow-y-auto empty:hidden">
                {log.map((l) => (
                  <li key={l.id} className={`max-w-[88%] rounded-[16px] px-3 py-2 text-[13px] leading-snug ${l.who === "me" ? "self-end rounded-br-[6px] bg-accent-fill text-on-accent" : "self-start rounded-bl-[6px] bg-surface-2 text-ink"}`}>
                    {l.who === "me" && <span className="sr-only">You: </span>}{l.text}
                    {l.cost && <span className="mt-1 block text-[12px] text-ink-3">Cost {l.cost}</span>}
                  </li>
                ))}
                {busy && <li aria-label="Thinking" className="msg flex gap-1 self-start rounded-[16px] rounded-bl-[6px] bg-surface-2 p-3"><i className="dot" /><i className="dot" /><i className="dot" /></li>}
              </ol>
              <form onSubmit={submit} className="mt-3 flex gap-2">
                <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} autoComplete="off"
                  aria-label="Describe your desktop" placeholder={key ? "Calm study setup, warm colours, clock big in the corner" : "Arena, dock on the left, pink"}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-control bg-bg px-3 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
                <button aria-label="Send" disabled={!text.trim() || busy} className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-fill text-on-accent disabled:opacity-40"><ArrowUp size={17} aria-hidden /></button>
              </form>
              <p aria-live="polite" className="sr-only"><span key={last?.id}>{busy ? "" : last?.text ?? ""}</span></p>
            </section>

            <KeyPanel />

            <section aria-labelledby="ai-moods" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <h2 id="ai-moods" className="text-[13px] font-semibold text-ink-2">Or pick a mood</h2>
              <p id="ai-moods-hint" className="mt-1 mb-3 text-[12px] text-ink-3">{MOOD_HINT}</p>
              <MoodButtons labelledBy="ai-moods" describedBy="ai-moods-hint" />
            </section>

            <section aria-labelledby="ai-phrases" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <h2 id="ai-phrases" className="text-[13px] font-semibold text-ink-2">Phrases to try</h2>
              <p className="mt-1 text-[12px] text-ink-3">Click one to send it. The built-in helper knows all of these; Claude understands far more.</p>
              <div className="mt-3 space-y-3">
                {PHRASES.map((g) => (
                  <div key={g.part} role="group" aria-label={g.part}>
                    <h3 className="mb-1.5 text-[12px] font-medium text-ink-2">{g.part}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {g.items.map((p) => <button key={p} onClick={() => send(p)} disabled={busy} className="rounded-full border border-line px-3 py-1 text-[12px] text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-40">{p}</button>)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
