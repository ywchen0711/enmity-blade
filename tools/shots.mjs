// Screenshots of the drama at given moments, served from the project folder through request interception (after Sword Qi's).
//   node tools/shots.mjs [moments] [WxH] [dpr]
// moments: comma-separated; "title" (the start screen), a global time like "42.5", or "<scene>:<local time>" like "3:14.7"
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PUPPETEER_FROM || 'C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.md': 'text/markdown', '.mp3': 'audio/mpeg' };
mkdirSync(join(ROOT, 'shots'), { recursive: true });
const times = (process.argv[2] || 'title').split(',');
const [vw, vh] = (process.argv[3] || '1280x720').split('x').map(Number), dpr = Number(process.argv[4] || 1), tag = process.argv[3] ? `_${vw}x${vh}` : '';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); await p.setViewport({ width: vw, height: vh, deviceScaleFactor: dpr, isMobile: dpr > 1, hasTouch: dpr > 1 });
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
p.on('requestfailed', (r) => errors.push('failed ' + r.url()));
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  if (u.host === 'eb.test') { const f = join(ROOT, decodeURIComponent(u.pathname === '/' ? 'index.html' : u.pathname)); return existsSync(f) ? r.respond({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }) : r.respond({ status: 404, body: '' }); }
  r.continue();
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto('http://eb.test/index.html', { waitUntil: 'load' });
await sleep(1500);
for (const tm of times) {
  if (tm === 'title') { await p.screenshot({ path: join(ROOT, `shots/title${tag}.png`) }); continue; }
  if (tm.startsWith('play')) { const ms = Number(tm.slice(4) || 6) * 1000; await p.click('#play'); await sleep(ms); await p.screenshot({ path: join(ROOT, `shots/played${tag}.png`) }); continue; }
  if (tm.startsWith('nav')) { const i = Number(tm.slice(3)); await p.evaluate((i) => document.querySelectorAll('#nav button')[i].click(), i); await sleep(2500); await p.screenshot({ path: join(ROOT, `shots/${tm}${tag}.png`) }); continue; }
  if (tm === 'hideui') { await p.addStyleTag({ content: '#nav,#snd,#credit,#replay{display:none!important}' }); continue; }
  if (tm.startsWith('wait')) { await sleep(Number(tm.slice(4)) * 1000); await p.screenshot({ path: join(ROOT, `shots/${tm}${tag}.png`) }); continue; }
  let t = Number(tm);
  if (tm.includes(':')) { const [i, lt] = tm.split(':').map(Number); t = await p.evaluate((i, lt) => window.__eb.at(i, lt), i, lt); }
  await p.evaluate((t) => window.__eb.seek(t), t);
  await sleep(120);
  await p.screenshot({ path: join(ROOT, `shots/s${tm.replace(':', '_')}${tag}.png`) });
}
console.log('total', await p.evaluate(() => window.__eb.total), 'errors', errors.slice(0, 10));
await b.close();
