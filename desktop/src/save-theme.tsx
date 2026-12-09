import { useEffect, useRef, useState, type FormEvent } from "react";
import { Save } from "lucide-react";
import { create } from "zustand";
import { templateById, useDraft } from "./theme-state";
import { useLibrary } from "./library";
import { byKeyboard, canAnimate, reduced } from "./motion";

// its own file so Quick edit and Studio can save without loading the Themes page
/** The draft's link to the library: is it saved, and is it saved as it is now? */
export function useSavedState() {
  const { draft, baseId } = useDraft();
  const item = useLibrary((l) => l.items.find((s) => s.id === draft.metadata.id));
  return { draft, baseId, item, clean: !!item && JSON.stringify(item.theme) === JSON.stringify(draft) };
}

/** A new theme on its way into the library: the sidebar's count grows when the picture lands, not before. */
export const useFlight = create<{ hold: number }>(() => ({ hold: 0 }));

const design = (t: { metadata: unknown }) => JSON.stringify({ ...t, metadata: null }); // everything but the name and version

/** Saving shows where it went: a picture of the preview flies into Themes in the sidebar (520 ms), then the count there grows. */
function flyToThemes(done: () => void) {
  const fig = document.querySelector<HTMLElement>('main figure[aria-label^="Preview of"]'), to = document.querySelector<HTMLElement>('aside a[href$="/themes"]');
  const from = fig?.getBoundingClientRect(), at = to?.getBoundingClientRect();
  if (!fig || !from?.width || !at?.width || reduced() || byKeyboard() || !canAnimate(document.body)) return done();
  const shot = document.createElement("div");
  shot.setAttribute("aria-hidden", "true");
  Object.assign(shot.style, { position: "fixed", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, background: fig.style.background,
    borderRadius: "10px", zIndex: "50", pointerEvents: "none", transformOrigin: "0 0", boxShadow: "0 12px 32px rgb(0 0 0 / .35)" });
  document.body.append(shot);
  const k = 28 / from.width;
  shot.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${at.right - 36 - from.left}px, ${at.top + at.height / 2 - (from.height * k) / 2 - from.top}px) scale(${k})`, opacity: 0.6 }],
    { duration: 520, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }).onfinish = () => {
    shot.remove();
    done();
  };
}

/** Save the theme you're working on. Not in the library yet: ask for a name first. */
export function SaveTheme({ onSaid, primary }: { onSaid: (text: string) => void; primary?: boolean }) {
  const { draft, baseId, item, clean } = useSavedState();
  const save = useLibrary((l) => l.save);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(""), [flying, setFlying] = useState(false);
  const field = useRef<HTMLInputElement>(null), button = useRef<HTMLButtonElement>(null), wasNaming = useRef(false);
  useEffect(() => { if (naming) field.current?.select(); else if (wasNaming.current) button.current?.focus(); wasNaming.current = naming; }, [naming]);
  const done = (r: ReturnType<typeof save>) => {
    onSaid(r.say);
    if (!r.ok) return;
    // the draft takes the saved theme's id, name and version, so it now counts as that theme; this is not an undo step
    const saved = useLibrary.getState().items.find((s) => s.id === r.id)!.theme;
    useDraft.setState({ draft: saved });
    setNaming(false);
    if (r.say !== "Already saved.") { // Save waits until the picture lands
      setFlying(true);
      if (!item) useFlight.setState({ hold: 1 });
      flyToThemes(() => { useFlight.setState({ hold: 0 }); setFlying(false); });
    }
  };
  // the same design saved under another name is already there: say where, instead of a second copy
  const twin = () => useLibrary.getState().items.find((s) => s.id !== draft.metadata.id && design(s.theme) === design(draft));
  const start = () => {
    if (flying) return;
    const same = twin();
    if (same) return onSaid(`Already in your library as ${same.theme.metadata.name}.`);
    if (item) done(save(draft, baseId)); else { setName(`My ${templateById(baseId).metadata.name}`.slice(0, 40)); setNaming(true); }
  };
  if (naming) return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); done(save(draft, baseId, name)); }} className="flex flex-wrap items-center gap-2">
      <input ref={field} aria-label="Name for this theme" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setNaming(false); } }}
        className="h-8 w-48 min-w-0 max-w-full rounded-md border border-control bg-bg px-2 text-[13px] text-ink outline-none focus:border-accent" />
      <button className="btn btn-primary">Save</button>
      <button type="button" onClick={() => setNaming(false)} className="btn btn-ghost">Cancel</button>
    </form>
  );
  return (
    <button ref={button} onClick={start}
      aria-disabled={clean || flying} title={clean ? "No changes since the last save" : undefined}
      className={`btn ${primary ? "btn-primary" : "btn-secondary"} aria-disabled:cursor-default aria-disabled:text-ink-3 aria-disabled:opacity-100`}>
      <Save size={14} aria-hidden /> {clean ? "Saved" : item ? "Save" : "Save to library"}
    </button>
  );
}
