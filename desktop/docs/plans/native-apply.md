# Applying a theme to the real screen, so it feels built in

Date: 10 Dec 2026. Status: Shimul approved the plan on 10 Dec 2026. Manuel's yes is still needed before any native code is written, and decisions 2 to 8 below are still open.

## The goal

You customise in CrackedUI, press Apply, and from then on your laptop looks that way. Opening the lid feels like Windows itself, with no lag and no program visibly loading on top.

Words used below:
- **Native**: a program built for Windows directly, with no web pages inside. Ours would be written in Rust, a programming language that builds fast, small programs.
- **Tauri**: the toolkit the CrackedUI editor is built with. It shows the app as web pages inside a window.
- **Explorer**: the Windows program that draws the taskbar and the desktop.
- **Format 1, format 6**: versions of the CrackedUI theme file. Each new version adds fields.
- **Smart App Control**: a Windows 11 feature that blocks programs it doesn't recognise.
- **Signing**: attaching a certificate to a program that proves who made it, so Windows trusts it.

## Why Seelen UI feels slow

Seelen UI draws its taskbar and dock as web pages inside WebView2, the engine Edge uses. Reviewers report its memory use climbing into the hundreds of megabytes when many parts are on, and a blank screen when WebView2 is missing or out of date. [likely: sources 1 to 3, two of them news sites]

The CrackedUI editor is built the same way, which is fine for an editor you open now and then. The part that runs all day should be native.

## The idea: three layers

| Layer | What it covers | Who draws it | Cost while you work |
|---|---|---|---|
| 1. Windows' own settings | Wallpaper, accent colour, light or dark, cursors, Windows sounds | Windows itself | None. Our app can be closed. |
| 2. A small native helper | Dock, widgets, desktop clock, island, notification panel, launcher | A Rust program using Windows' own graphics | Small, and quiet when nothing moves |
| 3. The editor | Designing and previewing themes | The current CrackedUI app | Only while it is open |

### Layer 1: Windows does the drawing

Windows has a file for this, the `.theme` file. One file sets the wallpaper, the colours, the cursors and the sounds. [confirmed, source 4] The `dark.theme` that ships with Windows 11 also carries `SystemMode=Dark`, `AppMode=Dark` and the accent colour (`ColorizationColor`), so a theme file can set light or dark mode and the accent too. [confirmed on this laptop, 10 Dec 2026]

On Apply, CrackedUI would save your current look first, so "Put my old look back" is one click, then write a `.theme` file and have Windows apply it. Windows draws all of this from the first frame after you sign in, and it stays after a restart.

Open questions for this layer, to test on Windows 11 Home:
- **Applying quietly.** Opening a `.theme` file applies it but brings the Settings window to the front. The quiet ways are undocumented. Is a brief Settings window acceptable?
- **Lock screen.** A theme file doesn't set it. The likely route is a Windows API (`LockScreen.SetImageFileAsync`) that may not work for an app installed the ordinary way. [unverified]
- **Sync.** Windows may copy the applied look to your other PCs when "Remember my preferences" is on. [unverified]

### Layer 2: the helper draws only the extras

Windows has no setting for a dock, widgets or an island, so a program of ours has to draw them.

- It is native and draws with DirectComposition and Direct2D, the graphics layer Windows uses for its own interface.
- It starts with Windows, reads the theme you applied plus its pictures, and has no network access. It runs no code from a theme. Once the Rust copy of the theme rules reaches format 6 and its tests pass, it checks each theme against the same rules the editor uses.
- When the laptop wakes or a screen changes, Windows tells it. It redraws without a splash screen, and rebuilds its graphics when Windows has dropped them (after sleep or a driver update, for example).
- A dock that should keep windows from covering it reserves that strip of the screen, the way the taskbar does. Windows calls this an appbar. [confirmed, source 5] The helper's windows stay off the taskbar and out of Alt+Tab.
- Windows' own taskbar and Start are never removed. If the helper stops, your normal desktop is still there, and the helper restarts itself.

**What step 2 built instead, for now (10 Dec 2026).** The first dock is a see-through window of the app itself (WebView2), not the DirectComposition helper above. It reuses the preview's own drawing, so it looks the same, and it was the quickest way to see a real dock. The differences, until the helper exists:
- it shows only while CrackedUI is open, and closing the app takes it away;
- it doesn't reserve its strip of the screen, so a maximised window can sit under it, and it stays over full-screen video and games;
- auto-hide is ignored, and apps show as their first letter instead of their icon;
- it uses more memory than the helper's target.
The island, the desktop clock and widgets, and the launcher (steps 3 and 4) are built the same way, with the same limits. For decision 3 they use the safer bottom-most window, so Win+D hides the clock and widgets; switching later changes only the window code.
Moving to the helper later changes none of the theme format.

**Startup timing, honestly.** Windows starts ordinary startup programs a few seconds after the desktop appears, on purpose. So layer 1 is there at once, but the dock and clock appear a few seconds later, unless a faster start method proves reliable in testing. [likely; measure it]

Targets to measure on real laptops before promising them: under 40 MB of memory, no processor use while nothing moves or ticks, and no animation frame slower than one screen refresh. Dock magnification is worked out on each mouse move, so it is measured as well.

### Layer 3: the editor stays the same

The editor writes the theme file and tells the helper to reload it. You can close it after Apply. Apply, the saved "old look" and the restore are new native code, because today the editor's native side only reports the Windows version.

## How the website hands a theme to the app (Shimul decided, 10 Dec 2026)

CrackedUI is used as a website. The desktop app becomes a small helper that people install once:

1. On the website you press **Apply to my laptop**. It saves your theme as a `.crackedui` file (the format the app already exports).
2. The first time, the browser asks whether to open it, and the helper's installer registers it as the app for `.crackedui` files. Chrome and Brave can then be told to always open this file type, so later applies take one click.
3. The helper checks the file with the same theme rules the website uses and shows what will change. Nothing is applied until you press Apply there.
4. It applies layer 1 (below) and keeps your old look, so "Put my old look back" works. The dock, clock and island follow in layer 2.

A website can't make the helper run anything: the helper only reads checked theme files, never code. We chose files over a helper that listens for the website on this PC, because Brave blocks websites from reaching apps on the same computer and most sites can't even ask for permission ([Brave](https://brave.com/privacy-updates/27-localhost-permission/)). Chrome asks first since version 142 ([Chrome](https://developer.chrome.com/blog/local-network-access)).

Building it: Smart App Control blocks the build tools on Shimul's laptop. GitHub's Windows machines can build the helper and run its tests, including applying a wallpaper and reading it back, without touching this laptop. Running it on this laptop still needs signing or Smart App Control off (decisions 5 and 6).

## What we won't do

- Patch Explorer from the inside. Windhawk-style mods change the real taskbar by injecting code into Explorer. They can break with each Windows update, and antivirus tools may flag them.
- Replace the Windows taskbar in the first version. Hiding it and drawing ours could come later as an opt-in, with a sure way back.

## Order of work

Each step ends with something you can see on a real screen.

1. Apply what Windows can draw, plus "Put my old look back". This first needs format 7 (decision 2).
2. The helper's first part: the dock, with magnification.
3. The desktop clock with its faces, and the island. Widgets follow in the same step.
4. Panels opened from our own parts: the launcher, the notification panel and Quick settings.
5. Later, as an opt-in: our own taskbar in place of the Windows one.

## Risks

- **Desktop-layer parts.** The clock and widgets sit over the wallpaper and under your windows. Windows has no supported way to do that. Wallpaper tools use an undocumented trick (attaching to a hidden Explorer window), and Windows 11 24H2 broke several of them for months (sources 8 and 9). A plain bottom-most window is safer, but Win+D hides it and it can cover the desktop icons.
- **Several screens and scaling.** Themes today describe one screen, the main one. A second screen, screens with different scaling (150% next to 100%) and unplugging the screen the dock is on all need rules.
- **Full-screen games and video.** The helper hides or pauses while a full-screen app runs, as the [ecosystem plan](../ecosystem-plan.md) already says.
- **Battery.** A clock ticking every second and an island watching music wake the processor. Ticks should happen once a minute where seconds aren't shown.
- **Uninstalling.** The uninstaller must remove the startup entry and the copied files, and offer "Put my old look back".
- **Work and school PCs.** These can block theme changes and unknown programs. The editor should say so clearly when that happens, rather than fail silently.

## What has to be decided first

1. **This plan.** It decides how CrackedUI runs on people's computers, so it needs Shimul's and Manuel's yes.
2. **Format 7.** Today's theme file can't say light or dark, the Windows accent, the lock screen picture or the Windows sound scheme. Its sounds are the app's own click and open sounds. Step 1 needs these fields.
3. **How desktop-layer parts are drawn.** Choose the bottom-most window (safer, but Win+D hides it) or the undocumented trick (looks right, breaks with updates).
4. **What the helper draws at first.** Themes can also hold a taskbar, Start, tray, rail, dashboard, edge shell, desktop icons and window layouts (which means moving other apps' windows). None of these are in steps 1 to 4. Do they wait, or show a note?
5. **Building on this laptop.** Smart App Control blocks the Rust build tools here. Turning it off is Shimul's choice and won't be done automatically. Microsoft's FAQ has said it can't be turned back on without reinstalling Windows, though newer wording may allow it (source 6). Check before deciding. The other route is building on a Windows machine that GitHub runs.
6. **Signing.** Smart App Control blocks unsigned programs it can't judge, and there is no per-app exception (source 6). The editor, the helper and the installer all need signing. Microsoft's Artifact Signing is paid monthly, and for individuals it is open only in the US and Canada; organisations in the EU can apply (sources 7 and 10). For Shimul in Italy that means a certificate from a commercial seller, or signing as an organisation. Either costs money, so it needs a yes.
7. **The theme reader in Rust.** Done 10 Dec 2026. It reads formats 1 to 7 by the same rules as the website, and GitHub checks on every push that both give the same verdict on every shared theme file.
8. **Mac.** A Mac version would need a second native helper. Decide later.

## Sources (seen 10 Dec 2026)

1. [Seelen UI README on GitHub](https://github.com/eythaann/seelen-ui)
2. [WindowsForum: Seelen UI, a web-first desktop](https://windowsforum.com/windows-news.4/seelen-ui-a-web-first-desktop-reimagining-windows-11.380590/)
3. [windowsnews.ai: Seelen UI and its RAM caveats](https://windowsnews.ai/article/seleen-ui-a-free-windows-11-shell-overhaul-with-dock-tiling-and-ram-caveats.381969)
4. [Microsoft Learn: Theme file format](https://learn.microsoft.com/en-ie/Windows/Win32/controls/themesfileformat-overview)
5. [Microsoft Learn: Application desktop toolbars](https://learn.microsoft.com/en-au/windows/win32/shell/application-desktop-toolbars)
6. [Microsoft Support: Smart App Control FAQ](https://support.microsoft.com/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003)
7. [Azure: Artifact Signing pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/)
8. [The Register: Windows 11 24H2 hold on wallpaper apps](https://www.theregister.com/2025/04/14/windows_11_24h2_hold/)
9. [Lively Wallpaper issue 2506 on 24H2](https://github.com/rocksdanister/lively/issues/2506)
10. [Microsoft Q&A: Artifact Signing for other countries](https://learn.microsoft.com/en-us/answers/questions/2243504/trusted-signing-for-other-countries)
