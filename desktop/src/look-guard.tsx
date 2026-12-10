import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { ShieldCheck } from "lucide-react";

/*
 * Look Guard. Windows updates are known to reset the wallpaper, the accent and other parts of a customised desktop, and
 * people only notice later. After each apply the app keeps what Windows showed; when the app opens or comes back into view,
 * it compares, and if something changed it says what and offers to put it back.
 */
export type Part = "wallpaper" | "mode" | "accent";
const NAME: Record<Part, string> = { wallpaper: "wallpaper", mode: "light or dark setting", accent: "accent colour" };
export const partsSaid = (p: Part[]) => {
  const n = p.map((x) => NAME[x]);
  return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
};
/** Sent after an apply or an undo, so the guard checks again at once. */
export const LOOK_CHANGED = "crackedui-look-changed";

export function LookGuard() {
  const [parts, setParts] = useState<Part[]>([]), [said, setSaid] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!isTauri()) return;
    const check = () => { if (document.visibilityState === "visible") invoke<Part[]>("look_drift").then((p) => { const list = Array.isArray(p) ? p : []; setParts(list); if (list.length) setSaid(""); }, () => {}); };
    check();
    window.addEventListener("focus", check);
    window.addEventListener(LOOK_CHANGED, check);
    document.addEventListener("visibilitychange", check);
    return () => { window.removeEventListener("focus", check); window.removeEventListener(LOOK_CHANGED, check); document.removeEventListener("visibilitychange", check); };
  }, []);

  const act = async (cmd: "look_fix" | "look_accept") => {
    setBusy(true);
    try {
      const note = await invoke<string | null>(cmd);
      setParts([]);
      if (cmd === "look_fix") setSaid(note ? `Put back. ${note}` : "Put back.");
    } catch (e) { setSaid(`That didn't work: ${String(e)}.`); }
    setBusy(false);
  };

  if (!parts.length && !said) return null;
  return (
    <div role="status" data-look-guard className="guard-in fixed inset-x-0 bottom-4 max-sm:bottom-[76px] z-30 mx-auto flex w-[min(640px,calc(100vw-2rem))] flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] text-ink shadow-2xl backdrop-blur-xl">
      <ShieldCheck size={16} aria-hidden className="shrink-0 text-accent" />
      {parts.length ? (
        <>
          <p className="min-w-0 flex-1 basis-60">Your {partsSaid(parts)} changed since you applied your theme. A Windows update or a change in Settings can do that.</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act("look_fix")}>Put it back</button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act("look_accept")}>Keep it as it is</button>
          </div>
        </>
      ) : (
        <>
          <p className="min-w-0 flex-1">{said}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setSaid("")}>OK</button>
        </>
      )}
    </div>
  );
}
