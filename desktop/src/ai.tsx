import { useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import { byId } from "./modules";
import { Header } from "./pages";
import { useDraft } from "./theme-state";
import { Preview, Stage } from "./preview";
import { EditBar } from "./edit-bar";
import { answer } from "./assistant";
import { Cloud } from "./cloud";
import { MOOD_HINT, MoodButtons } from "./moods-row";
import { connected, useCommunity, type Me } from "./community";

/*
 * The Describe it page. The AI itself isn't built yet, so the page says so and offers what works today: the built-in
 * phrase helper (the same one as the cloud on the Dashboard) with a large preview and every phrase it knows, one click away.
 * Each message is one undo step, so the bar's Undo takes back everything a message did.
 */
const PHRASES: { part: string; items: string[] }[] = [
  { part: "Templates", items: ["Arena", "Cloud Nine", "Ink", "Lo-fi", "Midnight", "Study", "Surprise me"] },
  { part: "Dock", items: ["Dock on the left", "Dock on the bottom", "Bigger icons", "Smaller icons", "Hide the dock", "Keep the dock visible"] },
  { part: "Clock", items: ["Clock top right", "Clock in the middle", "12-hour clock", "24-hour clock", "No clock", "Show the clock"] },
  { part: "Colour", items: ["Make it pink", "Mint", "Amber", "Lavender", "#5fc8ff"] },
];
type Line = { id: number; asked: string; said: string };
let nextId = 1;

/** Where this account stands for the AI, which only premium accounts get. The phrase helper above stays free for everyone. */
function premiumWords(me: Me | null, ready: boolean) {
  if (!connected()) return "Premium needs CrackedUI's server, which this copy isn't set up to reach.";
  if (!ready) return "Checking your account…";
  if (!me) return "Sign in on your Profile to see whether your account has premium.";
  return me.premium ? "Your account has premium, so the AI will be yours when it's built." : "Your account doesn't have premium.";
}

export function AiPage() {
  const m = byId("ai")!, t = useDraft((s) => s.draft), me = useCommunity((s) => s.me), ready = useCommunity((s) => s.ready);
  const [text, setText] = useState(""), [log, setLog] = useState<Line[]>([]);
  const input = useRef<HTMLInputElement>(null);

  const send = (raw: string) => {
    const q = raw.trim().slice(0, 200);
    if (!q) return;
    const from = useDraft.getState().past.length;
    const r = answer(q);
    useDraft.getState().squash(from); // a message that did three things is one undo step
    setLog((l) => [{ id: nextId++, asked: q, said: r.say }, ...l].slice(0, 6));
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); setText(""); input.current?.focus(); };

  return (
    <>
      <Header m={m}>
        <p className="mt-0.5 max-w-[68ch] text-ink-2">Change your theme by describing it in short phrases. The AI version, which reads whole descriptions, comes later.</p>
      </Header>
      <div data-ai-stage className="@container space-y-4 px-8 py-6">
        <EditBar />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="stage-col space-y-3 @3xl:sticky @3xl:top-6 @3xl:self-start">
            <Stage><Preview t={t} /></Stage>
            <p className="text-[12px] text-ink-3">Each message is one step, so the Undo button above takes back everything it changed.</p>
          </div>

          <div className="space-y-4">
            <section aria-labelledby="ai-today" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <div className="flex items-center gap-3">
                {/* where the cloud lands when you come to this page: it lives here while you're on it */}
                <span data-cloud-seat className="size-11 shrink-0"><Cloud className="size-full drop-shadow-[0_4px_8px_rgba(0,0,0,.25)]" /></span>
                <div>
                  <h2 id="ai-today" className="text-[13px] font-semibold text-ink-2">Type a phrase</h2>
                  <p className="mt-0.5 text-[12px] text-ink-3">A small helper that runs on this computer. It knows short phrases and needs no account.</p>
                </div>
              </div>
              <form onSubmit={submit} className="mt-3 flex gap-2">
                <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off"
                  aria-label="Describe your desktop" placeholder="Arena, dock on the left, pink"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-control bg-bg px-3 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
                <button aria-label="Apply" disabled={!text.trim()} className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-fill text-on-accent disabled:opacity-40"><ArrowUp size={17} aria-hidden /></button>
              </form>
              <ol aria-label="What the helper did" className="mt-3 space-y-2 empty:hidden">
                {log.map((l, i) => (
                  <li key={l.id} className={`text-[13px] ${i ? "text-ink-3" : "text-ink"}`}>
                    <span className="text-ink-3">“{l.asked}”</span> <span>{l.said}</span>
                  </li>
                ))}
              </ol>
              <p aria-live="polite" className="sr-only">{log[0]?.said ?? ""}</p>
            </section>

            <section aria-labelledby="ai-moods" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <h2 id="ai-moods" className="text-[13px] font-semibold text-ink-2">Or pick a mood</h2>
              <p id="ai-moods-hint" className="mt-1 mb-3 text-[12px] text-ink-3">{MOOD_HINT}</p>
              <MoodButtons labelledBy="ai-moods" describedBy="ai-moods-hint" />
            </section>

            <section aria-labelledby="ai-phrases" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <h2 id="ai-phrases" className="text-[13px] font-semibold text-ink-2">Phrases it knows</h2>
              <p className="mt-1 text-[12px] text-ink-3">Click one to try it, or join a few with commas.</p>
              <div className="mt-3 space-y-3">
                {PHRASES.map((g) => (
                  <div key={g.part} role="group" aria-label={g.part}>
                    <h3 className="mb-1.5 text-[12px] font-medium text-ink-2">{g.part}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {g.items.map((p) => <button key={p} onClick={() => send(p)} className="rounded-full border border-line px-3 py-1 text-[12px] text-ink-2 hover:bg-surface-2 hover:text-ink">{p}</button>)}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="ai-later" className="rounded-xl border border-dashed border-line p-5">
              <h2 id="ai-later" className="text-[13px] font-semibold text-ink-2">The AI version, for premium accounts</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[13px] text-ink-2 marker:text-ink-3">
                <li>Will read a whole description, like “calm study setup, warm colours, clock big in the corner”.</li>
                <li>Will only write theme files, checked like any file you import, never code.</li>
                <li>Will run on CrackedUI's server, so you won't need an AI key of your own.</li>
              </ul>
              <p className="mt-3 text-[13px] text-ink">{premiumWords(me, ready)}</p>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
