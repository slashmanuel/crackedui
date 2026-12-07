// Netlify build: copy only the public files into dist/, so server.mjs, docs and node_modules stay off the site.
import { cp, rm, mkdir, readdir } from 'node:fs/promises';

const FILES = ['index.html', 'styles.css', 'app.js', 'ai.js', 'landing.html', 'landing.css', 'landing.js', 'onboard.js', 'onboard.css'];
await rm('dist', { recursive: true, force: true });
await mkdir('dist/assets', { recursive: true });
for (const f of FILES) await cp(f, `dist/${f}`);
for (const f of await readdir('assets')) if (/^[a-z0-9-]+\.(png|svg|jpg)$/.test(f)) await cp(`assets/${f}`, `dist/assets/${f}`);
console.log(`dist/ ready: ${FILES.length} files + assets`);
