# Theme format 4: Edge shell

Status: agreed by Shimul in the chat on 8 Dec 2026 ("Yes, go ahead"), after reading docs/plans/edge-shell.md. Built in src/schema/theme.ts and src/schema/widgets.ts. The Rust copy in crates/theme is still at format 1: the Rust build is blocked on this PC, so it hasn't been updated or tested.

## Why

Shimul wants the kind of desktop people build with Caelestia on Arch Linux (a frame around the screen, a slim side bar, a dashboard that grows out of the top edge) to be one click away for anyone. The theme format has no place for any of it, so a page built today would lose those settings on save or share.

## What changes

Every part is drawn by the app in its own layer. None of them touches the real Windows taskbar, Start menu or Explorer.

| Part | Fields | Notes |
|---|---|---|
| Edge (`edge`) | thickness 2 to 24 px, colour, corner radius | A frame around the screen. The rail and the dashboard join it with curved inner corners. |
| Motion (`motion`) | how panels move (`spring`, `glide` or `still`) and how fast (`calm`, `normal`, `quick`) | Reduced motion in Windows always wins and gives a short fade. |
| Rail (component `rail`) | side (left or right), width 36 to 72 px, a stacked clock on or off, workspace dots 0 to 10, auto-hide | A vertical bar. It's a new part, so the taskbar and everything that measures it stay as they are. At most one. |
| Dashboard (component `dashboard`) | which edge it opens from (top, left, right), its tabs (overview, media, performance, workspaces, at least one, each once), its hotkey | Hotkeys come from a short list: Win+Shift+D or Ctrl+Alt+Shift+D. At most one. |
| Dashboard tiles | system, performance (processor, memory, disk), media, a big stacked date and this month | Drawn inside the dashboard, so they add no fields. In the preview only the date and calendar are real; the others are empty shapes marked "Example layout", because the app can't read the PC's numbers until the desktop build runs. They will never send anything anywhere. Making them desktop widgets too is left for later: it touches the Widgets page. |

### Added on 9 Dec 2026: what the taskbar holds

Shimul asked for a place to choose what goes on the taskbar and what doesn't. The taskbar part gets one optional field, `items`: the start button, search, apps, quick settings and the clock (`start`, `search`, `apps`, `tray`, `clock`), left to right, each at most once. Items before the apps sit on the left and items after them on the right. A file without the list shows what each look always showed, so older files look the same. A file that has the list needs schemaVersion 4. Format 4 hadn't been released anywhere yet, so this joins it instead of starting format 5.

## Compatibility

- `schemaVersion` becomes 4. Version 1, 2 and 3 files still open as they are.
- A version 4 file opened in an older build is refused with "made for a newer CrackedUI". That check already ships.
- A file says version 4 only when it uses one of these parts.
- crates/theme stays at version 1 until the Rust build can run somewhere and its tests pass.
