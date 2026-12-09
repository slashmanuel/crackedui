# Theme format 2: a proposal

Status: proposed 8 Dec 2026 and agreed by Shimul in the chat the same day. Built in src/schema/theme.ts. The Rust copy in crates/theme is still at format 1: the Rust build is blocked, so it hasn't been updated or tested.

## Why

Format 1 knows two parts: the dock and the clock. Seven modules can't save anything until the format can describe them: Taskbar, Launcher, Start, Tray, Windows, Cursor and Sounds. Building their pages before that would mean settings that vanish when you save or share a theme.

## What changes

Every part below is drawn by the app itself, the same way the dock is. None of them touches the real Windows taskbar, Start menu or Explorer.

| Part | New fields | Notes |
|---|---|---|
| Taskbar | position (bottom or top), height, background, accent, corner radius, show labels | The app's own bar. Windows' bar stays as it is. |
| Launcher | hotkey, width, background, accent, font, show web search | Hotkeys are checked against a list the app allows. |
| Start panel | columns, background, accent, radius | Pinned items reuse the dock's pin rules: never brought in by an imported file without asking. |
| Tray panel | background, accent, radius, which quick toggles show | Only toggles the app can really perform. |
| Windows | border colour, corner style | Applies only to the app's own windows. Windows allows nothing more. |
| Cursor | a cursor scheme from .cur and .ani files | New asset kind "cursor". Applying it saves the old scheme first. |
| Sounds | a sound for each event the app's own parts make | New asset kind "audio", short files only, for the app's own parts. |

## Compatibility

- `schemaVersion` becomes 2. Version 1 files still open: the app reads them as version 2 files with the new parts left out.
- A version 2 file opened in CrackedUI 0.1 is refused with "made for a newer CrackedUI". That check already ships.
- Exported files say version 2 only if they use a new part. Otherwise they stay version 1, so people on older builds can still open them.

## Decision needed

Whether to add these parts to the format. It's the format everyone's theme files will use, so it's hard to take back once people share files.
