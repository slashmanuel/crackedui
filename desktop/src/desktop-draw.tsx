import { AppWindow, Folder, Globe, LayoutGrid } from "lucide-react";
import { useFiles } from "./files";
import { useContext } from "react";
import { px, SCREEN, ScreenCtx } from "./frame";
import { partOf } from "./shell-draw";
import { edgeInsets } from "./edge-draw";
import { resolve, type Theme } from "./schema/theme";

/*
 * The desktop layer of the preview (theme format 3): a tint over the wallpaper and the theme's own shortcuts on a grid.
 * Drawn by the app in its own layer. The icons Explorer puts on the desktop are never touched.
 */
type Cut = NonNullable<Theme["shortcuts"]>[number];
export const KIND_ICON = { app: AppWindow, folder: Folder, link: Globe, page: LayoutGrid } as const;
const MARGIN = 20, LABEL = 30; // design px: space from the screen's edge, and room under each icon for its name

/** How big one grid cell is, in design px. */
export const cellOf = (d: NonNullable<Theme["desktop"]>) => ({ w: d.iconSize + 28, h: d.iconSize + LABEL });

/** The space a taskbar takes at the top or bottom, a dock or rail on the left or right, and a screen frame all round, so shortcuts never sit under them. */
function edges(t: Theme) {
  const b = partOf(t, "taskbar"), h = b && !b.props.autoHide ? b.props.height : 0;
  const k = partOf(t, "dock"), wide = k ? k.props.iconSize + 20 + Math.abs(k.frame.x) : 0; // its icons, its padding, its gap from the edge
  const e = edgeInsets(t); // format 4: the screen frame and side rail
  return { top: e.top + (b?.props.position === "top" ? h : 0), bottom: e.bottom + (b?.props.position === "bottom" ? h : 0),
    left: e.left + (k?.frame.anchor.endsWith("left") ? wide : 0), right: e.right + (k?.frame.anchor.endsWith("right") ? wide : 0) };
}

/** Each shortcut's box at screen `s`, where the desktop draws it, so other checks (Screen fit) see what's really there. */
export function shortcutRects(t: Theme, s: { w: number; h: number } = SCREEN) {
  const d = t.desktop;
  if (!d || !t.shortcuts?.length) return [];
  const e = edges(t), { w, h } = cellOf(d), [v, side] = d.corner.split("-") as ["top" | "bottom", "left" | "right"], places = drawnPlaces(t, s.h);
  const tall = d.iconSize + 6 + 2 * 13 * 1.25; // the tallest a tile draws (Tile below): the icon, 6 px, and a name wrapped to its two-line limit
  return t.shortcuts.map((c) => {
    const { col, row } = places.get(c.id)!, x = MARGIN + e[side] + col * (w + d.spacingX), y = MARGIN + e[v] + row * (h + d.spacingY);
    return { id: c.id, label: c.label, r: { x: side === "left" ? x : s.w - x - w, y: v === "top" ? y : s.h - y - tall, w, h: tall } };
  });
}

/** How many shortcuts fit in one column of the grid with the theme's current sizes. */
export function rowsFit(t: Theme, screenH = SCREEN.h) {
  const d = t.desktop;
  if (!d) return 1;
  const e = edges(t), { h } = cellOf(d);
  return Math.max(1, Math.floor((screenH - 2 * MARGIN - e.top - e.bottom + d.spacingY) / (h + d.spacingY)));
}

/** How many columns of the grid fit across the screen, so a shortcut moved by the keyboard can't leave it. */
function colsFit(t: Theme, screenW: number) {
  const d = t.desktop!, e = edges(t), { w } = cellOf(d);
  return Math.max(1, Math.floor((screenW - 2 * MARGIN - e.left - e.right + d.spacingX) / (w + d.spacingX)));
}

/** Where each shortcut is drawn: its own place, or, when its row no longer fits (icons made bigger since), the next free one, as Windows re-arranges its own. */
export function drawnPlaces(t: Theme, screenH = SCREEN.h) {
  const cuts = t.shortcuts ?? [], rows = rowsFit(t, screenH), taken = new Set(cuts.filter((c) => c.row < rows).map((c) => `${c.col},${c.row}`));
  const out = new Map<string, { col: number; row: number }>();
  let next = 0;
  for (const c of cuts) {
    if (c.row < rows) { out.set(c.id, { col: c.col, row: c.row }); continue; }
    for (;; next++) { const col = Math.floor(next / rows), row = next % rows; if (!taken.has(`${col},${row}`)) { taken.add(`${col},${row}`); out.set(c.id, { col, row }); break; } }
  }
  return out;
}

/**
 * Puts shortcut `id` in grid place `to` (clamped to the grid). One drawn there swaps to where `id` was drawn. Every other
 * shortcut keeps the place it is drawn in, written down, so nothing else jumps. Dropped back on its own place, nothing changes.
 */
function placeShortcut(t: Theme, id: string, to: { col: number; row: number }, s: { w: number; h: number }) {
  const cuts = t.shortcuts ?? [], places = drawnPlaces(t, s.h), from = places.get(id);
  if (!t.desktop || !from) return;
  const col = Math.min(31, colsFit(t, s.w) - 1, Math.max(0, to.col)), row = Math.min(31, rowsFit(t, s.h) - 1, Math.max(0, to.row));
  if (col === from.col && row === from.row) return;
  for (const c of cuts) {
    const at = places.get(c.id)!;
    Object.assign(c, c.id === id ? { col, row } : at.col === col && at.row === row ? from : at);
  }
}

/** The grid place nearest a shortcut dropped with its box at `box` (screen px), counted from the grid's corner. */
export function moveShortcut(t: Theme, id: string, box: { x: number; y: number; w: number; h: number }, s = SCREEN) {
  const d = t.desktop;
  if (!d) return;
  const e = edges(t), { w, h } = cellOf(d), [v, side] = d.corner.split("-") as ["top" | "bottom", "left" | "right"];
  const fromX = side === "left" ? box.x : s.w - box.x - box.w, fromY = v === "top" ? box.y : s.h - box.y - box.h;
  placeShortcut(t, id, { col: Math.round((fromX - MARGIN - e[side]) / (w + d.spacingX)), row: Math.round((fromY - MARGIN - e[v]) / (h + d.spacingY)) }, s);
}

/** One place along the grid, in the direction an arrow key points on screen. */
export function nudgeShortcut(t: Theme, id: string, dx: number, dy: number, s = SCREEN) {
  const d = t.desktop, at = drawnPlaces(t, s.h).get(id);
  if (!d || !at) return;
  const [v, side] = d.corner.split("-");
  placeShortcut(t, id, { col: at.col + (side === "left" ? dx : -dx), row: at.row + (v === "top" ? dy : -dy) }, s);
}

/** The first free place on the grid, filling each column from the starting corner before the next one, as Windows does. */
export function freeCell(t: Theme): { col: number; row: number } {
  const taken = new Set((t.shortcuts ?? []).map((c) => `${c.col},${c.row}`)), rows = rowsFit(t);
  for (let i = 0; ; i++) { const col = Math.floor(i / rows), row = i % rows; if (col > 31 || !taken.has(`${col},${row}`)) return { col: Math.min(col, 31), row }; }
}

function Tile({ c, url, size, label, shadow }: { c: Cut | null; url?: string; size: number; label: string; shadow: boolean }) {
  const Icon = c ? KIND_ICON[c.target.kind] : null;
  return (
    <>
      <span className="grid place-items-center overflow-hidden" style={{ width: px(size), height: px(size), borderRadius: px(Math.round(size / 4.5)), ...(c ? (url ? {} : { background: `${label}26`, border: `1px solid ${label}33` }) : { border: `1px dashed ${label}99`, background: `${label}14` }) }}>
        {url ? <img src={url} alt="" draggable={false} className="size-full object-contain" /> : Icon && <Icon aria-hidden style={{ width: px(size * 0.5), height: px(size * 0.5), color: label }} />}
      </span>
      {c && <span className="block w-full overflow-hidden text-center leading-tight" style={{ marginTop: px(6), fontSize: px(13), color: label, textShadow: shadow ? "0 1px 3px rgba(0,0,0,.75)" : "none", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{c.label}</span>}
    </>
  );
}

/** The tint and the shortcuts. With the grid on and no shortcuts yet, three dashed places show where they will go, as the dock does for empty slots. */
export function DesktopLayer({ t }: { t: Theme }) {
  const urls = useFiles((s) => s.urls), d = t.desktop, screenH = useContext(ScreenCtx).h;
  if (!d) return null;
  const cuts: (Cut | null)[] = t.shortcuts?.length ? t.shortcuts : [null, null, null];
  const label = resolve(t, d.label), e = edges(t), { w, h } = cellOf(d);
  const [v, side] = d.corner.split("-") as ["top" | "bottom", "left" | "right"];
  const places = drawnPlaces(t, screenH);
  const icon = (c: Cut) => { const a = c.icon ? t.assets.find((x) => x.id === c.icon) : undefined; return a ? urls[a.sha256] : undefined; };
  return (
    <>
      {d.tintStrength > 0 && <div aria-hidden className="absolute inset-0" style={{ background: resolve(t, d.tint), opacity: d.tintStrength / 100 }} />}
      {cuts.map((c, i) => {
        const { col, row } = c ? places.get(c.id)! : { col: 0, row: i };
        return (
          <div key={c?.id ?? `empty-${i}`} data-part="shortcut" data-id={c?.id} aria-hidden className="absolute flex flex-col items-center"
            style={{ width: px(w), [side]: px(MARGIN + e[side] + col * (w + d.spacingX)), [v]: px(MARGIN + (v === "top" ? e.top : e.bottom) + row * (h + d.spacingY)), opacity: c && !c.enabled ? 0.45 : 1 }}>
            <Tile c={c} url={c ? icon(c) : undefined} size={d.iconSize} label={label} shadow={d.labelShadow} />
          </div>
        );
      })}
    </>
  );
}
