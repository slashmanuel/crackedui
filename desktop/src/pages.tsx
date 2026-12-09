import { type ComponentType, type ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import { Eye, Maximize2 } from "lucide-react";
import { byId, forOs, REACH, reachHint, type Module } from "./modules";
import { useOs } from "./computer";
import { useTrial } from "./trial-state";

/** Where the goal ends today: what is kept, and that Windows itself waits for the desktop app. One sentence, the same on every page that says it. */
export const APPLY_LATER = "Your theme is saved on this computer. Apply to Windows comes with the desktop app. Until then, View full size shows it at the size of this window.";
const APPLY_LATER_MAC = "Your theme is saved on this computer. Applying it to your Mac comes later. Until then, View full size shows it at the size of this window.";

/** A page's title. stand-in: the same look while the page itself loads, kept from screen readers because it isn't the page yet. */
export function Header({ m, children, standIn }: { m: Module; children?: ReactNode; standIn?: boolean }) {
  const Title = standIn ? "p" : "h1";
  return (
    <header aria-hidden={standIn || undefined} className="px-8 pb-6 pt-9 [&>p]:mt-1 [&>p]:min-h-[2lh] [&>p]:max-w-[64ch] [&>p]:text-[15px] [&>p]:leading-[1.5] [&>p]:text-ink-2">
      <div className="flex items-start justify-between gap-3">
        <Title tabIndex={standIn ? undefined : -1} className="font-display text-[34px] font-bold leading-[1.1] tracking-[-0.025em] focus:outline-none">{m.name}</Title>
        <PreviewChip standIn={standIn} />
      </div>
      {children}
    </header>
  );
}

/** The one place that says where things stand: nothing here reaches Windows yet. Every page header has it, at the same spot,
 *  so pages don't each repeat the sentence. A native popover: Escape and a click outside close it. */
function PreviewChip({ standIn }: { standIn?: boolean }) {
  const later = useOs() === "mac" ? APPLY_LATER_MAC : APPLY_LATER;
  const chip = "apply-chip mt-1.5 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-2";
  if (standIn) return <span className={chip}><Eye size={13} aria-hidden /> Preview only</span>; // same size while the page loads, nothing to press yet
  return (
    <>
      <button type="button" popoverTarget="apply-pop" className={`${chip} hover:border-control hover:text-ink`}><Eye size={13} aria-hidden /> Preview only</button>
      <div id="apply-pop" popover="auto" role="dialog" aria-label="Preview only" className="apply-pop w-[min(320px,calc(100vw-32px))] rounded-xl border border-line p-4 text-left text-ink shadow-[var(--edge),0_24px_60px_-20px_rgba(0,0,0,.45)]">
        <p id="apply-why" className="text-[13px] leading-relaxed text-ink-2">{later}</p>
        <button type="button" onClick={() => { document.getElementById("apply-pop")?.hidePopover?.(); useTrial.getState().view(); }} className="btn btn-secondary btn-sm mt-3"><Maximize2 size={13} aria-hidden /> View full size</button>
      </div>
    </>
  );
}

function ReachBadge({ m }: { m: Module }) {
  const os = useOs(), reach = forOs(m, os).reach, r = REACH[reach];
  return (
    <span title={reachHint(reach, os)} className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[12px] font-medium text-ink-2">
      {r.label}
    </span>
  );
}

export const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
    <h2 className="mb-3 text-[13px] font-semibold text-ink-2">{title}</h2>
    {children}
  </section>
);

/** An empty list: what goes here, how to add the first one, and the one button that does it. */
export function Empty({ icon: Icon, title, children, action }: { icon: ComponentType<{ size?: number; "aria-hidden"?: boolean; className?: string }>; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface px-6 py-8 text-center shadow-[var(--edge)]">
      <span className="mb-1 grid size-14 place-items-center rounded-full bg-surface-2 text-ink-2"><Icon size={26} aria-hidden /></span>
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      <p className="max-w-[44ch] text-[13px] text-ink-2">{children}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/* ---------- a module that is not built yet: say what it will do, show no fake controls ---------- */
export function ModulePage() {
  const m = byId(useParams().id), os = useOs();
  if (!m) return <Navigate to="/dashboard" replace />;
  return (
    <>
      <Header m={m}>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <ReachBadge m={m} />
        </div>
      </Header>
      <div className="max-w-2xl space-y-4 px-8 py-6">
        <p className="text-[15px] leading-relaxed text-ink">{forOs(m, os).about}</p>
        <p className="text-[13px] text-ink-3">{reachHint(forOs(m, os).reach, os)}</p>
        <p className="rounded-md border border-line bg-surface-2 px-4 py-3 text-[13px] text-ink-2">
          Coming soon. This page only describes the feature, so nothing here changes your theme.
        </p>
      </div>
    </>
  );
}
