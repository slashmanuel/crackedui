import { Link } from "react-router";
import { byId, forOs, REACH, reachHint } from "./modules";
import { Header } from "./pages";
import { useDraft } from "./theme-state";
import { Preview, Stage } from "./preview";
import { EditBar } from "./edit-bar";
import { INSPECTORS, type Edit } from "./studio";
import type { Popup } from "./shell-draw";
import type { Theme } from "./schema/theme";
import type { ReactNode } from "react";
import { Monitor } from "lucide-react";
import { useOs } from "./computer";
import { ScheduleSection } from "./wall-schedule-ui";

/*
 * Pages for one part of the theme (Dock, Wallpaper, Widgets): a large preview and only that part's settings.
 * They edit the same draft as the Studio, with the same undo, redo and save, so nothing here is a second copy of anything.
 */
// `about` says what the page does today; the module list's own text describes the finished module
// onMac: what's different when the Dashboard says this is for a Mac. windowsOnly names what a Mac uses instead; its preview is then
// drawn as on Windows, where the part exists. notes replace the Windows notes there.
export type OnMac = { windowsOnly?: string; notes?: string[] };
export function PartPage({ id, title, about, notes, Inspector, open, onMac }: { id: string; title: string; about: string; notes: string[]; Inspector: (p: { t: Theme; edit: Edit }) => ReactNode; open?: Popup; onMac?: OnMac }) {
  const m = byId(id)!, t = useDraft((s) => s.draft), edit = useDraft((s) => s.edit);
  const mac = useOs() === "mac", winOnly = mac && onMac?.windowsOnly, shown = mac && onMac?.notes ? onMac.notes : notes;
  return (
    <>
      <Header m={m}>
        <p className="mt-0.5 text-ink-2">{about}</p>
      </Header>
      <div className="@container space-y-4 px-8 py-6">
        <EditBar />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @3xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="stage-col @3xl:sticky @3xl:top-6 @3xl:self-start">
            <Stage><Preview t={t} open={open} os={winOnly ? "windows" : undefined} /></Stage>
          </div>
          {/* settings straight after the preview, notes after them: on one column the switch isn't a screen further down */}
          <div className="space-y-3">
            {winOnly && (
              <p data-windows-only className="flex gap-2.5 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] text-ink-2">
                <Monitor size={15} aria-hidden className="mt-0.5 shrink-0 text-accent" />
                <span><span className="font-semibold text-ink">Windows only.</span> {onMac!.windowsOnly} The preview shows it as on Windows, for anyone who uses this theme there.</span>
              </p>
            )}
            <section aria-label={`${title} settings`} className="rounded-xl border border-line bg-surface p-5 shadow-[var(--edge)]">
              <h2 className="mb-3 text-[13px] font-semibold text-ink-2">{title}</h2>
              <Inspector t={t} edit={edit} />
            </section>
            <ul className="space-y-1 text-[12px] text-ink-3">
              {(() => { const os = mac && !winOnly ? "mac" : "windows", reach = forOs(m, os).reach; // a Windows-only page reads as on Windows
                return <li><span className="font-medium text-ink-2">{REACH[reach].label}.</span> {reachHint(reach, os)}</li>; })()}
              {shown.map((n) => <li key={n}>{n}</li>)}
              <li><Link to="/studio" className="text-accent underline-offset-2 hover:underline">Open the Studio</Link> to edit every part on one canvas.</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}

export const DockPage = () => (
  <PartPage id="dock" Inspector={INSPECTORS.dock} title="Dock"
    onMac={{ notes: ["On a Mac, Apple's Dock stays, with its own glass and icons, so the preview draws it that way. The preview puts it where your theme says and at its icon size, to show how the desktop fits around it. The colours here are for Windows."] }} about="The app's own dock: where it sits, icon size, gap from the edge, auto-hide and colours." notes={["Growing icons only shows in View full size. The space between icons needs a newer theme format, so it isn't here yet."]} />
);

// the time-of-day settings live on this page only; the Studio's wallpaper settings stay as they were
const WallpaperSettings = (p: { t: Theme; edit: Edit }) => <><INSPECTORS.wallpaper {...p} /><ScheduleSection /></>;
export const WallpaperPage = () => (
  <PartPage id="wallpaper" Inspector={WallpaperSettings} title="Wallpaper" about="The picture behind your desktop and how it fills the screen."
    notes={["One picture for your main screen. Different pictures per monitor come with the desktop app."]} />
);

