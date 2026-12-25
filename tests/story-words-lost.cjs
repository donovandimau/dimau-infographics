// What if and Ask about these numbers when words.js did not arrive, and in the languages nobody fluent has checked.
// Run: python3 -m http.server 8091 -d public &  then  node tests/story-words-lost.cjs   (needs the full git history)
const { chromium } = require('playwright'), assert = require('node:assert/strict'), { execFileSync } = require('node:child_process');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091';
// The page from before own colours, as a phone may have kept it: it has no colour boxes.
const kept = execFileSync('git', ['show', 'e52720f:public/stories/index.html'], { cwd: __dirname + '/..', encoding: 'utf8' });
(async () => {
  const b = await chromium.launch();
  const open = async (lost, html) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage(), errors = [];
    p.setDefaultTimeout(5000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    if (lost) await p.route('**/words.js*', r => r.abort());
    if (html) await p.route(u => u.pathname === '/stories/', r => r.fulfill({ contentType: 'text/html', body: html }));
    await p.goto(origin + '/stories/');
    return { c, p, errors };
  };
  const percent = p => p.evaluate(() => {
    const $ = id => document.getElementById(id), set = (id, v, type) => { $(id).value = v; $(id).dispatchEvent(new Event(type, { bubbles: true })); };
    $('importer').open = $('scenarios').open = $('questions').open = true;
    for (const [k, v] of Object.entries({ rows: '2024,4\n2025,6', name: 'Unemployment', unit: '%', source: 'Survey' })) $(k).value = v;
    $('apply').click(); set('caseMode', 'set', 'change'); set('caseValue', '9', 'input'); set('amount', '7', 'input'); set('amount', '7', 'change');
    const said = { whatIf: $('outcome').textContent };
    for (const lang of ['en', 'fj', 'hif']) { set('analysisLang', lang, 'change'); document.querySelectorAll('#quick button')[4].click(); said[lang] = $('answer').textContent; }
    return said;
  });
  try {
    for (const lost of [false, true]) {
      const { c, p, errors } = await open(lost), said = await percent(p);
      assert.match(said.whatIf, lost ? /\(\+\d+ %\)/ : /\(\+\d+ percentage points\)/);
      assert.match(said.en, lost ? /= 3 %/ : /= 3 percentage points/);
      for (const lang of ['fj', 'hif']) { assert.match(said[lang], /= 3 %$/, lang); assert.doesNotMatch(said[lang], /percentage/, lang); }
      assert.deepEqual(errors, []); await c.close(); console.log(lost ? 'words.js lost' : 'words.js there', 'passed');
    }
    // On the kept page a project's own colours cannot be shown: it says so, and still draws.
    const { c, p, errors } = await open(false, kept);
    const look = { bar: '#ff0000', bg: '#ffffff', ink: '#000000', font: 'bold', total: 'Sum' };
    await p.locator('#file').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ title: 'Saved', unit: 'kg', source: 's', labels: ['X', 'Y'], values: [5, 6], look })) });
    await p.waitForFunction(() => /standard colours/.test(document.getElementById('message').textContent));
    assert.equal(await p.locator('#chart .row').count(), 2); assert.equal(await p.locator('#metric').textContent(), 'Total');
    assert.deepEqual(errors, []); await c.close(); console.log('kept page passed');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
