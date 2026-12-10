// Local server: serves the page and proxies /api/ai to Claude.
// Live AI is OFF unless TESSERA_AI=live is set, or the person brings their own key in the x-claude-key
// header (kept in their browser tab, used for that one request, never logged or stored here).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import * as computer from './computer.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4433;
const LIVE = process.env.TESSERA_AI === 'live';
const MODEL = process.env.TESSERA_MODEL || 'claude-opus-5-5';
const USER_MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']); // what the key panel offers
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5', 'claude-sonnet-5-5']);
const MAX_PER_MINUTE = 8; // ponytail: global in-memory limit, enough for one local user
const KEY = /^sk-ant-[\w-]{20,300}$/;
const ANTHROPIC_URL = 'https://api.anthropic.com'; // a person's key only ever goes here, whatever ANTHROPIC_BASE_URL says

const client = LIVE ? new Anthropic() : null; // ANTHROPIC_API_KEY or an `ant auth login` profile

const APPS = ['terminal', 'notes', 'files', 'music', 'monitor', 'settings'];
const TEMPLATES = ['clear', 'rose', 'graphite', 'snow', 'midnight', 'cloud', 'lofi', 'ink'];
const hex = { type: 'string', description: '6-digit hex colour like #1a2b3c' };
const TOOLS = [
  {
    name: 'set_theme',
    description: 'Apply a complete custom theme to the whole desktop: wallpaper, accent, glass chrome, windows, corners and font. Use it whenever the user asks for a look, mood, style, colours or theme.',
    strict: true,
    input_schema: {
      type: 'object', additionalProperties: false,
      required: ['name', 'scheme', 'accent', 'wallpaper_base', 'blobs', 'glass_tint', 'glass_opacity', 'blur', 'radius', 'window_bg', 'font'],
      properties: {
        name: { type: 'string', description: 'Short theme name, 1-3 words' },
        scheme: { type: 'string', enum: ['dark', 'light'], description: 'dark = light text on dark surfaces; light = dark text on light surfaces' },
        accent: hex,
        wallpaper_base: hex,
        blobs: {
          type: 'array', description: '2 to 5 soft colour glows layered over wallpaper_base',
          items: {
            type: 'object', additionalProperties: false, required: ['color', 'x', 'y', 'size'],
            properties: { color: hex, x: { type: 'integer', description: '0-100, % from left' }, y: { type: 'integer', description: '0-100, % from top' }, size: { type: 'integer', description: '20-90, % of screen' } },
          },
        },
        glass_tint: { ...hex, description: 'Tint of the translucent top bar, dock and panels. Must suit the scheme.' },
        glass_opacity: { type: 'number', description: '0.2 (very clear) to 0.9 (almost solid)' },
        blur: { type: 'integer', description: 'Backdrop blur in px, 0-40' },
        radius: { type: 'integer', description: 'Window corner radius in px, 0-24' },
        window_bg: { ...hex, description: 'Window body colour. Dark scheme: very dark. Light scheme: near white.' },
        font: { type: 'string', enum: ['system', 'rounded', 'mono', 'serif'] },
      },
    },
  },
  { name: 'open_apps', description: 'Open one window per listed app on the current workspace.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['apps'], properties: { apps: { type: 'array', items: { type: 'string', enum: APPS } } } } },
  { name: 'close_apps', description: 'Close windows of the listed apps on the current workspace. "all" closes every window there.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['apps'], properties: { apps: { type: 'array', items: { type: 'string', enum: [...APPS, 'all'] } } } } },
  { name: 'minimize_apps', description: 'Minimize windows of the listed apps on the current workspace.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['apps'], properties: { apps: { type: 'array', items: { type: 'string', enum: [...APPS, 'all'] } } } } },
  { name: 'focus_app', description: 'Bring an open app window to the front.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['app'], properties: { app: { type: 'string', enum: APPS } } } },
  { name: 'set_layout', description: 'Set how windows are arranged. dwindle = spiral tiling, columns = side by side, monocle = one window fills the screen, float = free windows. gap is the space between windows in px (0-24).', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['layout', 'gap'], properties: { layout: { type: 'string', enum: ['dwindle', 'columns', 'monocle', 'float'] }, gap: { type: 'integer' } } } },
  { name: 'switch_workspace', description: 'Go to workspace 1-4. Do this before opening apps meant for that workspace.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['workspace'], properties: { workspace: { type: 'integer' } } } },
  { name: 'write_note', description: 'Open Notes (if needed) and add this text at the end. Existing text is kept.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } } },
  { name: 'apply_template', description: 'Switch to one of the 8 free templates. It sets wallpaper, colours, widgets, clock, folder style and opens its apps. clear = Clear Sky (basic light), rose = Rose Hills (basic light), graphite (basic dark), snow (basic bright), midnight = Midnight City (coding), cloud = Cloud Nine (writing), lofi = Lo-fi Room (music), ink = Ink & Paper (focus).', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['template'], properties: { template: { type: 'string', enum: TEMPLATES } } } },
  { name: 'set_os', description: 'Lay the desktop out like Windows (taskbar) or macOS (menu bar and dock).', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['os'], properties: { os: { type: 'string', enum: ['win', 'mac'] } } } },
  { name: 'set_wallpaper', description: 'Change only the wallpaper to the picture of one template, keeping everything else.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['wallpaper'], properties: { wallpaper: { type: 'string', enum: TEMPLATES } } } },
  { name: 'set_bar_position', description: 'Move the Windows taskbar (bottom, top, left, right) or the Mac dock (bottom, left, right; never top).', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['position'], properties: { position: { type: 'string', enum: ['bottom', 'top', 'left', 'right'] } } } },
  { name: 'set_clock', description: 'Where the clock shows: in the bar, big on the desktop, or hidden.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['where'], properties: { where: { type: 'string', enum: ['bar', 'desktop', 'hidden'] } } } },
  { name: 'set_widgets', description: 'The full list of desktop widgets to show (replaces the current list; empty = none).', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['widgets'], properties: { widgets: { type: 'array', items: { type: 'string', enum: ['weather', 'calendar', 'sys', 'nowplaying'] } } } } },
  { name: 'set_folders', description: 'How the desktop folders look.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['style'], properties: { style: { type: 'string', enum: ['classic', 'flat', 'outline', 'glass'] } } } },
  { name: 'say', description: 'One short sentence back to the user about what you did. Call exactly once.', strict: true,
    input_schema: { type: 'object', additionalProperties: false, required: ['message'], properties: { message: { type: 'string' } } } },
];

const SYSTEM = `You control a desktop shell that runs in a browser. The user describes what they want; you change their screen by calling tools, all in a single reply. You get the current screen state with each request.

How to act:
- Do everything the request needs in one reply, using as many tool calls as it takes, then call say once.
- For any look, mood, colour or style request, call set_theme with a coherent, tasteful palette. Keep text readable: in the dark scheme surfaces are dark, in the light scheme they are near white. Blobs should be rich but not neon unless asked.
- Only open, close or move windows when the request asks for it or clearly implies it (for example "set me up for coding" implies a terminal, notes and the monitor).
- For a template, the bar, the clock, widgets, folders, the wallpaper picture or Windows/macOS, use those tools, not set_theme. Read the current values from the screen state.
- Never invent apps: the only apps are terminal, notes, files, music, monitor, settings.
- If something cannot be done with these tools, say so in the say message.`;

const hits = [];
function allowed() {
  const now = Date.now();
  while (hits.length && now - hits[0] > 60_000) hits.shift();
  if (hits.length >= MAX_PER_MINUTE) return false;
  hits.push(now);
  return true;
}

async function handleAI(req, res) {
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 32_000) return send(res, 413, { error: 'too large' }); }
  let data;
  try { data = JSON.parse(body); } catch { return send(res, 400, { error: 'bad json' }); }
  const prompt = typeof data.prompt === 'string' ? data.prompt.trim().slice(0, 600) : '';
  if (!prompt) return send(res, 400, { error: 'empty prompt' });
  const userKey = req.headers['x-claude-key'];
  if (userKey && !KEY.test(userKey)) return send(res, 400, { error: 'That does not look like a Claude API key (it starts with sk-ant-).' });
  if (!LIVE && !userKey) return send(res, 200, { mode: 'offline' });
  if (!allowed()) return send(res, 429, { error: 'Slow down: 8 AI requests a minute at most.' });

  const model = userKey && USER_MODELS.has(data.model) ? data.model : MODEL;
  const screen = JSON.stringify(data.screen ?? {}).slice(0, 4000);
  const userText = `<screen>${screen}</screen>\n\n<request>${prompt}</request>`;
  const params = {
    model,
    max_tokens: 16000,
    output_config: { effort: 'medium' },
    system: SYSTEM,
    tools: TOOLS,
    tool_choice: { type: 'auto' },
    messages: [{ role: 'user', content: userText }],
  };
  if (FALLBACK_MODELS.has(model)) Object.assign(params, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  try {
    const msg = await (userKey ? new Anthropic({ apiKey: userKey, baseURL: ANTHROPIC_URL }) : client).beta.messages.create(params);
    if (msg.stop_reason === 'refusal') return send(res, 200, { mode: 'live', calls: [], text: 'The model declined this request.', refusal: true });
    const calls = msg.content.filter((b) => b.type === 'tool_use').map((b) => ({ name: b.name, input: b.input }));
    const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim();
    const u = msg.usage;
    console.log(`[ai] ${msg.model}${userKey ? ' (their key)' : ''} in=${u.input_tokens} out=${u.output_tokens} calls=${calls.map((c) => c.name).join(',')}`);
    send(res, 200, { mode: 'live', model: msg.model, calls, text, usage: { input: u.input_tokens, output: u.output_tokens } });
  } catch (err) {
    const status = err?.status ?? 500;
    console.error('[ai] error', status, err?.message);
    send(res, 502, { error: status === 401 || /authentication/i.test(err?.message ?? '') ? (userKey ? 'Anthropic rejected that API key.' : 'No Claude sign-in or API key found.') : `Claude request failed (${status}).` });
  }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };
const ASSET = /^assets\/[a-z0-9-]+\.(png|svg|jpg)$/; // landing screenshots; strict names, no path traversal
const PUBLIC = new Set(['index.html', 'device.html', 'styles.css', 'app.js', 'ai.js', 'landing.html', 'landing.css', 'landing.js', 'templates.js', 'onboard.js', 'onboard.css', 'studio.js', 'studio.css', 'live-wall.js', 'desk.js', 'desk.css', 'packs.js', 'hub.js', 'hub.css', 'community.js', 'community.css', 'phone.js', 'phone.css']);

function send(res, status, obj) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// /api/computer/*: only this page may call it. A same-origin POST carries our Origin; another site's does not,
// and the Host check stops DNS rebinding.
const LOCAL = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const fromThisPage = (req) => LOCAL.has(req.headers.host) && [...LOCAL].some((h) => req.headers.origin === `http://${h}`);
async function handleComputer(req, res, route) {
  if (!computer.ENABLED) return send(res, 200, { enabled: false });
  if (req.method !== 'POST' || !fromThisPage(req)) return send(res, 403, { error: 'forbidden' });
  try {
    if (route === 'status') return send(res, 200, { enabled: true, busy: computer.busy(), ...(await computer.permissions()) });
    if (route === 'allow') return send(res, 200, { enabled: true, ...(await computer.permissions(true)) });
  } catch (err) { return send(res, 500, { error: `The control helper failed: ${err.message}` }); }
  if (route === 'stop') { computer.stop(); return send(res, 200, { ok: true }); }
  if (route !== 'run') return send(res, 404, { error: 'not found' });
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 8_000) return send(res, 413, { error: 'too large' }); }
  let data;
  try { data = JSON.parse(body); } catch { return send(res, 400, { error: 'bad json' }); }
  const task = typeof data.task === 'string' ? data.task.trim().slice(0, 2000) : '';
  const userKey = req.headers['x-claude-key'];
  if (!task) return send(res, 400, { error: 'empty task' });
  if (userKey ? !KEY.test(userKey) : !LIVE) return send(res, 400, { error: 'Add your Claude key first.' });
  const model = USER_MODELS.has(data.model) ? data.model : MODEL;
  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
  res.on('close', () => { if (!res.writableFinished) computer.stop(); }); // the tab went away: stop moving the mouse
  const emit = (e) => { if (!res.writableEnded) res.write(JSON.stringify(e) + '\n'); };
  await computer.runTask({ task, model, client: userKey ? new Anthropic({ apiKey: userKey, baseURL: ANTHROPIC_URL }) : client }, (e) => {
    emit(e);
    if (e.type !== 'action' && e.type !== 'note') console.log(`[computer] ${e.type}${e.usd != null ? ` $${e.usd.toFixed(3)}` : ''}${e.message ? ` ${e.message}` : ''}`);
  });
  res.end();
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/computer/')) return handleComputer(req, res, url.pathname.slice(14));
  if (url.pathname === '/api/ai' && req.method === 'POST') return fromThisPage(req) ? handleAI(req, res) : send(res, 403, { error: 'forbidden' });
  if (url.pathname === '/api/status') return send(res, 200, { live: LIVE, model: LIVE ? MODEL : null });
  if (url.pathname === '/app/') { res.writeHead(301, { location: '/app' }); return res.end(); }
  const name = url.pathname === '/' ? 'landing.html' : url.pathname === '/app' ? 'index.html' : url.pathname.slice(1);
  if (!PUBLIC.has(name) && !ASSET.test(name)) { res.writeHead(404); return res.end('Not found'); }
  let file;
  try { file = await readFile(path.join(ROOT, name)); } catch { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(name)], 'cache-control': 'no-store' });
  res.end(file);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Landing on http://localhost:${PORT}/ and the app on /app  (AI: ${LIVE ? `live, ${MODEL}` : 'offline planner, no API calls'}; control this computer: ${computer.ENABLED ? 'ON' : 'off'})`);
});
