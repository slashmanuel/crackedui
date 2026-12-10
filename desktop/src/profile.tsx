import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { Palette, UserRound } from "lucide-react";
import { byId } from "./modules";
import { Empty, Header } from "./pages";
import { checkCode, connected, deleteAccount, downloadMyData, listThemes, profileName, sendCode, setName, signOut, useCommunity, type Listed } from "./community";
import { NotConnected, ThemeGrid } from "./market";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const field = "rounded-md border border-control bg-bg px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-accent";
const box = "rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]";
const Said = ({ s }: { s: { text: string; n: number } }) => <p role="status" className={`text-[13px] text-ink [overflow-wrap:anywhere] ${s.text ? "mt-3" : "sr-only"}`}><span key={s.n}>{s.text}</span></p>;
const useSay = () => { const [s, set] = useState({ text: "", n: 0 }); return [s, (text: string) => set((x) => ({ text, n: x.n + 1 }))] as const; };

/** Someone's themes, by their id. */
function useThemesOf(id: string | undefined) {
  const [list, setList] = useState<Listed[] | string | null>(null);
  const load = useCallback(() => { if (!id) return; setList(null); void listThemes(id).then(setList); }, [id]);
  useEffect(load, [load]);
  return [list, load] as const;
}

/** Sign in with a code sent by email: no password to keep. */
function SignIn() {
  const note = useCommunity((s) => s.note);
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [code, setCode] = useState(""), [busy, setBusy] = useState(false), [said, say] = useSay();
  const ask = async (e: FormEvent) => { e.preventDefault(); setBusy(true); const r = await sendCode(email); setBusy(false); say(r.say); if (r.ok) setSent(true); };
  const check = async (e: FormEvent) => { e.preventDefault(); setBusy(true); say(await checkCode(email, code)); setBusy(false); };
  return (
    <section aria-labelledby="in-h" className={`${box} max-w-md`}>
      {note && <p role="status" className="mb-3 text-[13px] text-ink">{note}</p>}
      <h2 id="in-h" className="text-[14px] font-semibold text-ink">Sign in or make an account</h2>
      <p className="mt-1 text-[12px] text-ink-3">We email you a 6-digit code, so there's no password. Your email is only for signing in; nobody else sees it.</p>
      {!sent ? (
        <form onSubmit={ask} className="mt-3 flex flex-wrap gap-2">
          <input type="email" required autoComplete="email" aria-label="Email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} className={`${field} min-w-0 flex-1`} />
          <button className="btn btn-primary" disabled={busy}>Send code</button>
        </form>
      ) : (
        <form onSubmit={check} className="mt-3 flex flex-wrap gap-2">
          <input inputMode="numeric" autoComplete="one-time-code" aria-label="6-digit code" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className={`${field} w-32 tracking-[0.2em]`} />
          <button className="btn btn-primary" disabled={busy || code.length !== 6}>Sign in</button>
          <button type="button" className="btn btn-secondary" onClick={() => { setSent(false); setCode(""); say(""); }}>Use another email</button>
        </form>
      )}
      <Said s={said} />
    </section>
  );
}

function Mine() {
  const me = useCommunity((s) => s.me)!, [name, setNameText] = useState(me.name ?? ""), [said, say] = useSay(), [list, load] = useThemesOf(me.id);
  const save = async (e: FormEvent) => { e.preventDefault(); say(await setName(name)); };
  return (
    <div className="space-y-6">
      <section aria-labelledby="me-h" className={`${box} max-w-xl`}>
        <h2 id="me-h" className="text-[14px] font-semibold text-ink">Your account</h2>
        <form onSubmit={save} className="mt-3">
          <label className="block text-[12px] text-ink-2" htmlFor="me-name">Your name on the Marketplace</label>
          <div className="mt-1 flex flex-wrap gap-2">
            <input id="me-name" value={name} onChange={(e) => setNameText(e.target.value)} maxLength={40} className={`${field} min-w-0 flex-1`} />
            <button className="btn btn-secondary" disabled={!name.trim() || name.trim() === me.name}>Save</button>
          </div>
        </form>
        <Said s={said} />
        <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
          <dt className="text-ink-3">Email</dt><dd className="truncate text-ink">{me.email} <span className="text-ink-3">(only you see this)</span></dd>
          <dt className="text-ink-3">Premium</dt><dd className="text-ink">{me.premium ? "Yes. The AI in Describe it will be yours when it's built." : "No. The AI in Describe it needs premium."}</dd>
        </dl>
        <button type="button" className="btn btn-secondary mt-4" onClick={() => void signOut().then(say)}>Sign out</button>
      </section>
      <YourData />
      <section aria-labelledby="mine-h">
        <h2 id="mine-h" className="mb-3 text-[13px] font-semibold text-ink-2">Your published themes</h2>
        <ThemeGrid list={list} onChange={load} empty={<Empty icon={Palette} title="Nothing published yet" action={<Link to="/market" className="btn btn-secondary btn-sm">Go to the Marketplace</Link>}>Themes you publish show up here and on the Marketplace.</Empty>} />
      </section>
    </div>
  );
}

/** Download what the server holds, or delete the account. Deleting asks for the email typed out, so it can't happen by a slip. */
function YourData() {
  const me = useCommunity((s) => s.me)!, [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), [said, say] = useSay();
  const run = async (job: () => Promise<string>) => { setBusy(true); say(await job()); setBusy(false); };
  return (
    <section aria-labelledby="data-h" className={`${box} max-w-xl`}>
      <h2 id="data-h" className="text-[14px] font-semibold text-ink">Your data</h2>
      <p className="mt-1 text-[12px] text-ink-3">The server holds your email, your name, what you've published and whether you have premium. Your themes, pictures and settings stay on this computer.</p>
      <button type="button" className="btn btn-secondary mt-3" disabled={busy} onClick={() => run(downloadMyData)}>Download my data</button>
      <div className="mt-5 border-t border-line pt-4">
        <h3 className="text-[13px] font-semibold text-ink">Delete my account</h3>
        <p className="mt-1 text-[12px] text-ink-3">Removes your account, your name and every theme you published, for good. People who installed your themes keep their copies. To confirm, type your email.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input aria-label="Type your email to confirm" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={`${field} min-w-0 flex-1`} />
          <button type="button" className="btn btn-secondary" disabled={busy || typed.trim().toLowerCase() !== me.email.toLowerCase()} onClick={() => run(deleteAccount)}>Delete my account</button>
        </div>
      </div>
      <Said s={said} />
    </section>
  );
}

function Someone({ id }: { id: string }) {
  const [name, setName_] = useState<string | null | undefined>(undefined), [list, load] = useThemesOf(id);
  useEffect(() => { setName_(undefined); profileName(id).then(setName_, () => setName_(null)); }, [id]);
  if (name === undefined) return <p className="text-[13px] text-ink-2">Loading…</p>;
  if (name === null) return <Empty icon={UserRound} title="No one has this profile">It may have been removed. <Link to="/market" className="text-accent underline">Back to the Marketplace</Link></Empty>;
  return (
    <section aria-labelledby="who-h">
      <h2 id="who-h" className="mb-3 font-display text-[22px] font-semibold text-ink [overflow-wrap:anywhere]">{name}</h2>
      <ThemeGrid list={list} onChange={load} empty={<Empty icon={Palette} title="Nothing published yet">{name} hasn't published a theme.</Empty>} />
    </section>
  );
}

export function ProfilePage() {
  const m = byId("profile")!, [q] = useSearchParams(), id = q.get("id"), me = useCommunity((s) => s.me), ready = useCommunity((s) => s.ready);
  const body = !connected() ? <NotConnected />
    : id && id !== me?.id ? (UUID.test(id) ? <Someone id={id} /> : <Empty icon={UserRound} title="No one has this profile">The link isn't a profile's. <Link to="/market" className="text-accent underline">Back to the Marketplace</Link></Empty>)
    : !ready ? <p className="text-[13px] text-ink-2">Loading…</p>
    : me ? <Mine key={me.id} /> : <SignIn />;
  return (
    <>
      <Header m={m} />
      <div className="max-w-6xl px-8 py-6">{body}</div>
    </>
  );
}
