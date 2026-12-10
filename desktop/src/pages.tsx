import { type ComponentType, type ReactNode } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { MonitorUp } from "lucide-react";
import { byId, forOs, REACH, reachHint, type Module } from "./modules";
import { useOs } from "./computer";
import { isTauri } from "@tauri-apps/api/core";

/** What is kept and how it reaches Windows. One sentence, the same on every page that says it (View full size points at it). */
export const APPLY_LATER = "Your theme is saved on this computer. Apply to my PC puts its wallpaper, light or dark and accent on Windows, and View full size shows it at the size of this window.";
export const APPLY_LATER_MAC = "Your theme is saved on this computer. Apply to my Mac gives you its wallpaper and says where to set light or dark and the accent, and View full size shows it at the size of this window.";

/** A page's title. stand-in: the same look while the page itself loads, kept from screen readers because it isn't the page yet. */
export function Header({ m, children, standIn }: { m: Module; children?: ReactNode; standIn?: boolean }) {
  const Title = standIn ? "p" : "h1", os = useOs();
  return (
    <header aria-hidden={standIn || undefined} className="px-8 pb-6 pt-9 [&>p]:mt-1 [&>p]:min-h-[2lh] [&>p]:max-w-[64ch] [&>p]:text-[15px] [&>p]:leading-[1.5] [&>p]:text-ink-2">
      <div className="flex items-start justify-between gap-3">
        <Title tabIndex={standIn ? undefined : -1} className="font-display text-[34px] font-bold leading-[1.1] tracking-[-0.025em] focus:outline-none">{forOs(m, os).name}</Title>
        <PreviewChip standIn={standIn} />
      </div>
      {children}
    </header>
  );
}

/** The same corner of every page header: the way to Apply, named for the computer picked. The sentence lives here once. */
function PreviewChip({ standIn }: { standIn?: boolean }) {
  const mac = useOs() === "mac" && !isTauri(), here = useLocation().pathname === "/apply"; // the app runs on Windows
  const why = <p id="apply-why" className="sr-only">{mac ? APPLY_LATER_MAC : APPLY_LATER}</p>;
  if (here) return why;
  const look = "btn btn-primary btn-sm mt-1 shrink-0", label = <><MonitorUp size={14} aria-hidden /> {mac ? "Apply to my Mac" : "Apply to my PC"}</>;
  if (standIn) return <span className={look}>{label}</span>;
  return <><Link to="/apply" className={look}>{label}</Link>{why}</>;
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
