import { useMemo, useState, type DragEvent, type ReactNode } from "react";
import { Check, ClipboardCopy, TriangleAlert } from "lucide-react";
import { byId } from "./modules";
import { Card, Header } from "./pages";
import { useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { checkTheme, checkThemeBytes, requiredCapabilities, TOKEN_LINK, type Checked, type Theme } from "./schema/theme";
import { MAX_THEME_BYTES } from "./schema/raw";
import { pictureSource } from "./pictures";
import { fileSource } from "./files";
import { KeyPanel } from "./ai";

/*
 * Developer tools: read-only views for people who make themes. Nothing on this page changes the theme or the library.
 * The file checker runs the same checks as an import, so "passes here" means "imports fine".
 */

/** The theme file with keys, strings and numbers coloured. Built from React text nodes, never HTML, so a theme can't inject markup. */
function JsonView({ value }: { value: unknown }) {
  const text = JSON.stringify(value, null, 2);
  const parts: ReactNode[] = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const cls = m[2] ? "text-accent" : m[1] ? "text-ok" : m[3] ? "text-warn" : "text-ink";
    parts.push(<span key={i++} className={cls}>{m[1] ?? m[0]}</span>);
    if (m[2]) parts.push(m[2]);
    last = re.lastIndex;
  }
  parts.push(text.slice(last));
  return <pre tabIndex={0} aria-label="Theme file JSON, read only" className="max-h-[28rem] overflow-auto rounded-md bg-bg/60 p-3 font-mono text-[12px] leading-relaxed text-ink-2">{parts}</pre>;
}

/** Which parts use which shared style, and which shared styles nothing uses. */
function tokenUse(t: Theme) {
  const used = new Map<string, string[]>();
  for (const c of t.components) for (const [k, v] of Object.entries(c.style)) {
    const m = typeof v === "string" ? TOKEN_LINK.exec(v) : null;
    if (m) used.set(`${m[1]}.${m[2]}`, [...(used.get(`${m[1]}.${m[2]}`) ?? []), `${c.type} ${k}`]);
  }
  const all = (Object.keys(t.designTokens) as (keyof Theme["designTokens"])[]).flatMap((g) => Object.keys(t.designTokens[g]).map((n) => `${g}.${n}`));
  return all.map((k) => ({ token: k, by: used.get(k) ?? [] }));
}

function Result({ r }: { r: Checked }) {
  if (r.ok) return <p className="inline-flex items-center gap-1.5 text-[13px] text-ok"><Check size={15} aria-hidden /> Passes the theme check. It will import without problems.</p>;
  return (
    <div className="text-[13px]">
      <p className="mb-1 inline-flex items-center gap-1.5 text-warn"><TriangleAlert size={15} aria-hidden /> {r.problems.length} problem{r.problems.length === 1 ? "" : "s"}. Each one starts with the field it is about.</p>
      <ul className="max-h-48 list-disc space-y-0.5 overflow-auto pl-5 font-mono text-[12px] text-ink-2">{r.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>
    </div>
  );
}

export function DevTools() {
  const m = byId("devtools")!;
  const t = useDraft((s) => s.draft), lib = useLibrary((l) => l.items);
  const [copied, setCopied] = useState("");
  const [src, setSrc] = useState(""), [from, setFrom] = useState<string | null>(null), [over, setOver] = useState(false), [dropSaid, setDropSaid] = useState("");
  const own = useMemo(() => checkTheme(t), [t]);
  const pasted = useMemo(() => (src.trim() ? checkThemeBytes(new TextEncoder().encode(src)) : null), [src]);
  const stored = useMemo(() => { try { return (localStorage.getItem("theme-library") ?? "").length + (localStorage.getItem("draft-theme") ?? "").length; } catch { return 0; } }, [lib, t]);
  const drop = async (e: DragEvent) => {
    e.preventDefault(); setOver(false);
    const f = e.dataTransfer.files[0];
    if (!f) return;
    setFrom(f.name); setDropSaid("");
    if (f.size > MAX_THEME_BYTES) { setSrc(""); setDropSaid(`${f.name} is larger than 256 KB, so it can't be a theme file.`); return; }
    try { setSrc(await f.text()); } catch { setSrc(""); setDropSaid(`${f.name} couldn't be read. Try saving it again, or paste its text here.`); }
  };
  const copy = () => Promise.resolve().then(() => navigator.clipboard.writeText(JSON.stringify(t, null, 2) + "\n")).then(() => setCopied("Theme file copied."), () => setCopied("Copying was blocked. Select the text in the file view instead."));
  const dt = "text-[12px] text-ink-3", dd = "text-[13px] text-ink";

  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">Read-only views for people who make themes. Nothing here changes your theme or your library.</p></Header>
      <div className="@container space-y-4 px-8 py-6">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 @3xl:grid-cols-[minmax(0,1fr)_340px]">
          <Card title={`Theme file: ${t.metadata.name}`}>
            <div className="mb-2 flex flex-wrap items-center gap-3">
              {own.ok ? <span className="inline-flex items-center gap-1 text-[12px] text-ok"><Check size={14} aria-hidden /> Passes the theme check</span> : <span className="text-[12px] text-warn">{own.problems.length} problem(s)</span>}
              <span className="text-[12px] text-ink-3">{new TextEncoder().encode(JSON.stringify(t, null, 2)).length.toLocaleString()} bytes of 256 KB</span>
              <button onClick={copy} className="ml-auto btn btn-secondary btn-sm"><ClipboardCopy size={13} aria-hidden /> Copy</button>
            </div>
            <p role="status" className={copied ? "mt-2 text-[12px] text-ink-2" : "sr-only"}>{copied}</p>
            <JsonView value={t} />
          </Card>

          <div className="space-y-4">
            <Card title="What applying it needs">
              <ul className="flex flex-wrap gap-1.5">{requiredCapabilities(t).map((c) => <li key={c} className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[12px] text-ink-2">{c}</li>)}</ul>
              <p className="mt-2 text-[12px] text-ink-3">Worked out from the file itself, so it can't disagree with it. The desktop app will refuse a theme that needs something it can't do.</p>
            </Card>
            <Card title="Theme colours and fonts in use">
              <dl className="space-y-1.5">
                {tokenUse(t).map(({ token, by }) => (
                  <div key={token} className="flex items-baseline justify-between gap-3">
                    <dt className="font-mono text-[12px] text-ink">{token}</dt>
                    <dd className={`text-right text-[12px] ${by.length ? "text-ink-2" : "text-ink-3"}`}>{by.length ? by.join(", ") : "not used"}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card title="Files">
              <dl className="space-y-2">
                {t.assets.map((a) => (
                  <div key={a.id}>
                    <dt className={dd}>{a.file} <span className={dt}>({(a.bytes / 1024).toFixed(0)} KB)</span></dt>
                    <dd className="break-all font-mono text-[12px] text-ink-3">sha256 {a.sha256}</dd>
                    {(() => { const s = a.kind === "image" ? pictureSource(a.sha256) : fileSource(a.sha256, a.kind); return <dd className={`text-[12px] ${s.here ? "text-ok" : "text-warn"}`}>{s.label}</dd>; })()}
                  </div>
                ))}
              </dl>
            </Card>
            <Card title="Stored on this computer">
              <p className={dd}>{lib.length} saved theme{lib.length === 1 ? "" : "s"}, about {Math.ceil(stored / 1024)} KB</p>
              <p className="mt-1 text-[12px] text-ink-3">The apply log arrives with Apply to Windows. Until then there is nothing to log.</p>
            </Card>
          </div>
        </div>

        <Card title="Check any theme file">
          <p className="mb-2 text-[12px] text-ink-3">Paste a theme's JSON or drop a file here. It runs the same checks as an import and adds nothing to your library.</p>
          <textarea aria-label="Theme file to check" value={src} spellCheck={false} placeholder='{ "format": "crackedui.theme", ... }'
            onChange={(e) => { setSrc(e.target.value); setFrom(null); setCopied(""); }}
            onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={drop}
            className={`h-40 w-full resize-y rounded-md border bg-bg/60 p-3 font-mono text-[12px] text-ink outline-none focus:border-accent ${over ? "border-dashed border-accent-fill" : "border-control"}`} />
          <div aria-live="polite" className="mt-2">
            {from && <p className="mb-1 text-[12px] text-ink-3">From {from}</p>}
            {pasted ? <Result r={pasted} /> : dropSaid ? <p className="text-[13px] text-warn">{dropSaid}</p> : null}
          </div>
        </Card>
        <KeyPanel />
      </div>
    </>
  );
}
