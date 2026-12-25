// The Chart video page opened the way a returning visitor on a slow line gets it just after a release: the page their
// phone kept, with today's scripts. Add the commit of the page being replaced to `kept` whenever video.js needs a new box.
// Run: python3 -m http.server 8091 -d public &  then  node tests/video-old-page.cjs   (needs the full git history)
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), { execFileSync } = require('node:child_process');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091', KEY = 'dimau-chart-video-v1';
const kept = { 'before My own': '97cc376', 'refuses unclear numbers': '26d9543', 'the first page': '5ac48f3' };
const mine = { bar: '#ff0000', bg: '#ffffff', ink: '#000000', font: 'book' };
(async () => {
  const b = await chromium.launch();
  try {
    for (const [name, commit] of Object.entries(kept)) {
      const html = execFileSync('git', ['show', commit + ':public/video/index.html'], { cwd: __dirname + '/..', encoding: 'utf8' });
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage();
      p.setDefaultTimeout(60000);
      const errors = []; p.on('pageerror', e => errors.push(e.message));
      await p.route(u => u.pathname === '/video/', r => r.fulfill({ contentType: 'text/html', body: html }));
      const corner = () => p.evaluate(() => [...document.querySelector('#stage canvas').getContext('2d').getImageData(2, 2, 1, 1).data].slice(0, 3).join());
      const drawn = async act => { const was = await p.$('#stage canvas'); await act(); await p.waitForFunction(o => { const n = document.querySelector('#stage canvas'); return n && n !== o; }, was); await p.waitForTimeout(150); };
      await p.goto(origin + '/video/'); await p.waitForSelector('#stage canvas'); assert.equal(await p.locator('#play').isDisabled(), false, name);
      await p.locator('#cards button').nth(1).click(); await p.waitForTimeout(300);
      await drawn(() => p.locator('.cv-seg label', { hasText: 'Dark' }).click()); assert.equal(await corner(), '7,9,14', name);
      await drawn(() => p.locator('.cv-seg label', { hasText: 'Light' }).click()); assert.equal(await corner(), '255,253,247', name);
      await drawn(() => p.locator('#title').fill('Mine')); await p.locator('#play').click(); assert.equal(await p.locator('#play').innerText(), 'Pause'); await p.locator('#play').click();
      // A draft in someone's own colours opens in Light, says so, saves a GIF, and keeps its colours for the next visit.
      await p.evaluate(([k, look]) => localStorage.setItem(k, JSON.stringify({ size: 'square', theme: 'own', look, cards: [{ type: 'bar', title: 'Sales', rows: 'A, 1\nB, 2', seconds: 2 }] })), [KEY, mine]);
      await p.reload(); await p.waitForSelector('#stage canvas'); assert.match(await p.locator('#status').innerText(), /in Light/); assert.equal(await corner(), '255,253,247');
      await drawn(() => p.locator('#title').fill('Sales in May')); assert.deepEqual(await p.evaluate(k => JSON.parse(localStorage.getItem(k)).look, KEY), mine);
      const file = p.waitForEvent('download'); await p.locator('#gif').click(); assert.equal(fs.readFileSync(await (await file).path()).subarray(0, 4).toString(), 'GIF8', name);
      assert.deepEqual(errors, [], name); console.log(name, 'passed'); await c.close();
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
