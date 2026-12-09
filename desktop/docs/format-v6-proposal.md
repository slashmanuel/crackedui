# Theme format 6: clock faces, notifications, the island, dock magnification and layouts

Status: agreed by Shimul in the chat on 9 Dec 2026 ("yes, build the other three too"). Dock magnification and the window layout were agreed later that day, when Shimul picked them as the next modules. Built in src/schema/theme.ts. The Rust copy in crates/theme is still at format 1.

## Why

Three items from the demand research (crackedui/docs/research/feature-demand.md) needed a place in the theme file:

- More clock styles (item 4). "Time and Date" is the second-biggest Rainmeter skin genre on DeviantArt, with 491 skins.
- A notification panel themed like the rest (item 10). Windhawk's Notification Center Styler has 655K installs.
- A "Dynamic Island" pill that reacts to media and battery ("Also seen"). The Windhawk mod for it has 99.7K installs.
- Mac-style dock motion (item 3). The Windhawk mod that magnifies dock icons has 563.7K installs.
- Window layouts that travel with a theme. Until now the layout you pick stays on one computer.

## What changes

- **Clock face.** The clock gets an optional `props.face`: `"digital"`, `"stacked"`, `"analog"` or `"ring"`. Left out, the clock looks as it always has, so `"digital"` never needs writing.
- **Notification panel.** A new part, `"notifications"`, styled with the same four fields as the taskbar, plus `props.showCalendar`. On Windows 11 the clock opens it. Sample notifications are drawn as shapes, never invented text.
- **Island.** A new part, `"island"`, styled like the taskbar minus the radius, since it is always a pill. `props.shows` lists what it reacts to, from `"media"`, `"volume"` and `"battery"`, each at most once. `props.expandOnHover` makes it grow when pointed at.
- **Dock magnification.** The dock gets an optional `props.magnify`, from 110 to 200: how big the icon under the pointer grows, in percent of the icon size. Left out, icons stay still.
- **Window layout.** A theme may carry `layout`: the `id` of one of the app's seven layouts and a `gap` of 0, 8 or 16. The file names a layout; the app arranges the windows, so a file can't move or open anything.
- A theme has at most one notification panel and one island, as with the other panels.

## Compatibility

- `schemaVersion` becomes 6 only for a theme that uses one of these five additions. Every other file keeps the version it had.
- A version 6 file opened in an older build is refused with "made for a newer CrackedUI". That check already ships.
- A file that uses a format 6 part but says a version below 6 is refused, naming `schemaVersion`.
- crates/theme stays at version 1, so it refuses every format 2 to 6 file until it catches up on a PC where Rust builds.

## Not in this format

- Real notifications, real media and real battery data need the native app. Until then the panel and the island show samples and what the browser reports.
- A music visualizer that reacts to the sound playing needs system audio, which is native too.
