import { px } from "./frame";
import { bar, icon, panel } from "./shell-draw";
import { Calendar } from "./widgets-draw";
import { resolve, type NotificationsComponent, type Theme } from "./schema/theme";

/*
 * The notification panel (format 6), opened from the taskbar clock as on Windows 11. A few sample notifications drawn as shapes,
 * an icon block and two text bars each, never invented app names or messages; then the month, today marked in the accent colour.
 */
export function Notifications({ t, n, now }: { t: Theme; n: NotificationsComponent; now: Date }) {
  const text = resolve(t, n.style.text), accent = resolve(t, n.style.accent), bg = resolve(t, n.style.background), rad = Number(resolve(t, n.style.radius));
  return (
    <div data-part="notifications" className="flex flex-col" style={{ ...panel(t, n), color: text, gap: px(12) }}>
      <div className="flex items-center justify-between"><span style={bar(px(96), 7, `${text}80`)} /><span style={bar(px(44), 5, `${text}40`)} /></div>
      {[0, 1, 2].map((i) => (
        <div key={i} data-notice className="flex items-start" style={{ gap: px(12), padding: px(12), borderRadius: px(Math.max(4, rad - 4)), background: `${text}0f` }}>
          <span style={{ ...icon(32), borderRadius: px(8), background: i === 0 ? accent : `${text}2e` }} />
          <span className="flex flex-1 flex-col" style={{ gap: px(8), paddingTop: px(3) }}><span style={bar(`${64 - i * 12}%`, 6, `${text}73`)} /><span style={bar(`${92 - i * 16}%`, 4, `${text}40`)} /></span>
          <span style={bar(px(26), 4, `${text}33`)} />
        </div>
      ))}
      {n.props.showCalendar && (
        <div data-calendar style={{ paddingTop: px(12), borderTop: `1px solid ${text}1a` }}>
          <Calendar p={{ kind: "calendar", look: "detailed", weekStart: "monday" }} accent={accent} now={now} bg={bg} />
        </div>
      )}
    </div>
  );
}
