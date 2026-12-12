import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { ArrowUp, FileText, Mic, Paperclip, X } from "lucide-react";
import { ACCEPT, MAX_FILES, MAX_SEND, readAttachment, release, type Attachment } from "./attach";

/*
 * The box you write to Qloudy Agent in, on its page and in the floating cloud: words, up to four pictures or files
 * (the paperclip, a paste or a drop), and voice typing. Voice only fills the box; you still press Send, since a message
 * on your Claude key costs money. Where the browser has no speech service (the desktop app's window is one), the mic
 * points to the voice typing built into Windows or macOS, which types into any box.
 */
type Result = { isFinal: boolean; 0: { transcript: string } };
type Speech = {
  lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};
type SpeechWindow = { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
const recognizer = () => (window as unknown as SpeechWindow).SpeechRecognition ?? (window as unknown as SpeechWindow).webkitSpeechRecognition;

export const voiceElsewhere = () => /Mac|iPhone|iPad/i.test(navigator.userAgent)
  ? "Voice typing isn't available here. Use Dictation on your Mac instead: with this box selected, press the microphone key or Fn twice."
  : "Voice typing isn't available here. Use Windows voice typing instead: with this box selected, press the Windows key and H.";
const VOICE_TROUBLE: Record<string, string> = {
  "not-allowed": "The microphone is blocked for this page. Allow it in the site settings, then try again.",
  "audio-capture": "No microphone was found. Plug one in and try again.",
  "no-speech": "I didn't hear anything. Press the mic and try again.",
};

export function ChatInput({ onSend, busy, label, placeholder, inputRef, round = false, className = "" }: {
  /** Returns false when the message wasn't taken, so what you wrote stays in the box. */
  onSend: (text: string, files: Attachment[]) => boolean;
  busy: boolean; label: string; placeholder: string; inputRef: RefObject<HTMLInputElement | null>; round?: boolean; className?: string;
}) {
  const [text, setText] = useState(""), [files, setFiles] = useState<Attachment[]>([]), [note, setNote] = useState("");
  const [listening, setListening] = useState(false), [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null), rec = useRef<Speech | null>(null), said = useRef(""), count = useRef(0), held = useRef<Attachment[]>([]);
  count.current = files.length; held.current = files;
  useEffect(() => () => { rec.current?.abort(); held.current.forEach(release); }, []); // leaving stops the microphone and lets go of the tray

  const add = async (list: File[]) => {
    if (!list.length) return;
    const took: Attachment[] = [], why: string[] = [];
    for (const f of list) { const r = await readAttachment(f); if (typeof r === "string") why.push(r); else took.push(r); }
    const room = Math.max(0, MAX_FILES - count.current), keep: Attachment[] = [];
    let size = held.current.reduce((n, a) => n + a.data.length, 0);
    for (const a of took.slice(0, room)) {
      if (size + a.data.length > MAX_SEND) { why.push(`${a.name} would make this message too big to send. Send it on its own.`); release(a); continue; }
      size += a.data.length; keep.push(a);
    }
    took.slice(room).forEach(release);
    if (took.length > room) why.push(`Up to ${MAX_FILES} files go with one message.`);
    count.current += keep.length; held.current = [...held.current, ...keep]; // counted at once, so a second drop before the redraw can't slip past the limits
    setFiles((cur) => [...cur, ...keep]);
    setNote(why.join(" "));
  };
  const drop = (a: Attachment) => { release(a); setFiles((cur) => cur.filter((x) => x.id !== a.id)); inputRef.current?.focus(); };

  const listen = () => {
    if (rec.current) { const r = rec.current; rec.current = null; r.stop(); setListening(false); inputRef.current?.focus(); return; }
    const R = recognizer();
    if (!R) { setNote(voiceElsewhere()); inputRef.current?.focus(); return; }
    const r = new R();
    r.lang = document.documentElement.lang || navigator.language || "en-US";
    r.interimResults = true; r.continuous = true;
    said.current = text.trim() ? `${text.trimEnd()} ` : "";
    r.onresult = (e) => {
      if (rec.current !== r) return; // a phrase landing after Send or Stop stays out of the box
      let heard = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) said.current += e.results[i][0].transcript; else heard += e.results[i][0].transcript;
      }
      setText((said.current + heard).slice(0, 600));
    };
    r.onerror = (e) => { if (e.error !== "aborted") setNote(VOICE_TROUBLE[e.error] ?? voiceElsewhere()); };
    r.onend = () => { if (rec.current === r) { rec.current = null; setListening(false); } };
    try { r.start(); rec.current = r; setListening(true); setNote(""); } catch { setNote(voiceElsewhere()); }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    rec.current?.abort(); rec.current = null; said.current = ""; setListening(false); // abort, not stop: stop would still deliver the last words, back into the emptied box
    if (onSend(text, files)) { files.forEach(release); setText(""); setFiles([]); count.current = 0; setNote(""); } // the chat's bubbles draw from the small copy, not the file
    inputRef.current?.focus();
  };

  const shape = round ? "rounded-full" : "rounded-lg";
  const icon = `grid size-10 shrink-0 place-items-center ${shape} text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-40`;
  return (
    <form
      onSubmit={submit}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}
      className={`${className} ${over ? "outline-2 outline-dashed outline-accent" : ""}`}
    >
      {files.length > 0 && (
        <ul aria-label="Attached" className="mb-2 flex flex-wrap gap-1.5">
          {files.map((f) => (
            <li key={f.id} className="flex max-w-[180px] items-center gap-1.5 rounded-lg border border-line bg-surface-2 py-1 pr-1 pl-1 text-[12px] text-ink-2">
              {f.url ? <img src={f.url} alt="" className="size-7 rounded-md object-cover" /> : <FileText size={15} aria-hidden className="ml-1 shrink-0" />}
              <span className="min-w-0 truncate">{f.name}</span>
              <button type="button" onClick={() => drop(f)} aria-label={`Remove ${f.name}`} className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-surface hover:text-ink"><X size={12} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-1.5">
        <button type="button" onClick={() => picker.current?.click()} disabled={busy || files.length >= MAX_FILES} aria-label="Add a picture or file" title="Add a picture, PDF or text file (or paste or drop one here)" className={icon}><Paperclip size={17} aria-hidden /></button>
        <input ref={picker} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} autoComplete="off" aria-label={label}
          placeholder={listening ? "Listening…" : placeholder}
          onPaste={(e) => { const pasted = [...e.clipboardData.files]; if (pasted.length) { e.preventDefault(); void add(pasted); } }}
          className={`h-10 min-w-0 flex-1 ${shape} border border-control bg-bg px-3.5 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent`} />
        <button type="button" onClick={listen} aria-pressed={listening} aria-label={listening ? "Stop voice typing" : "Type with your voice"} title={listening ? "Stop voice typing" : "Type with your voice"}
          className={listening ? `grid size-10 shrink-0 place-items-center ${shape} bg-accent-fill text-on-accent motion-safe:animate-pulse` : icon}><Mic size={17} aria-hidden /></button>
        <button aria-label="Send" disabled={(!text.trim() && !files.length) || busy} className={`grid size-10 shrink-0 place-items-center ${shape} bg-accent-fill text-on-accent transition-opacity disabled:opacity-40`}><ArrowUp size={17} aria-hidden /></button>
      </div>
      <p role="status" className="mt-2 text-[12px] text-ink-2 empty:hidden">{note}</p>
    </form>
  );
}

/** The pictures and file names a sent message carried, for its bubble in the chat. */
export type Sent = { name: string; url?: string };
export const sentOf = (files: Attachment[]): Sent[] | undefined => (files.length ? files.map((f) => ({ name: f.name, url: f.kind === "image" ? `data:${f.mime};base64,${f.data}` : undefined })) : undefined); // the small copy made for Claude, so nothing holds the original file
export function SentFiles({ files }: { files?: Sent[] }) {
  if (!files) return null;
  return (
    <span className="mb-1.5 flex flex-wrap gap-1.5">
      {files.map((f, i) => f.url
        ? <img key={i} src={f.url} alt={f.name} className="max-h-24 max-w-[140px] rounded-[10px] object-cover" />
        : <span key={i} className="inline-flex items-center gap-1 rounded-md bg-black/15 px-2 py-1 text-[12px]"><FileText size={13} aria-hidden />{f.name}</span>)}
    </span>
  );
}
