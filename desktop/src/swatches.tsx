import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Switch, wallOf } from "./preview";
import { BUILT_IN, useWallUrl } from "./pictures";
import { TEMPLATES } from "./schema/theme";
import { colourName, wallColours } from "./wall-colours";
import { matchNow, useMatchWall } from "./match-wall";
import { useDraft } from "./theme-state";
import { ratio } from "./dock-fit";

/*
 * Five accents that sit well on each template's picture, under the accent picker, so a good match is one click away.
 * Picked by eye from each wallpaper (none of them are part of the theme format), and each reaches 3:1 against its template's dock
 * as the dock check measures it. Each has a plain colour name for screen readers.
 */
export const SUITS: Record<string, [hex: string, name: string][]> = {
  "midnight-city": [["#5cd2ff", "Cyan"], ["#e05cff", "Neon violet"], ["#7aa7d6", "Steel blue"], ["#9fd8ff", "Ice blue"], ["#ffd36e", "Amber"]],
  "cloud-nine": [["#b5487a", "Deep rose"], ["#7d5fae", "Lavender"], ["#bf5a48", "Coral"], ["#3f74b0", "Sky blue"], ["#9455a8", "Lilac"]], // deeper than the sky, so they reach 3:1 on the light dock
  "ink-paper": [["#c8402f", "Seal red"], ["#2b2b2b", "Ink black"], ["#6b7f73", "Sage"], ["#8a6d3b", "Bronze"], ["#3f5a7a", "Indigo"]],
  "lofi-room": [["#e7a779", "Peach"], ["#c76b3c", "Rust"], ["#8a9a6a", "Olive"], ["#d9b26b", "Honey"], ["#b5655a", "Brick"]],
  arena: [["#9cff2e", "Acid green"], ["#2effc4", "Aqua"], ["#ffe14a", "Yellow"], ["#ff5c5c", "Red"], ["#e8ffd0", "Pale green"]],
  "study-os": [["#3ee0b0", "Aurora green"], ["#7a6cff", "Iris"], ["#5cc8ff", "Sky"], ["#b48cff", "Soft purple"], ["#d8fff2", "Mint white"]],
  "catppuccin-mocha": [["#cba6f7", "Mauve"], ["#f5c2e7", "Pink"], ["#89b4fa", "Blue"], ["#fab387", "Peach"], ["#a6e3a1", "Green"]], // the palette's own accents
};

// the check mark on the chosen swatch is black or white, whichever stands out more from that colour
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const markOn = (hex: string) => (ratio(rgb(hex), [0, 0, 0]) >= ratio(rgb(hex), [255, 255, 255]) ? "#000000" : "#ffffff");

/** The swatches for the wallpaper on screen: a template's own picture has five picked by eye, your own pictures get five worked out from
 *  their pixels. Matched by picture, not by template, so a template with your photo on it doesn't offer colours for its old one. */
function useWallSwatches(): [hex: string, name: string][] {
  const t = useDraft((s) => s.draft), url = useWallUrl(t, true), w = wallOf(t), fit = t.displays[0].wallpaper.fit;
  const i = BUILT_IN.findIndex((b) => b.asset.sha256 === w?.sha256), known = i < 0 ? undefined : SUITS[TEMPLATES[i].metadata.id];
  const [found, setFound] = useState<{ key: string; list: [string, string][] } | null>(null), key = `${url} ${fit}`;
  useEffect(() => {
    if (known) return;
    let live = true;
    wallColours(useDraft.getState().draft, url).then((g) => { if (live) setFound({ key, list: (g?.colours ?? []).map((c) => [c, colourName(c)]) }); }, () => {});
    return () => { live = false; };
  }, [key, !!known]); // eslint-disable-line react-hooks/exhaustive-deps -- key holds what the colours depend on
  return known ?? (found?.key === key ? found.list : []);
}

export function Swatches({ id = "swatches" }: { id?: string }) {
  const accent = useDraft((s) => s.draft.designTokens.color.accent), edit = useDraft((s) => s.edit);
  const suits = useWallSwatches(), match = useMatchWall();
  return (
    <div className="border-t border-line py-3">{/* the same rule and rhythm as the rows around it */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div id={id} className="text-[13px] text-ink">Colours from this wallpaper</div>
        <label className="flex items-center gap-2 text-[12px] text-ink-2">
          Match the wallpaper
          <Switch label="Match the wallpaper" describedBy={match.on ? `${id}-match` : undefined} checked={match.on} onChange={(on) => { match.set(on); if (on) void matchNow(false); }} />
        </label>
      </div>
      {match.on && <p id={`${id}-match`} className="mb-2 text-[12px] text-ink-3">The accent changes with the wallpaper. Picking a colour yourself turns this off.</p>}
      {suits.length > 0 && <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {suits.map(([hex, name]) => ( // keyed by colour, so a focused swatch keeps focus when you pick it
          // the edge is the control colour (3:1 or more on the panel in both modes); the chosen one also shows a check, not only a ring
          <button key={hex} type="button" data-swatch aria-label={name} title={name} aria-pressed={accent === hex}
            onClick={() => edit((d) => { d.designTokens.color.accent = hex; })}
            className="grid size-7 place-items-center rounded-full border border-control outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-accent" style={{ background: hex, color: markOn(hex) }}>
            {accent === hex && <Check size={14} strokeWidth={3} aria-hidden />}
          </button>
        ))}
      </div>}
    </div>
  );
}
