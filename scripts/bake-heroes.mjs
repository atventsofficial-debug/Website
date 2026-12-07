// Bakes the concert pages' hero stills: the venue in 3D from above with the show's poster on
// the stage screens, drawn once at the best quality and saved as pictures, so the page shows
// a picture instead of running a live 3D scene behind the text (js/pages.js, startEventHero).
//
//   npm run build:site && node scripts/bake-heroes.mjs [evt-id ...]
//
// With no ids it bakes every concert with a date to come. Needs Playwright and Chrome (the
// scene is drawn by Chrome's software renderer when there is no graphics chip, which is slow
// but the same picture). Writes assets/hero/events/<id>.webp (about 2500 px wide),
// <id>-1920.webp and <id>-1280.webp, and js/herostills.js. Re-run it when a show's poster, stage or venue changes,
// or when a show is added; until then, a show without a still gets one drawn in the browser.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright';
import { EVENTS } from '../js/events.js';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const site = path.join(root, 'site');
const outDir = path.join(root, 'assets/hero/events');
const listFile = path.join(root, 'js/herostills.js');
if (!fs.existsSync(path.join(site, 'index.html'))) throw new Error('Run npm run build:site first.');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(site, p === '/' ? 'index.html' : p);
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(0);
const port = server.address().port;

// Concerts with a 3D venue; films and past shows keep their covers.
const want = process.argv.slice(2);
const ids = want.length ? want : EVENTS.filter(e => e.type !== 'cinema' && !e.demo).map(e => e.id);

const read = () => { try { return Object.fromEntries([...fs.readFileSync(listFile, 'utf8').matchAll(/'([^']+)': '([^']+)'/g)].map(m => [m[1], m[2]])); } catch { return {}; } };
const list = read();
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
// 1680 x 1050 at 1.5: the hero is about 1680 x 1150 there, the shape of a laptop's (taller
// than the screen, with the facts under the title), drawn 2520 px wide.
const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 }, deviceScaleFactor: 1.5 });
for (const id of ids) {
  const page = await ctx.newPage();
  page.on('pageerror', err => console.warn(`  ${id}: ${err.message}`));
  await page.goto(`http://localhost:${port}/?bake#event-${id}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.atventsBakeHero && document.querySelector('#ev-hero-3d'), null, { timeout: 60000 });
  const t = Date.now();
  const shot = await page.evaluate(id => window.atventsBakeHero(id), id);
  await page.close();
  if (!shot) { console.warn(`${id}: no venue drawn, skipped`); continue; }
  const bin = d => Buffer.from(d.split(',')[1], 'base64');
  const full = bin(shot.full), mid = bin(shot[1920]), small = bin(shot[1280]);
  fs.writeFileSync(path.join(outDir, `${id}.webp`), full);
  fs.writeFileSync(path.join(outDir, `${id}-1920.webp`), mid);
  fs.writeFileSync(path.join(outDir, `${id}-1280.webp`), small);
  list[id] = crypto.createHash('sha256').update(full).digest('hex').slice(0, 8);
  console.log(`${id}: ${shot.w}x${shot.h}, ${[full, mid, small].map(b => Math.round(b.length / 1024)).join(' / ')} KB (${Math.round((Date.now() - t) / 1000)}s)`);
}
await browser.close();
server.close();

const head = fs.readFileSync(listFile, 'utf8').split('export const HERO_STILLS')[0];
fs.writeFileSync(listFile, `${head}export const HERO_STILLS = {\n${Object.keys(list).sort().map(k => `  '${k}': '${list[k]}',\n`).join('')}};\n`);
console.log(`js/herostills.js: ${Object.keys(list).length} stills`);
