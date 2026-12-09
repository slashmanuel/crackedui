import { useState } from "react";
import { Coffee, Leaf, Minimize2, Moon, Sun, Zap, type LucideIcon } from "lucide-react";
import { useDraft } from "./theme-state";
import { applyMood, MOODS, type MoodId } from "./moods";
import { nameChange } from "./change-words";

/*
 * Moods: one press nudges the whole theme toward how it should feel.
 * The change note names it ("Made it calmer") and its Undo, or Ctrl+Z, brings the theme back in one step.
 * A press that can't change anything (the limit, or Less busy already on) says so here instead of doing nothing silently.
 */
const ICON: Record<MoodId, LucideIcon> = { calmer: Leaf, cosier: Coffee, bolder: Zap, darker: Moon, lighter: Sun, quieter: Minimize2 };
export const MOOD_HINT = "One press nudges the whole theme. Press again to go further, up to a limit.";
const atLimit = (id: MoodId, name: string) => (id === "quieter" ? "Less busy is already on." : `${name} is as far as it goes for this theme.`);

export function MoodButtons({ labelledBy, describedBy }: { labelledBy: string; describedBy?: string }) {
  const edit = useDraft((s) => s.edit), draft = useDraft((s) => s.draft);
  // the message belongs to the theme it was said about: any change (an undo, another page) clears it
  const [said, setSaid] = useState<{ text: string; n: number; on: unknown }>({ text: "", n: 0, on: null });
  const press = (id: MoodId, name: string, did: string) => {
    let changed = false;
    edit((d) => { const before = structuredClone(d); applyMood(d, id); changed = JSON.stringify(d) !== JSON.stringify(before); if (changed) nameChange(before, d, did); });
    setSaid((s) => ({ text: changed ? "" : atLimit(id, name), n: s.n + 1, on: useDraft.getState().draft }));
  };
  return (
    <>
      <div role="group" aria-labelledby={labelledBy} aria-describedby={describedBy} className="flex flex-wrap gap-2">
        {MOODS.map(({ id, name, did }) => {
          const Icon = ICON[id];
          return (
            <button key={id} type="button" data-mood={id} className="btn btn-secondary btn-sm" onClick={() => press(id, name, did)}>
              <Icon size={14} aria-hidden /> {name}
            </button>
          );
        })}
      </div>
      {/* keyed, so pressing the same limit twice is read out twice */}
      <p role="status" data-mood-status className="mt-2 min-h-[18px] text-[12px] text-ink-3"><span key={said.n}>{said.on === draft ? said.text : ""}</span></p>
    </>
  );
}
