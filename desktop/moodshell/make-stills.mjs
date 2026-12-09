// Captures the running dashboard's four pages as stills for the landing page's dashboard window.
// Run with the dev server up:  node moodshell/make-stills.mjs  (optional: path to Chrome, or set CHROME)
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chrome = process.argv[2] || process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const base = 'http://[::1]:1420'; // same address the landing page's live view uses
const routes = ['dashboard', 'studio', 'ai', 'themes'];
const out = new URL('./img/', import.meta.url);
mkdirSync(out, { recursive: true });

const port = 9600 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(join(tmpdir(), 'stills-'));
const p = spawn(chrome, ['--headless=new', '--hide-scrollbars', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, 'about:blank']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40 && !ws; i++) {
  await sleep(250);
  try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); ws = t.find((x) => x.type === 'page')?.webSocketDebuggerUrl; } catch {}
}
if (!ws) { p.kill(); throw new Error('Chrome did not start'); }
const sock = new WebSocket(ws); let id = 0; const wait = {};
sock.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait[d.id]) wait[d.id](d); };
await new Promise((r) => (sock.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait[i] = r; sock.send(JSON.stringify({ id: i, method, params })); });
try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  // skip the first-run questions, so the stills show the pages a returning visitor sees
  await send('Page.navigate', { url: `${base}/` }); await sleep(1500);
  await send('Runtime.evaluate', { expression: "localStorage.setItem('crackedui.welcome', 'done')" });
  for (const r of routes) {
    await send('Page.navigate', { url: `${base}/#/${r}` });
    await sleep(3500); // let the app route and its images settle
    const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 82 });
    if (!shot.result?.data) throw new Error(`no screenshot for ${r}: ${JSON.stringify(shot.error)}`);
    writeFileSync(new URL(`dash-${r}.webp`, out), Buffer.from(shot.result.data, 'base64'));
    console.log(`img/dash-${r}.webp`);
  }
} finally { sock.close(); p.kill(); await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
