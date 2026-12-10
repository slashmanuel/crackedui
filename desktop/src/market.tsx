import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Image, Store, Upload } from "lucide-react";
import { byId } from "./modules";
import { Empty, Header } from "./pages";
import { useDraft } from "./theme-state";
import { connected, fileUrl, install, listThemes, publish, takeDown, useCommunity, type Listed } from "./community";

const DAY = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

/** Said when this copy of CrackedUI has no server address: the page explains, and nothing else changes. */
export const NotConnected = () => (
  <Empty icon={Store} title="The community isn't reachable from this copy">
    This copy of CrackedUI isn't set up with its server's address, so it can't show or publish themes. Everything else works as usual.
  </Empty>
);

/** Published themes as cards: picture, name, who made it, and Install. Your own get Take down. */
export function ThemeGrid({ list, empty, onChange }: { list: Listed[] | string | null; empty: ReactNode; onChange: () => void }) {
  const me = useCommunity((s) => s.me), [said, setSaid] = useState({ text: "", n: 0 }), [busy, setBusy] = useState("");
  const act = async (id: string, job: Promise<string>, changes = false) => {
    setBusy(id); const text = await job; setBusy(""); setSaid((x) => ({ text, n: x.n + 1 }));
    if (changes) onChange();
  };
  if (list === null) return <p className="text-[13px] text-ink-2">Loading themes…</p>;
  if (typeof list === "string") return <p role="alert" className="text-[13px] text-ink">{list} <button type="button" className="text-accent underline" onClick={onChange}>Try again</button></p>;
  return (
    <>
      <p role="status" className={`text-[13px] text-ink [overflow-wrap:anywhere] ${said.text ? "mb-3" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
      {!list.length ? empty : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
          {list.map((t) => (
            <li key={t.id} className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--edge)]">
              <div className="grid aspect-[16/10] place-items-center bg-surface-2">
                {t.picture ? <img src={fileUrl(t.picture)} alt="" loading="lazy" className="size-full object-cover" /> : <Image size={20} aria-hidden className="text-ink-3" />}
              </div>
              <div className="p-3">
                <h3 className="truncate text-[14px] font-semibold text-ink">{t.name}</h3>
                <p className="truncate text-[12px] text-ink-3">
                  By <Link to={`/profile?id=${t.owner}`} className="text-ink-2 underline-offset-2 hover:underline">{t.profiles?.name ?? "someone"}</Link>, {DAY.format(new Date(t.published_at))}
                </p>
                {t.about && <p className="mt-1.5 line-clamp-2 text-[13px] text-ink-2 [overflow-wrap:anywhere]">{t.about}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => act(t.id, install(t))} aria-label={`Install ${t.name}`}>
                    {busy === t.id ? "Working…" : "Install"}
                  </button>
                  {me?.id === t.owner && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} aria-label={`Take down ${t.name}`}
                      onClick={() => { if (confirm(`Take ${t.name} off the Marketplace? People who installed it keep their copy.`)) void act(t.id, takeDown(t), true); }}>
                      Take down
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Publish the theme you're editing. Anyone can then see and install it. */
function PublishBox({ onDone }: { onDone: () => void }) {
  const me = useCommunity((s) => s.me), t = useDraft((s) => s.draft);
  const [about, setAbout] = useState(""), [busy, setBusy] = useState(false), [said, setSaid] = useState({ text: "", n: 0 });
  if (!me) return <p className="text-[13px] text-ink-2">To publish your own themes, <Link to="/profile" className="text-accent underline">sign in on your Profile</Link>.</p>;
  if (!me.name) return <p className="text-[13px] text-ink-2">To publish, first <Link to="/profile" className="text-accent underline">pick a name on your Profile</Link>, so people know who made it.</p>;
  const go = async () => {
    setBusy(true); const text = await publish(t, about); setBusy(false); setSaid((x) => ({ text, n: x.n + 1 }));
    if (text.startsWith("Published")) { setAbout(""); onDone(); }
  };
  return (
    <section aria-labelledby="pub-h" className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
      <h2 id="pub-h" className="text-[14px] font-semibold text-ink [overflow-wrap:anywhere]">Publish {t.metadata.name}</h2>
      <p className="mt-1 text-[12px] text-ink-3">Anyone can see and install it, under your name. Pinned apps are left out, and pictures go without hidden details such as where a photo was taken.</p>
      <label className="mt-3 block text-[12px] text-ink-2">
        A line about it, if you like
        <textarea value={about} onChange={(e) => setAbout(e.target.value)} maxLength={300} rows={2}
          className="mt-1 block w-full resize-y rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent" />
      </label>
      <button type="button" className="btn btn-primary mt-3" disabled={busy} onClick={go}><Upload size={15} aria-hidden /> {busy ? "Publishing…" : "Publish"}</button>
      <p role="status" className={`text-[13px] text-ink [overflow-wrap:anywhere] ${said.text ? "mt-3" : "sr-only"}`}><span key={said.n}>{said.text}</span></p>
    </section>
  );
}

export function MarketPage() {
  const m = byId("market")!, [list, setList] = useState<Listed[] | string | null>(null);
  const load = useCallback(() => { setList(null); void listThemes().then(setList); }, []);
  useEffect(() => { if (connected()) load(); }, [load]);
  return (
    <>
      <Header m={m} />
      <div className="max-w-6xl space-y-6 px-8 py-6">
        {!connected() ? <NotConnected /> : (
          <>
            <PublishBox onDone={load} />
            <section aria-labelledby="market-h">
              <h2 id="market-h" className="mb-3 text-[13px] font-semibold text-ink-2">Newest themes</h2>
              <ThemeGrid list={list} onChange={load} empty={<Empty icon={Store} title="No themes yet">Themes people publish show up here, newest first.</Empty>} />
            </section>
          </>
        )}
      </div>
    </>
  );
}
