import { useRef, useState } from "react";
import { ImagePlus, Pencil, Trash2 } from "lucide-react";
import { useDraft } from "./theme-state";
import { Row, Switch } from "./preview";
import { ColourInput, Linkable, type Edit } from "./studio";
import { PartPage } from "./parts";
import { assetFor, useFiles } from "./files";
import { MODULES } from "./modules";
import { freeCell, KIND_ICON } from "./desktop-draw";
import { checkTheme, DesktopCorner, resolve, settleVersion, ShortcutHotkey, type Theme } from "./schema/theme";
import { Slider } from "./scrub";
import { useOs } from "./computer";

/*
 * Pages for the theme format 3 parts (docs/format-v3-proposal.md): the Desktop grid and the shortcuts on it.
 * Both edit the same draft as the Studio. Turning the grid on, or adding a shortcut, makes the theme a format 3 file.
 */
type Desk = NonNullable<Theme["desktop"]>;
type Cut = NonNullable<Theme["shortcuts"]>[number];
type Kind = Cut["target"]["kind"];
type Hotkey = NonNullable<Cut["hotkey"]>;

const field = "max-w-full rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink";
const freshDesk = (_t: Theme): Desk => ({ corner: "top-left", iconSize: 48, spacingX: 24, spacingY: 16, label: "#ffffff", labelShadow: true, tint: "#000000", tintStrength: 0 });
const parked = new Map<string, Desk>(); // shortcut: kept for this session only, like the other parts' settings when turned off
const slot = () => `${useDraft.getState().baseId}/desktop`;
const CORNER_NAME: Record<Desk["corner"], string> = { "top-left": "Top left", "top-right": "Top right", "bottom-left": "Bottom left", "bottom-right": "Bottom right" };
export const KEY_NAME = (k: Hotkey) => k.split("+").map((p) => (p.length === 1 ? p : p[0].toUpperCase() + p.slice(1))).join("+");

/* ---------- Desktop ---------- */
export function DesktopInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const d = t.desktop, mac = useOs() === "mac";
  const turn = (on: boolean) => edit((x) => {
    const back = parked.get(slot());
    if (on) x.desktop = back && checkTheme(settleVersion({ ...x, desktop: back })).ok ? back : freshDesk(x);
    else { parked.set(slot(), x.desktop!); delete x.desktop; }
  });
  if (!d) return (
    <>
      <Row label="Show the desktop grid"><Switch label="Show the desktop grid" checked={false} onChange={() => turn(true)} /></Row>
      <p className="pt-3 text-[12px] text-ink-3">{t.shortcuts?.length ? `Your ${t.shortcuts.length === 1 ? "shortcut stays" : `${t.shortcuts.length} shortcuts stay`} in the theme and show again when the grid is on. ` : ""}{parked.get(slot()) ? "It comes back with the settings it had." : `Labels start white with a shadow, like ${mac ? "a Mac's" : "Windows'"} own. Older versions of CrackedUI can't open a theme that uses it.`}</p>
    </>
  );
  const set = (fn: (x: Desk) => void, merge?: string) => edit((x) => fn(x.desktop!), merge);
  const range = (k: "iconSize" | "spacingX" | "spacingY" | "tintStrength", label: string, min: number, max: number, unit: string) => (
    <Row label={label} hint={`${d[k]}${unit}`}>
      <Slider label={label} min={min} max={max} step={k === "iconSize" ? 4 : 2} value={d[k]} onChange={(v, m) => set((x) => { x[k] = v; }, m)} />
    </Row>
  );
  const colour = (k: "label" | "tint", label: string) => (
    <Linkable of="Desktop" label={label} group="color" t={t} value={d[k]} own={resolve(t, d[k])} onChange={(v) => set((x) => { x[k] = String(v); }, `desktop-${k}`)}>
      <ColourInput label={`Desktop ${label.toLowerCase()} colour`} value={resolve(t, d[k])} onChange={(v) => set((x) => { x[k] = v; }, `desktop-${k}`)} />
    </Linkable>
  );
  return (
    <>
      <Row label="Show the desktop grid"><Switch label="Show the desktop grid" checked onChange={() => turn(false)} /></Row>
      <Row label="Starts from">
        <select aria-label="Corner the shortcuts start from" value={d.corner} onChange={(e) => set((x) => { x.corner = e.target.value as Desk["corner"]; })} className={field}>
          {DesktopCorner.options.map((c) => <option key={c} value={c}>{CORNER_NAME[c]}</option>)}
        </select>
      </Row>
      {range("iconSize", "Icon size", 32, 96, " px")}
      {range("spacingX", "Space across", 0, 64, " px")}
      {range("spacingY", "Space down", 0, 64, " px")}
      {colour("label", "Labels")}
      <Row label="Shadow under labels" hint="Keeps them readable on a busy picture"><Switch label="Shadow under labels" checked={d.labelShadow} onChange={(v) => set((x) => { x.labelShadow = v; })} /></Row>
      {colour("tint", "Tint")}
      {range("tintStrength", "Tint strength", 0, 60, "%")}
    </>
  );
}

export const DesktopPage = () => (
  <PartPage id="desktop" title="Desktop" Inspector={DesktopInspector} about="Your own icon grid over the wallpaper: the corner it starts from, icon size, spacing, label colour, and a tint that keeps light icons readable on a bright picture."
    notes={["Windows' own desktop icons stay as they are. To see only these, right-click the desktop, choose View, and untick Show desktop icons.", "What goes on the grid is set in Desktop shortcuts."]}
    onMac={{ notes: ["Your Mac's own desktop items stay as they are. To see only these, open System Settings, choose Desktop & Dock, and under Desktop & Stage Manager turn off Show Items: On Desktop.", "What goes on the grid is set in Desktop shortcuts."] }} />
);

/* ---------- Desktop shortcuts ---------- */
const OPENS: Record<Kind, { name: string; hint: string; placeholder: string }> = {
  app: { name: "An app", hint: "The full path to its .exe or .lnk file", placeholder: "C:\\Program Files\\App\\app.exe" },
  folder: { name: "A folder", hint: "The full path to the folder", placeholder: "C:\\Users\\you\\Documents" },
  link: { name: "A web page", hint: "An address starting with https://", placeholder: "https://" },
  page: { name: "A CrackedUI page", hint: "", placeholder: "" },
};
const pageName = (id: string) => MODULES.find((m) => m.id === id)?.name ?? id;
export function whereItGoes(c: Pick<Cut, "target">) {
  const v = c.target.value;
  return c.target.kind === "app" ? `Opens ${v}` : c.target.kind === "folder" ? `Opens the folder ${v}` : c.target.kind === "link" ? `Opens ${v} in your browser` : `Opens CrackedUI's ${pageName(v)} page`;
}

type Form = { kind: Kind; label: string; value: string; hotkey: Hotkey | ""; icon: string };
const blank: Form = { kind: "app", label: "", value: "", hotkey: "", icon: "" };

/** Put a shortcut in the theme, or change one. `icon` is the sha256 of one of your icon files, or empty for a plain tile. */
function apply(d: Theme, id: string | null, f: Form) {
  d.desktop ??= freshDesk(d); // a shortcut needs the grid to show on
  // the theme's own icon first: it may have come in a theme whose file isn't on this computer, and editing the name mustn't drop it
  let a = f.icon ? d.assets.find((x) => x.sha256 === f.icon && x.kind === "icon") : undefined;
  const k = f.icon && !a ? useFiles.getState().items.find((x) => x.sha256 === f.icon && x.kind === "icon") : undefined;
  if (k) { a = assetFor(k); while (d.assets.some((x) => x.id === a!.id)) a.id = `${a.id}-x`; d.assets.push(a); }
  const iconId = a?.id;
  const cuts = (d.shortcuts ??= []);
  let c = id ? cuts.find((x) => x.id === id) : undefined;
  if (!c) {
    let n = cuts.length + 1; while (cuts.some((x) => x.id === `shortcut-${n}`)) n++;
    c = { id: `shortcut-${n}`, label: "", target: { kind: "page", value: "themes" }, ...freeCell(d), enabled: true }; // you made it, so it's on
    cuts.push(c);
  }
  c.label = f.label.trim();
  c.target = { kind: f.kind, value: f.kind === "page" ? f.value : f.value.trim().replace(/^"(.*)"$/, "$1") } as Cut["target"];
  if (f.hotkey) c.hotkey = f.hotkey; else delete c.hotkey;
  if (iconId) c.icon = iconId; else delete c.icon;
  prune(d);
}
/** The theme keeps only the icon files its shortcuts use. */
function prune(d: Theme) {
  if (d.shortcuts && !d.shortcuts.length) delete d.shortcuts;
  const used = new Set((d.shortcuts ?? []).map((c) => c.icon));
  d.assets = d.assets.filter((a) => a.kind !== "icon" || used.has(a.id));
}

export function ShortcutsInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const cuts = t.shortcuts ?? [], all = useFiles((s) => s.items), icons = all.filter((x) => x.kind === "icon");
  const [f, setF] = useState<Form>(blank), [editing, setEditing] = useState<string | null>(null), [say, setSay] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const taken = new Set(cuts.filter((c) => c.id !== editing).flatMap((c) => (c.hotkey ? [c.hotkey] : [])));
  const shaOf = (id?: string) => t.assets.find((a) => a.id === id)?.sha256 ?? "";
  // the icon the shortcut came with, when its file isn't on this computer: offered for as long as you're changing that shortcut
  const had = shaOf(cuts.find((c) => c.id === editing)?.icon);
  const away = had && !icons.some((k) => k.sha256 === had) ? t.assets.find((a) => a.sha256 === had && a.kind === "icon") : undefined;
  const gridOn = () => edit((d) => { d.desktop ??= parked.get(slot()) ?? freshDesk(d); });

  const save = () => {
    if (!f.label.trim()) { setSay("Give the shortcut a name."); return; }
    if (f.kind !== "page" && !f.value.trim()) { setSay(`Say where it goes: ${OPENS[f.kind].hint.toLowerCase()}.`); return; }
    const next = structuredClone(t); apply(next, editing, f);
    const r = checkTheme(settleVersion(next)); // tried on a copy first, so a bad path changes nothing and gets a plain answer
    if (!r.ok) {
      const [path, ...rest] = r.problems[0].split(": "), why = rest.join(": ");
      setSay(`${/\.label$/.test(path) ? "The name" : /target/.test(path) ? "Where it goes" : "This shortcut"} should be ${why}.`);
      return;
    }
    edit((d) => apply(d, editing, f));
    setSay(editing ? `Saved ${f.label.trim()}.` : `Added ${f.label.trim()} to the desktop.`);
    setF(blank); setEditing(null);
  };
  const addIcon = async (files: FileList | null) => {
    if (!files?.length) return;
    const lines = await useFiles.getState().add([...files], "icon");
    const newest = useFiles.getState().items.find((x) => x.kind === "icon");
    if (newest && lines.some((l) => l.startsWith("Added "))) setF((x) => ({ ...x, icon: newest.sha256 }));
    setSay(lines.join(" "));
    if (pick.current) pick.current.value = "";
  };
  const remove = (c: Cut) => { edit((d) => { d.shortcuts = (d.shortcuts ?? []).filter((x) => x.id !== c.id); prune(d); }); setSay(`Removed ${c.label}. Undo brings it back.`); if (editing === c.id) { setEditing(null); setF(blank); } };

  return (
    <>
      {!t.desktop && cuts.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 p-3 text-[13px] text-ink-2">
          <span>The desktop grid is off, so these shortcuts don't show.</span>
          <button type="button" onClick={gridOn} className="btn btn-secondary btn-sm">Turn the grid on</button>
        </div>
      )}
      {cuts.length === 0
        ? <p className="text-[13px] text-ink-2">No shortcuts yet. Add the first one below and it appears on the desktop in the preview.</p>
        : (
          <ul aria-label="Shortcuts on the desktop">
            {cuts.map((c) => {
              const Icon = KIND_ICON[c.target.kind];
              return (
                <li key={c.id} className="flex items-start gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
                  <Icon size={16} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-ink">{c.label}{c.hotkey && <kbd className="ml-2 rounded border border-control px-1 text-[12px] text-ink-3">{KEY_NAME(c.hotkey)}</kbd>}</div>
                    <div className="text-[12px] text-ink-3 [overflow-wrap:anywhere]"><bdi>{whereItGoes(c)}</bdi></div>
                    {!c.enabled && <div className="text-[12px] text-warn">Off. Check where it goes before you turn it on.</div>}
                    <div className="mt-1 flex gap-1">
                      <button type="button" aria-label={`Change ${c.label}`} onClick={() => { setEditing(c.id); setF({ kind: c.target.kind, label: c.label, value: c.target.value, hotkey: c.hotkey ?? "", icon: shaOf(c.icon) }); setSay(""); }} className="btn btn-ghost btn-sm -ml-2"><Pencil size={13} aria-hidden /> Change</button>
                      <button type="button" aria-label={`Remove ${c.label}`} onClick={() => remove(c)} className="btn btn-ghost btn-sm"><Trash2 size={13} aria-hidden /> Remove</button>
                    </div>
                  </div>
                  <Switch label={`${c.label}: turned on`} checked={c.enabled} onChange={(v) => edit((d) => { d.shortcuts!.find((x) => x.id === c.id)!.enabled = v; })} />
                </li>
              );
            })}
          </ul>
        )}
      <form onSubmit={(e) => { e.preventDefault(); save(); }} aria-labelledby="cut-form" className="mt-4 space-y-3 rounded-lg border border-line bg-surface-2 p-4 text-[13px]">
        <h3 id="cut-form" className="font-semibold text-ink">{editing ? `Change ${cuts.find((c) => c.id === editing)?.label ?? "the shortcut"}` : "Add a shortcut"}</h3>
        <label className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">Opens
          <select value={f.kind} onChange={(e) => { const kind = e.target.value as Kind; setF({ ...f, kind, value: kind === "page" ? "themes" : "" }); }} className={field}>
            {(Object.keys(OPENS) as Kind[]).map((k) => <option key={k} value={k}>{OPENS[k].name}</option>)}
          </select>
        </label>
        <label className="block">Name
          <input value={f.label} maxLength={40} onChange={(e) => setF({ ...f, label: e.target.value })} className={`${field} mt-1 w-full`} />
        </label>
        {f.kind === "page"
          ? <label className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">Page
              <select value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} className={field}>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
            </label>
          : <label className="block">Where it goes <span className="text-ink-3">({OPENS[f.kind].hint})</span>
              <input value={f.value} placeholder={OPENS[f.kind].placeholder} spellCheck={false} onChange={(e) => setF({ ...f, value: e.target.value })} className={`${field} mt-1 w-full font-mono text-[12px]`} />
            </label>}
        <label className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">Hotkey
          <select value={f.hotkey} onChange={(e) => setF({ ...f, hotkey: e.target.value as Form["hotkey"] })} className={field}>
            <option value="">None</option>
            {ShortcutHotkey.options.filter((k) => !taken.has(k)).map((k) => <option key={k} value={k}>{KEY_NAME(k)}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <label className="flex flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">Icon
            <select value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })} className={field}>
              <option value="">Plain tile</option>
              {away && <option value={away.sha256}>{away.file} (its file isn't on this computer)</option>}
              {icons.map((k) => <option key={k.sha256} value={k.sha256}>{k.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => pick.current?.click()} className="btn btn-secondary btn-sm"><ImagePlus size={14} aria-hidden /> Add an icon</button>
          <input ref={pick} type="file" accept=".png,.webp,.ico" multiple hidden aria-label="Icon files to add" onChange={(e) => void addIcon(e.target.files)} />
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="submit" disabled={!editing && cuts.length >= 48} className="btn btn-primary btn-sm">{editing ? "Save changes" : "Add shortcut"}</button>
          {editing && <button type="button" onClick={() => { setEditing(null); setF(blank); setSay(""); }} className="btn btn-ghost btn-sm">Cancel</button>}
        </div>
        <p role="status" className="min-h-[1lh] text-[12px] text-ink-2">{!editing && cuts.length >= 48 ? "A theme holds up to 48 shortcuts." : say}</p>
      </form>
    </>
  );
}

export const ShortcutsPage = () => (
  <PartPage id="shortcuts" title="Shortcuts" Inspector={ShortcutsInspector} about="Shortcuts on your desktop to apps, folders, web pages and pages of CrackedUI, each with a name, and an icon and a hotkey if you want them."
    notes={["Opening a shortcut comes with the desktop app. Until then you see them in the preview.", "A theme someone sends you brings its shortcuts in switched off, so nothing opens until you've checked where each one goes.", "Icons can be PNG, WebP or ICO, up to 512 KB and 256 × 256 pixels."]} />
);
