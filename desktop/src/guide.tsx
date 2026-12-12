import { Link } from "react-router";
import { FileDown, Keyboard, MessageCircle, Search } from "lucide-react";
import { byId, forOs, MODULES, REACH, SECTIONS, type Reach } from "./modules";
import { useOs } from "./computer";
import { Card, Header } from "./pages";
import { TEMPLATES } from "./schema/theme";
import { shippedWall } from "./pictures";
import { wallOf } from "./preview";
import { Cloud, PremiumCloud } from "./cloud";
import { useStanding, type Standing } from "./premium";
import { connected } from "./community";
import { Key } from "./shortcuts";

/*
 * How to use QloudUI: a first-theme walk-through, the keys that work everywhere, what the reach labels mean,
 * and one line on how to use every page. Names and icons come from MODULES, so a renamed page stays right here.
 * HOW must hold a line for every page that is built: guide.test.tsx fails when a new page has none.
 */
export const HOW: Record<string, string> = {
  dashboard: "Shows the theme you're working on and the templates to start from. On the template grid, the arrow keys preview a template, Enter tries it full size for 15 seconds and Space or a click switches to it. What's inside lists everything the theme holds.",
  customize: "A fast way to change a template: accent colour, wallpaper, dock and clock, with the preview beside them. Save to library keeps the result.",
  studio: "The wallpaper, dock, clock, colours and fonts on one canvas. Click a part in the preview to select it, change it in the inspector, and drag it or move it with the arrow keys. The other parts have their own pages.",
  ai: "Chat with the cloud to change your theme or find a page, in short phrases like \"dock on the left\" or \"make it pink\". Out of the box it runs on this computer and needs no account. Making new wallpapers, icons and themes with AI will come with Qloudy Premium.",
  desktop: "Turn on the icon grid, then pick the corner it starts from, the icon size and spacing, the label colour and a tint over the wallpaper.",
  shortcuts: "Add a shortcut with a name and where it goes: an app, a folder, a web page or a page of QloudUI. Give it an icon and a Ctrl+Alt+Shift hotkey if you want. For now they show in the preview, and opening them comes with the desktop app. App, folder and web page shortcuts in a theme someone sends you arrive switched off.",
  taskbar: "A taskbar the app draws: its edge, height, icons and colours. The Windows taskbar stays as it is.",
  dock: "Where the dock sits, its icon size and gap from the edge, auto-hide and colours.",
  launcher: "The key that will open the search box, its size, how many results it lists and its colours. The preview shows it open, and searching comes with the desktop app.",
  start: "Apps per row, size, recent files and colours of the app's own start panel. The Windows Start menu stays as it is.",
  tray: "Where Quick settings opens, which buttons it shows and in what order, what's playing, and its colours.",
  island: "Add a small pill at the top of the screen. Pick whether it reacts to music, volume and battery, whether it grows when pointed at, how far down it sits, and its colours.",
  notifications: "A panel that opens from the taskbar clock: sample notifications drawn as shapes, a calendar if you want one, and its colours. The Windows panel stays as it is.",
  layouts: "Pick a way to arrange windows, such as Side by side or Three columns, and the preview fills it with sample windows. Each one says when its windows get too narrow on the screen picked under the preview, and the page lists the Windows keys that snap windows today.",
  windows: "The border colour and corners of the app's own windows. Other apps keep their usual look.",
  cursor: "Add .cur and .ani files, then pick one for each pointer, such as the arrow or the busy pointer.",
  wallpaper: "The picture behind the desktop in the preview, and how it fills the screen. Your own pictures come from Files.",
  system: "Choose light or dark for Windows and for apps, an accent colour, and a lock screen picture. Windows draws these itself, so the desktop preview doesn't show them. Apply to my PC puts the wallpaper, light or dark and the accent on Windows; the lock screen needs the QloudUI app. Save for Windows downloads the same kind of file for another PC.",
  market: "Anyone can browse the newest themes people published and install any of them; each goes through the same checks as a file you open. Publishing the theme you're editing needs a free account, and it goes without its pinned apps.",
  profile: "Sign in with a code sent to your email, pick the name people see, and find the themes you've published. Anyone can open your profile from a Marketplace card.",
  apply: "Shows your screen after Apply and what changes, then puts the theme on Windows. On the website it saves a file Windows applies when you open it; the QloudUI app applies it at once and keeps your old look so you can put it back.",
  past: "Shows up once you apply a theme. Lists the 3 themes you applied before the one on your desktop, each with Switch back, and your own look from before QloudUI.",
  mix: "Pick a template for each row: wallpaper, colours, font, dock and clock. The preview shows the mix as you go. Use this mix makes it your theme; Surprise me picks for you.",
  typography: "The font for the text the app draws, shown in the preview. Menus and windows keep the Windows font.",
  sounds: "Add .wav files, then pick one for each moment: a click, a panel opening or closing, a notification.",
  widgets: "Pick a kind, such as Clock, Weather or Note, then one of its looks, and the widget appears in the preview. From a link adds a widget someone shared.",
  assets: "Add your own JPEG, PNG or WebP pictures with the button or by dropping them on the page, then use one as your wallpaper. Delete one and Undo brings it back while you're still on the page.",
  themes: "Save the theme you're working on, then open, rename or duplicate saved ones and see what changed between versions. Export a theme to share it, or import one someone sent you.",
  settings: "Light or dark appearance, Effects (Light helps slower computers), every keyboard shortcut, what the app keeps on this computer, and Copy diagnostics for a bug report.",
  devtools: "Read-only views of the theme file and the shared styles it uses. Paste or drop a theme file to check it the way an import would.",
};

/** The same help where a Mac does it differently, for someone who picked Mac on the Dashboard. */
const HOW_MAC: Record<string, string> = {
  apply: "Shows your Mac after Apply and what changes, then downloads the wallpaper and says where to set light or dark and the nearest Mac accent in System Settings. A web page can't change those settings itself.",
  taskbar: "A bar the app draws under Apple's menu bar: its height, icons and colours. Apple's menu bar stays as it is.",
  dock: "Where the Dock sits, its icon size and whether it hides, shown in the preview. Apple's Dock stays, with its own glass and icons.",
  launcher: "On a Mac, Spotlight does this job and stays as it is. The page still sets the search box for anyone who uses the theme on Windows.",
  start: "A Mac has no Start menu: apps open from the Dock, Launchpad or Spotlight. The page still sets the panel for Windows.",
  tray: "On a Mac, Control Center does this job and stays as it is. The page still sets Quick settings for Windows.",
  notifications: "On a Mac, Notification Centre does this job and stays as it is. The page still sets the panel for Windows.",
  layouts: "Pick a way to arrange windows, such as Side by side or Three columns, and the preview fills it with sample windows. Each one says when its windows get too narrow on the screen picked under the preview, and the page lists the macOS keys that tile windows today.",
  cursor: "Add .cur and .ani files, then pick one for each pointer, such as the arrow or the busy pointer. macOS has no supported way to change the system cursor, so on a Mac they show in the preview only.",
  typography: "The font for the text the app draws, shown in the preview. Menus and windows keep the Mac's own font.",
};

/** A small picture for each step, made of the app's own pieces. Decorative: the step's words say everything. */
function StepArt({ step }: { step: number }) {
  const box = "relative grid h-24 w-40 place-items-center overflow-hidden rounded-lg border border-line bg-surface-2";
  const thumb = (i: number) => shippedWall(wallOf(TEMPLATES[i % TEMPLATES.length]).file, true);
  if (step === 0) return ( // the templates, fanned like cards in a hand
    <div className={box}>
      {[-1, 0, 1].map((k) => (
        <img key={k} src={thumb(k + 1)} alt="" className="absolute aspect-video w-20 rounded-md border border-white/40 object-cover shadow-md" style={{ transform: `translateX(${k * 30}px) translateY(${Math.abs(k) * 4}px) rotate(${k * 8}deg)`, zIndex: 2 - Math.abs(k) }} />
      ))}
    </div>
  );
  if (step === 1) return ( // one theme, and the accents to choose from
    <div className={`${box} content-center gap-2`}>
      <img src={thumb(2)} alt="" className="aspect-video w-24 rounded-md object-cover shadow-sm" />
      <span className="flex gap-1.5">
        {TEMPLATES.slice(0, 5).map((t, i) => <span key={t.metadata.id} className={`size-3 rounded-full ${i === 1 ? "ring-2 ring-accent ring-offset-1 ring-offset-surface-2" : ""}`} style={{ background: t.designTokens.color.accent }} />)}
      </span>
    </div>
  );
  if (step === 2) return ( // a saved theme with its versions stacked behind it
    <div className={box}>
      {[2, 1].map((k) => <div key={k} className="absolute h-12 w-36 rounded-md border border-line" style={{ background: "var(--bg)", transform: `translate(${k * 7}px, ${-k * 7}px)`, opacity: 1 - k * 0.3 }} />)}
      <div className="absolute flex h-12 w-36 items-center gap-2 rounded-md border border-line p-1.5 shadow-sm" style={{ background: "var(--bg)" }}>
        <img src={thumb(3)} alt="" className="aspect-video w-10 rounded-sm object-cover" />
        <span className="whitespace-nowrap text-[12px] leading-tight"><span className="block font-medium text-ink">My theme</span><span className="text-ink-3">Version 3</span></span>
      </div>
    </div>
  );
  return ( // the file that carries it to someone else
    <div className={`${box} content-center gap-1.5`}>
      <span className="grid size-10 place-items-center rounded-lg bg-accent-fill text-white shadow-sm"><FileDown size={20} /></span>
      <span className="text-[12px] font-medium text-ink-2">my-theme.crackedui</span>
    </div>
  );
}

const STEPS: { title: string; text: string; links: string[] }[] = [
  { title: "Pick a starting point", text: "Look through the templates on the Dashboard. Try one for 15 seconds to see it full size, then keep it or go back.", links: ["dashboard"] },
  { title: "Make it yours", text: "Quick edit changes the main things in one place. The Studio and the part pages reach everything else. Or describe the change in a few words.", links: ["customize", "studio", "ai"] },
  { title: "Save it", text: "Save to library gives it a name. Saving again adds a version, and the last 10 are kept.", links: ["themes"] },
  { title: "Share it", text: "Export it from Themes. A theme that uses files you added becomes a .crackedui file that carries them. One without becomes a small theme file. A file someone sends you opens there too, with its pinned apps left out and its app, folder and web page shortcuts switched off.", links: ["themes"] },
];

// the guide's own words for the reach labels: what each will do once the desktop app applies a theme, since nothing does yet
const REACH_SAYS: Record<Reach, string> = {
  native: "Will change the Windows setting itself, through a supported way Windows offers.",
  platform: "Windows has no supported way to change this, so the app will draw its own version on top of the desktop.",
  preview: "Shows in the preview only, and won't change Windows.",
  app: "Works inside this app and touches nothing on the computer.",
};
const REACH_SAYS_MAC: Record<Reach, string> = {
  native: "Will change the macOS setting itself, through a supported way macOS offers.",
  platform: "macOS has no supported way to change this, so the app will draw its own version on top of the desktop.",
  preview: "Shows in the preview only, and won't change macOS.",
  app: REACH_SAYS.app,
};
const REACH_ORDER: Reach[] = ["native", "platform", "preview", "app"];
const pageLink = "inline-flex items-center rounded-md border border-control px-2 py-1 text-[12px] font-medium text-ink-2 hover:border-accent hover:text-ink";

export function GuidePage() {
  const os = useOs(), mac = os === "mac", how = (id: string) => (mac && HOW_MAC[id]) || HOW[id]; // the help follows the computer picked on the Dashboard
  const m = byId("guide")!;
  return (
    <>
      <Header m={m}><p className="mt-0.5 text-ink-2">What each page is for and how to use it. For now, your theme shows in the preview. Putting it on your real desktop comes with the desktop app.</p></Header>
      <div className="@container max-w-5xl space-y-4 px-8 py-6">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 @3xl:grid-cols-[minmax(0,1fr)_300px]">
          <Card title="Your first theme">
            <ol className="@container space-y-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 @[34rem]:grid-cols-[1.75rem_minmax(0,1fr)_10rem]">
                  <span aria-hidden className="grid size-7 place-items-center rounded-full bg-surface-2 text-[13px] font-semibold text-ink">{i + 1}</span>
                  <div>
                    <h3 className="text-[14px] font-semibold text-ink">{s.title}</h3>
                    <p className="mt-0.5 max-w-[60ch] text-[13px] leading-relaxed text-ink-2">{s.text}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">{s.links.map((id) => <Link key={id} to={`/${id}`} className={pageLink}>{forOs(byId(id)!, os).name}</Link>)}</div>
                  </div>
                  <div aria-hidden data-step-art className="hidden self-start @[34rem]:block"><StepArt step={i} /></div>
                </li>
              ))}
            </ol>
          </Card>
          <div className="space-y-4">
          <Card title="Keys to know">
            <dl className="space-y-3 text-[13px]">
              <div><dt className="flex flex-wrap items-center gap-1 text-ink"><Key k="Ctrl" />+<Key k="K" /></dt><dd className="text-ink-2">Search pages, templates, saved themes and wallpapers</dd></div>
              <div><dt className="flex flex-wrap items-center gap-1 text-ink"><Key k="Ctrl" />+<Key k="Z" /> and <Key k="Ctrl" />+<Key k="Y" /></dt><dd className="text-ink-2">Undo and redo a change to the theme, outside text boxes</dd></div>
              <div><dt className="flex flex-wrap items-center gap-1 text-ink"><Key k="?" /></dt><dd className="text-ink-2">Every shortcut, with a search, outside text boxes</dd></div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => dispatchEvent(new Event("open-palette"))} className="btn btn-secondary btn-sm"><Search size={14} aria-hidden /> Search</button>
              <button type="button" onClick={() => dispatchEvent(new Event("open-shortcuts"))} className="btn btn-secondary btn-sm"><Keyboard size={14} aria-hidden /> All shortcuts</button>
            </div>
          </Card>
          {/* moved from the Dashboard: what the app can do is what a new person reads this page for */}
          <Card title="What works today">
            <ul className="space-y-1.5 text-[13px] text-ink-2">
              <li>{TEMPLATES.length} templates to start from, <Link to="/customize" className="text-accent underline-offset-2 hover:underline">Quick edit</Link> for the main choices, and the <Link to="/studio" className="text-accent underline-offset-2 hover:underline">Studio</Link> for every detail, with undo.</li>
              <li>Every change is a real theme file, checked against the theme format.</li>
              <li>Your theme stays here when you switch pages or restart.</li>
              <li>Dark and light mode in <Link to="/settings" className="text-accent underline-offset-2 hover:underline">Settings</Link>.</li>
            </ul>
          </Card>
          </div>
        </div>

        <AskTheCloud />
        <Accounts />

        <Card title="What the labels on each page mean">
          <p className="mb-3 max-w-[68ch] text-[13px] text-ink-2">Every page says how far its settings reach. Nothing changes {mac ? "your Mac" : "Windows"} yet: the labels say what each part does once the desktop app applies your theme.</p>
          <dl className="grid gap-x-6 gap-y-3 @2xl:grid-cols-2">
            {REACH_ORDER.map((r) => (
              <div key={r}>
                <dt><span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[12px] font-medium text-ink-2">{REACH[r].label}</span></dt>
                <dd className="mt-1 text-[13px] text-ink-2">{(mac ? REACH_SAYS_MAC : REACH_SAYS)[r]}</dd>
              </div>
            ))}
          </dl>
        </Card>

        {SECTIONS.map((s) => {
          const items = MODULES.filter((x) => x.section === s && x.id !== "guide");
          if (!items.length) return null;
          return (
            <Card key={s} title={s}>
              <ul className="divide-y divide-line">
                {items.map((x) => (
                  <li key={x.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <x.icon size={18} aria-hidden className="mt-0.5 shrink-0 text-ink-3" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {HOW[x.id] ? <Link to={`/${x.id}`} className="-my-1 inline-block py-1 text-[14px] font-semibold text-ink underline-offset-2 hover:underline">{forOs(x, os).name}</Link> : <span className="text-[14px] font-semibold text-ink">{forOs(x, os).name}</span>}
                        <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-2">{!HOW[x.id] ? "Coming soon" : forOs(x, os).windowsOnly ? "Windows only" : REACH[forOs(x, os).reach].label}</span>
                      </div>
                      <p className="mt-0.5 max-w-[68ch] text-[13px] leading-relaxed text-ink-2">{how(x.id) ?? forOs(x, os).about}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </>
  );
}

/** What the built-in helper answers to these phrases, word for word: guide.test.tsx asks it and fails if a reply changes. */
export const SAMPLE_CHAT: [string, string][] = [
  ["dock on the left", "The dock is on the left now."],
  ["rounder corners and pink", "Rounder corners. Accent set to pink."],
  ["open the taskbar", "That's on the Taskbar page."],
];

function AskTheCloud() {
  return (
    <Card title="Ask the cloud">
      <div className="grid gap-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="flex items-start gap-4">
          <Cloud className="size-14 shrink-0" />
          <div className="text-[13px] leading-relaxed text-ink-2">
            <p className="max-w-[60ch]">The cloud in the bottom-right corner is Qloudy Agent. Click it on any page and say what you want in a few words. It changes your theme, or takes you to the page that does.</p>
            <p className="mt-2 max-w-[60ch]">Out of the box it runs on this computer and needs no account. Each message is one step, so Undo takes back everything it changed.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => dispatchEvent(new Event("open-cloud-chat"))} className="btn btn-primary btn-sm"><MessageCircle size={14} aria-hidden /> Open the chat</button>
              <Link to="/ai" className="btn btn-secondary btn-sm">Qloudy Agent page</Link>
            </div>
          </div>
        </div>
        <figure className="rounded-xl border border-line bg-surface-2 p-3">
          <figcaption className="sr-only">A short chat with the cloud</figcaption>
          <ol className="space-y-2 text-[13px]">
            {SAMPLE_CHAT.map(([you, cloud]) => (
              <li key={you} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent-fill px-3 py-1.5 text-white"><span className="sr-only">You: </span>{you}</p>
                <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md border border-line bg-surface px-3 py-1.5 text-ink"><span className="sr-only">Cloud: </span>{cloud}</p>
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </Card>
  );
}

const TIERS: { id: Standing; title: string; text: string }[] = [
  { id: "guest", title: "No account", text: "Everything in the app: templates, Quick edit, the Studio, every part page, the chat, and saving and sharing theme files. Your themes stay on this computer." },
  { id: "free", title: "Free account", text: "Publish your themes to the Marketplace and join the community under a name you pick. You sign in on your Profile with a code sent to your email." },
  { id: "premium", title: "Qloudy Premium", text: "AI that makes new wallpapers, icons and whole themes for you. It needs a free account first, then a subscription, and it isn't open yet." },
];

function Accounts() {
  const standing = useStanding(), online = connected();
  return (
    <Card title="What needs an account">
      <p className="mb-3 max-w-[68ch] text-[13px] text-ink-2">{online ? "Browsing the Marketplace never needs one." : "Accounts, the Marketplace and Profile open when the QloudUI server is switched on. Everything else works without an account."}</p>
      <ul className="grid gap-3 @2xl:grid-cols-3">
        {TIERS.map((t) => {
          const here = online && t.id === standing;
          return (
            <li key={t.id} className={`relative rounded-xl border p-4 ${here ? "border-accent bg-surface-2" : "border-line"} ${t.id === "premium" ? "premium-entry" : ""}`}>
              <div className="flex items-center gap-2">
                {t.id === "premium" && <PremiumCloud className="size-7" />}
                <h3 className="text-[14px] font-semibold text-ink">{t.title}</h3>
                {here && <span className="ml-auto rounded-full bg-accent-fill px-2 py-0.5 text-[12px] font-medium text-white">You<span className="sr-only">, where your account is now</span></span>}
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{t.text}</p>
              {t.id === "free" && <Link to="/profile" className={`${pageLink} mt-3`}>Profile</Link>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
