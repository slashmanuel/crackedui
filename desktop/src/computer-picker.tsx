import { Laptop, Monitor } from "lucide-react";
import { hereOs, OS_INFO, useComputer, type Os } from "./computer";
import { Segmented } from "./preview";

const ICON = { windows: Monitor, mac: Laptop };
const ORDER: Os[] = ["windows", "mac"];

/**
 * Which system the previews are drawn for, as a small switch: it starts on the computer the app runs on, the way most apps
 * handle a platform choice, and one click changes it. The line beside it says what that system keeps as it is.
 */
export function ComputerPicker() {
  const picked = useComputer((s) => s.os), set = useComputer((s) => s.set), here = hereOs(), os = picked ?? here;
  return (
    <div role="group" aria-labelledby="pc-on-h" aria-describedby="pc-on-why" className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span id="pc-on-h" className="text-[13px] font-medium text-ink-2">Preview as</span>
      <Segmented<Os> name="Preview as" value={os} options={ORDER.map((o) => ({ v: o, label: OS_INFO[o].name, icon: ICON[o] }))} onChange={set} />
      <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-3">{OS_INFO[here].name} is this computer</span>
      <p id="pc-on-why" className="min-w-0 basis-full text-[12px] leading-relaxed text-ink-3">
        <span className="sr-only">Drawn as on {os === "mac" ? "a Mac" : "Windows"}{os === here ? ", this computer" : ""}. </span>{OS_INFO[os].line} {OS_INFO[os].keeps}
      </p>
    </div>
  );
}
