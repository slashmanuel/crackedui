# Theme format 7: Windows' own look

Status: built on 10 Dec 2026, after Shimul approved the native apply plan ([plans/native-apply.md](plans/native-apply.md)) and asked for the next module. Built in src/schema/theme.ts. The Rust copy in crates/theme reads formats 1 to 7 by the same rules since later that day.

## Why

Step 1 of the native apply plan writes a Windows `.theme` file on Apply. The theme file had nowhere to say light or dark, the Windows accent or the lock screen picture, so step 1 couldn't be built from a theme.

## What changes

A theme may carry `system`, with three optional parts:

- `appearance`: `{ windows, apps }`, each `"light"` or `"dark"`. Windows keeps two modes, one for its own parts (taskbar, Start) and one for apps, so a theme names both. The `.theme` file's `SystemMode` and `AppMode` take these.
- `accent`: a colour, or a link to one of the theme's colour tokens. The `.theme` file's `ColorizationColor` takes it.
- `lockScreen`: the id of a picture the theme lists. Windows sets it outside the `.theme` file, so how it's applied is still an open question in the plan.

An empty `system` block is refused: leave it out instead. The editor takes it out by itself when the last part is turned off.

## Compatibility

- `schemaVersion` becomes 7 only for a theme that has `system`. Every other file keeps the version it had.
- A version 7 file opened in an older build is refused with "made for a newer CrackedUI".
- A file with `system` that says a version below 7 is refused, naming `schemaVersion`.
- crates/theme stays at version 1 until it catches up on a PC where Rust builds.

## Not in this format

- Windows sounds. The theme's own sounds belong to the app's parts. Matching them to Windows events can wait until the helper exists and we know what Apply can do.
- Applying any of this. That needs the native app (plan step 1).
