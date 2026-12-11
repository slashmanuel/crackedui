# Product references for CrackedUI

Seen on 8 Dec 2026. About 22 searches and fetches. Labels: [confirmed] = official page or source code text; [likely] = one good non-official source; [unverified] = not found, or a gap. Quotes are under 15 words. Take structure and behaviour only, never a whole design.

## 1. Products

### Seelen UI (direct competitor, also Rust + Tauri)
Free Windows 11 shell replacement: dock, toolbar, tiling, wallpapers, widgets.
- Every kind of thing (Theme, Widget, Plugin, IconPack, Wallpaper) is one folder with one `metadata.yml`, so the app and the marketplace read the same file. [confirmed]
- Themes expose user variables (color, number, slider, file picker) that show up as controls in the settings panel, so users tweak a theme without touching files. Settings can be grouped into collapsible sections. [confirmed]
- A CLI loads a theme from any folder into the running app with no restart (`slu resource load theme ./path`). Good for creators. [confirmed]
- "Extreme performance mode" forces all theme animations off, whatever the theme says. [confirmed]
- Resources install from the website straight into the app, "no manual file handling". [confirmed]
- Link: https://seelen.io/docs/resource-guidelines , https://seelen.io/docs/theme-guidelines , https://seelen.io/resources (seen 8 Dec 2026)

### Wallpaper Engine
Paid live wallpapers with a Steam Workshop. The reference for performance control.
- A Performance tab sets what happens when another app is fullscreen: keep, pause, or "Stop (free memory)". Default pauses while a game runs. [confirmed]
- Application rules: pick a running .exe from a list or type its name, choose a condition ("Is running", "Is playing audio") and a playback action. User sees a plain list of rules they can edit. [confirmed]
- With several monitors it pauses only the monitor that has the game. [confirmed]
- Honest cost note on the store page: video and 3D are cheapest, websites and apps need more resources. [confirmed]
- Workshop filters by age rating inside the app, with a report button for wrong tags. Forum users say tags get abused. [confirmed for the filter, likely for the abuse]
- Link: https://help.wallpaperengine.io/en/functionality/applicationrules.html , https://store.steampowered.com/app/431960/Wallpaper_Engine/ , https://help.wallpaperengine.io/en/interface/exclude.html (seen 8 Dec 2026)

### Lively Wallpaper
Free open-source live wallpapers.
- Pause logic is one named setting (Pause Algorithm) with options: pause on fullscreen, per-app rules, pause on battery, pause during remote desktop. [confirmed]
- The wiki warns that exclusive-mode fullscreen detection ignores other performance settings. Honest docs about a limit. [confirmed]
- Link: https://github.com/rocksdanister/lively/wiki/Performance (seen 8 Dec 2026)

### Rainmeter
Long-running skin system for Windows.
- Saving a skin file does not reload it. User must pick "Refresh skin" or "Refresh all" from a menu. A lesson: CrackedUI should live-reload and say so. [likely]
- Layouts (saved sets of loaded skins) exist, but one 2024 forum report says skins in a layout loaded but stayed invisible after an update. Single report. [unverified]
- Link: https://forum.rainmeter.net/viewtopic.php?p=219355 (seen 8 Dec 2026)

### Windhawk
Mod catalog for Windows. Best trust model in the space.
- Every mod is one C++ file and its source is shown before install. Install dialog says "Proceed with care" and asks for "Accept risk and install". [confirmed]
- Authors get a "verified" badge, with a tooltip saying verified is not the same as trusted. [confirmed]
- Toolkit dialog: if the taskbar becomes unreachable, Windhawk offers Exit, Loaded mods, or Safe mode (all injection off). [confirmed]
- Unreviewed ("external") mods are hidden by default behind "Show external mods (experimental)" with a warning that nobody reviewed the code. As of Dec 2026 about 20-30 submissions arrive per day, so review is prioritized. [confirmed]
- A catalog kill switch: "Disabled by the catalog" badge, mod cannot be enabled until fixed. Install checks that downloaded code matches the listed version hash. [confirmed]
- Reviews need approval before showing, and ask for "more details" if too short. Mod update dialog shows installed source vs new source. [confirmed]
- Link: https://github.com/ramensoftware/windhawk-translate/blob/main/en.yml , https://github.com/ramensoftware/windhawk-mods/wiki/Adapting-reviews-to-the-AI-era (seen 8 Dec 2026)

### Stardock (Start11, Fences, WindowBlinds)
Long-lived paid Windows customization suite.
- Start11 has "Settings and Backup" with a Reset settings button. [likely]
- Weak spot: users report leftover UI changes after uninstall, and staff advise switching to the default skin before uninstalling. A clean exit is something CrackedUI can own. [likely]
- Link: https://forums.stardock.com/516220/fonts-and-ui-elements-changed-even-after-uninstall (seen 8 Dec 2026)

### Nova Launcher and Niagara Launcher (Android)
- Nova backs up nearly all settings to local storage or Drive and can restore on several devices, but not the wallpaper. [likely]
- Niagara makes a `.nlb` file in Settings > Advanced > Backup & Restore. Its help says shortcuts and widgets may need redoing after restore. Backups do not transfer between the two. [likely]
- Lesson: say up front what a backup does not contain. CrackedUI themes should list "not included" items.
- Link: https://help.niagaralauncher.app/article/37-backup-settings , https://niagaralauncher.featurebase.app/p/allow-import-of-nova-launcher-backup (seen 8 Dec 2026)

### Raycast (and Raycast Store)
- Store review is a pull request on a public repo. Community Managers review first-in first-out, first contact within a week. Stale after 14 days, closed after 21 days of silence. [confirmed]
- Listed rejection reasons are public: similar extension already exists, TOS violation, impersonation, restricted words. [confirmed]
- After acceptance, Raycast may fix popular or abandoned extensions itself. Monthly featured picks. [confirmed]
- Theme Studio (v0.55, 27 Apr 2026): pick a theme or design one, then right-click in the sidebar and "Copy as URL" for a share link, or "Copy as JSON". Community themes live at themes.ray.so with an "Add to Raycast" button. Custom themes need Pro (Windows beta was free). [confirmed]
- Link: https://manual.raycast.com/extensions-guidelines , https://manual.raycast.com/themes , https://www.raycast.com/changelog/windows/0-55 (seen 8 Dec 2026)

### Übersicht and AeroSpace (macOS)
- Übersicht: a widget is a folder or single file in a known widgets folder. Menu bar icon has "Open Widgets Folder" and "Visit Widget Gallery". [likely, secondary source]
- AeroSpace: config is a plain text file with a documented default; `reload-config` applies it, bound to a key in examples. One third-party extension runs a dry run before reload. [confirmed for reload-config, unverified for dry-run flag]
- Lesson: power users like a plain file they can edit and hot reload. CrackedUI export files should be readable.
- Link: https://nikitabobko.github.io/AeroSpace/commands , https://dev.to/zakirsajib/spice-up-your-mac-desktop-with-custom-widgets-yes-we-can-write-our-own-widgets-using-coffeescript-html5-jsx-react-and-js-1o4l (seen 8 Dec 2026)

### Figma Community
- No true remix. "Duplicate" makes a copy in your drafts, loses version history and comments, adds "(Community)" to the name. Updates by the author do not reach existing copies. [confirmed]
- Free files carry CC BY 4.0, so users must credit the author. Figma says it cannot track attribution outside published remixes. Credits go in the description. Users ask for a fork-style remix. [confirmed]
- Lesson: build real "remix with credit chain" that Figma lacks. Also: tell users when the original gets a new version.
- Link: https://help.figma.com/hc/en-us/articles/360042296374-Figma-Community-copyright-and-licensing , https://help.figma.com/hc/en-us/articles/360040035974-Publish-Community-files (seen 8 Dec 2026)

### Obsidian (themes and plugins)
- Restricted Mode is on by default: installed plugins stay in the vault but are ignored until the user turns community plugins on. [confirmed]
- Obsidian says it cannot restrict plugins to permissions, so plugins can read files and use the network. It says so plainly. [confirmed]
- From May 2026, every version is scanned automatically for security, quality and malware. Each listing shows a Scorecard: health, hygiene, maintenance, responsiveness, adoption, plus "disclosures" (clipboard, network). Manual review kept for popular, featured and flagged items. Users can flag a plugin from its page. [confirmed]
- Developer policies: no obfuscated code, no self-updating, no client telemetry, themes may not load assets from the network. Network use, payment and file access must be disclosed in the README. [confirmed]
- Author dashboard shows review results in minutes and a preview scan on any branch before release. [confirmed]
- Link: https://obsidian.md/help/plugin-security , https://obsidian.md/blog/future-of-plugins/ , https://docs.obsidian.md/community-directory/developer-policies , https://obsidian.md/help/community-directory (seen 8 Dec 2026)

### Notion template gallery
- Creator profile pages group all of a creator's templates. Any public page with duplication on counts as a template, and the user presses Duplicate. [confirmed for profiles and duplicate, likely for preview details]
- Pattern: low-friction "make it mine" copy from a public page, plus a creator page that builds reputation.
- Link: https://www.notion.com/blog/new-template-gallery (seen 8 Dec 2026)

### Linear
- Command menu that runs any command in a few keystrokes. In 2019 it moved from screen centre to near the element that opened it. [confirmed]
- Shortcut help opens with `?`, and was redesigned to be searchable "to get more users using keyboard shortcuts". [confirmed]
- The same action can be reached by shortcut or by typing its name in the menu (example: H or "remind"). [confirmed]
- Public dated changelog, including a UI refresh entry on 12 Mar 2026. [confirmed]
- Link: https://linear.app/changelog/2019-10-07-contextual-command-menu , https://linear.app/changelog/2021-03-25-keyboard-shortcuts-help (seen 8 Dec 2026)

### Arc browser (Boosts)
- Onboarding offers import from Safari, Chrome or Firefox and lets you skip for a clean slate. Account required so settings sync. [likely]
- Boosts restyle a website. Share button in the editor. Boosts that run JavaScript cannot be shared, for security. A hand-picked gallery exists. [likely]
- Lesson: allow sharing only for the safe class (style only), keep code-bearing items local. I found no source for a Boosts prompt inside onboarding. [unverified]
- Link: https://allthings.how/how-to-use-boosts-in-arc-browser , https://www.producthunt.com/posts/arc-boosts (seen 8 Dec 2026)

### VS Code color themes
- Color Theme picker previews live as you press Up and Down, Enter applies, and Esc leaves the old one. The picker has "Browse Additional Color Themes". [confirmed for arrow preview]
- I found no official proof that a not-yet-installed Marketplace theme previews live. [unverified]
- Link: https://code.visualstudio.com/docs/getstarted/personalize-vscode (seen 8 Dec 2026)

### Windows 11 Personalization
- Settings > Personalization > Themes: pick a theme to apply it. Revert is by choosing Windows (Light) or Windows (Dark). "Save theme for sharing" exports a file. [confirmed]
- I found no built-in "preview then confirm", and Microsoft Q&A has a thread of a theme falling back to a blank desktop. A gap CrackedUI can fill. [likely]
- Link: https://support.microsoft.com/en-us/windows/personalize-your-windows-experience-with-themes-09e3e0a6-02e3-5ecd-22a1-5d048e3cb0d3 (seen 8 Dec 2026)

## 2. Patterns for CrackedUI (ranked by impact)

| # | Pattern | From | How it looks in CrackedUI | Acceptance check |
|---|---|---|---|---|
| 1 | Try with auto-revert. Apply a theme for 15 seconds with a "Keep" / "Revert" bar and a countdown, like display-resolution change. | Windows gap; VS Code Esc-to-undo | Hit Try on any theme. Desktop changes, a bar counts down. No click means it reverts. | Apply a theme, wait for the timeout without clicking: previous theme is fully restored, including wallpaper, dock, cursor, sounds. |
| 2 | Safe mode that always works. One tray item and one boot flag turn off every theme and mod. | Windhawk safe mode | If the shell looks broken, tray menu "Safe mode: stock Windows". Also starts automatically after 2 failed starts. | Kill the app 2 times during theme apply: next launch shows stock Windows and a "Restore last good theme" button. |
| 3 | Live preview before apply, inside the app. Arrow keys through the library change a preview pane only, not the desktop. | VS Code picker | Library grid with a preview pane of the whole themed desktop. Up/Down changes preview, Enter applies. | Arrow through 10 themes: the real desktop does not change until Enter. |
| 4 | Performance badge on every theme. Show measured RAM, CPU, and GPU cost on the card, labelled "measured on your PC" or "estimate". | Wallpaper Engine honesty note; Seelen performance mode | Card shows "~X MB RAM, ~Y% CPU idle" next to a Light / Medium / Heavy tag. Number comes from a test run. | Apply a theme, then compare the badge to Task Manager within a stated tolerance, and no number is shown without a source label. |
| 5 | Pause rules and one Performance page. Pause or unload animated parts when a fullscreen app runs, per-app rules, on battery, per monitor. | Wallpaper Engine, Lively | Settings > Performance with a rule list ("When game.exe runs: Stop and free memory"). | Start a fullscreen game: wallpaper animation stops within 2 seconds and its memory drops; stopping the game resumes it. |
| 6 | Trust tiers and plain permission list. Each community theme shows what it touches (files, network, scripts, sounds, fonts) before install. Code-bearing items sit behind a default-off switch. | Obsidian Restricted Mode and scorecard; Windhawk "external mods" | Install dialog lists "Reads: wallpaper files. Runs scripts: no. Network: no." Scripts only after "Allow scripted themes". | Import a theme with a script while the switch is off: install is blocked with a reason. |
| 7 | Verified is not trusted. Show author verified badge and review status separately, plus a Report button and a remote kill switch. | Windhawk, Obsidian flag | Badges: "Reviewed by CrackedUI", "Author verified", "Unreviewed". Reported theme can be disabled remotely. | Mark a theme as disabled in the catalog: installed copies show "Disabled by catalog" and cannot be applied. |
| 8 | Command palette that teaches shortcuts. Every action shows its key, `?` opens a searchable shortcut list, palette opens near context. | Linear, Raycast | Ctrl+K lists "Apply theme", "Revert", "Safe mode" with keys on the right. | Every action in the app is reachable from the palette; shortcut list is searchable. |
| 9 | Versions with a visible diff and one-click restore. Each save in the Studio is a named version; compare two versions side by side. Updates to a remixed theme notify the copy owner. | Windhawk source diff; Figma's missing update flow | Theme page, History tab: v3, v2, v1 with "Restore". Remixed copies show "Original has v4". | Restore v1 of a theme: all settings equal the saved v1 file byte for byte. |
| 10 | Remix with credit chain. "Remix" creates a copy that keeps author, licence and a link back, and shows the chain. | Figma gap; Notion Duplicate; Raycast theme URL | Button Remix. New theme page says "Remix of A by B, licence CC BY". | Remix then export: the file contains original author and licence fields. |
| 11 | One-minute onboarding. Detect the current setup, offer 3 starter worlds, apply one with auto-revert, skip allowed, no account to start. | Arc import and skip; Windows | Step 1 pick a mood, Step 2 try with revert bar, Step 3 done. Account only needed to publish. | New user reaches a themed desktop in under 60 seconds in a timed run, without signing in. |
| 12 | Honest empty states and "not included" lists. Say what a backup or theme does not contain, and what a missing thing means. | Niagara backup help; Lively wiki limit note | Export dialog: "Includes wallpaper, dock, fonts. Not included: app shortcuts, licensed fonts." | Export a theme using a font that is not licensed for sharing: dialog names it and the file omits it. |

Also worth borrowing in small form: a plain-text, readable theme file (Seelen metadata.yml, AeroSpace config) so export files are diffable; a CLI or watch folder that live-loads a theme while editing (Seelen `slu`); "Copy as link" for sharing (Raycast).

## 3. Competitor gaps CrackedUI could own

1. Safe trial of a whole desktop. No product I found combines preview, timed auto-revert and a safe mode for a whole shell theme. Windows has no built-in preview; Windhawk has safe mode but no trial. [likely, from absence in sources]
2. Theme cost shown before install. Wallpaper Engine gives a general rule of thumb; none I found shows a measured RAM and CPU number per community item. [unverified, absence]
3. A theme as a complete world. Seelen splits themes, widgets, wallpapers, icon packs into separate resources; Nova and Niagara backups do not move across apps. A single versioned bundle (wallpaper, dock, cursor, sounds, fonts) with a "not included" list is open ground. [confirmed for the split, likely for the rest]
4. Remix with real attribution and update notices. Figma has CC BY text but no tracked remix and no update flow. [confirmed]
5. Clean uninstall and full restore. Stardock threads show leftover changes after removal. A "return to exactly how my PC was" snapshot at first run would be a strong trust signal. [likely]
6. Scaled community trust. Windhawk's 20-30 daily submissions and Obsidian's switch to automated scans show hand review does not scale with AI-made content. A cheap automated scan plus scorecard plus manual review for popular items is the model that survives. [confirmed]
7. Version history for themes. None of the direct-space tools I read show per-theme history with restore. [unverified, absence]

## Gaps in this research
- Seelen's marketplace review and moderation rules were not found. Check before copying its trust model.
- Raycast theme sharing page for Windows and onboarding flow screenshots not checked (no browser use allowed).
- Arc onboarding detail and Notion preview behaviour came from secondary sources.
- Exa free rate limit hit once (Obsidian/Raycast search retried through WebSearch).
