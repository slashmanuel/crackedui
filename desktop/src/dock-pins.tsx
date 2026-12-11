import { useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { AppWindow, Plus } from "lucide-react";
import { PickList } from "./pick-list";
import { dockOf } from "./preview";
import { PinnedApp, type Theme } from "./schema/theme";
import type { Edit } from "./studio";

type StartApp = { name: string; path: string };
const MAX = 24; // the theme format's limit (DockComponent)

/*
 * The dock's apps, in Studio's dock settings: the pinned ones in order, and a search through the Start menu to add more.
 * Only the desktop app can read the Start menu (start_apps). Apps taken off stay in the list, unticked, until you leave,
 * so a slip is one tick away from undone.
 */
export function DockPins({ t, edit }: { t: Theme; edit: Edit }) {
  const pinned = dockOf(t).props.pinned;
  const [gone, setGone] = useState<StartApp[]>([]), [apps, setApps] = useState<StartApp[] | "loading" | null>(null);
  const [q, setQ] = useState(""), [err, setErr] = useState(""), [said, setSaid] = useState({ text: "", n: 0 }), search = useRef<HTMLInputElement>(null);
  if (!isTauri()) return <p className="border-t border-line pt-3 text-[12px] text-ink-3">Pinning apps needs the CrackedUI desktop app, which reads your Start menu. Here the dock shows empty slots.</p>;

  const known = [...pinned, ...gone.filter((g) => !pinned.some((p) => p.path === g.path))];
  const byPath = Object.fromEntries(known.map((a) => [a.path, a]));
  const names = Object.fromEntries(known.map((a) => [a.path, { label: a.name, icon: AppWindow }]));
  const set = (next: string[]) => {
    setGone((g) => [...g.filter((a) => !next.includes(a.path)), ...pinned.filter((p) => !next.includes(p.path) && !g.some((a) => a.path === p.path))]);
    edit((d) => { dockOf(d).props.pinned = next.map((p) => ({ name: byPath[p].name, path: byPath[p].path })); });
  };
  const load = () => {
    setApps("loading"); setErr("");
    // only apps whose name and path pass the theme's own rules, so a pin can never make the theme fail its checks
    invoke<StartApp[]>("start_apps").then((a) => setApps(a.filter((x) => PinnedApp.safeParse(x).success)), (e) => { setApps(null); setErr(String(e)); });
  };
  const add = (a: StartApp) => {
    edit((d) => { dockOf(d).props.pinned.push({ name: a.name, path: a.path }); });
    setGone((g) => g.filter((x) => x.path !== a.path));
    setSaid((s) => ({ text: `${a.name} added to the dock, at the end.`, n: s.n + 1 }));
    search.current?.focus(); // the button pressed leaves the list, so focus goes back to the search, not the top of the page
  };
  const full = pinned.length >= MAX, word = q.trim().toLowerCase();
  const found = Array.isArray(apps) ? apps.filter((a) => !pinned.some((p) => p.path === a.path) && a.name.toLowerCase().includes(word)) : [];

  return (
    <PickList id="dock-pins" title="Pinned apps" hint="Apply the theme to see them in your dock. Each tile shows the app's first letter."
      all={known.map((a) => a.path)} names={names} on={pinned.map((p) => p.path)} set={set} end="at the end"
      gone={(label) => `${label} taken off the dock.`} empty="No apps yet. Add the ones you open most." max={MAX}>
      {apps === null && (
        <button type="button" onClick={load} disabled={full} className="btn btn-secondary btn-sm mt-3"><Plus size={14} aria-hidden />Add an app</button>
      )}
      {apps === "loading" && <p className="mt-3 text-[12px] text-ink-3" role="status">Reading your Start menu…</p>}
      {err && <p className="mt-3 text-[12px] text-ink-2" role="alert">Your Start menu couldn't be read: {err}</p>}
      {Array.isArray(apps) && (
        <div className="mt-3">
          <input ref={search} type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find an app in your Start menu" placeholder="Find an app"
            className="h-8 w-full rounded-md border border-line bg-surface px-2 text-[13px] text-ink" />
          {full && <p className="mt-2 text-[12px] text-ink-3">The dock holds {MAX} apps. Untick one to add another.</p>}
          <ul aria-label="Apps in your Start menu" className="mt-2 max-h-56 space-y-0.5 overflow-auto">
            {found.map((a) => (
              <li key={a.path}>
                <button type="button" onClick={() => add(a)} disabled={full} title={a.path}
                  className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-ink-2 hover:bg-surface-2 disabled:opacity-50">
                  <Plus size={14} aria-hidden className="text-ink-3" /><span className="truncate">{a.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {!found.length && <p className="mt-2 text-[12px] text-ink-3">{word ? `No app in your Start menu matches "${q.trim()}".` : "Every app in your Start menu is already in the dock."}</p>}
        </div>
      )}
      <span role="status" className="sr-only"><span key={said.n}>{said.text}</span></span>
    </PickList>
  );
}
