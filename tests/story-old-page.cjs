// The Story studio opened the way a returning visitor on a slow line gets it just after a release: the page their phone
// kept, with today's scripts. Add the commit of the page being replaced to `kept` whenever studio.js needs a new box.
// Run: python3 -m http.server 8091 -d public &  then  node tests/story-old-page.cjs   (needs the full git history)
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), { execFileSync } = require('node:child_process');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091';
const kept = { 'before In words': 'd86efe5', 'before own colours': 'e52720f', 'first page with the atlas': '19b0710', 'first page with months': '9c8feb3' };
const pageAt = commit => execFileSync('git', ['show', commit + ':public/stories/index.html'], { cwd: __dirname + '/..', encoding: 'utf8' });
(async () => {
  const b = await chromium.launch();
  try {
    const today = fs.readFileSync(__dirname + '/../public/stories/index.html', 'utf8');
    for (const [name, html, lost] of [...Object.entries(kept).map(([n, c]) => [n, pageAt(c)]), ['look.js lost', today, 'look.js'], ['words.js lost', today, 'words.js']]) {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage();
      p.setDefaultTimeout(5000);
      const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
      await p.route(u => u.pathname === '/stories/', r => r.fulfill({ contentType: 'text/html', body: html }));
      if (lost) await p.route('**/' + lost + '*', r => r.abort());
      const press = id => p.evaluate(k => document.getElementById(k).click(), id), bars = () => p.locator('#chart .row').count();
      const save = async id => { const f = p.waitForEvent('download'); await press(id); return fs.readFileSync(await (await f).path(), 'utf8'); };
      for (const topic of ['fiji-tap', 'museum', 'fiji-3d', 'village', 'create', 'budget']) {
        await p.goto(origin + '/stories/?topic=' + topic); assert.ok(await bars() > 1, name + ' ' + topic); assert.match(await p.locator('#total').innerText(), /\d/);
      }
      for (const view of ['Share', 'Trend', 'Breakdown']) { await p.locator('#views').getByText(view, { exact: true }).click(); assert.equal(await p.locator('#chart svg').count(), 1, name + ' ' + view); }
      await p.locator('#views').getByText('Bars', { exact: true }).click();
      await p.locator('#next').click(); await p.locator('#amount').fill('400'); await p.locator('#amount').blur(); assert.match(await p.locator('#total').innerText(), /1,700/); await p.locator('#undo').click(); assert.match(await p.locator('#total').innerText(), /1,800/);
      await p.evaluate(() => { for (const [k, v] of Object.entries({ rows: 'A,1\nB,3', name: 'Mine', unit: 'bags', source: 'Shop' })) document.getElementById(k).value = v; }); await press('apply');
      assert.equal(await bars(), 2); assert.match(await p.locator('#total').innerText(), /^4 bags/);
      const svg = await save('svg'); assert.match(svg, /Total: 4 bags/); assert.doesNotMatch(svg, /undefined|null/); assert.match(await save('web'), /Explore each value/); assert.match(await save('project'), /"Mine"/);
      // The colour picker of the kept page still colours the bars and the picture.
      if (await p.evaluate(() => typeof Look === 'undefined' || !document.getElementById('look'))) {
        await p.evaluate(() => { const a = document.getElementById('accent'); a.value = '#ff0000'; a.dispatchEvent(new Event('input', { bubbles: true })); }); assert.match(await save('svg'), /fill="#ff0000"/, name);
      }
      // The film is drawn too, on the pages that have one, and a project with its own colours opens.
      if (await p.locator('#film').count()) { await p.evaluate(() => { document.getElementById('film').open = true; }); await p.waitForTimeout(200); }
      await p.locator('#file').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ title: 'Saved', unit: 'kg', source: 's', labels: ['X', 'Y'], values: [5, 6], look: { bar: '#ff0000', bg: '#ffffff', ink: '#000000', font: 'bold', total: 'Sum' } })) });
      await p.waitForFunction(() => document.getElementById('title').textContent === 'Saved'); assert.equal(await bars(), 2);
      assert.deepEqual(errors, [], name); console.log(name, 'passed'); await c.close();
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
