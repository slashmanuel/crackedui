# Theme format 6: clock faces, a notification panel and the island

Status: agreed by Shimul in the chat on 9 Dec 2026 ("yes, build the other three too"). Built in src/schema/theme.ts. The Rust copy in crates/theme is still at format 1.

## Why

Three items from the demand research (crackedui/docs/research/feature-demand.md) needed a place in the theme file:

- More clock styles (item 4). "Time and Date" is the second-biggest Rainmeter skin genre on DeviantArt, with 491 skins.
- A notification panel themed like the rest (item 10). Windhawk's Notification Center Styler has 655K installs.
- A "Dynamic Island" pill that reacts to media and battery ("Also seen"). The Windhawk mod for it has 99.7K installs.

## What changes

- **Clock face.** The clock gets an optional `props.face`: `"digital"`, `"stacked"`, `"analog"` or `"ring"`. Left out, the clock looks as it always has, so `"digital"` never needs writing.
- **Notification panel.** A new part, `"notifications"`, styled with the same four fields as the taskbar, plus `props.showCalendar`. On Windows 11 the clock opens it. Sample notifications are drawn as shapes, never invented text.
- **Island.** A new part, `"island"`, styled like the taskbar minus the radius, since it is always a pill. `props.shows` lists what it reacts to, from `"media"`, `"volume"` and `"battery"`, each at most once. `props.expandOnHover` makes it grow when pointed at.
- A theme has at most one notification panel and one island, as with the other panels.

## Compatibility

- `schemaVersion` becomes 6 only for a theme with a clock face, a notification panel or an island. Every other file keeps the version it had.
- A version 6 file opened in an older build is refused with "made for a newer CrackedUI". That check already ships.
- A file that uses a format 6 part but says a version below 6 is refused, naming `schemaVersion`.
- crates/theme stays at version 1, so it refuses every format 2 to 6 file until it catches up on a PC where Rust builds.

## Not in this format

- Real notifications, real media and real battery data need the native app. Until then the panel and the island show samples and what the browser reports.
- A music visualizer that reacts to the sound playing needs system audio, which is native too.
