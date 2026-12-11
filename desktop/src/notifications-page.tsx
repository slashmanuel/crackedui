import { Row, Switch } from "./preview";
import { PartPage } from "./parts";
import { Shown, useStyle } from "./shell-parts";
import { partOf } from "./shell-draw";
import type { Theme } from "./schema/theme";
import type { Edit } from "./studio";

/*
 * The notification panel's page (format 6), made like the Quick settings and Start pages: one switch adds or removes the part
 * (shell-parts.tsx keeps its settings for switching it back on), the calendar and the colours are the part's own style.
 */
function NotificationsInspector({ t, edit }: { t: Theme; edit: Edit }) {
  const n = partOf(t, "notifications");
  const { set, colour, corners } = useStyle(t, edit, "notifications");
  if (!n) return <Shown type="notifications" name="Show the notification panel" on={false} edit={edit} />;
  return (
    <>
      <Shown type="notifications" name="Show the notification panel" on edit={edit} />
      <Row label="Show the calendar"><Switch label="Show the calendar in the notification panel" checked={n.props.showCalendar} onChange={(v) => set((x) => { x.props.showCalendar = v; })} /></Row>
      {colour("background", "Background", "Notification panel")}
      {colour("accent", "Accent", "Notification panel")}
      {colour("text", "Text", "Notification panel")}
      {corners("Notification panel", 32)}
    </>
  );
}

export const NotificationsPage = () => (
  <PartPage id="notifications" title="Notification panel" Inspector={NotificationsInspector} open="notifications"
    about="A notification panel the app draws itself, opened from the taskbar clock: a calendar if you want one, and its colours."
    notes={["The preview shows it open, with sample notifications drawn as shapes. Real notifications come with the desktop app. The Windows panel stays as it is."]}
    onMac={{ windowsOnly: "On a Mac, Notification Centre does this job and stays as it is." }} />
);
