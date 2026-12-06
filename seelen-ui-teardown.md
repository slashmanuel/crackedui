# Seelen UI teardown

Source: the public repo `eythaann/Seelen-UI`, shallow clone of commit `de26700` (4 Dec 2026), its `documentation/` folder, the README, and the 30 most-discussed open issues (GitHub API, 6 Dec 2026). Not installed: this machine is a Mac and Seelen runs only on Windows 10/11.

## License: ideas only, no code

The repo is **AGPL-3.0**, and contributions go through a CLA. Copying any of its code, styles, icons or assets into another project would make that project AGPL too. Tessera (the prototype next to this file) reuses no Seelen code, CSS, icons, logo, name or wording. It takes only general ideas that no license covers: a top bar, a dock, tiling, a launcher on a hotkey, and an accent colour that matches the wallpaper.

## How it is built

| Layer | What it is |
| --- | --- |
| Shell host | Tauri app written in Rust (`src/background`). It hooks Windows (`hook_dll`), tracks windows, monitors, virtual desktops and the tray, and runs a Windows service (`src/service`) for jobs that need admin rights. |
| UI | Each part is its own webview "widget". Most are Svelte (`src/ui/svelte/*`), Settings and dialogs are React (`src/ui/react/*`). |
| Resources | Everything is a resource described in YAML: widgets, plugins, themes, icon packs, wallpapers. A CLI called `slu` handles them (`slu load`, `slu bundle`, `slu translate`). There is a website marketplace for community resources. |
| Theming | Themes are CSS in cascade layers (`@layer theme-<id>`), so a user theme beats the default without `!important`. Colour tokens follow the light/dark scheme and the Windows accent colour. |
| i18n | 70+ languages through Crowdin. |

## The parts

### Top bar ("Fancy Toolbar")
- **Layout:** a full-width strip at the top or bottom (`FancyToolbarSide`), 8 px padding, no margin by default. Its items are toolbar plugins: workspaces (dotted, named or numbered), focused app, focused window title, CPU, RAM, GPU, disk, network, power, tray, clock, media, quick settings, user menu.
- **Behaviour:** items are scripted plugins (YAML plus a JS expression for what to show). Clicking an item opens a popup widget (calendar, network, Bluetooth, media, power, user).
- **Hide modes:** `Never` (default), `Always`, `OnOverlap`.
- **Weak spots:** with auto-hide set to `Always` it cannot be revealed while a maximized window is in front (open issue, 4 comments). Toolbar and flyouts cause `explorer.exe` "Class not registered" errors at boot for some users. Bars drop behind WinUI 3 apps (a known issue).

### Dock ("weg", short for SeelenWeg)
- **Layout:** a dock on any edge (`Left/Right/Top/Bottom`), either `MinContent` (a floating pill) or `FullWidth` (a taskbar). Default: 8 px margin, 8 px padding, auto-hide `OnOverlap`. Pinned and running items, plus built-in plugins: start menu, show desktop, trash, power.
- **Behaviour:** Win+1 to Win+0 open or focus the Nth item. Middle-click closes the app or opens a new instance. Window previews on hover, a badge and flash when an app asks for attention, drag to reorder, item groups.
- **Motion:** CSS `transition: width, height, opacity, background-color, border-radius 0.2s linear` on items, and a fixed 240 ms `cubicOut` exit that animates `max-width`/`margin`. That is layout-property animation at fixed durations: it cannot be grabbed mid-flight and it reflows on every frame.
- **Weak spots:** drag and drop bugs (the most-discussed open issue), a preview that shows only on click when an app has several windows, an auto-hide state machine that can get stuck for good (a frozen monitor id), windows that stay invisible after a restore from the tray, sustained CPU from frequent preview captures.

### Tiling window manager
- **Model:** a layout is a declarative tree of nodes, `Leaf` (one window), `Stack` (tabbed windows), `Horizontal` and `Vertical` (containers), with `growFactor`, `priority` and optional conditions (for example "only accept a window when 4 or more are tiled"). Built-in layouts: BSP (bspwm-style), columns, rows, grid, monocle, ultrawide, float.
- **Behaviour:** Win+P toggles tiling, Win+F floats a window, Win+M monocle, Win+Q cycles a stack. Alt+I/J/K/L moves focus, Win+Shift+I/J/K/L reserves a side for the next window, Win+Alt/Ctrl +/- resizes, workspace gap 10 px. Per-app rules (float, pin to a workspace), layout per monitor and per workspace.
- **Drawing:** the WM widget is only an overlay (borders, drop zones, stack bar). The real windows are moved by Rust through the Win32 API, so there is no animated tiling: windows jump to their new rect.
- **Weak spots:** apps opening underneath others, the dock drawn behind the WM border. Users ask for scrollable (niri-style) tiling. Learning the I/J/K/L keymap is hard, and nothing in the UI teaches it.

### App launcher ("apps-menu")
- **Layout:** replaces the Start menu: a pinned grid, an all-apps list, folders (drag one app onto another), app settings items. Opens on the Win key. It is styled after Rofi: fuzzy search over apps, files, commands and scripts.
- **Behaviour:** full keyboard navigation (it has its own `keyboard-navigation.ts` with tests), context menu, sortable pinned items.
- **Weak spots:** mixes two jobs (a start menu and a command launcher) in one surface. Users ask for app-specific context menus on pinned apps.

### Quick settings
- **Layout:** a popup opened from the toolbar: radio toggles (Wi-Fi, Bluetooth and others), brightness, media devices (output and input volume).
- **Weak spots:** fewer toggles than the Windows action center (an open request). It is opaque and flat by design rule.

### Wallpaper manager
- **Types:** `Image`, `Video`, `Layered` (HTML/CSS/JS), `MediaPlayer` (synced to what is playing). A wallpaper per workspace, Win+Alt+Up/Down to cycle. An accent extractor derives the accent colour from the current wallpaper.
- **Weak spots:** the `Layered` and `MediaPlayer` types have no authoring docs (their own TODO, P1). Secondary displays reset when DRM video starts.

### Settings app
- **Layout:** a React app with modules Home, General, By monitor, Apps configurations (rules), Shortcuts, Resources (themes, plugins, widgets, wallpapers, icon packs), Extras, Security, Developer. Searchable, with a live preview.
- **Weak spots:** the run-on-startup toggle fails for some users (two open issues). Settings is the only place the many keyboard shortcuts are listed.

### Themes and widgets
- **Themes:** CSS plus tokens; the default theme holds every built-in widget's look. Two ship: `default` and `bubbles`.
- **Design rules** (`documentation/design-system.md`): flat design, opaque surfaces, no gradients, glows or glass. Translucency is allowed only on the toolbar, the dock and the WM stack bar. Every colour comes from a variable.
- **Widgets:** desktop widgets (clock, system monitor, media, weather) on the wallpaper layer, plus task switcher (Alt+Tab), workspaces viewer (Win+Tab), notifications, power menu, keyboard selector, tooltip, context menu, flyouts (volume, brightness).

## What to do better

1. **Motion that behaves.** Seelen uses fixed-duration, linear CSS transitions on layout properties, and its windows do not animate at all. Tessera moves windows and dock items with interruptible springs that start from the live value and keep the pointer's velocity when you let go.
2. **Tiling you can see and touch.** Windows glide to their tiles. Drag a window onto another to swap them; a floating window can be thrown and lands where its momentum takes it.
3. **Teach the keys.** A shortcut sheet (`?`) and the launcher list every action with its keys, so nobody has to dig them out of Settings.
4. **One launcher, one job.** A command launcher for apps and actions (layouts, wallpaper, workspaces, toggles) on one hotkey. No folders and no start menu.
5. **Material with a reason.** Translucent glass on the floating chrome only (bar, dock, panels), solid when the system asks for less transparency, and plain fades when it asks for less motion.
6. **Accessible by default.** Every control is a real button with a label, there are visible focus rings and arrow-key navigation in the dock and the launcher, and the launcher keeps focus inside it while open.

## Out of scope for the prototype
Real windows, the tray, multiple monitors, the theme and plugin engine, the marketplace, notifications, Alt+Tab, desktop widgets, and video or HTML wallpapers. Tessera simulates the shell inside one browser tab.
