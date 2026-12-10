import { useEffect, useState } from "react";
import { Row, Switch } from "./preview";
import { BUILT_IN, usePictures } from "./pictures";
import { useOs } from "./computer";
import { assetFor, useSlotClock } from "./wall-schedule-hook";
import { SLOT_NAMES, slotsNow, useSchedule } from "./wall-schedule";

/*
 * The time-of-day settings on the Wallpaper page. The picture itself is chosen in wall-schedule-hook.ts, for the preview.
 * Times are typed in the computer's own clock format by the browser's time field, and said back the same way.
 */
const control = "rounded-md border border-control bg-bg px-2 py-1 text-[13px] text-ink";
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const words = (m: number) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function ScheduleSection() {
  const { on, slots, setOn, setTime, setPicture } = useSchedule(), mine = usePictures((s) => s.items), mac = useOs() === "mac";
  const now = useSlotClock(on, slots), [said, setSaid] = useState("");
  const pics = [...BUILT_IN.map((p) => ({ sha: p.asset.sha256, name: p.name })), ...mine.map((p) => ({ sha: p.sha256, name: p.name }))];
  const nameOf = (sha: string) => pics.find((p) => p.sha === sha)?.name;
  const w = slotsNow(slots, now), shown = nameOf(slots[w.now].sha);
  const tomorrow = w.nextAt.getDate() !== now.getDate();
  return (
    <div className="mt-4 border-t border-line pt-4">
      <h3 className="mb-3 text-[13px] font-semibold text-ink-2">By time of day</h3>
      <Row label="Change with the time of day" hint="Off until you turn it on. Up to four pictures, each from its own time.">
        <Switch label="Change the wallpaper with the time of day" checked={on} onChange={setOn} />
      </Row>
      {on && (
        <>
          {SLOT_NAMES.map((name, i) => (
            <Row key={name} label={name}>
              <div className="flex flex-wrap items-center gap-2">
                <TimeField name={name} at={slots[i].at} className={`${control} tabular-nums`} onTime={(at) => {
                  const ok = setTime(i, at);
                  setSaid(ok ? "" : `Another slot already starts at ${words(at)}. Pick a different time.`);
                }} />
                <select aria-label={`${name} wallpaper`} value={slots[i].sha} onChange={(e) => setPicture(i, e.target.value)} className={`${control} max-w-40`}>
                  {!assetFor(slots[i].sha, mine) && <option value={slots[i].sha}>Picture not on this computer</option>}
                  {pics.map((p) => <option key={p.sha} value={p.sha}>{p.name}</option>)}
                </select>
              </div>
            </Row>
          ))}
          <p role="status" className={`text-[12px] text-warn ${said ? "pt-2" : "sr-only"}`}>{said}</p>
          <p role="status" aria-label="Wallpaper schedule" className="border-t border-line pt-3 text-[13px] text-ink">
            {shown ? `Showing now: ${shown} (${SLOT_NAMES[w.now]}).` : `Showing now: the theme's own picture, because ${SLOT_NAMES[w.now]}'s picture isn't on this computer.`}{" "}
            {SLOT_NAMES[w.next]}'s picture from {words(slots[w.next].at)}{tomorrow ? " tomorrow" : ""}.
          </p>
        </>
      )}
      <p className="pt-3 text-[12px] text-ink-3">
        This changes the preview in the app. {mac ? "Applying it to your Mac comes later." : "Apply to Windows is coming with the desktop app."} A living wallpaper moves only while the picture showing is one of the templates' own and Fit is Fill.
      </p>
    </div>
  );
}

/** A slot's start time. It shows what is being typed even while that clashes with another slot (typing the hour first can pass
 *  through one), and goes back to the saved time only when you leave it. */
function TimeField({ name, at, className, onTime }: { name: string; at: number; className: string; onTime: (at: number) => void }) {
  const [text, setText] = useState(hhmm(at));
  useEffect(() => setText(hhmm(at)), [at]); // saved somewhere else, or accepted: show it
  return <input type="time" aria-label={`${name} starts at`} value={text} required className={className} onBlur={() => setText(hhmm(at))}
    onChange={(e) => {
      setText(e.target.value);
      const [h, m] = e.target.value.split(":").map(Number); // empty while it is being typed: nothing to change yet
      if (e.target.value && Number.isFinite(h) && Number.isFinite(m)) onTime(h * 60 + m);
    }} />;
}
