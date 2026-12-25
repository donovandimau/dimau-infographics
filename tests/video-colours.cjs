// Own colours and font on the Chart video page, in a real browser.
// Run: python3 -m http.server 8091 -d public &  then  node tests/video-colours.cjs   (SHOTS=folder keeps pictures)
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091', shots = process.env.SHOTS, KEY = 'dimau-chart-video-v1', TAB = 'dimau.story.look';
// Share of the picture that is within a small step of each colour asked for.
const share = (px, want) => want.map(hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); let n = 0; for (let i = 0; i < px.length; i += 4) if (c.every((v, k) => Math.abs(px[i + k] - v) < 24)) n++; return n / (px.length / 4); });
(async () => {
  const b = await chromium.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 844], [820, 1180], [1440, 900]]) {
      const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 1000 }), p = await c.newPage();
      p.setDefaultTimeout(20000);
      const errors = []; p.on('pageerror', e => errors.push(e.message));
      const id = s => p.locator('#' + s), type = async (s, v) => { await id(s).fill(v); await id(s).blur(); };
      const pick = name => p.locator('.cv-seg label', { hasText: name }).click();
      const drawn = async act => { const was = await p.$('#stage canvas'); await act(); await p.waitForFunction(o => { const n = document.querySelector('#stage canvas'); return n && n !== o; }, was); await p.waitForTimeout(150); };
      const seen = async (...want) => share(await p.evaluate(() => { const s = document.querySelector('#stage canvas'); return [...s.getContext('2d').getImageData(0, 0, s.width, s.height).data]; }), want);
      const inView = s => id(s).evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
      const flat = async where => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, where + ' slides sideways at ' + width);
      const again = async () => { await p.reload(); await p.waitForSelector('#stage canvas'); if (await p.locator('#cards button').count() > 2) await p.locator('#cards button').nth(1).click(); await p.waitForTimeout(500); }; // open the chart, not the photo card
      await p.goto(origin + '/video/'); await p.waitForSelector('#stage canvas');

      // Untouched: Light, with nothing of the new part showing.
      assert.equal(await id('own').isVisible(), false); await p.locator('#cards button').nth(1).click();
      await drawn(() => type('rows', 'Suva, 40\nNadi, 25\nLabasa, 22\nLautoka, 19\nBa, 18\nTavua, 17\nSigatoka, 16\nLevuka, 15')); await drawn(() => id('type').selectOption('donut'));
      let s = await seen('#fffdf7', '#08756e', '#c2472b'); assert.ok(s[0] > .5 && s[1] > .01 && s[2] > .01, 'Light as before ' + s);

      // My own starts from what is on the screen, so nothing jumps.
      await drawn(() => pick('Dark')); await drawn(() => pick('My own'));
      assert.deepEqual([await id('barCode').inputValue(), await id('bg').inputValue(), await id('inkCode').inputValue(), await id('font').inputValue()], ['#00e5ff', '#07090e', '#f8fafc', 'standard']);
      assert.equal(await id('fromStory').isVisible(), false); await flat('My own');
      assert.equal(await p.evaluate(() => [...document.querySelectorAll('.cv-colour label')].every(l => { const t = document.createRange(); t.selectNodeContents(l); return t.getBoundingClientRect().right <= l.nextElementSibling.getBoundingClientRect().left; })), true, 'a name runs under its colour at ' + width);

      // Exact codes and pickers reach the preview; the ring's slices are all different and match the sample.
      await type('barCode', '#0A7D4B'); await type('bgCode', 'fff8e7'); await drawn(() => type('inkCode', '#123'));
      assert.deepEqual([await id('bar').inputValue(), await id('ink').inputValue()], ['#0a7d4b', '#112233']);
      const slices = await p.evaluate(() => VideoColours.slices(JSON.parse(localStorage.getItem('dimau-chart-video-v1')).look));
      s = await seen('#fff8e7', ...slices); assert.equal(new Set(slices).size, 8); assert.ok(s[0] > .5 && s.slice(1).every(n => n > .005), 'ring ' + s);
      assert.equal(await p.locator('#slices i').count(), 8);
      await drawn(() => id('bar').evaluate(el => { el.value = '#aa0055'; el.dispatchEvent(new Event('input', { bubbles: true })); }));
      assert.equal(await id('barCode').inputValue(), '#aa0055'); assert.ok((await seen('#aa0055'))[0] > .01);
      for (const kind of ['bar', 'line', 'area']) { await drawn(() => id('type').selectOption(kind)); s = await seen('#fff8e7', '#aa0055', '#112233'); assert.ok(s[0] > .5 && s[1] > .001 && s[2] > .001, kind + ' ' + s); }
      if (shots) { await id('own').evaluate(el => el.scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${shots}/own-${width}.png` }); }

      // The font changes the drawing.
      const before = await p.evaluate(() => document.querySelector('#stage canvas').toDataURL());
      await drawn(() => id('font').selectOption('typewriter')); assert.notEqual(await p.evaluate(() => document.querySelector('#stage canvas').toDataURL()), before);

      // A wrong code changes nothing and says so.
      for (const wrong of ['#0a7d4', 'green', '#fff;}', '']) {
        await type('barCode', wrong); assert.match(await id('codeNote').innerText(), /^Bars and lines: that is not a colour code.*Still using #aa0055/);
        assert.equal(await id('barCode').getAttribute('aria-invalid'), 'true'); assert.equal(await id('bar').inputValue(), '#aa0055');
      }
      await type('barCode', '#aa0055'); assert.equal(await id('codeNote').isVisible(), false);

      // Hard to read: said beside the colours, and one tap puts it right.
      await type('inkCode', '#ffffff'); assert.match(await id('lookWarnText').innerText(), /words are hard to read.*darker/);
      await p.waitForTimeout(400); assert.ok(await inView('mend'), 'the repair button is on screen at ' + width);
      if (shots) await p.screenshot({ path: `${shots}/warn-${width}.png` });
      if (width === 1440) {
        await p.locator('#cards button').nth(2).click(); await id('remove').click(); await p.locator('#cards button').first().click(); await drawn(() => id('remove').click());
        await drawn(() => id('type').selectOption('bar')); await id('seconds').fill('2');
        const save = async f => { const d = p.waitForEvent('download', { timeout: 90000 }); await id(f).click(); const got = fs.readFileSync(await (await d).path()); await p.waitForFunction(() => /^Saved/.test(document.getElementById('status').textContent)); return got; };
        await save('gif'); assert.match(await id('status').innerText(), /^Saved .*The words are hard to read/);
        await drawn(() => id('mend').click());
        const gif = await save('gif'); assert.ok(!/hard to/.test(await id('status').innerText()));
        const px = await p.evaluate(async src => {
          const reader = new ImageDecoder({ data: Uint8Array.from(atob(src), x => x.charCodeAt(0)), type: 'image/gif' }); await reader.tracks.ready;
          const { image } = await reader.decode({ frameIndex: reader.tracks.selectedTrack.frameCount - 1 }), k = document.createElement('canvas'); k.width = image.displayWidth; k.height = image.displayHeight;
          const g = k.getContext('2d'); g.drawImage(image, 0, 0); return [...g.getImageData(0, 0, k.width, k.height).data];
        }, gif.toString('base64'));
        s = share(px, ['#fff8e7', '#aa0055', '#000000']); assert.ok(s[0] > .4 && s[1] > .05 && s[2] > .001, 'saved GIF ' + s);
        if (await p.evaluate(() => DimauMotion.supports('mp4', 'wide'))) assert.ok((await save('mp4')).length > 5000); else console.log('  no MP4 maker in this browser');
      } else await drawn(() => id('mend').click());
      assert.equal(await id('lookWarn').isVisible(), false); assert.deepEqual([await id('inkCode').inputValue(), await id('barCode').inputValue()], ['#000000', '#aa0055']);
      assert.equal(await id('ownNote').innerText(), 'Changed so everything can be read.');

      // Light and back keeps them, and so does a reload.
      await drawn(() => pick('Light')); assert.equal(await id('own').isVisible(), false); assert.ok((await seen('#fffdf7'))[0] > .5);
      await drawn(() => pick('My own')); assert.equal(await id('barCode').inputValue(), '#aa0055');
      await again(); assert.equal(await p.locator('[name=theme]:checked').inputValue(), 'own'); assert.ok((await seen('#fff8e7'))[0] > .5);

      // Colours set in the Story studio are offered, never put on without asking.
      const story = { bar: '#ffcc00', bg: '#001144', ink: '#ffffff', font: 'bold', total: 'Total' };
      await p.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify(v)), [TAB, story]); await again();
      assert.equal(await id('bgCode').inputValue(), '#fff8e7'); await drawn(() => id('fromStory').click());
      assert.deepEqual([await id('barCode').inputValue(), await id('bgCode').inputValue(), await id('font').inputValue()], ['#ffcc00', '#001144', 'plain']);
      assert.equal(await id('fromStory').isVisible(), false); assert.ok((await seen('#001144'))[0] > .4);
      assert.deepEqual(await p.evaluate(k => JSON.parse(sessionStorage.getItem(k)), TAB), story, 'the Story studio keeps its own');
      // First time on this page with a Story studio look in the tab: Light until My own is picked, then that look.
      await p.evaluate(k => localStorage.removeItem(k), KEY); await again();
      assert.equal(await p.locator('[name=theme]:checked').inputValue(), 'light'); await drawn(() => pick('My own'));
      assert.equal(await id('bgCode').inputValue(), '#001144'); assert.equal(await id('ownNote').innerText(), 'These are your Story studio colours.');

      // Broken kept colours are left out whole and the cards stay.
      await p.evaluate(k => { const v = JSON.parse(localStorage.getItem(k)); v.look.bg = 'url(//evil.test/x)'; v.cards[0].title = 'Kept'; localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('dimau.story.look', '{"bg":"javascript:1"}'); }, KEY);
      await again();
      assert.equal(await p.locator('[name=theme]:checked').inputValue(), 'light'); assert.equal(await p.evaluate(k => JSON.parse(localStorage.getItem(k)).cards[0].title, KEY), 'Kept'); assert.match(await p.locator('#cards button').first().innerText(), /Kept/);
      await drawn(() => pick('My own')); assert.equal(await id('bgCode').inputValue(), '#fffdf7'); await flat('end');
      assert.deepEqual(errors, []); console.log(width, 'passed'); await c.close();
    }
    // No storage, or the two small files lost: the page still makes videos.
    const blocked = await b.newPage(), errors = []; blocked.on('pageerror', e => errors.push(e.message));
    await blocked.addInitScript(() => { for (const k of ['sessionStorage', 'localStorage']) Object.defineProperty(window, k, { get() { throw Error('blocked'); } }); });
    await blocked.goto(origin + '/video/'); await blocked.waitForSelector('#stage canvas'); await blocked.locator('.cv-seg label', { hasText: 'My own' }).click(); await blocked.fill('#bgCode', '#ffffff'); await blocked.locator('#bgCode').blur();
    assert.equal(await blocked.inputValue('#bg'), '#ffffff');
    for (const lost of ['**/look.js*', '**/colours.js*']) {
      const q = await b.newPage(); q.on('pageerror', e => errors.push(e.message)); await q.route(lost, r => r.abort());
      // A draft in the person's own colours: drawn in Light, said so, and the colours are still kept for next time.
      await q.addInitScript(() => localStorage.setItem('dimau-chart-video-v1', JSON.stringify({ size: 'wide', theme: 'own', look: { bar: '#aa0055', bg: '#fff8e7', ink: '#112233', font: 'book' }, cards: [{ type: 'bar', title: 'Kept', rows: 'A, 1\nB, 2', seconds: 2 }] })));
      await q.goto(origin + '/video/'); await q.waitForSelector('#stage canvas'); assert.equal(await q.locator('#ownChoice').isVisible(), false, lost);
      assert.equal(await q.locator('[name=theme]:checked').inputValue(), 'light'); assert.match(await q.innerText('#status'), /own colours did not load.*in Light/);
      await q.fill('#title', 'Changed'); assert.deepEqual(await q.evaluate(() => { const v = JSON.parse(localStorage.getItem('dimau-chart-video-v1')); return [v.theme, v.look.bar, v.cards[0].title]; }), ['own', '#aa0055', 'Changed']); await q.close();
    }
    assert.deepEqual(errors, []); console.log('no storage and lost files passed');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
