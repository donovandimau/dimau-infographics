// Own colours, font and words in the Story studio, in a real browser.
// Run: python3 -m http.server 8091 -d public &  then  node tests/story-look.cjs   (SHOTS=folder keeps pictures)
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091', shots = process.env.SHOTS;
const file = (name, data) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
(async () => {
  const b = await chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 844], [820, 1180], [1440, 900]]) {
      const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 1000 });
      p.setDefaultTimeout(5000);
      const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
      const id = s => p.locator('#' + s), text = s => id(s).innerText(), type = async (s, v) => { await id(s).fill(v); await id(s).blur(); };
      const css = (sel, prop) => p.locator(sel).first().evaluate((el, k) => getComputedStyle(el)[k], prop);
      const save = async s => { await p.evaluate(() => { document.querySelector('#svg').closest('details').open = true; }); const f = p.waitForEvent('download', { timeout: 45000 }); await id(s).click(); return fs.readFileSync(await (await f).path()); };
      const flat = async where => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, where + ' slides sideways at ' + width);
      await p.goto(origin + '/stories/?topic=create'); await p.waitForSelector('#chart .row');

      // Untouched: the card and the saved picture are as they were.
      const plain = String(await save('svg'));
      assert.match(plain, /fill="#091f32"/); assert.match(plain, /fill="#5de2cb"/); assert.match(plain, />Total: 96 units</);
      assert.equal(await css('article', 'backgroundColor'), 'rgb(13, 36, 55)');
      assert.equal(await id('standardLook').isDisabled(), true); assert.equal(await id('lookWarn').isVisible(), false);

      await p.getByRole('button', { name: 'Colours and font' }).click(); // the button above the chart leads here
      assert.ok(await id('accent').evaluate(el => { const r = el.getBoundingClientRect(); return el === document.activeElement && r.top >= 0 && r.bottom <= innerHeight; }), 'lands on the colours');

      // Exact codes, with and without #, reach the card, the preview and the picture.
      await type('barCode', '#0A7D4B'); await type('bgCode', 'fff8e7'); await type('inkCode', '#123');
      assert.equal(await css('article', 'backgroundColor'), 'rgb(255, 248, 231)');
      assert.equal(await css('#chart .row i', 'backgroundColor'), 'rgb(10, 125, 75)');
      assert.equal(await css('h1', 'color'), 'rgb(17, 34, 51)');
      assert.deepEqual([await id('accent').inputValue(), await id('inkCode').inputValue()], ['#0a7d4b', '#112233']);
      assert.equal(await id('lookWarn').isVisible(), false);
      await id('lettering').selectOption('book'); await type('totalWord', 'Altogether');
      assert.match(await css('h1', 'fontFamily'), /Georgia/); assert.equal((await text('metric')).toLowerCase(), 'altogether');
      const own = String(await save('svg'));
      for (const want of ['fill="#fff8e7"', 'fill="#0a7d4b"', 'fill="#112233"', 'Georgia', '>Altogether: 96 units<']) assert.ok(own.includes(want), want);
      assert.ok(!/#091f32|#5de2cb|white/.test(own));
      assert.equal(await p.locator('#lookPicture svg').evaluate(el => el.querySelector('rect').getAttribute('fill')), '#fff8e7');
      const png = (await save('png')).toString('base64');
      assert.deepEqual(await p.evaluate(async src => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [[...g.getImageData(5, 5, 1, 1).data], [...g.getImageData(470, 337, 1, 1).data]]; }, png), [[255, 248, 231, 255], [10, 125, 75, 255]]);
      assert.match(String(await save('web')), /body\{background:#fff8e7;color:#112233;font-family:Georgia/);
      if (shots) await p.screenshot({ path: `${shots}/own-${width}.png`, fullPage: true });
      await flat('own colours');

      // A half-typed or wrong code changes nothing and says so beside the box.
      for (const wrong of ['#0a7d4', 'green', '#fff;}', '']) {
        await type('barCode', wrong);
        assert.match(await text('codeNote'), /^Bars: that is not a colour code.*Still using #0a7d4b/);
        assert.equal(await id('barCode').getAttribute('aria-invalid'), 'true');
        assert.equal(await css('#chart .row i', 'backgroundColor'), 'rgb(10, 125, 75)');
      }
      await type('barCode', '#0a7d4b'); assert.equal(await id('codeNote').isVisible(), false);

      // Colours that cannot be read: warned in view, still warned on saving, and put right in one tap.
      await type('inkCode', '#ffffff');
      assert.match(await text('lookWarn'), /words are hard to read.*darker/s);
      assert.ok(await id('mendLook').evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the repair button is on screen at ' + width);
      await save('svg'); assert.match(await text('message'), /^Saved\. The words are hard to read/);
      if (shots) { await id('look').scrollIntoViewIfNeeded(); await id('bgCode').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${shots}/warn-${width}.png` }); }
      await id('mendLook').click();
      assert.equal(await id('lookWarn').isVisible(), false); assert.equal(await id('inkCode').inputValue(), '#000000'); assert.equal(await id('barCode').inputValue(), '#0a7d4b');

      // The page's light look, every drawing and new rows keep the chosen colours.
      await id('theme').click(); assert.equal(await css('article', 'backgroundColor'), 'rgb(255, 248, 231)');
      for (const v of ['Share', 'Trend', 'Breakdown', 'Bars']) { await p.locator('#views').getByText(v, { exact: true }).click(); await flat(v); }
      assert.equal(await css('#views button[aria-pressed=true]', 'color'), 'rgb(255, 255, 255)');
      await id('theme').click();
      const long = 'W'.repeat(60);
      await type('name', 'W'.repeat(80)); await type('rows', long + ',1000000000\nNamba "2" & <b>,0'); await id('apply').click();
      assert.equal(await css('article', 'backgroundColor'), 'rgb(255, 248, 231)'); await flat('long names');
      assert.equal(await p.locator('#lookPicture b').count(), 0);

      // Files and saved copies carry the look; a file without one leaves it; a broken one is refused whole.
      const project = JSON.parse(await save('project'));
      assert.deepEqual(project.look, { bar: '#0a7d4b', bg: '#fff8e7', ink: '#000000', font: 'book', total: 'Altogether' });
      await id('save').click(); await id('standardLook').click();
      assert.equal(await css('article', 'backgroundColor'), 'rgb(13, 36, 55)'); assert.equal((await text('metric')).toLowerCase(), 'total');
      assert.equal(JSON.parse(await save('project')).look, null);
      await id('restore').click(); assert.equal(await css('article', 'backgroundColor'), 'rgb(255, 248, 231)');
      const { look, ...bare } = project;
      const open = async f => { await id('file').setInputFiles(f); await p.waitForTimeout(120); };
      await open(file('old.json', bare)); assert.equal(await css('article', 'backgroundColor'), 'rgb(255, 248, 231)');
      await open(file('bad.json', { ...bare, look: { ...look, bg: 'url(//evil.test/x)' } }));
      assert.match(await text('message'), /colours in this file could not be read/); assert.equal(await css('article', 'backgroundColor'), 'rgb(255, 248, 231)');
      await open(file('blue.json', { ...bare, look: { ...look, bg: '#001144', ink: '#ffffff', bar: '#ffcc00' } })); assert.equal(await css('article', 'backgroundColor'), 'rgb(0, 17, 68)');
      await open(file('null.json', { ...bare, look: null })); assert.equal(await css('article', 'backgroundColor'), 'rgb(13, 36, 55)');
      await open(file('blue.json', { ...bare, look: { ...look, bg: '#001144', ink: '#ffffff', bar: '#ffcc00' } }));

      // The film draws it, and it follows to another story and a reload in this tab.
      await id('film').locator('summary').first().click(); await p.waitForFunction(() => document.querySelector('#frame').getContext('2d').getImageData(3, 3, 1, 1).data[3]);
      assert.deepEqual(await id('frame').evaluate(c => [...c.getContext('2d').getImageData(3, 3, 1, 1).data]), [0, 17, 68, 255]);
      if (width === 1440) for (const f of ['gif', 'mp4']) { await p.evaluate(() => { document.querySelector('#rows').value = 'Suva,40\nNadi,25'; document.querySelector('#apply').click(); }); const film = await save(f); assert.ok(film.length > 5000, f); if (shots) fs.writeFileSync(`${shots}/own.${f}`, film); }
      // The picker alone reaches the film too: the line along the foot of the frame is drawn in the bar colour.
      await id('seek').evaluate(el => { el.value = el.max; el.oninput(); });
      await id('accent').evaluate(el => { el.value = '#ff8800'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      assert.deepEqual(await id('frame').evaluate(c => [...c.getContext('2d').getImageData(3, c.height - 3, 1, 1).data]), [255, 136, 0, 255]);
      await p.goto(origin + '/stories/?topic=budget'); await p.waitForSelector('#chart .row'); assert.equal(await css('article', 'backgroundColor'), 'rgb(0, 17, 68)');
      await p.evaluate(() => sessionStorage.setItem('dimau.story.look', '{"bg":"javascript:1"}')); await p.reload(); await p.waitForSelector('#chart .row');
      assert.equal(await css('article', 'backgroundColor'), 'rgb(13, 36, 55)');
      assert.deepEqual(errors, []); console.log(width, 'passed'); await p.close();
    }
    // No storage at all: choosing still works.
    const q = await b.newPage(); const errors = []; q.on('pageerror', e => errors.push(e.message));
    await q.addInitScript(() => { for (const k of ['sessionStorage', 'localStorage']) Object.defineProperty(window, k, { get() { throw Error('blocked'); } }); });
    await q.goto(origin + '/stories/?topic=create'); await q.fill('#bgCode', '#ffffff'); await q.locator('#bgCode').blur();
    assert.equal(await q.locator('article').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)'); assert.deepEqual(errors, []); console.log('no storage passed');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
