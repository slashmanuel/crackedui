# Desktop customization ecosystem: architecture and Milestone 1 plan

Status: proposal, 7 Dec 2026. Nothing here is built yet. It answers points 1-10 of "Your first task" in the master prompt and defines Milestone 1.

## 0. Where things stand

| Item | State on this machine (checked 7 Dec 2026) |
|---|---|
| Node / npm | v24.23.0 / 11.21.3 |
| Rust (rustc, cargo) | not installed |
| Microsoft C++ Build Tools ("Desktop development with C++") | not installed |
| WebView2 runtime | 158.0.4370.61, installed |

Tauri 2 on Windows needs all three of C++ Build Tools, WebView2 and Rust (MSVC toolchain as default). Tauri 2.12 raised the minimum Rust version to 1.90. [confirmed] Sources: <https://v2.tauri.app/start/prerequisites/>, <https://v2.tauri.app/blog/tauri-2.12/> (both seen 7 Dec 2026).

So Milestone 1 can be written now but can't be built or run until Rust and the C++ Build Tools are installed.

The existing CrackedUI web shell (this repo) is a browser simulation of a desktop. It already does a lot: live wallpapers, dock, launcher, widgets, templates, a Customize panel and an AI theme planner. In the new architecture it is a **visual-only component** (category C in section 16 of the prompt). It becomes the first version of the Studio's live preview canvas, and later the rendering engine for the platform-rendered dock, launcher and widgets.

## 1. System architecture

Three layers. Each layer talks only to the one below it, through typed interfaces.

```
┌──────────────────────────── UI (React + TypeScript, in WebView2) ────────────────────────────┐
│  Pages: Dashboard · Studio · Wallpaper · Widgets · Assets · Themes · AI · Market · Settings… │
│  Stores (Zustand): config draft + undo history · assets index · themes · settings            │
│  Shared: design tokens · components · schema validators (Zod)                                │
└───────────────▲──────────────────────────────────────────────────────────────▲───────────────┘
                │ typed commands (tauri invoke) + events                       │
┌───────────────┴─────────────── Core services (Rust, in the Tauri process) ───┴───────────────┐
│ configuration · theme-manager · asset-manager · widget-engine · plugin-manager · ai-engine   │
│ SQLite (tauri-plugin-sql) · asset files on disk · OS keychain for API keys (keyring crate)   │
└───────────────▲──────────────────────────────────────────────────────────────────────────────┘
                │ trait DesktopBridge (one interface, one adapter per OS)
┌───────────────┴──────────────────────────────────────────────────────────────────────────────┐
│ windows-adapter: wallpaper, cursor scheme, app discovery, system info, startup, overlays      │
│ linux-adapter (later): same trait, per desktop environment (GNOME / KDE / wlroots)            │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

Separately, a **runtime** (later milestones): one or more transparent, always-on-top Tauri windows that draw the platform-rendered dock, launcher, widgets and desktop overlays from the active theme. The editor and the runtime read the same theme format. The editor can close and the runtime keeps going.

Rules that hold the shape:
- The UI never calls Windows directly. It asks a service, the service calls `DesktopBridge`. This keeps Linux possible.
- Each capability is labelled `native`, `platform-rendered` or `preview-only`. The UI shows that label next to the setting, so nobody is told Windows changed when only the preview did.
- The AI only produces JSON that passes the same Zod/serde schema as a hand-made theme. It never produces code.

## 2. Module dependencies

The foundation everything needs: **design system → configuration schema → storage (SQLite + files) → asset manager → theme manager**.

| Module | Depends on |
|---|---|
| Home dashboard | theme manager (active theme), settings |
| Customization Studio | schema, config store + undo, asset manager, preview canvas |
| Desktop / Taskbar / Dock / Launcher / Shortcuts / Cursor / Windows / Start / Tray / Wallpaper / Typography / Sounds pages | schema (their section of it), asset manager, Studio inspector components |
| Widget Center | widget-engine, asset manager, system-info bridge (CPU, RAM, GPU, battery, network) |
| Theme manager | schema, asset manager (asset references), storage |
| AI assistant | schema + validators, theme manager (preview, then apply), keychain |
| Marketplace | theme manager (import/export), asset manager, accounts backend |
| Plugins | widget-engine, permission system, sandbox |
| Profile / community | accounts backend |
| Developer tools | everything (read-only views), schema |
| Runtime (dock, launcher, widgets on the real desktop) | theme manager, widget-engine, DesktopBridge |

## 3. What can be built independently

Once the schema and storage exist, these can run in parallel because they share only the schema:
- Design system and component library (no dependencies, can start day one).
- Each customization page's inspector (Taskbar, Dock, Cursor…): each edits its own slice of the schema.
- Wallpaper studio (asset manager + wallpaper slice).
- Widget engine and the built-in widgets.
- AI provider manager (keychain + one "test connection" call per provider). Theme generation waits for the schema.
- Windows adapter functions (wallpaper, cursor scheme, app discovery), each testable alone in Rust.

Must be sequential: the schema before the Studio, the Studio before theme apply/rollback, accounts before marketplace publishing, moderation before payments.

## 4. Technical risks and Windows limits

| Area | What Windows allows | Plan |
|---|---|---|
| Wallpaper (static) | Supported: `IDesktopWallpaper` (per monitor) or `SystemParametersInfo(SPI_SETDESKWALLPAPER)`. | Native. |
| Video / animated wallpaper | No official API for a window behind desktop icons. Tools like Wallpaper Engine use the undocumented WorkerW trick. | Phase 1: draw it in our own full-screen window at the bottom of the z-order, labelled "platform-rendered". WorkerW stays an opt-in experiment, never the default (the prompt bans undocumented hacks as the main strategy). |
| Cursors | Supported: write the per-user cursor scheme under `HKCU\Control Panel\Cursors` and call `SystemParametersInfo(SPI_SETCURSORS)`. Formats .cur / .ani. | Native. Always save the old scheme first for rollback. Cursor trails and click effects are an overlay of ours, not native. |
| Taskbar | No supported API to restyle the Windows 11 taskbar. Tools that do it inject into Explorer. | Offer a platform-rendered bar instead, plus the supported toggles (auto-hide via `SHAppBarMessage`). Never inject into explorer.exe. |
| Start menu, tray, quick settings | Not customizable through public APIs. | Our own launcher and panels, labelled as such. Replacing Start is a separate project, as the prompt says. |
| Window borders / corners / title bars of other apps | Limited: DWM attributes (`DWMWA_BORDER_COLOR`, corner preference) affect windows you own. Changing other processes' windows means hooks. | Apply to our own windows only. Maybe later: an opt-in border-colour helper using documented DWM calls on top-level windows, clearly labelled. |
| GPU / CPU / sensors | CPU/RAM easy (`sysinfo` crate). GPU load and temperatures need vendor APIs or PDH counters, and are often missing. | Show "not available" rather than a made-up number. |
| Performance | Transparent always-on-top WebViews cost memory (each WebView2 window is its own renderer). | Draw all runtime surfaces in as few windows as possible. Pause when fullscreen apps or games run. |
| Plugins | Third-party JS in our process can reach Tauri commands. | Plugins run in a sandboxed iframe or a separate WebView with no Tauri IPC, talking through a `postMessage` broker that checks declared permissions. |
| Secrets | API keys must not sit in the frontend or logs. | OS keychain (Windows Credential Manager) via the `keyring` crate [likely: crate supports Windows Credential Manager and Linux Secret Service]. The UI only sees "key saved: yes/no". AI calls happen in Rust. |
| Code signing / SmartScreen | Unsigned installers trigger warnings. | Needed before public release (Milestone 8). Costs money. |

The Windows API names above are from memory and marked [likely]. Each gets checked against Microsoft Learn when its milestone starts.

## 5. Database and theme schema

### SQLite tables (local, one file in the app data folder)

```sql
CREATE TABLE folders (id TEXT PRIMARY KEY, name TEXT NOT NULL, parent_id TEXT REFERENCES folders(id) ON DELETE CASCADE);
CREATE TABLE assets (
  id TEXT PRIMARY KEY,            -- uuid
  sha256 TEXT NOT NULL UNIQUE,    -- content hash: identical files are stored once
  kind TEXT NOT NULL,             -- wallpaper|image|video|icon|app_icon|cursor|font|sound|animation|widget_res|theme_res
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  width INTEGER, height INTEGER, duration_ms INTEGER,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  meta TEXT NOT NULL DEFAULT '{}',-- JSON: source, licence, author, colours…
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE asset_tags (asset_id TEXT REFERENCES assets(id) ON DELETE CASCADE, tag_id TEXT REFERENCES tags(id) ON DELETE CASCADE, PRIMARY KEY (asset_id, tag_id));

CREATE TABLE themes (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  manifest TEXT NOT NULL,         -- the JSON below, validated before every write
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE theme_versions (     -- history, undo across sessions, rollback after apply
  id TEXT PRIMARY KEY, theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
  manifest TEXT NOT NULL, note TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE apply_log (          -- what changed on the real system, so it can be undone
  id TEXT PRIMARY KEY, theme_id TEXT, part TEXT NOT NULL,  -- wallpaper|cursor|startup…
  before TEXT NOT NULL, after TEXT NOT NULL, applied_at INTEGER NOT NULL, reverted_at INTEGER
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE plugins (id TEXT PRIMARY KEY, manifest TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0, installed_at INTEGER NOT NULL);
CREATE TABLE ai_providers (id TEXT PRIMARY KEY, kind TEXT NOT NULL, model TEXT, base_url TEXT, monthly_limit_usd REAL, enabled INTEGER NOT NULL DEFAULT 0);
-- API keys are NOT stored here: they live in the OS keychain, keyed by ai_providers.id
```

### Theme manifest (versioned JSON, the TypeScript type is mirrored in Rust with serde)

```ts
type AssetRef = { asset: string /* sha256 */ };
type Fill =
  | { type: 'solid'; color: string }
  | { type: 'gradient'; stops: [string, number][]; angle: number }
  | { type: 'image'; image: AssetRef; fit: 'cover' | 'contain' | 'tile' };
type Surface = { fill: Fill; opacity: number; blur: number; radius: number; border?: { width: number; color: string }; shadow?: { y: number; blur: number; color: string } };

interface ThemeManifest {
  format: 'desktop-theme'; schemaVersion: 1;
  id: string; name: string; author?: string; version: string; // semver of this theme
  requires: { app: string /* semver range */; platforms: ('windows' | 'linux')[] };
  tokens: {
    colors: Record<'primary' | 'secondary' | 'accent' | 'background' | 'surface' | 'text' | 'border', string>;
    fonts: { ui: string | AssetRef; mono?: string | AssetRef }; radius: number; motion: 'full' | 'reduced' | 'none';
  };
  wallpaper?: { monitors: { match: 'all' | string; source: AssetRef | { live: string }; fit: 'cover' | 'contain' | 'center' | 'tile'; overlay?: Fill; blur?: number }[]; playlist?: { assets: AssetRef[]; everyMin: number } };
  taskbar?: { mode: 'native' | 'platform'; position: 'top' | 'bottom' | 'left' | 'right'; surface: Surface; height: number; floating: boolean; autoHide: boolean; items: string[] };
  dock?: { enabled: boolean; position: 'bottom' | 'left' | 'right'; surface: Surface; iconSize: number; spacing: number; magnify: number; autoHide: boolean; pinned: { app: string; icon?: AssetRef }[] };
  launcher?: { hotkey: string; surface: Surface; layout: 'list' | 'grid'; sections: ('pinned' | 'recent' | 'apps' | 'web')[] };
  shortcuts?: { id: string; target: { kind: 'app' | 'file' | 'folder' | 'url'; value: string }; label: string; icon?: AssetRef; hotkey?: string; x: number; y: number }[];
  cursor?: { scheme: Partial<Record<'arrow' | 'hand' | 'ibeam' | 'wait' | 'appStarting' | 'sizeNS' | 'sizeWE' | 'sizeNWSE' | 'sizeNESW' | 'cross', AssetRef>>; size: number; effects?: { trail: boolean; click: 'none' | 'ripple' } };
  windows?: { scope: 'own' | 'all-supported'; borderColor?: string; corners?: 'default' | 'round' | 'small' | 'square'; animations: 'system' | 'none' };
  widgets?: { id: string; type: string /* built-in or plugin id */; version: string; x: number; y: number; w: number; h: number; monitor?: string; surface: Surface; props: Record<string, unknown>; refreshSec?: number }[];
  sounds?: Partial<Record<'click' | 'notify' | 'launch' | 'hover', { asset: AssetRef; volume: number; enabled: boolean }>>;
  advanced?: { css?: string /* preview and platform-rendered surfaces only, sanitised */ };
}
```

A theme file on disk is a `.zip` with `manifest.json` plus `assets/<sha256>.<ext>`. Importing checks the schema version, re-hashes every asset and rejects anything that fails validation. Each top-level key can be applied on its own ("apply only the cursor"), as the prompt asks.

## 6. Asset architecture

- **Storage:** `%APPDATA%/<app>/assets/<first 2 hex of sha256>/<sha256>.<ext>`. The file name is the content hash, so duplicates are free and references never break when the user renames an asset. The display name lives only in SQLite.
- **Pipeline (Rust):** receive file → check extension and magic bytes against an allow-list per kind → check the size limit per kind (proposal: images 25 MB, video 500 MB, fonts 10 MB, cursors 1 MB) → hash → if the hash exists, return the existing id → copy → extract metadata (dimensions, duration, font family) → make a thumbnail → insert the row.
- **Allowed formats (first pass):** images png/jpg/webp/gif/svg (svg sanitised), video mp4/webm, cursors cur/ani, fonts ttf/otf/woff2, sounds wav/mp3/ogg.
- **Use from anywhere:** every picker in every module opens the same `AssetPicker`, filtered by `kind`.
- **Delete safety:** deleting an asset that a theme still references asks first and lists those themes. A cleanup task removes files nothing references.
- **Serving to the UI:** through Tauri's asset protocol, with its scope limited to the assets folder.

## 7. Folder structure

The structure from the prompt, with these changes:

```
desktop-app/
├── src/                      # React UI
│   ├── app/                  # router, providers, error boundary
│   ├── components/ui/        # design-system primitives (Button, Field, Slider, Tabs, Dialog…)
│   ├── components/studio/    # canvas, inspector, explorer
│   ├── layouts/              # AppShell (sidebar + content)
│   ├── pages/<module>/       # one folder per module (23)
│   ├── services/             # TS wrappers around Tauri commands, one per Rust service
│   ├── schema/               # Zod schemas + TS types (ThemeManifest etc.), the single source for the UI
│   ├── stores/               # Zustand stores
│   ├── styles/tokens.css     # design tokens as CSS variables
│   └── lib/
├── src-tauri/
│   ├── src/
│   │   ├── main.rs, lib.rs
│   │   ├── commands/         # thin #[tauri::command] layer
│   │   ├── services/         # configuration, themes, assets, widgets, plugins, ai
│   │   ├── bridge/           # trait DesktopBridge + windows.rs (linux.rs later)
│   │   └── db/migrations/
│   ├── capabilities/         # Tauri permission files, least privilege
│   └── tauri.conf.json
├── resources/default-themes/
├── tests/                    # Vitest (UI), cargo test (Rust), Playwright later
├── docs/                     # architecture, progress log, decisions
└── package.json
```

## 8. Milestone 1: application foundation

**Done means:**
- `npm run tauri dev` opens a native window with the product name.
- A sidebar shows all 23 modules in sections, and every item opens its own page.
- The Dashboard is a real page: active theme placeholder, quick links, and the system check from section 0.
- Dark and light mode work and are remembered.
- Keyboard navigation works across the sidebar.
- `npm run build` and `cargo check` pass.

**Must not break:** the existing CrackedUI web app in this repo. The new app lives in its own folder and touches none of these files.

**Honest-UI rule for M1:** a page whose feature isn't built yet says what the module will do and which milestone brings it. It shows no fake controls ("no placeholder buttons that do nothing", from the prompt).

## 9. Milestone 1 checklist

1. Install the prerequisites: Rust (rustup, stable-msvc, 1.90 or newer) and Microsoft C++ Build Tools with "Desktop development with C++". Both are free. The Build Tools download is several GB [unverified size]. This needs your OK.
2. Scaffold with `npm create tauri-app@latest` (React + TypeScript + Vite), then add Tailwind, Lucide, React Router, Zustand, Zod and Vitest.
3. Design tokens (`tokens.css`): colours for dark and light, type scale, spacing scale, radii, motion durations. Tailwind reads them.
4. UI primitives: Button, IconButton, Field, Select, Slider, Switch, Tabs, Tooltip, Dialog, EmptyState, PageHeader, and a Badge for the native / platform / preview labels. Each has focus, hover, disabled and loading states.
5. AppShell: collapsible sidebar with sections (Create, Customize, Library, Community, System), a search box that filters modules, the content area and the window title bar.
6. Router: one route per module (23). A module registry in one file (id, name, icon, section, milestone, description) feeds both the sidebar and the pages.
7. Dashboard page.
8. 22 module pages: header, a short description of what the module will do, its capability label, and the milestone that brings it.
9. Settings page, the first real feature: theme mode (system, dark, light), saved with `tauri-plugin-store`.
10. Rust: a `DesktopBridge` trait with an empty Windows adapter, and one real command, `system_check` (OS version, WebView2 version, app version), shown on the Dashboard to prove the IPC works.
11. A capabilities file that allows only what M1 uses.
12. Tests: Vitest for the module registry and router (every module has a route and a page) and `cargo test` for `system_check`.
13. Docs: a README (how to run), `docs/progress.md`, and this plan.
14. Check: open the app at about 1280 px and 900 px wide, in dark and light mode, keyboard through the sidebar, clean console, then a fresh review.

## 10. Gate before Milestone 2

- All 14 checklist items are done and checked as described.
- The schema in section 5 is reviewed and frozen as `schemaVersion: 1`, because Milestone 2 starts writing it to disk.
- Decisions made: the product name for the new app, its licence, and whether it lives in its own GitHub repository.
- `docs/progress.md` lists what was checked and how.
