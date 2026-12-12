import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type KeyboardEvent } from "react";
import { createHashRouter, Link, Navigate, NavLink, Outlet, RouterProvider, useLocation, useNavigation } from "react-router";
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, Search, TriangleAlert, X } from "lucide-react";
import { byId, forOs, MODULES, SECTIONS } from "./modules";
import { usePast } from "./past";
import { useOs } from "./computer";
import { Header, ModulePage } from "./pages";
import { Dashboard, loadWelcome } from "./dashboard";
import { TrialLayer, useTrial } from "./trial";
import { ShortcutsDialog } from "./shortcuts";
import { PaletteGate } from "./palette-gate";
import { GlassThemeSwitch } from "./glass-switch";
import { Cloud } from "./cloud";
import { Assistant } from "./assistant";
import { NavTip, TipText, tipId } from "./nav-tip";
import "./prefs";
import { useDraft, useDraftSaving } from "./theme-state";
import { useWallUrl } from "./pictures";
import { useLibrary } from "./library";
import { byKeyboard, canAnimate, EASE_OUT, reduced } from "./motion";
import { useFlight } from "./save-theme";
import "./App.css";
import { followWallpaper } from "./match-wall";
import { combo, comboSpoken, isMac } from "./keys";
import { installClicks } from "./click-sounds";
import { LookGuard } from "./look-guard";

// under 900 px a full sidebar leaves the page too little room: it starts as icons, and follows the window across that width
const narrow = () => (typeof matchMedia === "function" ? matchMedia("(width < 900px)") : null);

// under 640 px (a phone) even the icon rail is too much: a bar along the bottom takes its place, and Menu opens the whole sidebar as a drawer
const PHONE = "(width < 640px)";
const watchPhone = (on: () => void) => { const mq = typeof matchMedia === "function" ? matchMedia(PHONE) : null; mq?.addEventListener("change", on); return () => mq?.removeEventListener("change", on); };
const usePhone = () => useSyncExternalStore(watchPhone, () => typeof matchMedia === "function" && matchMedia(PHONE).matches);

// sections that fold: Parts is long, Community is pages still to come. The choice is kept; Community starts folded.
const FOLDS = ["Parts", "Community"], FOLD_KEY = "nav-folded";
const foldedAtStart = (): string[] => { try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) ?? "null"); if (Array.isArray(v)) return v.filter((x) => FOLDS.includes(x)); } catch { /* unreadable */ } return ["Community"]; };

function Sidebar({ built, close }: { built: Set<string>; close?: () => void }) { // close: it is the phone's drawer, always full width
  const os = useOs(); // a Mac names some pages its own way (modules.ts, forOs)
  const [q, setQ] = useState("");
  const [wide, setOpen] = useState(() => !narrow()?.matches), open = !!close || wide;
  const chosen = useRef(false); // once you open or close it yourself, the window's width stops deciding
  useEffect(() => {
    const mq = narrow();
    const on = (e: MediaQueryListEvent) => {
      if (chosen.current) return;
      const at = document.activeElement, aside = toggle.current?.closest("aside");
      if (e.matches && aside && (aside.querySelector("label")?.contains(at) || at?.matches("button[aria-controls^='nav-']"))) toggle.current!.focus(); // the search box and the section headings are going away
      setOpen(!e.matches); setQ("");
    };
    mq?.addEventListener("change", on);
    return () => mq?.removeEventListener("change", on);
  }, []);
  const nav = useRef<HTMLElement>(null), toggle = useRef<HTMLButtonElement>(null);
  const applied = usePast((p) => p.items.length > 0); // Desktops you loved shows up once a theme reached the desktop
  const shown = useMemo(() => MODULES.filter((m) => (m.id !== "past" || applied) && m.name.toLowerCase().includes(q.trim().toLowerCase())), [q, applied]);
  const [folded, setFolded] = useState(foldedAtStart);
  const fold = (s: string) => setFolded((f) => { const n = f.includes(s) ? f.filter((x) => x !== s) : [...f, s]; try { localStorage.setItem(FOLD_KEY, JSON.stringify(n)); } catch { /* blocked: still applies now */ } return n; });
  const saved = useLibrary((l) => l.items.length) - useFlight((f) => f.hold), { pathname } = useLocation();

  // the highlight under the open page slides to the next one (180 ms); opened from the keyboard, it jumps
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const p = pill.current, n = nav.current;
    if (!p || !n) return;
    const place = (instant: boolean) => {
      const a = n.querySelector<HTMLElement>('a[aria-current="page"]');
      p.hidden = !a;
      if (!a) return;
      const moved = p.dataset.at !== (a.getAttribute("href") ?? "");
      p.style.transition = instant || reduced() ? "none" : `transform 180ms ${EASE_OUT}`;
      if (moved && !instant && reduced() && canAnimate(p)) p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: EASE_OUT }); // reduced motion: it fades in at the new page
      Object.assign(p.style, { transform: `translateY(${a.offsetTop}px)`, left: `${a.offsetLeft}px`, width: `${a.offsetWidth}px`, height: `${a.offsetHeight}px` });
      p.dataset.at = a.getAttribute("href") ?? "";
    };
    place(byKeyboard() || !p.dataset.at); // the first placement doesn't slide in from the top
    if (typeof ResizeObserver !== "function") return;
    let size = `${n.offsetWidth}x${n.offsetHeight}`; // the observer also reports once at the start, which must not cut the slide short
    const seen = new ResizeObserver(() => { const now = `${n.offsetWidth}x${n.offsetHeight}`; if (now !== size) { size = now; place(true); } }); // the sidebar opening or closing moves every link
    seen.observe(n);
    return () => seen.disconnect();
  }, [pathname, open, shown, folded]);

  // the saved count grows with a small pulse when a theme lands in the library (from the keyboard, it just changes)
  const counted = useRef(saved);
  useLayoutEffect(() => {
    const grew = saved > counted.current, b = nav.current?.querySelector<HTMLElement>("[data-count]");
    counted.current = saved;
    if (!grew || byKeyboard() || !canAnimate(b)) return;
    b.animate(reduced() ? [{ opacity: 0.3 }, { opacity: 1 }] : [{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 220, easing: EASE_OUT });
  }, [saved]);

  // arrow keys move between links and the section headings that fold, Home and End jump to the ends
  const onKey = (e: KeyboardEvent) => {
    const links = [...(nav.current?.querySelectorAll<HTMLElement>("a, button[aria-controls]") ?? [])];
    const i = links.indexOf(document.activeElement as HTMLElement);
    const j = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: links.length - 1 } as Record<string, number>)[e.key];
    if (j === undefined || !links.length) return;
    e.preventDefault();
    links[(j + links.length) % links.length].focus();
  };

  return (
    <aside className={close ? "flex h-full w-full flex-col border-r border-line bg-surface backdrop-blur-2xl" : `flex shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 ${open ? "w-60" : "w-14"}`}>
      <div className="flex h-12 items-center gap-2 px-3">
        {open && <span className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight"><Cloud kind="tile" className="size-6" />QloudUI</span>}
        {close ? <button ref={toggle} onClick={close} aria-label="Close menu" className="ml-auto grid size-11 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"><X size={18} aria-hidden /></button> : <button
          ref={toggle}
          onClick={() => { chosen.current = true; setOpen(!open); setQ(""); }} // the search box hides when collapsed, so its filter must go too
          aria-label={open ? "Collapse sidebar" : "Menu, expand sidebar"} // folded, the icons have no words, so this one says what it is
          aria-expanded={open}
          className={`ml-auto grid place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink ${open ? "size-8" : "h-10 w-9 content-center gap-0.5"}`}
        >
          {open ? <PanelLeftClose size={17} /> : <><PanelLeftOpen size={17} aria-hidden /><span aria-hidden className="text-[12px] leading-none">Menu</span></>}
        </button>}
      </div>
      {open && (
        <label className="mx-3 mb-2 flex items-center gap-2 rounded-md border border-control bg-bg px-2.5 py-1.5 text-ink-3 focus-within:border-accent">
          <Search size={15} aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); nav.current?.querySelector("a")?.focus(); } }}
            placeholder="Find a page"
            aria-label="Find a page"
            className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3"
          />
          <button type="button" onClick={() => { close?.(); dispatchEvent(new Event("open-palette")); }} title={`Search everything (${combo("Ctrl", "K")})`} aria-label={`Search everything, ${comboSpoken("Ctrl", "K")}`}
            className="inline-flex h-6 shrink-0 items-center rounded border border-control px-1 text-[12px] leading-none text-ink-3 hover:border-accent hover:text-ink">{isMac() ? "⌘K" : "Ctrl K"}</button>
        </label>
      )}
      <nav ref={nav} onKeyDown={onKey} aria-label="Pages" className="relative flex-1 overflow-y-auto px-2 pb-3">
        <span ref={pill} aria-hidden data-pill className="pointer-events-none absolute top-0 left-0 rounded-md bg-[color-mix(in_oklab,var(--accent-fill)_16%,var(--surface-2))] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_24%,transparent)]" />
        {SECTIONS.map((s) => {
          const all = shown.filter((m) => m.section === s);
          if (!all.length) return null;
          // folded (only with the full sidebar and no search): the page you're on still shows, so you never lose your place
          const shut = open && !q && FOLDS.includes(s) && folded.includes(s), items = shut ? all.filter((m) => pathname === `/${m.id}`) : all;
          return (
            <div key={s} className="mt-3 first:mt-1">
              {open && (FOLDS.includes(s) && !q
                ? <button type="button" onClick={() => fold(s)} aria-expanded={!shut} aria-controls={`nav-${s}`} aria-label={shut ? `${s}, ${all.length} pages` : s}
                    className="group flex w-full items-center gap-1 rounded-md px-2 pb-1 text-left text-[12px] leading-4 font-semibold uppercase tracking-wider text-ink-3 hover:text-ink-2">
                    {s}<ChevronRight size={12} aria-hidden className={`transition-transform duration-150 ${shut ? "" : "rotate-90"}`} />
                    {shut && <span className="ml-auto font-normal normal-case tracking-normal tabular-nums">{all.length}</span>}
                  </button>
                : <p aria-hidden className="px-2 pb-1 text-[12px] leading-4 font-semibold uppercase tracking-wider text-ink-3">{s}</p>)}
              <ul id={`nav-${s}`} aria-label={s} hidden={!items.length}>
                {items.map((m) => (
                  <li key={m.id}>
                    <NavLink
                      to={`/${m.id}`}
                      data-module={m.id}
                      aria-describedby={tipId(m.id)}
                      onClick={close} // in the drawer, the page you're already on closes it too
                      aria-label={open ? undefined : m.id === "themes" && saved > 0 ? `${forOs(m, os).name}, ${saved} saved` : forOs(m, os).name} // "not built yet" comes from the description, once
                      className={({ isActive }) =>
                        `relative flex items-center gap-2.5 rounded-md px-2 ${close ? "min-h-11 text-[14px]" : "py-1.5 text-[13px]"} ${isActive ? "font-medium text-ink [&>svg]:text-accent" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`
                      }
                    >
                      <m.icon size={16} aria-hidden className="shrink-0" />
                      {open && <span className="truncate">{forOs(m, os).name}</span>}
                      {open && !built.has(m.id) && <span className="ml-auto text-[12px] leading-4 text-ink-3"><span className="sr-only">, </span>Coming soon</span>}
                      {m.id === "themes" && saved > 0 && (open
                        ? <span data-count className="ml-auto rounded-full bg-surface-2 px-1.5 text-[12px] leading-4 tabular-nums text-ink-2"><span className="sr-only">, </span>{saved}<span className="sr-only"> saved</span></span>
                        : <span data-count aria-hidden className="absolute top-0 right-0 min-w-4 rounded-full border border-line bg-surface-2 px-1 text-center text-[12px] leading-4 tabular-nums text-ink">{saved}</span>)}
                    </NavLink>
                    <TipText id={m.id} soon={!built.has(m.id)} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        <NavTip nav={nav} built={built} />
        <p role="status" className="px-2 pt-2 text-[13px] text-ink-3 empty:hidden">{shown.length ? "" : `Nothing called "${q}". Try another word.`}</p>
      </nav>
      <div className={`flex items-center border-t border-line py-4 ${open ? "justify-between px-4" : "justify-center"}`}>
        {open && <span className="text-[12px] text-ink-3">Appearance</span>}
        <GlassThemeSwitch compact={!open} />
      </div>
    </aside>
  );
}

// the phone's bar: the four places people go most, and Menu for the rest (the sidebar, as a drawer)
const TABS = ["dashboard", "customize", "studio", "themes"] as const;
function PhoneBar({ menu, onMenu }: { menu: boolean; onMenu: () => void }) {
  const os = useOs(); // a Mac names some pages its own way (modules.ts, forOs)
  const saved = useLibrary((l) => l.items.length) - useFlight((f) => f.hold);
  return (
    <nav aria-label="Main" className="phone-bar fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface px-1 backdrop-blur-2xl">
      {TABS.map((id) => {
        const m = byId(id)!;
        return (
          <NavLink key={id} to={`/${id}`} aria-label={id === "themes" && saved > 0 ? `${forOs(m, os).name}, ${saved} saved` : undefined} className="phone-tab">
            <span className="phone-ico"><m.icon size={20} aria-hidden />{id === "themes" && saved > 0 && <span aria-hidden className="phone-count">{saved}</span>}</span>
            <span>{forOs(m, os).name}</span>
          </NavLink>
        );
      })}
      <button type="button" onClick={onMenu} aria-haspopup="dialog" aria-expanded={menu} className="phone-tab">
        <span className="phone-ico"><Menu size={20} aria-hidden /></span><span>Menu</span>
      </button>
    </nav>
  );
}

function Backdrop() {
  const wallpaper = useWallUrl(useDraft((s) => s.draft), true); // blurred and dimmed behind the app: the small copy looks the same
  // keyed by file: a new wallpaper mounts a fresh layer that fades in
  return <div aria-hidden className="backdrop">{wallpaper && <div key={wallpaper} style={{ backgroundImage: `url(${wallpaper})` }} />}</div>;
}

/** Ctrl+Z and Ctrl+Y undo and redo theme changes on every page. Text fields keep their own undo. */
function useUndoKeys() {
  const [said, setSaid] = useState({ text: "", n: 0 });
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || useTrial.getState().open || document.querySelector('[aria-modal="true"], dialog[open]')) return; // a trial, dialog or the phone's menu is in front
      if ((e.target as HTMLElement).matches?.('input[type="text"], input[type="number"], input[type="search"], input:not([type]), textarea, [contenteditable="true"]')) return;
      const k = e.key.toLowerCase(), s = useDraft.getState();
      const which = k === "z" && !e.shiftKey ? "back" : k === "y" || (k === "z" && e.shiftKey) ? "forward" : null;
      if (!which) return;
      e.preventDefault();
      if (!(which === "back" ? s.past : s.future).length) return setSaid((x) => ({ text: which === "back" ? "Nothing to undo." : "Nothing to redo.", n: x.n + 1 }));
      s[which]();
      if (!document.querySelector("[data-change-toast]")) setSaid((x) => ({ text: which === "back" ? "Undone." : "Redone.", n: x.n + 1 })); // an editing page's note names it
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return said;
}

function Shell() {
  const os = useOs(); // a Mac names some pages its own way (modules.ts, forOs)
  const said = useUndoKeys();
  useEffect(() => followWallpaper(), []); // "Match the wallpaper": a new wallpaper brings its accent, from any page
  useEffect(() => installClicks(), []); // soft click sounds for every control, from one listener
  const busy = useNavigation().state === "loading"; // a page opened for the first time is still arriving
  const { pathname } = useLocation(), last = useRef("");
  const phone = usePhone(), [menu, setMenu] = useState(false), drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!phone) setMenu(false); }, [phone]); // turned past 640 px with it open: the dialog is gone, so it mustn't come back by itself
  useEffect(() => { // the drawer is a modal dialog: the page behind can't be reached, Escape closes it, focus goes back to Menu
    const d = drawer.current;
    if (menu && d && !d.open) d.showModal?.();
    if (!menu && d?.open) d.close();
  }, [menu, phone]);
  useEffect(() => { const m = byId(pathname.slice(1)); if (m) document.title = `${forOs(m, os).name} · QloudUI`; }, [os]); // eslint-disable-line react-hooks/exhaustive-deps -- picking Mac or Windows renames the tab too
  useEffect(() => {
    if (drawer.current?.open) drawer.current.close(); // a page picked in the drawer: it closes first, so the new page's title can take focus
    setMenu(false);
    const m = byId(pathname.slice(1));
    document.title = m ? `${forOs(m, os).name} · QloudUI` : "QloudUI";
    const was = last.current;
    last.current = pathname;
    if (!was || was === "/" || was === pathname) return; // opening the app (and its jump from / to the Dashboard) isn't a page change
    // a new page: focus its title, so a screen reader says where you are and Tab starts from the top, as after a page load
    document.querySelector<HTMLElement>("main h1")?.focus();
  }, [pathname]);
  const built = useMemo(() => new Set(routes[0].children.map((c) => c.path).filter((p): p is string => !!p && p !== ":id")), []);
  return (
    <div className="flex h-full">
      <span role="status" className="sr-only"><span key={said.n}>{said.text}</span></span>
      <Backdrop />
      {phone
        ? <dialog ref={drawer} aria-label="Menu" className="phone-drawer" onClose={() => setMenu(false)} onClick={(e) => { if (e.target === drawer.current) setMenu(false); }}>{/* a press beside the drawer closes it */}
            <Sidebar built={built} close={() => setMenu(false)} />
          </dialog>
        : <Sidebar built={built} />}
      <PaletteGate built={built} />
      <TrialLayer />
      <ShortcutsDialog />
      {busy && <div aria-hidden className="page-loading fixed inset-x-0 top-0 z-40 h-0.5 bg-accent" />}
      <main aria-busy={busy} className="relative min-w-0 flex-1 overflow-y-auto">
        <NotSaving />
        <LookGuard />
        <div className="mx-auto w-full max-w-[1680px]">{/* one left edge for every page: a text page keeps 1120 px for its lines, a page with the stage takes the rest */}
          <div className={`mx-auto max-w-[1120px] has-[.stage-col]:max-w-none ${pathname === "/ai" ? "max-sm:pb-20" : "pb-28 max-sm:pb-44"}`}><Outlet /></div>
        </div>{/* room at the end so the cloud never covers the last line; on Qloudy Agent the cloud sits in the page */}
      </main>
      {phone && <PhoneBar menu={menu} onMenu={() => setMenu(true)} />}
      <Assistant />
    </div>
  );
}

/** Storage is full or blocked: say so while it lasts, and offer a way to keep the theme. */
function NotSaving() {
  return useDraftSaving((s) => s.ok) ? null : <NotSavingCard />; // a fresh card each time, so an old "Copied." never shows
}
function NotSavingCard() {
  const draft = useDraft((s) => s.draft), [said, setSaid] = useState<"" | "copied" | "blocked">("");
  const copy = () => Promise.resolve().then(() => navigator.clipboard.writeText(JSON.stringify(draft, null, 2) + "\n")).then(() => setSaid("copied"), () => setSaid("blocked"));
  // floats over the page instead of pushing it down: the first failed save often comes mid-drag
  return (
    <div role="alert" data-not-saving className="fixed inset-x-0 bottom-4 max-sm:bottom-[76px] z-30 mx-auto flex w-[min(640px,calc(100vw-2rem))] flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-warn/50 bg-surface px-4 py-3 text-[13px] text-ink shadow-2xl backdrop-blur-xl">
      <TriangleAlert size={16} aria-hidden className="shrink-0 text-warn" />
      <p className="min-w-0 flex-1">Your changes aren't being saved. The app's storage on this computer is full or blocked, so they will be lost when you close it.</p>
      <button onClick={copy} className="btn btn-secondary">Copy as text</button>
      {said && <p className="w-full text-[12px] text-ink-2">{said === "copied" ? "Copied. Paste it into a file to keep it." : <>Copying was blocked. <Link to="/devtools" className="text-accent underline">Developer tools</Link> shows the file to select and copy.</>}</p>}
    </div>
  );
}

/** While a page opened straight from an address loads: its real header, so nothing moves when the rest arrives. */
function PageLoading() {
  const m = byId(useLocation().pathname.slice(1));
  return m ? <Header m={m} standIn><p className="mt-0.5 text-ink-2">{m.about}</p></Header> : null;
}
/** When a page's file can't be fetched (or the page breaks): a way out, inside the app, with the sidebar still there. */
function PageError() {
  const m = byId(useLocation().pathname.slice(1)), Title = m ? "p" : "h1";
  return (
    <>
      {m && <Header m={m} />}
      <div role="alert" className="px-8 py-8">
        <Title className="text-[15px] font-semibold text-ink">{m ? `${m.name} didn't load.` : "This page didn't load."}</Title>
        <p className="mt-1 max-w-[60ch] text-[13px] text-ink-2">Try again. If it keeps happening, restart QloudUI.</p>
        <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
          <button onClick={() => location.reload()} className="btn btn-primary">Try again</button>
          {m?.id !== "dashboard" && <Link to="/dashboard" className="btn btn-secondary">Go to the Dashboard</Link>}
        </div>
      </div>
    </>
  );
}
/** A page that's its own file, fetched the first time it's opened. Clicking to it keeps the current page up until it arrives. */
const page = (load: () => Promise<ComponentType>) => ({ lazy: () => load().then((Component) => ({ Component })), HydrateFallback: PageLoading, ErrorBoundary: PageError });

export const routes = [
  {
    path: "/",
    element: <Shell />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: "dashboard", element: <Dashboard />, loader: loadWelcome, HydrateFallback: PageLoading, ErrorBoundary: PageError },
      { path: "guide", ...page(() => import("./guide").then((m) => m.GuidePage)) },
      { path: "settings", ...page(() => import("./settings").then((m) => m.SettingsPage)) },
      { path: "customize", ...page(() => import("./customize").then((m) => m.QuickCustomize)) },
      { path: "mix", ...page(() => import("./mix-page").then((m) => m.MixPage)) },
      { path: "studio", ...page(() => import("./studio").then((m) => m.Studio)) },
      { path: "themes", ...page(() => import("./themes").then((m) => m.ThemesPage)) },
      { path: "devtools", ...page(() => import("./devtools").then((m) => m.DevTools)) },
      { path: "typography", ...page(() => import("./typography").then((m) => m.TypographyPage)) },
      { path: "ai", ...page(() => import("./ai").then((m) => m.AiPage)) },
      { path: "assets", ...page(() => import("./assets").then((m) => m.AssetsPage)) },
      { path: "market", ...page(() => import("./market").then((m) => m.MarketPage)) },
      { path: "profile", ...page(() => import("./profile").then((m) => m.ProfilePage)) },
      { path: "dock", ...page(() => import("./parts").then((m) => m.DockPage)) },
      { path: "wallpaper", ...page(() => import("./parts").then((m) => m.WallpaperPage)) },
      { path: "system", ...page(() => import("./system-page").then((m) => m.SystemPage)) },
      { path: "apply", ...page(() => import("./apply-here").then((m) => m.ApplyHerePage)) },
      { path: "past", ...page(() => import("./past-page").then((m) => m.PastPage)) },
      { path: "widgets", ...page(() => import("./widgets").then((m) => m.WidgetsPage)) },
      { path: "layouts", ...page(() => import("./layouts-page").then((m) => m.LayoutsPage)) },
      { path: "taskbar", ...page(() => import("./shell-parts").then((m) => m.TaskbarPage)) },
      { path: "launcher", ...page(() => import("./shell-parts").then((m) => m.LauncherPage)) },
      { path: "start", ...page(() => import("./shell-parts").then((m) => m.StartPage)) },
      { path: "tray", ...page(() => import("./shell-parts").then((m) => m.TrayPage)) },
      { path: "island", ...page(() => import("./island-page").then((m) => m.IslandPage)) },
      { path: "notifications", ...page(() => import("./notifications-page").then((m) => m.NotificationsPage)) },
      { path: "windows", ...page(() => import("./shell-parts").then((m) => m.WindowsPage)) },
      { path: "cursor", ...page(() => import("./cursor-sounds").then((m) => m.CursorPage)) },
      { path: "sounds", ...page(() => import("./cursor-sounds").then((m) => m.SoundsPage)) },
      { path: "desktop", ...page(() => import("./desktop").then((m) => m.DesktopPage)) },
      { path: "shortcuts", ...page(() => import("./desktop").then((m) => m.ShortcutsPage)) },
      { path: ":id", element: <ModulePage />, ErrorBoundary: PageError }, // already in the startup file, with the header
    ],
  },
];
const router = createHashRouter(routes);

export default function App() {
  return <RouterProvider router={router} />;
}
