import { useEffect, useId, useRef } from "react";
import { Link } from "react-router";
import { ArrowLeft, Check, Lock } from "lucide-react";
import { PremiumCloud } from "./cloud";
import { connected, useCommunity } from "./community";
import { byId } from "./modules";
import { MAKING_READY, useStanding } from "./premium";

/** The way in, on both chats: one quiet row with the premium cloud. */
export function PremiumEntry({ onOpen, className = "", autoFocus }: { onOpen: () => void; className?: string; autoFocus?: boolean }) {
  const on = useStanding() === "premium", me = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (autoFocus) me.current?.focus(); }, [autoFocus]); // back from the panel: focus returns to the row that opened it
  return (
    <button ref={me} onClick={onOpen} className={`premium-entry flex w-full items-center gap-2.5 rounded-[14px] px-3 py-2 text-left text-[13px] ${className}`}>
      <PremiumCloud className="size-7 shrink-0" />
      <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{on ? "Cloudy Premium" : "Switch to Cloudy Premium"}</span>
        <span className="block truncate text-[12px] text-ink-3">{on ? "On for your account" : "AI that makes wallpapers, icons and themes, coming soon"}</span></span>
    </button>
  );
}

const Step = ({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) => (
  <li className="flex gap-3">
    <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${done ? "bg-accent-fill text-on-accent" : "border border-control text-ink-2"}`}>
      {done ? <Check size={13} aria-label="Done" /> : n}
    </span>
    <div className="min-w-0 pb-1"><h4 className="text-[13px] font-semibold text-ink">{title}</h4><div className="mt-1 text-[12px] text-ink-2">{children}</div></div>
  </li>
);

/** What Cloudy Premium adds and the steps to it, for where the person stands now. */
export function PremiumSheet({ onBack }: { onBack?: () => void }) {
  const s = useStanding(), me = useCommunity((x) => x.me), server = connected(), h = useRef<HTMLHeadingElement>(null), id = useId();
  useEffect(() => { h.current?.focus(); }, []); // the button that opened it is gone: focus moves here, which also scrolls it into view
  return (
    <div role="region" aria-labelledby={id} className="space-y-4">
      {onBack && <button onClick={onBack} className="-ml-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] text-ink-2 hover:bg-surface-2 hover:text-ink"><ArrowLeft size={13} aria-hidden /> Back to the chat</button>}
      <div className="flex items-center gap-3">
        <PremiumCloud className="size-14 shrink-0" />
        <div><h3 ref={h} id={id} tabIndex={-1} className="text-[16px] font-semibold text-ink focus:outline-none">Cloudy Premium</h3>
          <p className="text-[12px] text-ink-2">Cloudy will make new wallpapers, icons and whole themes for you with AI. {MAKING_READY ? "" : "It isn't open yet."}</p></div>
      </div>
      <p className="text-[12px] text-ink-3">Everything else, the chat included, stays free and works without an account.</p>
      <ol className="space-y-3">
        <Step n={1} done={s !== "guest"} title="Create a free account">
          {!server ? "Accounts open when the CrackedUI server is switched on."
            : s === "guest" ? <>Sign in with a code sent to your email, no password. <Link to="/profile" className="font-medium text-accent underline-offset-2 hover:underline">Create an account or sign in</Link></>
            : `Signed in as ${me?.name || me?.email}.`}
        </Step>
        {/* shortcut: no Subscribe button until a payment provider is chosen (PAYMENTS_READY in premium.ts) */}
        <Step n={2} done={s === "premium"} title="Subscribe">
          {s === "premium" ? "Your subscription is active."
            : <span className="inline-flex items-center gap-1.5"><Lock size={12} aria-hidden />{s === "guest" && server ? "After you have an account. Subscriptions aren't open yet." : "Subscriptions aren't open yet."}</span>}
        </Step>
        <Step n={3} done={s === "premium" && MAKING_READY} title="Ask Cloudy to make something">
          Like “generate a calm forest wallpaper” or “draw me a set of pastel icons”.{!MAKING_READY && " This opens when the AI server is switched on."}
        </Step>
      </ol>
    </div>
  );
}

/** The buttons under a reply: the page that does what was asked, or the way to premium. */
export function ReplyActions({ go, premium, onPremium }: { go?: string; premium?: boolean; onPremium: () => void }) {
  const page = go ? byId(go) : undefined, on = useStanding() === "premium";
  if (!page && !premium) return null;
  const pill = "inline-flex items-center gap-1.5 rounded-full border border-control px-2.5 py-1 text-[12px] text-ink-2 hover:text-ink";
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {page && <Link to={`/${page.id}`} className={pill}>Open {page.name}</Link>}
      {premium && <button onClick={onPremium} className={pill}><PremiumCloud className="size-4" /> {on ? "Cloudy Premium" : "Switch to Cloudy Premium"}</button>}
    </span>
  );
}
