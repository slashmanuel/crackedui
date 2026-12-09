import type { ReactNode } from "react";
import { Card } from "./pages";
import { Slider } from "./scrub";
import { Row, Segmented, Switch } from "./preview";
import { partOf } from "./shell-draw";
import { clearRail, hasEdgeShell, setEdgeShell } from "./edge-shell";
import type { Theme } from "./schema/theme";

type Edit = (fn: (d: Theme) => void, merge?: string) => void;
type Side = "left" | "right";
type From = "top" | "left" | "right";
type Panels = NonNullable<Theme["motion"]>["panels"];

/** In a card on the Quick edit page; bare in the Studio, whose panel is already one. */
const Box = ({ title, bare, children }: { title: string; bare?: boolean; children: ReactNode }) => (bare ? <>{children}</> : <Card title={title}>{children}</Card>);

/** The Edge shell on the Quick edit page: one switch for the whole set, then the few settings people change most. */
export function EdgeShellCard({ t, edit, bare }: { t: Theme; edit: Edit; bare?: boolean }) {
  const on = hasEdgeShell(t), rail = partOf(t, "rail"), dash = partOf(t, "dashboard");
  return (
    <Box title="Edge shell" bare={bare}>
      <Row label="Edge shell" hint="A frame round the screen, a side bar and a dashboard"><Switch label="Edge shell" checked={on} onChange={(v) => edit((d) => { setEdgeShell(d, v); })} describedBy="edge-why" /></Row>
      {!on && <p id="edge-why" className="pt-3 text-[12px] text-ink-3">It starts in this theme's colours. Older versions of CrackedUI can't open a theme that uses it.</p>}
      {on && <>
        {t.edge && <Row label="Frame" hint={`${t.edge.thickness} px`}>
          <Slider label="Frame thickness" min={2} max={24} step={1} value={t.edge.thickness} onChange={(v, m) => edit((d) => { d.edge!.thickness = v; clearRail(d); }, m)} className="w-40" />
        </Row>}
        {rail && <Row label="Side bar"><Segmented<Side> name="Side bar position" value={rail.props.side} options={[{ v: "left", label: "Left" }, { v: "right", label: "Right" }]}
          onChange={(v) => edit((d) => { const r = partOf(d, "rail")!; r.props.side = v; r.frame = { ...r.frame, anchor: `center-${v}` }; clearRail(d); })} /></Row>}
        {dash && <Row label="Dashboard opens from"><Segmented<From> name="Dashboard opens from" value={dash.props.edge} options={[{ v: "top", label: "Top" }, { v: "left", label: "Left" }, { v: "right", label: "Right" }]}
          onChange={(v) => edit((d) => { const p = partOf(d, "dashboard")!; p.props.edge = v; p.frame = { ...p.frame, anchor: v === "top" ? "top-center" : `center-${v}` }; })} /></Row>}
        {t.motion && <Row label="Panels move"><Segmented<Panels> name="How panels move" value={t.motion.panels} options={[{ v: "spring", label: "Spring" }, { v: "glide", label: "Glide" }, { v: "still", label: "Still" }]}
          onChange={(v) => edit((d) => { d.motion!.panels = v; })} /></Row>}
        <p className="pt-3 text-[12px] text-ink-3">Open the dashboard from the small bar on the preview's edge. Esc closes it.</p>
      </>}
    </Box>
  );
}
