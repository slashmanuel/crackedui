import { Music2, Volume2, BatteryMedium } from "lucide-react";
import { useDraft } from "./theme-state";
import { Row, Switch } from "./preview";
import { ColourInput, Linkable, Num, type Edit } from "./studio";
import { PartPage } from "./parts";
import { partOf } from "./shell-draw";
import { checkTheme, ISLAND_SHOWS, resolve, settleVersion, type IslandComponent, type Theme } from "./schema/theme";
import { sync } from "./taskbar-edge";
import { announceVolume } from "./island-draw";
import { VOLUME_START } from "./desktop-play";

/*
 * The Island page: a small pill that grows for a moment when the volume or battery changes (theme format 6). Turning it on adds
 * it to the theme, which makes the file say schemaVersion 6; turning it off takes it out and the file falls back to the older format.
 */
const link = (t: Theme, name: string, own: string) => (name in t.designTokens.color ? `{color.${name}}` : own);
const SHOWS: Record<IslandComponent["props"]["shows"][number], { label: string; hint: string; icon: typeof Music2 }> = {
  media: { label: "Music", hint: "on your PC: shows the song for a moment when it changes, and a click plays or pauses", icon: Music2 },
  volume: { label: "Volume", hint: "grows when the volume changes", icon: Volume2 },
  battery: { label: "Battery", hint: "grows when charging starts or stops, or the level gets low", icon: BatteryMedium },
};

/** A new island, linked to the same shared colours as the dock. It sits just below a top taskbar, so it never covers the bar's buttons. */
export function freshIsland(t: Theme): IslandComponent {
  const dock = partOf(t, "dock")!, bar = partOf(t, "taskbar"), used = new Set(t.components.map((c) => c.id));
  const below = bar && bar.props.position === "top" && !bar.props.autoHide ? bar.props.height + 16 : 12; // the same clearance as a top clock
  return {
    id: used.has("island") ? "island-2" : "island", type: "island", display: t.displays[0].id, layer: "above-windows",
    frame: { anchor: "top-center", x: 0, y: below, width: "auto", height: "auto" },
    style: { background: dock.style.background, accent: dock.style.accent, text: link(t, "text", "#ffffff") },
    props: { shows: [...ISLAND_SHOWS], expandOnHover: true },
  };
}

// shortcut: a switched-off island is kept for this session only, outside undo history, as Quick settings is; move it into the store if it must survive a reload
const parked = new Map<string, IslandComponent>();
const slot = () => `${useDraft.getState().baseId}/island`;

function show(edit: Edit, on: boolean) {
  edit((d) => {
    const cur = partOf(d, "island");
    if (!on && cur) { parked.set(slot(), structuredClone(cur)); d.components = d.components.filter((c) => c !== cur); }
    if (on && !cur) {
      const back = parked.get(slot());
      d.components.push(back ? { ...structuredClone(back), display: d.displays[0].id } : freshIsland(d));
      // settings parked from another theme can link to colours this one doesn't have: start fresh instead
      if (back && !checkTheme(settleVersion(d)).ok) d.components[d.components.length - 1] = freshIsland({ ...d, components: d.components.slice(0, -1) });
      sync(d); // a top taskbar pushes it down in the file itself, as it does a top clock
    }
  });
}

export function IslandInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const i = partOf(t, "island");
  const set = (fn: (x: IslandComponent) => void, merge?: string) => edit((d) => fn(partOf(d, "island")!), merge);
  const colour = (k: "background" | "accent" | "text", label: string) => {
    const v = i!.style[k];
    return (
      <Linkable of="Island" label={label} group="color" t={t} value={v} own={resolve(t, v)} onChange={(x) => set((p) => { p.style[k] = String(x); }, `island-${k}`)}>
        <ColourInput label={`Island ${label.toLowerCase()} colour`} value={resolve(t, v)} onChange={(x) => set((p) => { p.style[k] = x; }, `island-${k}`)} />
      </Linkable>
    );
  };
  const Shown = (
    <>
      <Row label="Show the island"><Switch label="Show the island" checked={!!i} onChange={(v) => show(edit, v)} /></Row>
      {!i && <p className="pt-3 text-[12px] text-ink-3">{parked.has(slot()) ? "It comes back with the settings it had." : "It starts in this theme's colours. Older versions of CrackedUI can't open a theme that uses it."}</p>}
    </>
  );
  if (!i) return Shown;
  const only = i.props.shows.length === 1;
  return (
    <>
      {Shown}
      <fieldset data-row="Reacts to" className="border-t border-line py-3">
        <legend className="float-left mb-2 w-full text-[13px] text-ink">Reacts to</legend>
        <p className="clear-both mb-2 text-[12px] text-ink-3">If two things change at once, music comes first, then volume, then battery. At least one stays on.</p>
        <ul className="space-y-1.5">
          {ISLAND_SHOWS.map((k) => {
            const on = i.props.shows.includes(k), S = SHOWS[k];
            return (
              <li key={k}>
                <label className="flex items-start gap-2.5 text-[13px] text-ink">
                  <input type="checkbox" checked={on} disabled={on && only} aria-label={S.label} onChange={(e) => set((p) => { const next = ISLAND_SHOWS.filter((x) => (x === k ? e.target.checked : p.props.shows.includes(x))); if (next.length) p.props.shows = next; })} className="mt-0.5 size-4 accent-accent" />
                  <S.icon size={15} aria-hidden className="mt-0.5 text-ink-3" />
                  <span>{S.label}<span className="block text-[12px] text-ink-3">{S.hint}</span></span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <Row label="Grow when pointed at"><Switch label="Grow when pointed at" checked={i.props.expandOnHover} onChange={(v) => set((p) => { p.props.expandOnHover = v; })} /></Row>
      <Row label="Distance from the top" hint="In pixels"><Num label="Island distance from the top in px" value={i.frame.y} min={0} max={400} onChange={(v) => set((p) => { p.frame.y = v; }, "island-y")} /></Row>
      {i.props.shows.includes("volume") && (
        <Row label="Try it" hint="Shows the pill growing, as when the volume changes">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => announceVolume(VOLUME_START, false)}>Show volume</button>
        </Row>
      )}
      {colour("background", "Background")}
      {colour("accent", "Accent")}
      {colour("text", "Text")}
    </>
  );
}

export const IslandPage = () => (
  <PartPage id="island" title="Island" Inspector={IslandInspector} about="A small pill at the top of the screen that grows for a moment when the volume or battery changes."
    notes={["Point at the pill in the preview to see it grow. Scroll the volume icon in View full size to see it show the level.", "After you apply the theme, the pill shows what Windows says is playing and the speakers' volume. In the preview it only pretends."]} />
);
