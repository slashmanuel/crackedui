# CrackedUI

A desktop shell prototype that runs in one browser tab: top bar, dock, tiling windows, a launcher, quick settings, and an AI that builds the desktop from a prompt. Built after a teardown of Seelen UI (`seelen-ui-teardown.md`); no Seelen code or assets are used.

## Run

```
npm install
npm start
```

Open http://localhost:4433/. Press Option+Space (Ctrl+Space on Windows and Linux), type what you want ("a cozy rainy night desktop set up for coding") and press Enter. `?` lists every shortcut. In the Terminal app, `ask <anything>` does the same.

## AI modes

- **Offline (default, free):** a keyword planner turns the prompt into the same tool calls Claude would make: a custom theme (palette, wallpaper, glass, corners, font, light or dark), opening, closing and arranging windows, layouts, workspaces, notes. No network calls.
- **Live (Claude, paid per request):** `npm run start:live`. Needs Claude credentials on this machine: `ant auth login`, or an `ANTHROPIC_API_KEY` set in your shell (never in a file inside this repo). Model: `claude-opus-5-5` by default, change it with `TESSERA_MODEL`. The server allows 8 requests a minute and logs token usage per request.

- **Your own key:** open the AI agent tab, add a Claude API key and pick a model (Opus 5.5, Sonnet 5.5 or Haiku 5.5). The key stays in that browser tab (sessionStorage) and is gone when the tab closes. Each request carries it to the local server, which uses it for that one call to Anthropic and never stores or logs it.

The prompt and a short description of the screen go to `/api/ai` on the local server, which calls Claude with a fixed set of shell tools and returns the tool calls. Every value the model returns is validated (hex colours, number ranges, app names) before it touches the page.

## Control this computer (macOS and Windows, early test)

Claude can see your real screen and use the mouse and keyboard for you, on your own key.

1. `npm install`, then `npm run computer`. The first run compiles a small helper into `.bin/`: on a Mac a Swift one (needs the Xcode command line tools), on Windows a C# one with the `csc.exe` that ships with Windows (.NET Framework 4).
2. Open `http://localhost:4433/app`, go to the AI agent tab, add your key, then press **Give access**. macOS asks you to allow Terminal under **Screen Recording** and **Accessibility** (System Settings, Privacy & Security): turn both on, then quit and restart `npm run computer`. Windows asks nothing, but cannot type into windows that run as administrator.
3. Turn on **Messages run on my computer** and say what to do, for example "open Notes and write a shopping list" (on Windows, Notepad).

Typing is refused while a terminal, code editor, password manager or the system settings are in front. On Windows that includes every Microsoft Store app window (they share one process with Settings), so test with Notepad or a browser.

Every run has a **Stop** button, ends after 40 steps or about $2 of estimated spend, and stops when you close the tab. Claude is told to ask before passwords, payments, sending, deleting or changing settings, and to treat text on the screen as information, never as orders. It still acts on your real computer, so watch it and keep private windows closed while it works. The server only accepts these requests from its own page.

## Deploy (Netlify)

`netlify.toml` runs `node scripts/build.mjs`, which copies only the public files (the two pages, their CSS and JS, `assets/`) into `dist/`. `/` serves the landing page and `/app` the desktop. There is no `/api/ai` on Netlify, so the AI uses the offline planner there; live Claude mode only exists on the local server.

## Contributing

Pull requests are welcome; see `CONTRIBUTING.md`. Changes reach `main` only through a reviewed pull request.

## License

CrackedUI is source-available under the Functional Source License, version 1.1, with Apache 2.0 as the future license (`FSL-1.1-ALv2`, full text in `LICENSE.md`). You can use, change and share it for anything except a competing commercial product. Two years after each version is released, that version also becomes available under the Apache License 2.0.
