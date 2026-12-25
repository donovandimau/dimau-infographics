// "In words" in the Story studio, in a real browser.
// Run: python3 -m http.server 8091 -d public &  then  node tests/story-words.cjs   (SHOTS=folder keeps pictures)
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091', shots = process.env.SHOTS;
(async () => {
  const b = await chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 844], [1440, 900]]) {
      const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 1000, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage();
      p.setDefaultTimeout(5000);
      const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
      const id = s => p.locator('#' + s), words = () => id('words').innerText(), go = async t => { await p.goto(origin + '/stories/?topic=' + t); await p.waitForSelector('#chart .row'); };
      const press = s => p.evaluate(k => document.getElementById(k).click(), s); // buttons folded away are still the page's own
      const draw = async (rows, name = 'Sales', unit = 'FJ$', source = 'My shop, May 2026') => { await p.evaluate(v => { for (const k in v) document.getElementById(k).value = v[k]; }, { rows, name, unit, source }); await press('apply'); };
      const save = async s => { const f = p.waitForEvent('download'); await press(s); return fs.readFileSync(await (await f).path(), 'utf8'); };
      const set = async (s, v) => { await id(s).fill(v); await id(s).blur(); };

      // Every ready story says something true to its own figures and marks the made-up ones.
      await go('fiji-tap');
      for (const t of width === 390 ? await p.evaluate(() => Object.keys(window.storyProfiles)) : ['fiji-tap', 'fijilearn', 'museum', 'fiji-3d', 'village']) {
        await go(t); const w = await words(), total = await id('total').innerText();
        assert.equal(/^Made-up example/.test(w), !/fijilearn|museum|fiji-3d|learn/.test(t), t); assert.doesNotMatch(w, /undefined|NaN|Compared/, t);
        assert.ok(w.replaceAll('FJ$', '').includes('Total: ' + total.replace(/^FJ\$/, '').replace(/ .*/, '')), t + ' ' + w);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, t);
      }

      // They follow each change, undo, and the button that hides the original ticks.
      await go('budget'); await id('next').click(); await set('amount', '400');
      assert.match(await words(), /Total: FJ\$1,700\..*Compared with the original figures, the total is down FJ\$100 \(5\.6%\)\. Biggest fall: Food, from FJ\$500 to FJ\$400\./);
      await id('compare').click(); assert.doesNotMatch(await words(), /Compared/); assert.doesNotMatch(await save('web'), /Compared with/); await id('compare').click(); assert.match(await save('web'), /Compared with the original figures/);
      await id('undo').click(); assert.doesNotMatch(await words(), /Compared/); assert.match(await words(), /Total: FJ\$1,800/);
      await id('views').getByText('Share', { exact: true }).click();
      assert.equal(await p.locator('#chart svg').getAttribute('aria-describedby'), 'words');

      // Your own figures, your own word for the total, and the copy button.
      await draw('Cassava,168\nTaro,115\nBananas,74.5'); let w = await words();
      assert.equal(w, 'Sales. 3 items. Total: FJ$357.5. Highest: Cassava, FJ$168 (47% of the total). Lowest: Bananas, FJ$74.5. Source: My shop, May 2026.');
      await id('copyWords').click(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), w); assert.match(await id('message').innerText(), /Words copied/);
      assert.ok((await id('copyWords').boundingBox()).height >= 44);
      if (shots) { await id('inWords').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${shots}/words-${width}.png` }); }
      await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(Error('no')); }); await id('copyWords').click();
      assert.match(await id('message').innerText(), /now selected/); assert.equal((await p.evaluate(() => String(getSelection()))).trim(), w);

      // The saved picture carries every figure for someone who cannot see it, and still looks the same.
      const svg = await save('svg');
      const read = await p.evaluate(s => { const x = new DOMParser().parseFromString(s, 'image/svg+xml'), r = x.documentElement; return { bad: !!x.querySelector('parsererror'), role: r.getAttribute('role'), title: x.getElementById(r.getAttribute('aria-labelledby')).textContent, desc: x.getElementById(r.getAttribute('aria-describedby')).textContent }; }, svg);
      assert.deepEqual([read.bad, read.role, read.title], [false, 'img', 'Sales']); assert.match(read.desc, /Every figure: Cassava FJ\$168; Taro FJ\$115; Bananas FJ\$74\.5\./); assert.doesNotMatch(read.desc, /Compared/);
      const web = await save('web'), q = await c.newPage(); await q.setContent(web);
      assert.equal(await q.locator('#story-words').count(), 1); assert.equal(await q.locator('p#story-words').innerText(), w); await q.close();

      // A percentage moves by points, a price has no total, and the person's own word for the total is used.
      await draw('2024,4\n2025,6', 'Unemployment', '%'); assert.match(await words(), /2024 4%, 2025 6%, up 2 percentage points\./); assert.match(await save('svg'), /up 2 percentage points\./);
      await p.evaluate(() => { document.querySelector('#scenarios').open = true; document.querySelector('#caseMode').value = 'delta'; document.querySelector('#caseValue').value = 2; document.querySelector('#caseValue').oninput(); });
      assert.match(await id('outcome').textContent(), /\(\+2 percentage points\)/); await p.evaluate(() => { document.querySelector('#scenarios').open = false; });
      await id('amount').evaluate(a => { a.value = 5; a.dispatchEvent(new Event('change', { bubbles: true })); }); await p.evaluate(() => { document.querySelector('#query').value = 'change'; document.querySelector('#ask').onsubmit(new Event('submit')); });
      assert.match(await id('answer').textContent(), /= 1 percentage point( |$)/); await press('undo'); assert.doesNotMatch(await words(), /Total/);
      await draw('Suva,30\nNadi,20\nLabasa,25', 'Fuel price in Fiji'); assert.doesNotMatch(await words(), /Total|of the total/);
      await p.evaluate(() => { const t = document.getElementById('totalWord'); t.value = 'Altogether'; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); });
      await draw('A,1\nB,2'); assert.match(await words(), /Altogether: FJ\$3\./); assert.match(await save('svg'), /Altogether: FJ\$3\./);
      await p.evaluate(() => { const t = document.getElementById('totalWord'); t.value = 'Total'; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); });

      // Typed marks stay as words everywhere.
      await draw('<img src=x onerror=alert(1)>,3\n"A & ""B""",2', '<b>T</b>'); assert.match(await words(), /^<b>T<\/b>\. .*Highest: <img src=x onerror=alert\(1\)>, FJ\$3/);
      const odd = await save('web'), o = await c.newPage(); let ran = false; o.on('dialog', d => { ran = true; d.dismiss(); }); await o.setContent(odd); await o.waitForTimeout(150); assert.equal(await o.locator('img, b').count(), 0); assert.equal(ran, false); await o.close();

      // Months: each pick, an edit after it, and going back to a plain chart.
      await press('tryPeriods'); assert.match(await words(), /^Made-up example, .*Figures for April\. Total: FJ\$357\. .*Compared with January, the total is up FJ\$104 \(41\.1%\)\. Biggest rise: Cassava, from FJ\$120 to FJ\$168\./);
      await id('startPeriod').selectOption('3'); assert.doesNotMatch(await words(), /Compared/);
      await set('amount', '200'); assert.match(await words(), /Figures for April, with some changed by hand\..*Compared with April/);
      await id('startPeriod').selectOption('0'); await id('endPeriod').selectOption('1'); assert.match(await words(), /Figures for February\. .*Compared with January/);
      await p.evaluate(() => { document.querySelector('#name').value = ''; document.querySelector('#tryPeriods'); document.querySelector('#rows').value = 'X,Y1,Y2\nA,1,2\nB,2,3\nC,3,4\nD,4,5'; document.querySelector('#apply').click(); });
      assert.match(await words(), /Figures for|Market sales/); assert.doesNotMatch(await words(), /undefined|NaN|Y2/); // refused table: the old chart keeps true words
      await draw('A,1\nB,2'); assert.doesNotMatch(await words(), /Figures for|Compared/);

      // Largest input: 100 long names and a hidden value the words must not give away.
      await draw(Array.from({ length: 100 }, (_, i) => 'W'.repeat(56) + i + ',' + (i ? 1000000000 : 0)).join('\n'), 'W'.repeat(80));
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'long names');
      await p.evaluate(() => { document.querySelector('#test').open = true; }); await id('challenge').click(); assert.equal(await id('words').isVisible(), false);
      await id('guess').fill('1'); await id('guess').press('Enter'); assert.equal(await id('words').isVisible(), true);
      assert.deepEqual(errors, []); console.log(width, 'passed'); await c.close();
    }
    // If the words never arrive on a poor line, the chart still works and the empty heading is not shown.
    const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message)); await p.route('**/words.js*', r => r.abort());
    await p.goto(origin + '/stories/?topic=budget'); assert.equal(await p.locator('#chart .row').count(), 4); assert.equal(await p.locator('#inWords').isVisible(), false);
    const f = p.waitForEvent('download'); await p.evaluate(() => document.querySelector('#svg').click()); assert.ok(!/undefined|<desc/.test(fs.readFileSync(await (await f).path(), 'utf8'))); assert.deepEqual(errors, []); console.log('without words.js passed');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
