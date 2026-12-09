# Edge shell: a Caelestia-style desktop anyone can switch on

Date: 8 Dec 2026. Reference from Shimul: [Pinterest pin](https://it.pinterest.com/pin/605593481184654842/), "Soramane rice", built with [caelestia-dots/shell](https://github.com/caelestia-dots/shell) (13.7k stars, GPL-3.0, seen 8 Dec 2026). On Arch Linux it needs Hyprland, Quickshell and about 30 packages set up by hand. Our goal: the same kind of desktop in one click on Windows, no setup knowledge needed, with our own look and our own code.

GPL-3.0 means we take ideas and layout only, never their code, icons or wallpapers.

## What the reference does

| Part | What it is |
|---|---|
| Screen frame | A thin border around the whole screen. Panels grow out of it with curved inner corners, so bar and panels read as one shape |
| Side rail | A slim vertical bar: workspaces, open apps, tray, a stacked clock, wifi, power |
| Dashboard | Drops from the top edge. Tabs: Dashboard, Media, Performance, Workspaces |
| Dashboard tiles | Weather, a stacked date, a month calendar, system info (OS, uptime, user), music with cover art, volume and brightness sliders |
| Colours | Taken from the wallpaper |
| Motion | Panels slide and expand out of the edge with spring easing. Nothing pops in |

## What CrackedUI already has

| Reference part | CrackedUI today |
|---|---|
| Colours from the wallpaper | Yes: Match the wallpaper (match-wall.ts, wall-colours.ts) |
| Weather, calendar, music, battery tiles | Yes, as separate desktop widgets |
| Quick settings with sliders | Yes: tray panel |
| Launcher | Yes |
| Live wallpaper | Yes: a scene per template |
| Screen frame with panels growing out of it | No |
| Vertical side rail | No: taskbar is top or bottom only |
| One dashboard with tabs | No: widgets are loose tiles |
| System info, performance, stacked date tiles | No |
| Per-theme motion style | No: motion is app-wide CSS |

## The plan, in pieces you can see

Each piece is about 200 lines or less and ends in something visible.

1. **Format additions** (schema), all optional so every existing theme still opens:
   - `frame`: on or off, thickness, colour, corner radius
   - taskbar `position: "left" | "right"` with `look: "rail"`
   - a `dashboard` part: which edge, which tabs, which tiles
   - widget kinds `system`, `performance`, `date-stack`
   - `motion`: `spring`, `glide` or `still`

   Check: old themes and fixtures still pass. A theme using a new part fails with a clear message on an older app.
2. **Frame and rail in the preview**: the frame drawn around the desktop preview, the rail on the left, panels joined to the frame with concave corners. Check: screenshot at 1280 and 375, frame never covers the clock or dock.
3. **Dashboard**: opens from the top edge on click or hotkey, tabs switch with a spring, tiles reuse today's widgets plus the three new kinds. Check: keyboard reachable, reduced motion gives a fade, closes on Esc.
4. **Easy editing**: one switch, "Edge shell", on the Quick edit page turns the whole set on at once. Studio lets you change each part on its own. Check: a new user turns it on in one click with no other step.
5. **A new template built on it** with its own wallpaper and colours (not the reference's), plus its live scene.

## Needs a decision first

- Adding these parts changes the theme format other tools read. The Rust checker in crates/theme can't be built on this PC, so it would fall further behind until someone builds it elsewhere.
- shell-parts.tsx, widgets.tsx and dashboard.tsx belong to other sessions, so pieces 2 and 3 need the main session to agree on who edits them.
