# CrackedUI desktop

The desktop app for CrackedUI: one place to design a Windows desktop (wallpaper, dock, launcher, widgets, cursor, sounds) and apply it. Built with Tauri 2, React, TypeScript, Vite and Tailwind.

Status: Milestone 1, the app foundation. See [docs/progress.md](docs/progress.md) for what works and how it was checked, and [docs/ecosystem-plan.md](docs/ecosystem-plan.md) for the full plan.

## Run it

You need Node 20 or newer, Rust (stable, MSVC toolchain) and the Microsoft C++ Build Tools with "Desktop development with C++". Setup guide: <https://v2.tauri.app/start/prerequisites/>

```powershell
npm install
npm run tauri dev
```

The first run compiles the Rust side and takes a few minutes. Later runs start in seconds.

## Check it

```powershell
npm run build
npm test
cd src-tauri; cargo test
```

## Where things are

- `src/modules.ts`: the list of all 23 modules. The sidebar, the router and the pages all read it.
- `src/pages.tsx`: Dashboard, Settings and the page every unbuilt module shows.
- `src/prefs.ts`: theme mode (saved with tauri-plugin-store) and the call to the Rust system check.
- `src-tauri/src/bridge.rs`: `DesktopBridge`, the only code allowed to talk to Windows.
- `src-tauri/capabilities/default.json`: what the UI is allowed to call. Milestone 1 allows only core window basics and the settings store.
