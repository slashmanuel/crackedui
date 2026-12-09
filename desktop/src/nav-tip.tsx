import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { byId, forOs, REACH, reachHint } from "./modules";
import { useOs } from "./computer";
import { reduced } from "./motion";

/*
 * A tooltip beside each sidebar link: what the page is for, and for the pages still to come, that they aren't built yet
 * and what they will do. It opens after a short pause on hover (at once when moving between links, or from the keyboard),
 * stays while the pointer is on it, and Escape closes it. Screen readers get the same words from aria-describedby on the
 * link (see tipId), so the drawn tooltip is hidden from them.
 */
export const tipId = (id: string) => `tip-${id}`;
const WAIT = 450, WARM = 400; // ms before the first tooltip, and how long a closed one keeps the next one instant

export function NavTip({ nav, built }: { nav: RefObject<HTMLElement | null>; built: Set<string> }) {
  const [at, setAt] = useState<{ id: string; a: HTMLElement } | null>(null);
  const box = useRef<HTMLDivElement>(null), { pathname } = useLocation(), os = useOs();
  const closeRef = useRef(() => {});
  useEffect(() => closeRef.current(), [pathname]); // a new page: whatever was pointed at has moved
  useEffect(() => {
    const n = nav.current, b = box.current;
    if (!n || !b) return;
    let wait = 0, leave = 0, closedAt = 0, pending: HTMLElement | null = null;
    let shown: { a: HTMLElement; by: "hover" | "focus" } | null = null, dismissed: HTMLElement | null = null;
    const linkOf = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.<HTMLElement>("a[data-module]") ?? null;
    const show = (a: HTMLElement, by: "hover" | "focus") => { clearTimeout(wait); clearTimeout(leave); pending = null; shown = { a, by }; setAt({ id: a.dataset.module!, a }); };
    const close = () => { clearTimeout(wait); clearTimeout(leave); pending = null; if (shown) closedAt = Date.now(); shown = null; setAt(null); };
    closeRef.current = close;
    const over = (e: PointerEvent) => {
      const a = linkOf(e.target);
      if (!a || e.pointerType === "touch") return;
      if (shown?.a === a) { clearTimeout(leave); return; } // back on its own link, or moving inside it
      if (a === dismissed || a === pending) return; // closed with Escape, or already on its way
      clearTimeout(wait);
      if (shown || Date.now() - closedAt < WARM) return show(a, "hover");
      pending = a;
      wait = window.setTimeout(() => show(a, "hover"), WAIT);
    };
    const out = (e: PointerEvent) => {
      const from = linkOf(e.target), to = e.relatedTarget as Node | null;
      if (from && from.contains(to)) return; // still inside the same link
      if (from === dismissed) dismissed = null;
      if (from === pending) { clearTimeout(wait); pending = null; }
      if (linkOf(to) && n.contains(to)) return; // straight onto the next link: its pointerover takes over
      if (shown?.by === "hover") leave = window.setTimeout(close, 120); // time to move onto the tooltip
    };
    const focus = (e: FocusEvent) => { const a = linkOf(e.target); dismissed = null; if (a?.matches(":focus-visible")) show(a, "focus"); };
    const blur = () => { if (shown?.by === "focus") close(); };
    const key = (e: KeyboardEvent) => {
      if (!shown) return;
      if (e.key === "Escape") { dismissed = shown.a; close(); return; } // not stopped: an open dialog closes on the same press
      if (shown.by === "hover") close(); // typing, or a shortcut that opens something, puts the tooltip away
    };
    const tipLeave = (e: PointerEvent) => {
      if (shown && (shown.a.contains(e.relatedTarget as Node) || (shown.by === "focus" && document.activeElement === shown.a))) return;
      leave = window.setTimeout(close, 120);
    };
    const tipEnter = () => clearTimeout(leave);
    // the links change under it when the list is searched, and move when the sidebar opens or closes
    const gone = new MutationObserver(() => { if (shown && !shown.a.isConnected) close(); });
    gone.observe(n, { childList: true, subtree: true });
    const moved = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (shown) close(); }) : null;
    moved?.observe(n);
    const on: [EventTarget, string, EventListener, boolean?][] = [
      [n, "pointerover", over as EventListener], [n, "pointerout", out as EventListener], [n, "focusin", focus as EventListener], [n, "focusout", blur],
      [n, "click", close], [n, "scroll", close], [window, "keydown", key as EventListener, true], [window, "resize", close], [window, "blur", close],
      [b, "pointerleave", tipLeave as EventListener], [b, "pointerenter", tipEnter],
    ];
    on.forEach(([t, k, f, c]) => t.addEventListener(k, f, c));
    return () => { close(); gone.disconnect(); moved?.disconnect(); on.forEach(([t, k, f, c]) => t.removeEventListener(k, f, c)); };
  }, [nav]);

  // beside the link, centred on it, kept inside the window
  useLayoutEffect(() => {
    const b = box.current;
    if (!b || !at) return;
    const r = at.a.getBoundingClientRect(), h = b.offsetHeight, w = b.offsetWidth;
    b.style.left = `${Math.round(Math.max(8, Math.min(r.right + 10, innerWidth - w - 8)))}px`; // a narrow window pulls it back in
    b.style.top = `${Math.round(Math.max(8, Math.min(r.top + r.height / 2 - h / 2, innerHeight - h - 8)))}px`;
  }, [at]);

  const m = at ? byId(at.id) : undefined, soon = !!m && !built.has(m.id);
  return createPortal(
    <div ref={box} aria-hidden data-tip-box data-nav-tip={m?.id} role="presentation"
      className={`fixed z-50 max-h-[calc(100vh-16px)] w-[min(272px,calc(100vw-16px))] overflow-auto rounded-lg border border-line bg-bg p-3 text-left shadow-[0_12px_32px_-8px_rgba(0,0,0,.45)] ${m ? "" : "pointer-events-none invisible"}`}
      style={{ left: -9999, top: 0, opacity: m ? 1 : 0, transform: m || reduced() ? "none" : "translateX(-4px)", transition: reduced() ? "none" : "opacity 120ms ease-out, transform 120ms ease-out" }}>
      {m && (
        <>
          <div className="flex items-center gap-2">
            <m.icon size={15} aria-hidden className="shrink-0 text-ink-2" />
            <span className="text-[13px] font-semibold text-ink">{m.name}</span>
            {soon && <span className="ml-auto rounded-full border border-control px-1.5 text-[12px] text-ink-2">Coming soon</span>}
          </div>
          {soon && <p className="mt-1.5 text-[12px] text-ink-2">It will:</p>}
          <p className="mt-1 text-[13px] leading-snug text-ink-2">{forOs(m, os).about}</p>
          {m.section === "Parts" && !forOs(m, os).windowsOnly && <p className="mt-2 border-t border-line pt-2 text-[12px] text-ink-3">{REACH[forOs(m, os).reach].label}: {reachHint(forOs(m, os).reach, os)}</p>}
        </>
      )}
    </div>,
    document.body,
  );
}

/** The words of the tooltip for screen readers, kept hidden on screen; the link points at them with aria-describedby. */
export function TipText({ id, soon }: { id: string; soon: boolean }) {
  const { about } = forOs(byId(id)!, useOs());
  return <span id={tipId(id)} hidden>{soon ? `Coming soon. It will: ${about}` : about}</span>;
}
