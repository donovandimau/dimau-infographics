/* Draws the pictures used on the home page: one light and one dark picture of every listed chart, taken from its own demo page.
 * Run: node tools/make-previews.cjs [ids…]   (needs playwright and python3 with Pillow)
 * Output: public/previews/<id>-light.webp and <id>-dark.webp, 640×480 */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const ROOT = path.resolve(__dirname, '../public'), OUT = path.join(ROOT, 'previews');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const only = process.argv.slice(2);
// The charts listed on the home page. Tidepool and the four cards, drawn live there, are added for the search list.
// Lanternfield and Strata need a wide stage: their pictures are taken from the front page by hand (27 Dec 2026).
const ids = [...new Set([...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<li><a href="\/templates\/([\w-]+)\/"/g)].map(m => m[1]).concat('tidepool', 'rbf-sandbox-settlement-flow', 'sota-kece-community-pulse', 'pacific-backhaul-node-map', 'debt-freedom-trajectory'))].filter(id => !only.length || only.includes(id));
const W = 480, SCALE = 4 / 3;
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'previews-'));
  fs.mkdirSync(OUT, { recursive: true });
  const server = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch();
  let bad = 0;
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 1400 }, deviceScaleFactor: SCALE, colorScheme: scheme, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.route(u => u.hostname !== '127.0.0.1' && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), r => r.abort());
    const queue = ids.slice();
    await Promise.all([0, 1, 2].map(async () => {
      const p = await ctx.newPage();
      for (let id; (id = queue.shift());) {
        try {
          await p.goto(base + '/templates/' + id + '/', { waitUntil: 'load' });
          const el = p.locator('#stage').first();
          await p.waitForFunction(() => { const s = document.querySelector('#stage'); return s && s.childElementCount; }, null, { timeout: 9000 });
          // Give the chart the room a card has, then let it settle.
          await el.evaluate((n, w) => { document.querySelectorAll('header.site-head').forEach(h => h.remove()); n.style.width = w + 'px'; n.style.maxWidth = 'none'; window.dispatchEvent(new Event('resize')); }, W);
          await p.waitForTimeout(1300);
          // Where the drawing itself starts and ends, so a tall chart is cut around its drawing and not around its sliders.
          const art = await el.evaluate(n => { const t = n.getBoundingClientRect(); const b = [...n.querySelectorAll('svg,canvas')].map(x => x.getBoundingClientRect()).filter(r => r.width > t.width * .55 && r.height > 110).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return b ? [(b.top - t.top) / t.width, (b.bottom - t.top) / t.width] : null; });
          fs.writeFileSync(path.join(tmp, id + '-' + scheme + '.json'), JSON.stringify(art));
          await el.screenshot({ path: path.join(tmp, id + '-' + scheme + '.png'), animations: 'disabled' });
        } catch (e) { bad++; console.log('✗', id, scheme, String(e).split('\n')[0]); }
      }
    }));
    await ctx.close();
  }
  await browser.close(); server.close();
  execFileSync('python3', [path.join(__dirname, 'previews.py'), tmp, OUT], { stdio: 'inherit' });
  if (bad) process.exitCode = 1;
})();
