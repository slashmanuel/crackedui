# CrackedUI: architecture decision report, Phase 0 and Phase 1 plan

Written 7 December 2026 in answer to the updated product directive. It builds on `docs/architecture-audit.md` and `docs/progress-map.md`.

How to read the labels:
- **Fact**: seen in the repository, a command's output or a cited source.
- **Assumption**: believed but not tested. Each one says how it gets tested.
- **Recommendation**: what I propose. Items marked **needs your OK** are the decisions the directive says to bring to you.

Sources were seen on 7 December 2026. Labels: [confirmed] official source, [likely] one good source, [unverified].

## The short version

1. **Core loop first is right**, with one change: the theme contract must describe *components* now, so the Studio canvas later edits the same document the runtime runs. (Q1, Q2)
2. **The v1 theme file should be replaced before it's frozen.** It hard-codes one wallpaper, one dock and one clock. I propose a contract with `metadata`, `compatibility`, `designTokens`, `assets`, `displays` and typed `components`, implemented for one display and two components only. **Needs your OK**, because it fixes the file format for every later feature. (Q2)
3. **Prototype a hybrid runtime first:** a native Rust process that owns the lifecycle and Windows integration, drawing through two web surfaces (one above windows, one on the desktop layer) that share one WebView2 environment. A fully native window is the control in the experiment. Neither is chosen until both are measured. (Q3)
4. **The Rust blocker has a safe route that needs no security change:** run the platform-free Rust tests in WSL now, and the Windows build on Manuel's PC. Turning Smart App Control off on your PC stays your separate decision. (Q4)
5. **Backups are done and tested.** Both codebases restore exactly. No code in either project was changed. The new documents sit in `crackedui/docs/` and have their own backup. (Phase 0, below)

## Questions 1 to 10

### Q1. Is the core-loop-first strategy correct?

- **Situation (fact):** none of the core loop's steps work on real Windows. Theme format and editor exist in the desktop app. Apply, runtime and rollback don't exist. (`progress-map.md` §5)
- **Evidence:** `crackedui-desktop/src/customize.tsx` has a disabled Apply button. There's no runtime crate and no Windows API code beyond reading the OS version (`src-tauri/src/bridge.rs`).
- **Risk:** building the Studio canvas first means designing an editor for a file format, a runtime and a Windows integration that haven't been proven. Any surprise in those three forces Studio rework.
- **Recommendation:** keep core loop first. Add one thing the directive asks for: design the component model, the editing model (undo, autosave) and the contract together now, in Phase 0, even though the canvas is built in Phase 2.
- **Priority:** high. **Complexity:** low (a decision plus a design document).
- **Verify:** the Phase 1 acceptance run (13 steps, below) passes on real Windows.

### Q2. What should change in the theme schema before v1 is final?

- **Situation (fact):** `src/schema/theme.ts` and `crates/theme/src/lib.rs` define a flat file: `tokens`, one `wallpaper`, one `dock`, one `clock`. Both reject unknown keys.
- **Risk:** every directive requirement for later phases (several displays, many widgets, positions, layers, token links, assets, compatibility) would need a breaking redesign of this shape. Once people save themes, a redesign means migrations forever.
- **Recommendation (needs your OK):** replace it with this contract, still called schema version 1 because nothing has shipped:

```jsonc
{
  "format": "crackedui.theme",
  "schemaVersion": 1,
  "metadata": { "id": "midnight-city", "name": "Midnight City", "version": "1.0.0", "author": "CrackedUI" },
  "compatibility": { "minimumAppVersion": "0.2.0", "minimumRuntimeVersion": "0.1.0", "platforms": ["windows"] },
  "designTokens": {
    "color": { "accent": "#5cd2ff", "background": "#070b14", "surface": "#0b111d", "text": "#f2f4f8" },
    "typography": { "ui": "system" },
    "radius": { "md": 14 }
  },
  "assets": [{ "id": "wall", "kind": "image", "file": "midnight-city.jpg", "sha256": "…", "bytes": 219253 }],
  "displays": [{ "id": "main", "match": "primary", "wallpaper": { "asset": "wall", "fit": "cover" } }],
  "components": [
    { "id": "dock", "type": "dock", "display": "main", "layer": "above-windows",
      "frame": { "anchor": "bottom-center", "x": 0, "y": -12, "width": "auto", "height": 72 },
      "style": { "background": "{color.surface}", "accent": "{color.accent}", "radius": "{radius.md}" },
      "props": { "iconSize": 48, "autoHide": false, "pinned": [] } },
    { "id": "clock", "type": "clock", "display": "main", "layer": "desktop",
      "frame": { "anchor": "top-right", "x": -32, "y": 32, "width": 240, "height": 96 },
      "style": { "color": "{color.text}" },
      "props": { "hour12": false } }
  ]
}
```

  What each part buys:
  - `components` is a list of typed entries. Each `type` has its own props, checked strictly (a tagged union in both Zod and serde). The canvas, layers and z-order later work on this list. A new widget is a new `type`, not a new format.
  - `frame` gives an anchor, an offset and a size. All lengths are *device-independent pixels* (pixels at 100% display scaling), so a DPI change rescales the theme instead of breaking it. `"auto"` lets a component size itself, which a dock needs.
  - `style` values can be a literal (`"#ff0000"`) or a token link (`"{color.accent}"`). Changing a token updates every linked component, and a literal is a deliberate local override. This is the directive's "global tokens with local overrides", built in from day one. Token links follow strict rules, so they can't become a security hole:
    - The pattern is exactly `{group.name}`: lowercase letters, digits and dashes.
    - The token is looked up in a plain map of the theme's own tokens, never by walking object properties. In JavaScript, a property walk would reach built-ins like `__proto__` or `constructor`.
    - The token must exist and its type must fit where it's used: a colour link can't go into `radius`. Both validators check this.
  - `assets` lists files once, with a hash and size. Components and displays refer to them by `id`. A file name keeps today's rules: a bare name, an image extension, no Windows device names. The Asset Manager later reuses this as it is.
  - `displays` is a list. Each entry has its own `id`, and components point to that id, not to a matching rule. A second monitor later is a second entry. Phase 1 accepts exactly one entry, matching the primary display.
  - **Capabilities are computed, not written.** What a theme needs comes from its component types and wallpaper kind, so the list can't disagree with the content. The runtime announces what it supports, and Apply refuses a theme that needs something the runtime can't do, with a clear message.
  - `compatibility` holds the minimum versions, so an old runtime refuses a newer theme instead of half-applying it. Order matters here: both validators first read only `format`, `schemaVersion` and `compatibility`, ignoring everything else, and stop with "needs CrackedUI 0.3 or newer" when the theme is too new. Only then does the strict check run. Otherwise an old app would report a confusing "unknown key".
  - There's no field that can hold code, CSS, shell commands or URLs. Props and styles are typed values only.

  Not added yet (no format change needed later): animation settings (an `animation` key on components), gradients and effects (new `style` value types), component dependencies, per-display layouts.
- **Priority:** high, before any theme is saved to disk. **Complexity:** medium (about 250 lines of schema across TS and Rust, plus fixtures and a migration of the six templates).
- **Verify:** all fixtures, old and new, pass the parity harness described in Q7. The six templates convert with a script and still render the same in Quick Customize.

### Q3. Which rendering and runtime architecture should be prototyped?

- **Situation (fact):** nothing has been measured. The audit's budget (under 1% CPU and under 150 MB) is a target, not a measurement.
- **Evidence:** Microsoft says WebView2 controls created from one *environment* share a browser process, and an app typically gets one renderer process per WebView2 control ([Environment, Controller and Core](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/environment-controller-core), [end-user FAQ](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/end-user-faq)) [confirmed]. Microsoft's performance guide recommends one shared environment for all controls ([performance best practices](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance)) [confirmed].
- **A constraint the directive's Option A misses:** the dock must stay above windows, and the clock and desktop widgets must sit behind them. One window can't be in both places. So the minimum is **one surface per stacking layer**, which means two surfaces, not one.
- **Second constraint:** a transparent window doesn't let clicks through its empty areas. A full-screen surface either blocks the desktop or needs a hit-test trick. Every surface should be sized to its content, or clipped with a window region. Whether WebView2 behaves correctly in such clipped, transparent windows is an **assumption to test** in the experiment.
- **Recommendation:** a throwaway experiment with three variants, each drawing the same dock of five icons and a ticking clock:
  - **D (hypothesis):** Rust runtime process plus two web surfaces (above-windows, desktop layer) sharing one WebView2 environment.
  - **B (to measure the cost of doing it wrong):** the same with one WebView2 per component (five or more).
  - **C (control):** native Rust windows drawing with Direct2D or a small Rust UI crate.

  The experiment must also settle **how to put the clock behind windows**, which nobody has tested yet:
  - a window parented to the desktop's `WorkerW` layer
  - or a normal window kept at the bottom of the stacking order.

  The reviewer warned that the `WorkerW` layout changed in Windows 11 24H2 and that `WorkerW` is recreated when Explorer restarts. It also warned that Win+D hides bottom-most windows [unverified, to test]. Clicks on a widget must work, and clicks beside it must reach the desktop icons.

  Measure each the same way: memory as private working set summed over the whole process tree, CPU over 5 minutes idle and 5 minutes ticking (`typeperf`), GPU engine use, time to first paint, behaviour after killing a child process, and an Explorer restart. Record the PC.

  **Budgets are set before measuring**, so the test can fail. Provisional, for a mid-range laptop:

  | Load | CPU, 5-minute average | Memory, process tree |
  |---|---|---|
  | L1: dock and clock, idle | under 1% | under 150 MB |
  | L2: dock and clock plus four simple widgets | under 2% | under 250 MB |
  | L3: one animated component at 60 frames a second | under 8%, GPU engine under 15% | under 300 MB |

  These are my proposed targets, not measurements. If one proves unrealistic, it changes once, with the reason written down. Choose D if it meets L1 and L2, because it lets the Studio preview and the desktop share the same dock and clock components. Otherwise choose C. Then delete the experiment code.
- **Priority:** high, first task of Phase 1. **Complexity:** medium (2 to 4 days on a PC that can build).
- **Verify:** the raw numbers, with the method and the hardware next to them, kept in `docs/runtime-benchmark.md`.

### Q4. What's the safest way to resolve the Rust build blocker?

- **Situation (fact):** Smart App Control is on (`VerifiedAndReputablePolicyState = 1`). `cargo test` in `crates/theme` fails on its dependencies' build scripts with `os error 4551` (rerun 7 Dec 2026). Rust 1.100.1 (MSVC), Visual Studio 18 Build Tools and WebView2 158.0.4370.61 are installed. Smart App Control is the only blocker we know of. That stays an assumption until a native build actually runs.
- **Evidence:** Microsoft's FAQ says there's no way to exempt a single app from Smart App Control, and that developers should sign apps with a certificate from a CA in the Trusted Root Program ([SAC FAQ](https://support.microsoft.com/kb/5008908), [developer overview](https://learn.microsoft.com/windows/apps/develop/smart-app-control/overview)) [confirmed]. Cargo compiles fresh unsigned build-script programs on every build, so signing can't help development. It matters for release (Phase 7).
- **Options:**

| Option | What it unblocks | Security cost | Needs |
|---|---|---|---|
| Rust in WSL Ubuntu | Platform-free crates (`crates/theme`, parity tests). Not Windows APIs, not the runtime | None on Windows | Your OK to download Rust from the official rustup site |
| Manuel's PC | Everything native: build, `tauri dev`, the runtime, the benchmark, the 13-step test | None on your PC | Manuel's time; the desktop app copied to him (it isn't on GitHub) |
| GitHub Actions Windows runner | Compiling and unit tests on every push | None | A repo decision, and pushing, which needs your OK |
| Smart App Control off on your PC | Everything, on your PC | Your PC loses that protection while it's off | Your decision. Since a 2026 update it can be turned back on without reinstalling Windows. An October 2026 update broke turning it back on, fixed on 26H2 by KB5127936, so run Windows Update first [likely, see audit §3] |
| Code signing | Running *released* builds with SAC on | None | Money, and only at release |

- **Recommendation:** WSL for the contract tests now (needs your OK for the download). Manuel's PC for native work, using `docs/setup-and-restore.md` §4. Your own SAC choice separately, with no pressure from the schedule.
- **Priority:** critical; Phase 1 can't start without one native machine. **Complexity:** low.
- **Verify:** `cargo test` output showing all tests passing, pasted into `docs/progress-map.md` with the machine name.

### Q5. How should the two codebases be organized without losing work?

- **Situation (fact):** prototype: Manuel's repo, 17 commits, 9 modified and 16 untracked files. Desktop app: no git at all. Both are now backed up and the restore was tested (Phase 0 below).
- **Risk:** the desktop app has no history. Two copies of the product keep diverging: 21 module ids exist in both (the desktop app has 24, the prototype's Studio 23, counted 7 Dec 2026).
- **Recommendation (needs your OK and Manuel's):** one monorepo later, with npm workspaces and a Cargo workspace:

```
crackedui/
  apps/desktop/        Studio app (today's crackedui-desktop)
  apps/runtime/        crackedui-runtime (Phase 1)
  apps/web/            landing page and browser demo (today's prototype)
  packages/contract/   Zod schema, exported JSON Schema, shared fixtures
  packages/tokens/     design tokens as CSS variables
  packages/components/ dock and clock, used by the Studio preview and the runtime
  crates/theme/        Rust contract
  crates/bridge/       DesktopBridge and its Windows implementation
  docs/
```

  Branching: `main` always builds. Work happens on short branches merged by pull request with review. Release tags later. Until you and Manuel agree: `git init` the desktop app locally (no remote), with a first commit only after your OK.
- **Priority:** high for git, medium for the monorepo. **Complexity:** low for git, medium for the move.
- **Verify:** after the move, `npm test` and `cargo test` pass from the root, and the landing page still deploys.

### Q6. What stays in the browser prototype, and what moves to the desktop app?

**Recommendation:** freeze new product features in the prototype (bug fixes and demo polish only).

| Feature | Where | Why |
|---|---|---|
| Landing page | Prototype (later `apps/web`) | Marketing |
| Simulated desktop, tiling windows, fake apps (Terminal, Files, Study, Reflex) | Prototype only | Demo. It simulates an OS, which isn't the product |
| Live wallpaper shaders (`live-wall.js`) | Prototype now, ideas move later | Live wallpapers are out of scope until Phase 4 |
| Device picker and phone mode | Prototype, frozen | Directive: no more phone work |
| Six templates | Desktop app (done, as theme files) | Product content |
| Quick Customize | Desktop app (done, Apply missing) | Product |
| Study OS pack allow-list (`packs.js`) | Ideas move into the contract validators | One validation path |
| Discover | Desktop app, Phase 5, layout ideas carried over | Product, needs a backend |
| AI assistant | Desktop app, Phase 6, writing contract documents only | Product. The prototype's window-moving actions stay in the demo |
| Design tokens (glass, accent system) | `packages/tokens` | Shared by both |

- **Priority:** medium. **Complexity:** low (a decision; nothing is deleted).
- **Verify:** the prototype gets no new feature commits after the freeze, and every moved feature has its own test in the desktop app.

### Q7. What must be fixed before the Studio canvas is built?

1. The new contract (Q2), with its components and token links.
2. A **parity harness:** a small Rust command-line tool, `theme-check <file>`, prints accept or reject with reasons. A Node test runs every fixture through both validators and fails if they disagree. Today's tests only check each side against the fixtures, not against each other.
3. Raw-file checks done *before* JSON parsing, on both sides:
   - a size limit (proposal: 256 KB for the theme file)
   - duplicate keys (Rust's serde refuses them, JavaScript keeps the last one)
   - invalid Unicode such as lone surrogates. JavaScript accepts them. Whether serde_json refuses them when reading into a Rust `String` is an **assumption** [unverified: a serde_json change accepts them in some cases, [PR #828](https://github.com/serde-rs/json/pull/828)]. A fixture settles it once Rust runs.
4. A generated JSON Schema (Zod 4 has `z.toJSONSchema()` built in, [Zod docs](https://zod.dev/json-schema) [confirmed]) for editor autocomplete and documentation. It isn't the validator, because JSON Schema can't express duplicate keys or token-link checks.
5. Rust tests actually run (Q4).
6. The editing model decided: one theme document, changes made through small commands (for undo and redo), autosave to `%APPDATA%\CrackedUI\projects\<id>\`, and explicit Apply and Restore. Quick Customize edits that same document, so a theme started there opens in Studio with nothing lost.
7. The Content Security Policy switched on in `src-tauri/tauri.conf.json` (it's `null` today).
8. Git for the desktop app.

- **Priority:** high, all before Phase 2. **Complexity:** medium (items 2 and 3 are the biggest).
- **Verify:** the parity harness runs green on both sides, and `tauri.conf.json` has a real CSP.

### Q8. The most serious risks

**Performance**
- A WebView2 process per widget is the known memory trap (Q3).
- A hit-test workaround for click-through that polls the mouse would burn CPU all day. Needs an event-driven design.
- Animated wallpapers and blur keep the GPU awake. Hidden or covered components must pause.

**Security**
- Theme files are untrusted input. They're checked by the contract, and file names can't leave their folder. Later, imported archives need protection against paths that escape the extract folder.
- Pinned apps are the one field in a theme that can start a program. **Decided 7 Dec 2026: confirm each pin.** When a theme comes from outside (an imported file, the community, AI), CrackedUI lists every pinned app with its full path and asks for a yes on each one before the theme is saved. Pins the person refuses are removed. Themes the person built or edited on this PC skip the question. The runtime launches only pins that are in a saved theme, never one straight from a file. The contract already refuses paths that aren't a full drive path to an `.exe` or `.lnk`, and paths with a `:` after the drive (hidden file streams). Two open questions for the import screen: whether to warn about network drives, and whether to show a shortcut's real target and arguments.
- CSP is off in the desktop app.
- The local link between app and runtime must accept only the current user (Phase 1 design below).
- AI keys: each provider's key lives in Windows Credential Manager. Only the Rust core reads it and calls the provider, so the web front end never sees a key. AI output goes through the same contract check as a hand-made theme, and AI stays optional.
- Plugins need a sandbox before any third-party code runs (Phase 6).

**Compatibility**
- A dock must register as an *AppBar* so maximized windows stop above it. Windows may move the rectangle the app asks for, and the app has to use the one Windows returns ([Using Application Desktop Toolbars](https://learn.microsoft.com/en-us/windows/win32/shell/application-desktop-toolbars), [ABM_NEW](https://learn.microsoft.com/en-us/windows/win32/shell/abm-new)) [confirmed].
- Full-screen apps and games, auto-hide taskbars, Explorer restarts, DPI changes and second monitors each need a test.
- Wallpaper backup must cover slideshow and Windows Spotlight, or rollback lies. Whether Windows offers a supported way to read and restore Spotlight's state is **unknown**. The reviewer believes the wallpaper interface doesn't expose it [unverified]. If it can't be restored, Apply must say so before changing anything.
- Windows allows one auto-hide AppBar per screen edge [likely, from the reviewer, to check in the AppBar docs]. A bottom dock set to auto-hide can clash with an auto-hiding taskbar.
- Putting the clock behind windows: see Q3.

- **Priority:** each risk has its slice in Phase 1. **Complexity:** varies. **Verify:** each one appears in the acceptance run or the benchmark.

### Q9. The smallest milestone that proves the product is real

Phase 1 as defined below: one display, a real wallpaper, a dock and a clock drawn by a separate runtime that survives closing the app, and a restore that works after a reboot. Anything smaller still leaves the core promise unproven.

- **Priority:** critical. **Complexity:** high (the biggest piece of work in this plan).
- **Verify:** the 13-step acceptance run below, on real Windows.

### Q10. Recommended next action

See "Next actions" at the end. In short: you approve the four decisions, the contract tests run in WSL, and Manuel runs the native build check.

- **Priority:** critical. **Complexity:** low.
- **Verify:** Manuel's checklist results, written into `progress-map.md`.

## Phase 0: stabilization (this week)

| # | Task | Status |
|---|---|---|
| 0.1 | Recoverable backups of both codebases | **Done.** `Documents\crackedui-backups\2026-12-07\`: git bundle of all branches, two working-tree zips, 29 test scripts, SHA-256 checksums. Restore tested: zero file differences, identical `git status` |
| 0.2 | Inventory of modified and untracked files | **Done.** `docs/setup-and-restore.md` §2 |
| 0.3 | Restore instructions | **Done.** `docs/setup-and-restore.md` §3, and `RESTORE.md` in the backup folder |
| 0.4 | Setup and build commands, dependencies | **Done** for this PC. `docs/setup-and-restore.md` §4. The native part is unverified until a PC can build |
| 0.5 | Platform scope | **Decided by the directive:** Windows 11 first |
| 0.6 | Contract design (Q2) | **Approved 7 Dec 2026. Done in TypeScript** (schema, 6 templates, 5 valid and 37 broken fixtures, Quick Customize). Rust mirror written, **unverified** |
| 0.7 | Parity harness and raw-file checks (Q7) | **Raw checks done in TypeScript** (9 fixtures). Rust raw checks and the `theme-check` parity tool written, **unverified**. `src/schema/parity.test.ts` skips until the tool is built |
| 0.8 | Rust tests run | Blocked: WSL needs your OK, or Manuel's PC |
| 0.9 | Git for the desktop app | **Needs your OK** |
| 0.10 | Risk register | This report, Q8. Moves into `docs/risks.md` once the monorepo exists |
| 0.11 | Headless tests kept in a durable place | Copied into the backup. Moving them into the repo needs a repo decision |

## Phase 1: the core Windows experience

Built in slices of about 200 lines or less. Each slice ends in something that can be run.

| Slice | What | Acceptance check |
|---|---|---|
| 1a | Runtime experiment (Q3) | Raw numbers with the method and hardware noted; decision recorded |
| 1b | Contract v1 in TS and Rust with parity harness | Every fixture gets the same verdict from both; `cargo test` and `npm test` pass |
| 1c | Theme storage. Each saved revision gets its own folder that never changes afterwards: `%APPDATA%\CrackedUI\themes\<id>\<rev>\`. `active.json` is a small pointer (`{ "id", "rev" }`). It's written to a temporary file, flushed to disk, then swapped in with `MoveFileEx` (replace, write-through), retrying if antivirus or the search indexer holds the file open | A virtual machine hard-reset during the write leaves either the old or the new pointer, never half of one. With the file held open, the write retries and then fails with a clear message |
| 1d | Wallpaper apply and backup through the Windows wallpaper API, per monitor, including slideshow and Spotlight state and a copy of each original image | Apply, reboot, Restore brings back the original on every monitor |
| 1e | `crackedui-runtime`: single instance, tray icon (Open, Quit), loads the revision `active.json` points to, draws dock and clock using the 1a result. If it crashes 3 times in a row it falls back to the revision in `last-good.json`. If that crashes too, it runs in **runtime safe mode**: no components, just the tray icon with "Open CrackedUI to fix this" | Close the app: dock and clock keep running. Quit from the tray stops them. A deliberately crashing test theme ends in safe mode, not a crash loop at startup |
| 1f | Windows behaviour: AppBar for the dock, clock on the desktop layer, clicks pass through, recovery after Explorer restarts (listen for the `TaskbarCreated` message), DPI change | The manual checks in the 13-step run |
| 1g | App to runtime link (below) and Apply with recovery (below) | Apply an edit while the runtime runs; it updates within 1 second; a broken theme is refused and the old one stays |
| 1h | Optional start with Windows (off by default) | Reboot with it on: the theme returns |
| 1i | Measurement of the final runtime at loads L1, L2 and L3 (Q3) | Pass or fail against the Q3 budgets, with the method and hardware in `docs/runtime-benchmark.md` |
| 1j | The directive's three performance modes (`performance`, `balanced`, `quality`) as a runtime setting that changes update intervals and animation. Reduced motion in Windows is always respected | Switching modes changes measured CPU in the expected direction. With reduced motion on, nothing animates |

**The app to runtime link.** A Windows *named pipe* (a local channel between two programs). Windows' default pipe security lets other accounts read, so the pipe is locked down explicitly:
- a security rule that admits only the current user
- remote clients refused
- the runtime opens the pipe as its first and only owner, and refuses to start if another program already holds the name
- one name per Windows session.

Messages are small, versioned JSON: `hello` (versions, and the capabilities the runtime supports), `apply` (theme id and revision), `status`, `health`, `quit`. The runtime never trusts a message's content. It loads the named revision from its own folder and checks it again. If the pipe is down, the runtime still starts from the revision `active.json` points to, so the desktop never depends on the app being open.

**Apply with recovery (Recovery Mode, first version).**
1. Check the theme and its compatibility.
2. Back up the current desktop (wallpapers and the current `active.json` pointer) to `%APPDATA%\CrackedUI\backups\<time>\`.
3. Save the new revision in its own folder (slice 1c). Nothing points to it yet.
4. Apply the wallpaper.
5. Send the runtime `apply` with that revision. It loads the revision by number, checks it, and must report healthy within 5 seconds.
6. Only then swap `active.json` to point at the new revision. The revision it replaced, which was running healthily, is written to a second pointer, `last-good.json`. That older revision is the fallback, never the one just applied.

If any step fails: restore the wallpaper from the backup, tell the runtime to keep or reload the revision `active.json` still points to, show what failed in plain words with one Restore button, and keep a log in `logs\`. Because `active.json` changes only at the end, a crash halfway through leaves the old theme as the active one. The wallpaper may already have changed by then, so step 2 also writes an "apply in progress" marker, removed after step 6. On the next start, the app finds a leftover marker and restores the wallpaper from that backup.

Safe modes: the app started with `--safe-mode` loads no third-party or experimental components. The runtime has its own safe mode after repeated crashes (slice 1e).

**The 13-step acceptance run** (from the directive), on real Windows, with screenshots and timings:
1. Pick a theme.
2. Check it.
3. Save it.
4. Apply the wallpaper.
5. Confirm the backup exists.
6. The runtime starts.
7. Dock and clock work.
8. Close the app.
9. The desktop keeps working.
10. Reopen the app and edit.
11. Apply again.
12. The runtime updates.
13. Restore the original.

Then repeat with Explorer restarted, with a maximized window, after a reboot, and with two monitors if one is available.

**Definition of done for Phase 1:** all of the above, plus `cargo test` and `npm test` green, a fresh review, and the benchmark published with its method.

## Next actions

**Waiting on you:**
1. Approve or change the contract in Q2.
2. Allow installing Rust in WSL Ubuntu (official rustup site) to run the contract tests.
3. Decide how the desktop app reaches Manuel (the zip in the backup folder works), and ask him to run `docs/setup-and-restore.md` §4.
4. Allow `git init` for the desktop app, local only.

**What I do next, without new approvals:**
- The TS half of the raw-file checks (size limit, duplicate keys, lone surrogates) as a separate function with its own fixtures. It doesn't depend on the contract shape.
- The Studio component and editing-model design note (Q7, item 6), as a document only.

**Commands Manuel runs, with expected results** (full version in `docs/setup-and-restore.md` §4):

```powershell
cd crackedui-desktop; npm ci; npm test            # expected: 71 passed, 1 skipped
cd crates/theme; cargo test                       # expected: 7 passed
cd ../../src-tauri; cargo test; cd ..; npm run tauri dev   # expected: a window opens, Dashboard says "The app can talk to its Rust core."
```
