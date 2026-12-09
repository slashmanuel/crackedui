import { Check, Globe, ImageOff, Link2, Pin } from "lucide-react";
import type { Theme } from "./schema/theme";
import { inside } from "./inside";
import { useOs } from "./computer";
import { knownPicture, usePictures } from "./pictures";

const WIN_ONLY = ["Start panel", "Quick settings", "Launcher"];
const PIN_RULE = "Importing a theme file always leaves pinned apps out, so a theme from someone else can't start programs.";
const CUT_RULE = "Importing a theme file brings them in switched off. Each one shows where it goes and works only after you turn it on.";

/** What a theme holds, what it can't do and what it leaves to Windows. The same block for templates, saved and imported themes. */
export function WhatsInside({ t, id }: { t: Theme; id: string }) {
  const mac = useOs() === "mac", s = inside(t), keeps = mac ? "Your Mac keeps its own." : "Windows keeps its own.", item = "flex gap-2", tick = <Check size={14} aria-hidden className="mt-0.5 shrink-0 text-ok" />;
  const alone = mac ? s.leavesAlone.filter((n) => !WIN_ONLY.includes(n)) : s.leavesAlone; // a Mac has none of these to keep
  const ready = usePictures((p) => p.ready), wall = t.assets.find((a) => a.id === t.displays[0].wallpaper.asset);
  usePictures((p) => p.items); // redraw when a picture is added or deleted
  const lost = ready && wall && !knownPicture(wall.sha256) ? wall.file : null;
  return (
    <section aria-labelledby={id} className="space-y-3 text-[13px]">
      <h3 id={id} className="text-[13px] font-semibold text-ink-2">What's inside</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-ink-3">Parts</dt>
        <dd className="min-w-0 text-ink">{s.parts.join(", ")}</dd>
        <dt className="text-ink-3">Files</dt>
        <dd className="min-w-0 text-ink">{s.files.join(", ")}{s.unused ? `, and ${s.unused} listed file${s.unused === 1 ? "" : "s"} it doesn't use` : ""}</dd>
        {alone.length > 0 && <>
          <dt className="text-ink-3">Leaves alone</dt>
          <dd className="min-w-0 text-ink-2">{alone.join(", ")}. {keeps}</dd>
        </>}
      </dl>
      <ul className="space-y-1.5 text-ink-2">
        <li className={item}>{tick}<span>No scripts or code. A theme holds only settings and the names of its files, and the app refuses a file with anything else in it.</span></li>
        <li className={item}>{tick}<span>Doesn't go online by itself. Its files are named, never fetched from a web address.</span></li>
        <li className={item}>{s.pins ? <Pin size={14} aria-hidden className="mt-0.5 shrink-0 text-ink-3" /> : tick}<span>{s.pins ? `${s.pins} pinned app${s.pins === 1 ? "" : "s"}, which open${s.pins === 1 ? "s a program" : " programs"} on this computer. ` : "No pinned apps. "}{PIN_RULE}</span></li>
        {(s.opens > 0 || s.links > 0) && <li className={item}><Link2 size={14} aria-hidden className="mt-0.5 shrink-0 text-ink-3" /><span>{`${s.opens + s.links} desktop shortcut${s.opens + s.links === 1 ? "" : "s"}: `}{[s.opens ? `${s.opens} to programs or folders on this computer` : "", s.links ? `${s.links} to web pages` : ""].filter(Boolean).join(" and ")}. {CUT_RULE}</span></li>}
        {lost && <li className={item}><ImageOff size={14} aria-hidden className="mt-0.5 shrink-0 text-warn" /><span>Its picture, {lost}, isn't on this computer, so the background colour shows. Add it in Files, or pick another wallpaper.</span></li>}
        {s.webSearch && <li className={item}><Globe size={14} aria-hidden className="mt-0.5 shrink-0 text-ink-3" /><span>Its launcher has web search on, so what you type there can be searched online.</span></li>}
      </ul>
    </section>
  );
}
