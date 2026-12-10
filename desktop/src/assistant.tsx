import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router";
import { ArrowUp, Undo2, X } from "lucide-react";
import { Cloud } from "./cloud";
import { lite } from "./prefs";
import { CLOCK, dockOf, clockOf, moveDock, setDock, type DockAt } from "./preview";
import { TEMPLATES } from "./schema/theme";
import { templateById, useDraft } from "./theme-state";
import { matchNow, useMatchWall } from "./match-wall";
import { modelName, think, useAgent } from "./agent";

/*
 * Cloudy Agent, floating on every page. Without a key it is the built-in helper below (answer): a handful of phrases that
 * change the theme being edited through the same store as Quick edit, so every change shows in the preview and can be undone.
 * With the person's Claude key (saved on the Cloudy Agent page) it asks Claude instead, through agent.ts.
 */
type State = ReturnType<typeof useDraft.getState>;
type Snap = Pick<State, "baseId" | "draft" | "undo" | "parkedClock">; // everything a reply can change, so Undo is exact
export type Reply = { say: string; changed: boolean; via?: "helper" | "claude"; cost?: string };

const COLOURS: Record<string, string> = {
  pink: "#ff5fa2", rose: "#ff5fa2", red: "#f05252", orange: "#fb923c", amber: "#fbbf24", gold: "#fbbf24", yellow: "#facc15",
  lime: "#a3e635", green: "#4ade80", mint: "#5fe3cf", teal: "#2dd4bf", cyan: "#22d3ee", sky: "#5fc8ff", blue: "#3b82f6",
  indigo: "#818cf8", purple: "#a78bfa", violet: "#a78bfa", lavender: "#c4b5fd",
};
// template names only (plus a few unmistakable moods), so ordinary words like "minimal" or "focus" never swap the template
const TPL_WORDS: [RegExp, string][] = [
  [/\barena\b|\bgaming\b/, "arena"], [/\bcloud ?(nine|9)\b|\bpastel\b/, "cloud-nine"], [/\bink\b/, "ink-paper"],
  [/\blo-?fi\b|\bcozy\b|\bcosy\b/, "lofi-room"], [/\bmidnight\b|\bneon\b/, "midnight-city"], [/\bstudy\b|\baurora\b/, "study-os"], [/\bcatppuccin\b|\bmocha\b/, "catppuccin-mocha"],
];
const HELP = "I can switch templates, move the dock or the clock, change the accent, resize the dock icons and turn the clock on or off. Try “Arena”, “dock on the left” or “make it pink”.";
const ANSWERS: [RegExp, string][] = [
  [/\b(help|what can you|how do(es)? (this|it|you) work)\b/, HELP],
  [/\b(are you|is (this|it|the cloud))\b.*\b(real|ai|gpt|claude|bot)\b|^(ai|gpt|claude)\b/, "Right now I'm the built-in helper: I know a few phrases and run on this computer without any AI service. Add your Claude key on the Cloudy Agent page and I'll read whole descriptions with Claude."],
  [/\b(apply|install)\b/, "Applying to Windows comes with the desktop app. Until then nothing here changes your desktop, and the preview shows what you'd get."],
  [/\b(save|saved|data|stored|privacy|upload)\b/, "Your theme is saved on this computer as you edit, and it's still here after a restart. I don't send anything anywhere."],
];

/** Words I know, and the phrase to suggest for each, for a message I can't read. */
const NEAR: [string, string][] = [
  ["arena", "Arena"], ["gaming", "Arena"], ["cloud", "Cloud Nine"], ["pastel", "Cloud Nine"], ["ink", "Ink"], ["paper", "Ink"],
  ["lofi", "Lo-fi"], ["cozy", "Lo-fi"], ["cosy", "Lo-fi"], ["midnight", "Midnight"], ["neon", "Midnight"], ["study", "Study"], ["aurora", "Study"],
  ["dock", "dock on the left"], ["clock", "clock on the right"], ["bigger", "bigger icons"], ["smaller", "smaller icons"], ["random", "surprise me"],
];
/** Edits to turn a into b, a swap of two letters counting as one ("arnea" is one from "arena"). */
function apart(a: string, b: string) {
  const d = [...Array(a.length + 1)].map((_, i) => [...Array(b.length + 1)].map((_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
/** The phrase closest to something I didn't understand: "studying" is near "Study", "arnea" near "Arena". */
export function nearest(text: string): string | undefined {
  const words = text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3);
  for (const [key, phrase] of NEAR) for (const w of words)
    if ((key.length >= 4 && w.length >= 4 && (w.startsWith(key) || key.startsWith(w))) // "studying" for study, but "inkjet" isn't ink
      || (w.length >= 5 && key.length >= 5 && apart(w, key) <= (key.length >= 8 ? 2 : 1))) return phrase; // typos in longer words only: "lock", "area" and "noon" are words of their own
}

/**
 * Reads one message and changes the draft. The message is split into clauses ("arena, dock on the left and pink"),
 * and each clause only touches the thing it names, so "move the clock to the right" never moves the dock.
 * Questions are answered only when nothing was changed.
 */
export function answer(raw: string): Reply {
  const store = useDraft.getState, before = store().draft;
  const text = raw.toLowerCase().replace(/^\s*(hi|hey|hello|ciao|yo)\b[\s,!.]*(cloud\b)?[\s,!.]*/, "").trim(); // a greeting in front still counts
  if (!text) return { say: `Hi. ${HELP}`, changed: false };
  const said: string[] = [];

  if (/\bmatch(es|ing)?\b.*\b(wallpaper|background)\b|\b(colou?rs?|accent) (from|of) (the |my )?(wallpaper|background)\b/.test(text)) {
    const on = !/\b(don'?t|do not|stop|no longer)\b/.test(text);
    useMatchWall.getState().set(on);
    if (!on) return { say: "The accent stays as it is now when the wallpaper changes.", changed: false };
    void matchNow(false); // it lands a moment later, as its own undo step
    return { say: "The accent now follows the wallpaper. Picking a colour yourself turns this off.", changed: false };
  }
  if (/^(please )?(reset|start over)( it| everything| the theme| all)?[.!]?$/.test(text)) {
    store().pick(store().baseId);
    return { say: `Back to the plain ${templateById(store().baseId).metadata.name} template.`, changed: store().draft !== before };
  }

  // a template first, so "arena with the dock on the left" lands the dock on Arena
  const tpl = /\b(random|surprise me)\b/.test(text)
    ? TEMPLATES.filter((t) => t.metadata.id !== store().baseId)[Math.floor(Math.random() * (TEMPLATES.length - 1))].metadata.id
    : TPL_WORDS.find(([re]) => re.test(text))?.[1];
  if (tpl) { store().pick(tpl); said.push(`Switched to ${templateById(tpl).metadata.name}.`); }

  const edit = (fn: Parameters<ReturnType<typeof store>["edit"]>[0]) => store().edit(fn);
  for (const c of text.split(/,|;|\.|\band\b|\bthen\b|\bwith\b/)) {
    const no = /\b(don'?t|do not|never|no longer|stop)\b/.test(c); // "don't hide the dock" means show it
    const isClock = /\b(clock|time)\b|\b(12|24)[ -]?(h|hour)/.test(c), isDock = /\b(dock|icons?|apps?)\b/.test(c) && !isClock;

    if (isClock) {
      let want = /\b(no|hide|remove|off|without)\b/.test(c) ? false : /\b(show|add|on)\b/.test(c) ? true : undefined;
      if (want !== undefined && no) want = !want;
      if (want === false) { if (clockOf(store().draft)) { store().setClock(false); said.push("Clock off."); } else said.push("The clock is already off."); continue; }
      const h = c.match(/\b(12|24)[ -]?(h|hour)/)?.[1];
      const v = c.match(/\b(top|bottom)\b/)?.[1], side = c.match(/\b(left|right)\b/)?.[1], mid = /\b(cent(er|re)|middle)\b/.test(c);
      if (want && !clockOf(store().draft)) { store().setClock(true); said.push("Clock on."); }
      else if (want && !(h || v || side || mid)) said.push("The clock is already on.");
      if ((h || v || side || mid) && !clockOf(store().draft)) store().setClock(true);
      if (h) { edit((d) => { clockOf(d)!.props.hour12 = h === "12"; }); said.push(`${h}-hour time.`); }
      if (v || side || mid) {
        const cur = clockOf(store().draft)!.frame.anchor;
        const at = (mid ? "center" : `${v ?? (cur.startsWith("bottom") ? "bottom" : "top")}-${side ?? (cur.endsWith("right") ? "right" : "left")}`) as keyof typeof CLOCK;
        edit((d) => { clockOf(d)!.frame = { ...CLOCK[at].frame }; });
        said.push(`The clock is ${CLOCK[at].label.toLowerCase()} now.`);
      }
      continue;
    }
    if (isDock) {
      const where = c.match(/\b(left|right|bottom)\b/)?.[1] as DockAt | undefined;
      if (where) {
        const clock = () => clockOf(useDraft.getState().draft)?.frame.anchor;
        const was = clock();
        edit((d) => moveDock(d, where));
        said.push(`The dock is on the ${where} now${clock() !== was ? ", and the clock moved to the left to make room" : ""}.`);
      }
      const grow = /\b(bigger|larger|huge|grow)\b/.test(c) ? 8 : /\b(smaller|tiny|shrink)\b/.test(c) ? -8 : 0;
      if (grow) {
        const size = Math.min(80, Math.max(32, dockOf(store().draft).props.iconSize + grow));
        if (size === dockOf(store().draft).props.iconSize) said.push(`Dock icons are already ${size} px, the ${grow > 0 ? "biggest" : "smallest"} they go.`);
        else { edit((d) => setDock(dockOf(d), undefined, size)); said.push(`Dock icons are ${size} px.`); }
      }
      const hide = /\b(auto-?hide|hide)\b/.test(c), show = /\b(show|keep|visible)\b/.test(c);
      if (hide || show) {
        const want = hide !== no; // hide, or "don't show"
        edit((d) => { dockOf(d).props.autoHide = want; });
        said.push(want ? "The dock hides until you point at it." : "The dock stays visible.");
      }
    }
    const hexIn = c.match(/#[0-9a-f]{6}\b/)?.[0];
    const word = Object.keys(COLOURS).find((w) => new RegExp(`\\b${w}\\b`).test(c));
    if ((hexIn || word) && /\bwallpaper|background\b/.test(c)) { said.push("I can only change the accent colour. Wallpapers are in Quick edit."); continue; }
    if (hexIn || word) {
      const colour = hexIn ?? COLOURS[word!];
      edit((d) => { d.designTokens.color.accent = colour; });
      said.push(`Accent set to ${hexIn ?? word}.`);
    }
  }

  const changed = store().draft !== before;
  if (said.length) return { say: said.join(" "), changed };
  const near = nearest(text); // nothing changes on a guess: it names the phrase and you say it
  return { say: ANSWERS.find(([re]) => re.test(text))?.[1] ?? (near ? `I don't know that one yet. The closest I know is “${near}”. Say that and I'll do it.` : `I don't know that one yet. ${HELP}`), changed: false };
}

type Msg = { id: number; who: "me" | "cloud"; text: string; undo?: Snap; after?: State["draft"]; undone?: boolean };
const CHIPS = ["Try Arena", "Dock on the left", "Make it pink", "What can you do?"];
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
let nextId = 1;

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const button = useRef<HTMLButtonElement>(null), body = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null), log = useRef<HTMLOListElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  const asking = useRef(0); // bumped to drop a Claude reply still on its way
  const hush = () => { timers.current.forEach(clearTimeout); timers.current = []; asking.current++; setTyping(false); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); asking.current++; }, []); // closing the app mid-reply must not change the theme behind your back
  const current = useDraft((s) => s.draft); // an Undo is offered only while the theme is still exactly what that reply made it
  const key = useAgent((s) => s.key), model = useAgent((s) => s.model);

  // squash and stretch from the cloud's base: a hop when it opens, a nod when it answers
  const bounce = (big: boolean) => {
    if (reduced()) return;
    body.current?.animate?.(big
      ? [{ transform: "none" }, { transform: "scale(1.12, .84)", offset: 0.25 }, { transform: "translateY(-14px) scale(.94, 1.08)", offset: 0.55 }, { transform: "none" }]
      : [{ transform: "none" }, { transform: "translateY(3px) scale(1.04, .95)", offset: 0.4 }, { transform: "none" }],
      { duration: big ? 520 : 340, easing: "cubic-bezier(.3,.7,.4,1)" });
  };

  /* Describe it is the cloud's own page. Going there, the cloud flies from its corner onto its seat in the page, squashes as
     it lands, and the page opens in a circle from that spot. Leaving, it pops back into its corner. Opened straight on the
     page, it's simply already there. Reduced motion: it just swaps places. */
  const onAi = useLocation().pathname === "/ai";
  const [seated, setSeated] = useState(onAi);
  const flight = useRef<Animation | null>(null), going = useRef(0);
  useLayoutEffect(() => { // before paint, so the page never flashes before the cloud arrives
    const root = document.documentElement, trip = ++going.current, btn = button.current;
    if (onAi && !seated) {
      setOpen(false); hush(); // the chat closes as the cloud takes its seat: a reply still on its way would land unseen
      if (reduced() || !btn?.animate || document.hidden) { setSeated(true); return; }
      root.dataset.cloudEntering = "";
      const done = () => { if (going.current === trip) delete root.dataset.cloudEntering; };
      let tries = 0;
      const wait = () => { // the page may still be loading: wait for its seat, up to about 2 s
        if (going.current !== trip) return;
        const seat = document.querySelector<HTMLElement>("[data-cloud-seat]"), stage = document.querySelector<HTMLElement>("[data-ai-stage]");
        if (!seat || !stage) { if (++tries < 120) requestAnimationFrame(wait); else { done(); setSeated(true); } return; }
        try { fly(seat, stage); } catch { done(); setSeated(true); } // anything odd: skip the trip, never leave the page closed
      };
      const fly = (seat: HTMLElement, stage: HTMLElement) => {
        btn.removeAttribute("data-duck"); // out of its peek first, or it would land off to the side
        btn.getAnimations?.().forEach((x) => x.cancel()); // a pop-back or the duck still running would skew the box we measure
        seat.scrollIntoView?.({ block: "nearest" }); // a narrow window stacks the seat below the preview
        const a = btn.getBoundingClientRect(), b = seat.getBoundingClientRect(), st = stage.getBoundingClientRect();
        if (!a.width || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) { done(); setSeated(true); return; } // seat out of sight: just be there
        const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), s = b.width / a.width;
        flight.current = btn.animate([
          { transform: "none" },
          { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 110}px) scale(1.06) rotate(-10deg)`, offset: 0.42 }, // up and over, leaning into the turn
          { transform: `translate(${dx}px, ${dy}px) scale(${s * 1.25}, ${s * 0.75})`, offset: 0.86 }, // lands and squashes
          { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
        ], { duration: 760, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" });
        flight.current.finished.then(() => {
          if (going.current !== trip) return;
          setSeated(true);
          const x = b.left + b.width / 2 - st.left, y = b.top + b.height / 2 - st.top, r = Math.hypot(Math.max(x, st.width - x), Math.max(y, st.height - y));
          if (!lite()) stage.animate([{ clipPath: `circle(${b.width / 2 + 8}px at ${x}px ${y}px)` }, { clipPath: `circle(${r}px at ${x}px ${y}px)` }], { duration: 700, easing: "cubic-bezier(.6,0,.3,1)" }); // starts slow, so you see it open from the cloud
          done(); // the opening animation now holds the clip; when it ends the page is simply there
        }, () => {});
      };
      requestAnimationFrame(wait);
    } else if (!onAi) {
      delete root.dataset.cloudEntering;
      const was = flight.current; flight.current = null; was?.cancel(); // left mid-flight: no half-finished trip
      if (seated || was) {
        setSeated(false);
        if (!reduced()) btn?.animate?.([{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: 0.6 }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.3,.7,.4,1)" });
      }
    }
  }, [onAi]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once per arrival or departure
  useEffect(() => () => { delete document.documentElement.dataset.cloudEntering; }, []);

  /* The cloud never sits on a control, a line of text or a picture. When one passes under its corner, it ducks to the screen's
     edge with only a peek showing, and comes back out when you point at it or Tab to it (App.css, .cloud-button[data-duck]). */
  useEffect(() => {
    const btn = button.current;
    if (!btn || !document.elementsFromPoint) return;
    const HIT = 'a[href], button, input, select, textarea, label, [role="switch"], [role="radio"], [role="slider"], [tabindex]:not([tabindex="-1"]), img, picture, video, canvas, figure';
    const words = (el: Element) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()); // text of its own, not a wrapper's
    let queued = 0;
    const check = () => {
      queued = 0;
      let under = false;
      if (!open && !seated && !flight.current) // a grid of points over the corner the cloud sits in, when it's out
        for (let i = 0; i < 7 && !under; i++) for (let j = 0; j < 7 && !under; j++) // every 12 px, closer than the smallest checkbox
          under = document.elementsFromPoint(innerWidth - 22 - 12 * i, innerHeight - 22 - 12 * j).some((el) => !btn.contains(el) && !el.closest("#cloud-chat") && (el.matches(HIT) || words(el)));
      btn.toggleAttribute("data-duck", under);
    };
    const soon = () => { if (!queued) queued = requestAnimationFrame(check); }; // at most once a frame, however fast you scroll
    soon();
    addEventListener("scroll", soon, true); // capture: the page scrolls inside <main>, not the window
    addEventListener("resize", soon);
    const main = document.querySelector("main"), seen = new MutationObserver(soon); // a page opening or a row appearing
    if (main) seen.observe(main, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(queued); removeEventListener("scroll", soon, true); removeEventListener("resize", soon); seen.disconnect(); };
  }, [open, seated]);

  const toggle = (want = !open) => {
    if (want === open) return;
    setOpen(want);
    if (want) {
      bounce(true);
      if (!msgs.length) setMsgs([{ id: nextId++, who: "cloud", text: useAgent.getState().key ? "Hi, I'm Cloudy Agent, running on Claude. Describe the desktop you want." : `Hi, I'm Cloudy Agent. ${HELP}` }]);
      later(() => input.current?.focus(), 60);
    } else { hush(); button.current?.focus(); } // a reply still on its way would land with the chat closed
  };

  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [msgs, typing]);

  const send = (raw: string) => {
    const q = raw.trim().slice(0, 600);
    if (!q || typing) return false;
    setMsgs((m) => [...m, { id: nextId++, who: "me", text: q }]);
    setTyping(true);
    const trip = asking.current;
    const finish = (apply: () => Reply) => {
      if (trip !== asking.current) return; // closed, or the app moved on, while Claude was thinking: a late reply must not change the theme
      const { baseId, draft, undo, parkedClock, past } = useDraft.getState(), before: Snap = { baseId, draft, undo, parkedClock };
      let r: Reply;
      try { r = apply(); } catch { r = { say: "Something went wrong. Try again in a moment.", changed: false }; }
      useDraft.getState().squash(past.length); // a reply that did three things is one undo step
      const reply: Msg = { id: nextId++, who: "cloud", text: r.cost ? `${r.say} (${r.cost})` : r.say, ...(r.changed && { undo: before, after: useDraft.getState().draft }) };
      setMsgs((m) => [...(r.changed ? m.map((x) => ({ ...x, undo: undefined })) : m), reply]);
      setTyping(false);
      bounce(false);
    };
    later(() => { const next = think(q); if (typeof next === "function") finish(next); else void next.then(finish, () => finish(() => ({ say: "Something went wrong. Try again in a moment.", changed: false }))); }, reduced() ? 120 : 480);
    return true;
  };
  const submit = (e: FormEvent) => { e.preventDefault(); if (send(text)) setText(""); };
  const undo = (m: Msg) => {
    if (!m.undo) return;
    const s = useDraft.getState(), top = s.past[s.past.length - 1];
    if (top?.draft === m.undo.draft) { s.back(); useDraft.setState({ undo: m.undo.undo }); } // the usual case: the reply is the last step
    else useDraft.setState({ ...m.undo, past: [...s.past, { baseId: s.baseId, draft: s.draft, parkedClock: s.parkedClock }], future: [] }); // history was trimmed: undo as a new step
    setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, undo: undefined, undone: true } : x)));
    input.current?.focus();
  };

  return (
    <>
      <section
        id="cloud-chat"
        role="dialog"
        aria-label="Cloudy Agent"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(e) => { if (e.key === "Escape") toggle(false); }}
        className={`cloud-panel fixed bottom-[108px] right-6 z-40 flex h-[min(540px,calc(100vh-150px))] w-[min(380px,calc(100vw-48px))] flex-col overflow-hidden rounded-[22px] border border-line bg-surface shadow-[var(--edge),0_30px_80px_-20px_rgba(0,0,0,.5)] ${open ? "is-open" : ""}`}
      >
        <header className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Cloud kind="tile" className="size-7" />
          <h2 className="text-[14px] font-semibold">Cloudy Agent</h2>
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[12px] text-ink-3">{key ? `Claude · ${modelName(model)}` : "Built-in, no key"}</span>
          <button onClick={() => toggle(false)} aria-label="Close chat" className="-mr-1.5 ml-auto grid size-8 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"><X size={16} /></button>
        </header>
        <ol ref={log} className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4 motion-safe:scroll-smooth">
          {msgs.map((m) => (
            <li key={m.id} className={`msg max-w-[86%] rounded-[18px] px-3.5 py-2.5 text-[13px] leading-snug ${m.who === "me" ? "self-end rounded-br-[6px] bg-accent-fill text-on-accent" : "self-start rounded-bl-[6px] bg-surface-2 text-ink"}`}>
              {m.who === "me" && <span className="sr-only">You: </span>}{m.text}
              {((m.undo && m.after === current) || m.undone) && (
                <span className="mt-2 flex">
                  {m.undone
                    ? <span className="text-[12px] text-ink-3">Undone.</span>
                    : <button onClick={() => undo(m)} aria-label="Undo this change" className="inline-flex items-center gap-1 rounded-full border border-control px-2.5 py-1 text-[12px] text-ink-2 hover:text-ink"><Undo2 size={12} aria-hidden /> Undo</button>}
                </span>
              )}
            </li>
          ))}
          {typing && <li aria-hidden className="msg flex gap-1 self-start rounded-[18px] rounded-bl-[6px] bg-surface-2 p-3.5"><i className="dot" /><i className="dot" /><i className="dot" /></li>}
        </ol>
        {/* only the cloud's replies are announced: not your own words, not the typing dots */}
        <p aria-live="polite" className="sr-only"><span key={msgs.length}>{msgs.length > 1 && msgs[msgs.length - 1].who === "cloud" ? msgs[msgs.length - 1].text : ""}</span></p>
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {CHIPS.map((c) => <button key={c} onClick={() => send(c.replace(/^Try /, ""))} className="rounded-full border border-line px-3 py-1 text-[12px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">{c}</button>)}
        </div>
        <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} autoComplete="off" aria-label="Message Cloudy Agent" placeholder="Arena, dock on the left, pink…"
            className="h-10 min-w-0 flex-1 rounded-full border border-control bg-bg/60 px-4 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent" />
          <button aria-label="Send" disabled={!text.trim() || typing} className="grid size-10 place-items-center rounded-full bg-accent-fill text-on-accent transition-opacity disabled:opacity-40"><ArrowUp size={17} /></button>
        </form>
      </section>

      <button
        ref={button}
        onClick={() => toggle()}
        aria-label="Cloudy Agent chat"
        aria-expanded={open}
        aria-controls="cloud-chat"
        aria-hidden={seated || undefined}
        inert={seated}
        className={`cloud-button fixed bottom-5 right-5 z-40 size-[76px] rounded-full ${seated ? "invisible" : ""}`}
      >
        <span ref={body} className="block size-full origin-[50%_78%]">
          <span className="cloud-bob block size-full"><Cloud className="size-full drop-shadow-[0_6px_10px_rgba(0,0,0,.28)]" /></span>
        </span>
      </button>
    </>
  );
}
