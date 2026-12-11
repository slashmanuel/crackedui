import { useDraft } from "./theme-state";
import { Row, Segmented, Switch } from "./preview";
import { ColourInput, FontSelect, Linkable, Num, type Edit } from "./studio";
import { PartPage } from "./parts";
import { columns, CORNER, HOTKEY, partOf, TASKBAR_ITEM, taskbarItems, TOGGLE, trayIconsOf } from "./shell-draw";
import { PickList } from "./pick-list";
import { Anchor, checkTheme, LauncherHotkey, resolve, settleVersion, TaskbarItem, TrayToggle, WindowCorners, type Component, type TaskbarComponent, type Theme, type UiFont } from "./schema/theme";
import { Slider } from "./scrub";
import { edge, moveTaskbar, onEdge, SIDE_X, sync } from "./taskbar-edge";
import { useOs } from "./computer";
import { PLACES, TRAY_APPS, useTrayApps, type Place } from "./tray-apps";

/*
 * Pages for the theme format 2 parts the app draws itself (Taskbar, Launcher, Start, Tray) and the frame of its own windows.
 * Turning one on adds it to the theme, which makes the file say schemaVersion 2; turning it off takes it out again.
 */
export type Shell = "taskbar" | "launcher" | "start" | "tray" | "notifications";
type Of<T extends Shell> = Extract<Component, { type: T }>;

const link = (t: Theme, group: "color" | "typography", name: string, own: string) => (name in t.designTokens[group] ? `{${group}.${name}}` : own);

/** A new part, linked to the same shared styles as the dock, so it matches the theme from the start. */
function fresh(t: Theme, type: Shell): Component {
  const dock = partOf(t, "dock")!, used = new Set(t.components.map((c) => c.id));
  const id = used.has(type) ? `${type}-2` : type;
  const base = { id, display: t.displays[0].id, layer: "above-windows" as const };
  if (type === "taskbar") return {
    ...base, type, frame: { anchor: "bottom-center", x: 0, y: 0, width: "auto", height: 48 },
    style: { background: dock.style.background, accent: dock.style.accent, text: link(t, "color", "text", "#ffffff"), radius: 0 },
    props: { position: "bottom", height: 48, labels: false, centered: true, autoHide: false },
  };
  const { v, y } = edge(t), panel = { background: dock.style.background, accent: dock.style.accent, radius: dock.style.radius };
  if (type === "start") return { ...base, type, frame: { anchor: `${v}-center`, x: 0, y, width: 620, height: 540 }, style: panel, props: { columns: 6, showRecent: true, pinned: [] } };
  if (type === "notifications") return { ...base, type, frame: { anchor: `${v}-right`, x: -12, y, width: 380, height: "auto" }, style: { ...panel, text: link(t, "color", "text", "#ffffff") }, props: { showCalendar: true } };
  if (type === "tray") return { ...base, type, frame: { anchor: `${v}-right`, x: -12, y, width: 360, height: "auto" }, style: panel, props: { toggles: ["wifi", "volume", "night-light", "focus"], showMedia: true } };
  return {
    ...base, type, frame: { anchor: "top-center", x: 0, y: 160, width: 640, height: "auto" },
    style: { background: dock.style.background, accent: dock.style.accent, radius: dock.style.radius, font: link(t, "typography", "ui", "system") },
    props: { hotkey: "alt+space", width: 640, results: 8, webSearch: false },
  };
}

// shortcut: a switched-off part is kept for this session only, outside undo history; fine for off-and-on-again, move it into the store if it needs to survive a reload
const parked = new Map<string, { part: Component; onEdge: boolean }>();
/** Parked settings belong to the theme they were switched off in: another theme starts fresh. */
const slot = (type: string) => `${useDraft.getState().baseId}/${type}`;

function show(edit: Edit, type: Shell, on: boolean) {
  edit((d) => {
    const cur = partOf(d, type), key = slot(type);
    let follows = onEdge(d);
    if (!on && cur) { parked.set(key, { part: structuredClone(cur), onEdge: follows }); d.components = d.components.filter((c) => c !== cur); }
    if (on && !cur) {
      const back = parked.get(key)?.part;
      d.components.push(back ? { ...structuredClone(back), display: d.displays[0].id } : fresh(d, type));
      // settings parked from another theme can link to styles this one doesn't have: start fresh instead
      if (back && !checkTheme(settleVersion(d)).ok) d.components[d.components.length - 1] = fresh({ ...d, components: d.components.slice(0, -1) }, type);
    }
    if (on && !cur && type === "tray") follows = parked.get(key)?.onEdge ?? true; // one you placed comes back where you put it
    sync(d, follows); // Start, and Quick settings while it sits on the taskbar's edge, follow the taskbar coming or going
  });
}

/** The on/off switch, always the first row, so it keeps focus when the rest of the inspector appears or goes. */
export function Shown({ type, name, on, edit }: { type: Shell; name: string; on: boolean; edit: Edit }) {
  return (
    <>
      <Row label={name}><Switch label={name} checked={on} onChange={(v) => show(edit, type, v)} /></Row>
      {!on && <p className="pt-3 text-[12px] text-ink-3">{parked.has(slot(type)) ? "It comes back with the settings it had." : "It starts in this theme's colours. Older versions of CrackedUI can't open a theme that uses it."}</p>}
    </>
  );
}

export function useStyle<T extends Shell>(t: Theme, edit: Edit, type: T) {
  const set = (fn: (x: Of<T>) => void, merge?: string) => edit((d) => fn(partOf(d, type) as Of<T>), merge);
  const style = (k: string, v: string | number) => set((x) => { ((x as Of<Shell>).style as Record<string, string | number>)[k] = v; }, `${type}-${k}`);
  const colour = (k: string, label: string, of: string) => {
    const v = ((partOf(t, type) as Of<Shell>).style as Record<string, string>)[k];
    return (
      <Linkable of={of} label={label} group="color" t={t} value={v} own={resolve(t, v)} onChange={(x) => style(k, x)}>
        <ColourInput label={`${of} ${label.toLowerCase()} colour`} value={resolve(t, v)} onChange={(x) => style(k, x)} />
      </Linkable>
    );
  };
  const corners = (of: string, max: number) => {
    const v = (partOf(t, type) as Of<Shell>).style.radius;
    return (
      <Linkable of={of} label="Corners" group="radius" t={t} value={v} own={Number(resolve(t, v))} onChange={(x) => style("radius", x)}>
        <Num label={`${of} corner radius in px`} value={Number(resolve(t, v))} min={0} max={max} onChange={(x) => style("radius", x)} />
      </Linkable>
    );
  };
  return { set, style, colour, corners };
}

/** What the taskbar holds, left to right. The first change writes the list into the theme (format 4); until then it shows what its look always showed. */
function TaskbarItems({ b, edit }: { b: TaskbarComponent; edit: Edit }) {
  return (
    <PickList id="taskbar-items" title="What's on the taskbar" hint="Ticked items show from left to right, top of the list first. Drag a row by its handle, or use the arrows."
      all={TaskbarItem.options} names={TASKBAR_ITEM} on={taskbarItems(b)} set={(items) => edit((d) => { partOf(d, "taskbar")!.props.items = items; })}
      end="at the right-hand end" gone={(l) => `${l} taken off the taskbar.`} empty="Nothing is ticked, so the taskbar is an empty strip." />
  );
}

/**
 * Which quick settings icons sit on the taskbar, and in what order. Until the first pick they follow the Quick settings buttons;
 * "Match Quick settings" goes back to that, and takes the list out of the file again.
 */
function TaskbarIcons({ t, b, edit }: { t: Theme; b: TaskbarComponent; edit: Edit }) {
  const panel = !!partOf(t, "tray"), picked = !!b.props.trayIcons;
  return (
    <PickList id="taskbar-icons" title="Quick settings icons on the taskbar" all={TrayToggle.options} names={TOGGLE} on={trayIconsOf(t, b)}
      hint={picked ? "Ticked icons sit on the taskbar in this order." : panel ? "These follow the Quick settings buttons until you change them here." : "Ticked icons sit on the taskbar in this order."}
      set={(icons) => edit((d) => { partOf(d, "taskbar")!.props.trayIcons = icons; })}
      end="at the end" gone={(l) => `${l} taken off the taskbar.`} empty="No icons are ticked, so the taskbar shows just the Quick settings button.">
      {picked && panel && <button className="btn btn-ghost btn-sm mt-2" onClick={() => edit((d) => { delete partOf(d, "taskbar")!.props.trayIcons; })}>Match Quick settings</button>}
    </PickList>
  );
}

export function TaskbarInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const b = partOf(t, "taskbar");
  const { set, colour, corners } = useStyle(t, edit, "taskbar");
  if (!b) return <><Shown type="taskbar" name="Show the taskbar" on={false} edit={edit} /></>;
  return (
    <>
      <Shown type="taskbar" name="Show the taskbar" on edit={edit} />
      <Row label="Position">
        <Segmented name="Taskbar position" value={b.props.position} options={[{ v: "bottom", label: "Bottom" }, { v: "top", label: "Top" }]} onChange={(v) => edit((d) => moveTaskbar(d, v))} />
      </Row>
      <Row label="Look" hint={b.props.look === "pills" ? "Separate floating pills, with your apps in the middle" : "One bar along the edge"}>
        <Segmented name="Taskbar look" value={b.props.look ?? "bar"} options={[{ v: "bar", label: "Bar" }, { v: "pills", label: "Pills" }]} onChange={(v) => set((x) => { if (v === "pills") x.props.look = "pills"; else delete x.props.look; })} />
      </Row>
      <Row label="Height" hint={`${b.props.height} px`}>
        <Slider label="Taskbar height" min={32} max={64} step={4} value={b.props.height} onChange={(v, m) => edit((d) => { const keep = onEdge(d), x = partOf(d, "taskbar")!; x.props.height = x.frame.height = v; sync(d, keep); }, m)} />
      </Row>
      <TaskbarItems b={b} edit={edit} />
      {taskbarItems(b).includes("tray") && <TaskbarIcons t={t} b={b} edit={edit} />}
      {b.props.look !== "pills" && taskbarItems(b).includes("apps") && <Row label="Centre the icons"><Switch label="Centre the icons (taskbar)" checked={b.props.centered} onChange={(v) => set((x) => { x.props.centered = v; })} /></Row>} {/* pills always keep the apps in the middle */}
      {taskbarItems(b).includes("apps") && <Row label="Show app names"><Switch label="Show app names on the taskbar" checked={b.props.labels} onChange={(v) => set((x) => { x.props.labels = v; })} /></Row>}
      <Row label="Hide until pointed at"><Switch label="Hide until pointed at (taskbar)" checked={b.props.autoHide} onChange={(v) => set((x) => { x.props.autoHide = v; })} /></Row>
      {colour("background", "Background", "Taskbar")}
      {colour("accent", "Accent", "Taskbar")}
      {colour("text", "Text", "Taskbar")}
      {corners("Taskbar", 24)}
    </>
  );
}

function LauncherInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const l = partOf(t, "launcher");
  const { set, style, colour, corners } = useStyle(t, edit, "launcher");
  if (!l) return <><Shown type="launcher" name="Show the launcher" on={false} edit={edit} /></>;
  return (
    <>
      <Shown type="launcher" name="Show the launcher" on edit={edit} />
      <Row label="Opens with" hint={l.props.hotkey === "alt+space" ? "Windows also uses this for a window's own menu" : undefined}>
        <select aria-label="Launcher hotkey" value={l.props.hotkey} onChange={(e) => set((x) => { x.props.hotkey = e.target.value as typeof x.props.hotkey; })}
          className="rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink">
          {LauncherHotkey.options.map((k) => <option key={k} value={k}>{HOTKEY[k]}</option>)}
        </select>
      </Row>
      <Row label="Width" hint={`${l.props.width} px`}>
        <Slider label="Launcher width" min={480} max={900} step={20} value={l.props.width} onChange={(v, m) => set((x) => { x.props.width = x.frame.width = v; }, m)} />
      </Row>
      <Row label="Results shown" hint={`${l.props.results} at a time`}>
        <Slider label="Launcher results shown" min={4} max={12} step={1} value={l.props.results} onChange={(v, m) => set((x) => { x.props.results = v; }, m)} />
      </Row>
      <Row label="Distance from the top" hint="In pixels"><Num label="Launcher distance from the top" value={l.frame.y} min={0} max={400} onChange={(v) => set((x) => { x.frame.y = v; }, "launcher-y")} /></Row>
      <Row label="Offer a web search"><Switch label="Offer a web search in the launcher" checked={l.props.webSearch} onChange={(v) => set((x) => { x.props.webSearch = v; })} /></Row>
      {colour("background", "Background", "Launcher")}
      {colour("accent", "Accent", "Launcher")}
      {corners("Launcher", 32)}
      <Linkable of="Launcher" label="Font" group="typography" t={t} value={l.style.font} own={resolve(t, l.style.font)} onChange={(v) => style("font", String(v))}>
        <FontSelect label="Launcher font" value={resolve(t, l.style.font) as UiFont} onChange={(v) => style("font", v)} />
      </Linkable>
    </>
  );
}

function StartInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const s = partOf(t, "start");
  const { set, colour, corners } = useStyle(t, edit, "start");
  if (!s) return <><Shown type="start" name="Show the start panel" on={false} edit={edit} /></>;
  const w = s.frame.width === "auto" ? 620 : s.frame.width, h = s.frame.height === "auto" ? 540 : s.frame.height;
  return (
    <>
      <Shown type="start" name="Show the start panel" on edit={edit} />
      <Row label="Apps per row" hint={`${s.props.columns} columns`}>
        <Slider label="Start panel apps per row" min={3} max={8} step={1} value={s.props.columns} onChange={(v, m) => set((x) => { x.props.columns = v; }, m)} />
      </Row>
      <Row label="Width" hint={`${w} px`}>
        <Slider label="Start panel width" min={480} max={800} step={20} value={w} onChange={(v, m) => set((x) => { x.frame.width = v; }, m)} />
      </Row>
      <Row label="Height" hint={`${h} px`}>
        <Slider label="Start panel height" min={400} max={620} step={20} value={h} onChange={(v, m) => set((x) => { x.frame.height = v; }, m)} />
      </Row>
      <Row label="Show recent files"><Switch label="Show recent files in the start panel" checked={s.props.showRecent} onChange={(v) => set((x) => { x.props.showRecent = v; })} /></Row>
      {colour("background", "Background", "Start panel")}
      {colour("accent", "Accent", "Start panel")}
      {corners("Start panel", 32)}
      <p className="pt-3 text-[12px] text-ink-3">Pinning apps needs the desktop app to open a file picker, so the grid shows empty slots here.</p>
    </>
  );
}

const SPOT_NAME: Record<Anchor, string> = {
  "top-left": "Top left", "top-center": "Top middle", "top-right": "Top right", "center-left": "Middle left", center: "Centre",
  "center-right": "Middle right", "bottom-left": "Bottom left", "bottom-center": "Bottom middle", "bottom-right": "Bottom right",
};
/** Nine spots on a small screen. Arrow keys move between them, as in any group of radio buttons. */
export function Spot({ value, onChange, labelledBy }: { value: Anchor; onChange: (a: Anchor) => void; labelledBy: string }) {
  const all = Anchor.options, i = all.indexOf(value);
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid aspect-[16/10] w-36 grid-cols-3 gap-1 rounded-[8px] border border-control bg-bg p-1"
      onKeyDown={(e) => {
        const d = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 } as Record<string, number>)[e.key];
        if (d === undefined) return;
        e.preventDefault();
        const n = i + d;
        if (n < 0 || n > 8 || (Math.abs(d) === 1 && Math.floor(n / 3) !== Math.floor(i / 3))) return; // stop at the screen's edge
        onChange(all[n]);
        (e.currentTarget.children[n] as HTMLElement).focus();
      }}>
      {all.map((a, j) => (
        <button key={a} role="radio" aria-checked={j === i} aria-label={SPOT_NAME[a]} title={SPOT_NAME[a]} tabIndex={j === i ? 0 : -1} onClick={() => onChange(a)}
          className={`grid place-items-center rounded-[4px] transition-colors ${j === i ? "bg-accent-fill" : "hover:bg-surface-2"}`}>
          <span aria-hidden className={`rounded-full ${j === i ? "size-2 bg-on-accent" : "size-1 bg-ink-3"}`} />
        </button>
      ))}
    </div>
  );
}

function TrayInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const r = partOf(t, "tray");
  const { set, colour, corners } = useStyle(t, edit, "tray");
  if (!r) return <><Shown type="tray" name="Show quick settings" on={false} edit={edit} /></>;
  const docked = onEdge(t), [v, h = "center"] = r.frame.anchor === "center" ? ["center", "center"] : r.frame.anchor.split("-");
  const side = (s: keyof typeof SIDE_X) => set((x) => { x.frame = { ...x.frame, anchor: `${edge(t).v}-${s}`, x: SIDE_X[s], y: edge(t).y }; });
  const at = (a: Anchor) => set((x) => {
    const [av, ah] = a === "center" ? ["center", "center"] : a.split("-");
    x.frame = { ...x.frame, anchor: a, x: ah === "left" ? 24 : ah === "right" ? -24 : 0, y: av === "top" ? 24 : av === "bottom" ? -24 : 0 };
  });
  const width = r.frame.width === "auto" ? 360 : r.frame.width;
  return (
    <>
      <Shown type="tray" name="Show quick settings" on edit={edit} />
      <Row label="Opens">
        <Segmented name="Where quick settings opens" value={docked ? "edge" : "free"} options={[{ v: "edge", label: partOf(t, "taskbar") ? "By the taskbar" : "At the bottom" }, { v: "free", label: "Anywhere" }]}
          onChange={(m) => (m === "edge" ? side(h === "left" ? "left" : h === "center" ? "center" : "right") : at(v === "top" ? "top-right" : "bottom-right"))} />
      </Row>
      {docked ? (
        <Row label="Side">
          <Segmented name="Which end of the taskbar" value={h as keyof typeof SIDE_X} options={[{ v: "left", label: "Left" }, { v: "center", label: "Middle" }, { v: "right", label: "Right" }]} onChange={side} />
        </Row>
      ) : (
        <>
          <div className="flex items-start justify-between gap-4 border-t border-line py-3">
            <span id="tray-spot" className="text-[13px] text-ink">Place on screen</span>
            <Spot value={r.frame.anchor} onChange={at} labelledBy="tray-spot" />
          </div>
          <Row label="Move across" hint="px"><Num label="Move quick settings across, in px" value={r.frame.x} min={-1200} max={1200} onChange={(n) => set((x) => { x.frame.x = n; }, "tray-x")} /></Row>
          <Row label="Move down" hint="px"><Num label="Move quick settings down, in px" value={r.frame.y} min={-800} max={800} onChange={(n) => set((x) => {
            // shortcut: exactly the taskbar-edge offset would read as "by the taskbar" (the format has no flag for it), so it lands 1 px further in
            const e = edge(t); x.frame.y = x.frame.anchor.startsWith(`${e.v}-`) && n === e.y ? n + Math.sign(e.y) : n;
          }, "tray-y")} /></Row>
        </>
      )}
      <Row label="Width" hint={`${width} px, ${columns(width)} per row`}>
        <Slider label="Quick settings width" min={280} max={480} step={20} value={width} onChange={(v, m) => set((x) => { x.frame.width = v; }, m)} />
      </Row>
      <PickList id="tray-buttons" title="Buttons" all={TrayToggle.options} names={TOGGLE} on={r.props.toggles} set={(toggles) => set((x) => { x.props.toggles = toggles; })}
        hint={`Shown in this order. Drag a row by its handle, or use the arrows.${partOf(t, "taskbar")?.props.trayIcons ? " The taskbar's icons are picked on the Taskbar page." : partOf(t, "taskbar") ? " The first ones also sit on the taskbar." : ""}`}
        end="at the end" gone={(l) => `${l} removed.`} />
      <Row label="Show what's playing"><Switch label="Show what's playing in quick settings" checked={r.props.showMedia} onChange={(v) => set((x) => { x.props.showMedia = v; })} /></Row>
      {colour("background", "Background", "Quick settings")}
      {colour("accent", "Accent", "Quick settings")}
      {corners("Quick settings", 32)}
    </>
  );
}

const parkedWindows = new Map<string, Theme["windows"]>(); // shortcut: same as `parked` above, one per theme
function WindowsInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const w = t.windows, mac = useOs() === "mac";
  const turn = (on: boolean) => edit((d) => {
    const back = parkedWindows.get(slot("windows"));
    if (on) d.windows = back && checkTheme(settleVersion({ ...d, windows: back })).ok ? back : { border: link(d, "color", "accent", "#5cd2ff"), corners: "default" };
    else { parkedWindows.set(slot("windows"), d.windows); delete d.windows; }
  });
  const set = (fn: (x: NonNullable<Theme["windows"]>) => void, merge?: string) => edit((d) => fn(d.windows!), merge);
  if (!w) return (
    <>
      <Row label="Style the app's windows"><Switch label="Style the app's windows" checked={false} onChange={() => turn(true)} /></Row>
      <p className="pt-3 text-[12px] text-ink-3">{parkedWindows.get(slot("windows")) ? "They come back with the settings they had." : "Their border starts in this theme's accent colour. Older versions of CrackedUI can't open a theme that uses it."}</p>
    </>
  );
  return (
    <>
      <Row label="Style the app's windows"><Switch label="Style the app's windows" checked onChange={() => turn(false)} /></Row>
      <Row label="Corners">
        <select aria-label="Window corners" value={w.corners} onChange={(e) => set((x) => { x.corners = e.target.value as typeof x.corners; })} className="rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink">
          {WindowCorners.options.map((c) => <option key={c} value={c}>{c === "default" && mac ? "macOS decides" : CORNER[c].label}</option>)}
        </select>
      </Row>
      <Linkable of="Window" label="Border" group="color" t={t} value={w.border} own={resolve(t, w.border)} onChange={(v) => set((x) => { x.border = String(v); }, "windows-border")}>
        <ColourInput label="Window border colour" value={resolve(t, w.border)} onChange={(v) => set((x) => { x.border = v; }, "windows-border")} />
      </Linkable>
    </>
  );
}

export const TaskbarPage = () => (
  <PartPage id="taskbar" title="Taskbar" Inspector={TaskbarInspector} about="A taskbar the app draws itself: its edge, height, icons and colours."
    notes={["The Windows taskbar stays as it is. To make room, turn on Automatically hide the taskbar in Windows Settings, under Personalization."]}
    onMac={{ notes: ["On a Mac, this is CrackedUI's own bar, under Apple's menu bar. The Start button and the bottom edge are for Windows, so the preview leaves them out."] }} />
);

export const LauncherPage = () => (
  <PartPage id="launcher" title="Launcher" Inspector={LauncherInspector} open="launcher" about="A search box that opens on a hotkey: its key, size, number of results and colours."
    notes={["The preview shows it open. Searching apps and files comes with the desktop app. Until then, the shapes stand in for results."]}
    onMac={{ windowsOnly: "On a Mac, Spotlight does this job and stays as it is." }} />
);

export const StartPage = () => (
  <PartPage id="start" title="Start panel" Inspector={StartInspector} open="start" about="A start panel the app draws itself: apps per row, size, recent files and colours."
    notes={["The preview shows it open. The Windows Start menu stays as it is, because Windows offers no supported way to restyle it."]}
    onMac={{ windowsOnly: "A Mac has no Start menu: apps open from the Dock, Launchpad or Spotlight." }} />
);

/** Where each sample tray icon sits. An app setting on this computer, not part of the theme, so it's the same under every theme. */
function TrayApps({ t }: { t: Theme }) {
  const place = useTrayApps((s) => s.place), set = useTrayApps((s) => s.set);
  return (
    <div role="group" aria-labelledby="tray-apps-h" className="mt-4 border-t border-line pt-4">
      <h3 id="tray-apps-h" className="text-[13px] font-semibold text-ink">Other apps' icons</h3>
      <p className="mt-1 text-[12px] text-ink-3">These are sample icons, to try the layout. The real ones come with the native app. This is kept on this computer and isn't part of the theme.</p>
      {!partOf(t, "taskbar") && <p data-no-taskbar className="mt-1 text-[12px] text-ink-3">This theme has no taskbar, so they don't show in the preview. Turn one on in the Taskbar page.</p>}
      {TRAY_APPS.map((a) => (
        <Row key={a.id} label={a.label}>
          <select aria-label={`${a.label}: where it shows`} value={place[a.id]} onChange={(e) => set(a.id, e.target.value as Place)} className="rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink">
            {PLACES.map((p) => <option key={p.v} value={p.v}>{p.label}</option>)}
          </select>
        </Row>
      ))}
    </div>
  );
}

const TraySettings = (p: { t: Theme; edit: Edit }) => <><TrayInspector {...p} /><TrayApps t={p.t} /></>;
export const TrayPage = () => (
  <PartPage id="tray" title="Quick settings" Inspector={TraySettings} open="tray" about="Quick settings the app draws itself: where it opens, which buttons it shows and in what order, what's playing, and its colours."
    notes={["The preview shows it open. The buttons don't switch anything yet. That comes with the desktop app."]}
    onMac={{ windowsOnly: "On a Mac, Control Center in the menu bar does this job and stays as it is." }} />
);

export const WindowsPage = () => (
  <PartPage id="windows" title="Window style" Inspector={WindowsInspector} open="windows" about="The border colour and corners of the app's own windows."
    notes={["Windows lets an app set these on its own windows only, so other apps keep their usual look."]}
    onMac={{ notes: ["On a Mac, CrackedUI's own windows take this border and these corners, and keep the red, yellow and green buttons at the top left. Other apps keep their usual look."] }} />
);
