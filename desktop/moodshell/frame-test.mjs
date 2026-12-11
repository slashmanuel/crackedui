// Frame test on the laptop's real GPU: share of frames under 17 ms while idling on the hero, scrolling the page, switching looks.
// Usage: node moodshell/frame-test.mjs [chrome.exe] [url]   (pass mark: at least 95% of frames under 17 ms in all three)
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const chrome = process.argv[2] || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = process.argv[3] || 'http://localhost:1420/moodshell/';
const dir = mkdtempSync(join(tmpdir(), 'frames-')), port = 9800 + Math.floor(Math.random() * 150), css = '';
const p = spawn(chrome, ['--headless=new', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--hide-scrollbars', `--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, 'about:blank']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; for (let i = 0; i < 40 && !ws; i++) { await sleep(250); try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const pg = t.find((x) => x.type === 'page'); if (pg) ws = pg.webSocketDebuggerUrl; } catch {} }
const sock = new WebSocket(ws); let id = 0; const wait = {}; const errs = [];
sock.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait[d.id]) wait[d.id](d); if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
await new Promise((r) => (sock.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait[i] = r; sock.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }))?.result?.result?.value;
await send('Page.enable'); await send('Runtime.enable');
if (css) await send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.append(s); });` });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
for (let i = 0; i < 40; i++) { await sleep(250); if ((await ev(`document.getElementById('favicon')?.href || ''`))?.startsWith('data:image')) break; }
await sleep(8000); // let the first paint of the page finish before measuring
const gpu = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL).slice(7, 40) : 'no webgl'; })()`);
// records rAF gaps while fn runs
const measure = (body) => ev(`(async () => {
  document.documentElement.style.scrollBehavior = 'auto';
  const gaps = []; let last = performance.now(), on = true;
  const tick = (t) => { gaps.push(t - last); last = t; if (on) requestAnimationFrame(tick); };
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
  await (async () => { ${body} })();
  on = false; await new Promise((r) => setTimeout(r, 50));
  const s = gaps.slice(1).sort((a, b) => a - b), n = s.length;
  const ok = s.filter((g) => g < 17.5).length;
  return { frames: n, under17: Math.round(ok / n * 100), p95: +s[Math.floor(n * .95)].toFixed(1), max: +s[n - 1].toFixed(0) };
})()`);
const idle = await measure(`await new Promise((r) => setTimeout(r, 3000));`);
const scroll = await measure(`const H = document.documentElement.scrollHeight - innerHeight; for (let y = 0; y <= H; y += 18) { scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); } for (let y = H; y >= 0; y -= 36) { scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); }`);
const looks = await measure(`scrollTo(0, 0); await new Promise((r) => setTimeout(r, 400)); for (const m of ['gaming', 'cozy', 'anime', 'study']) { document.querySelector('#looks [data-mood=' + m + ']').click(); await new Promise((r) => setTimeout(r, 900)); }`);
const f = (o) => `${String(o.under17).padStart(3)}% under 17ms, p95 ${String(o.p95).padStart(5)}, max ${String(o.max).padStart(4)} (${o.frames} frames)`;
console.log(`GPU ${gpu}\n  idle hero : ${f(idle)}\n  scroll all: ${f(scroll)}\n  4 looks   : ${f(looks)}${errs.length ? '\n  ERRORS ' + errs.join(' | ') : ''}`);
sock.close(); p.kill();
