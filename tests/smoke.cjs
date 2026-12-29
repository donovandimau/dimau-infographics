/* Smoke test for the whole library. Run: npm test   (optional: node tests/smoke.cjs <screenshot-dir>)
 * Serves the repo on a local port, opens every page at desktop and phone width, uses each template,
 * and fails on page errors, sideways page scroll, or a catalog/loader mismatch.
 * SMOKE_ONLY=<regex> limits the page checks to matching names, e.g. SMOKE_ONLY='^(library|tidecurve)$' npm test */
const http = require('http');
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }

const ROOT = path.resolve(__dirname, '../public');
const SHOTS = process.argv[2] || null;
// SMOKE_ONLY=<regex> runs only the page checks whose names match (the catalogue and strict-policy checks always run)
const ONLY = process.env.SMOKE_ONLY ? new RegExp(process.env.SMOKE_ONLY) : null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.jsx': 'text/javascript' };
const failures = [];
const fail = m => { failures.push(m); console.log('  ✗ ' + m); };
const pass = m => console.log('  ✓ ' + m);

// 1. catalog.json and the loader must list the same templates, and every file must exist
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.json'), 'utf8'));
const TOTAL = catalog.templates.length, PARTS = catalog.families.length, STORIES = catalog.templates.filter(t => t.family === 'stories').length; // the samples about this library must follow the catalogue
const NEWEST = 'v' + catalog.families.map(f => f.since).concat(catalog.templates.map(t => t.since || '1.0')).sort((a, b) => a.split('.')[0] - b.split('.')[0] || a.split('.')[1] - b.split('.')[1]).pop();
const loader = fs.readFileSync(path.join(ROOT, 'v1/dimau-infographics.js'), 'utf8');
const react = fs.readFileSync(path.join(ROOT, 'v1/react/DimauInfographic.jsx'), 'utf8');
const loaderIds = [...loader.matchAll(/^\s{4}'?([\w-]+)'?: \{ file: '([^']+)', global: '(\w+)' \}/gm)].map(m => ({ id: m[1], file: m[2], global: m[3] }));
console.log('Catalogue');
for (const t of catalog.templates) {
  const l = loaderIds.find(x => x.id === t.id);
  if (!l) fail(t.id + ' is in catalog.json but not in the loader');
  else if (l.file !== t.file || l.global !== t.global) fail(t.id + ': loader file/global differ from catalog.json');
  if (!fs.existsSync(path.join(ROOT, 'v1', t.file))) fail(t.id + ': v1/' + t.file + ' missing');
  if (!fs.existsSync(path.join(ROOT, 'templates', t.id, 'index.html'))) fail(t.id + ': demo page missing');
  if (!react.includes("'" + t.id + "'") && !new RegExp('\\b' + t.id + ': \\(\\) => import').test(react)) fail(t.id + ': missing from the React wrapper');
}
for (const l of loaderIds) if (!catalog.templates.find(t => t.id === l.id)) fail(l.id + ' is in the loader but not in catalog.json');
if (!failures.length) pass(catalog.templates.length + ' templates agree across catalog.json, loader and React wrapper');

// 27 Dec 2026: these pages call newer parts of demo.js. Browsers keep the plain address for an hour or more, so they must ask for a labelled one.
for (const f of ['index.html', 'templates/lanternfield/index.html']) if (!/src="\/templates\/demo\.js\?v=\d+"/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))) fail(f + ': demo.js needs a ?v= label');

// The offline list must keep it in the "library" copy: that is where the service worker looks for everything under /templates/.
if (!/-library'\)\.then\([^\n]*'\/templates\/demo\.js\?v=\d+'/.test(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'))) fail('sw.js: the labelled demo.js is not in the library offline list');

// 2. pages
// The front page draws a chart when the reader comes near it: at first only a few, and all 33 after going down the page.
async function drawAll(p) {
  await p.waitForTimeout(600);
  const early = await p.evaluate(() => document.querySelectorAll('[data-di-template]').length);
  if (early > 8) throw new Error(early + ' charts were drawn before the reader came near them');
  const jump = await p.evaluate(async () => {
    let worst = 0;
    for (const box of document.querySelectorAll('#hero-stage, [id^="pv-"]')) {
      const before = box.offsetHeight;
      box.scrollIntoView({ block: 'center', behavior: 'instant' });
      for (let i = 0; i < 100 && !(box.matches('[data-di-template]') || box.querySelector('[data-di-template]')); i++) await new Promise(r => setTimeout(r, 50));
      await new Promise(r => setTimeout(r, 60));
      worst = Math.max(worst, Math.abs(box.offsetHeight - before));
    }
    scrollTo({ top: 0, behavior: 'instant' });
    return worst;
  });
  await p.waitForFunction(() => document.querySelectorAll('[data-di-template]').length === 33, null, { timeout: 8000 });
  if (jump > 90) throw new Error('the page jumps ' + jump + 'px when a chart is drawn: measure ROOM in index.html again');
}
const PAGES = [
  // Ready-made charts: every one draws, every number moves its chart and its words, a bad number is explained, search, copy, link
  { url: '/examples/', name: 'examples', check: async p => {
      await p.waitForSelector('.ex', { timeout: 15000 }); const ex = await p.evaluate(() => fetch('/examples/examples.json').then(r => r.json())); if (ex.examples.length !== 24 || (await p.$$('.ex')).length !== 24) throw new Error('not 24 examples');
      const top = await p.evaluate(() => [document.querySelector('.ex-head .btn').getBoundingClientRect().bottom, innerHeight]); if (top[0] > top[1]) throw new Error('"Use it" is below the first screen');
      const seen = id => p.evaluate(i => { const s = document.querySelector('#' + i + ' .ex-chart'); return s.innerHTML.length + s.innerHTML; }, id), said = id => p.textContent('#' + id + ' .ex-words span');
      let moved = 0; for (const e of ex.examples) {
        await p.locator('#' + e.id).scrollIntoViewIfNeeded(); await p.waitForFunction(i => document.getElementById(i).dataset.ready, e.id, { timeout: 20000 }).catch(() => { throw new Error(e.id + ' was not drawn'); });
        const look = await p.evaluate(i => { const li = document.getElementById(i), c = li.querySelector('.ex-chart'), r = c.getBoundingClientRect(); return { logo: !!c.querySelector('.di-brand'), accent: c.firstElementChild.firstElementChild.style.getPropertyValue('--di-accent'), wide: c.scrollWidth > c.clientWidth + 1, out: [...c.querySelectorAll('button,input,h3,h4,p')].filter(n => n.offsetParent && n.getBoundingClientRect().right > r.right + 1).length }; }, e.id);
        if (!look.logo || !look.accent) throw new Error(e.id + ' does not wear its app: ' + JSON.stringify(look)); if (look.wide || look.out) throw new Error(e.id + ' does not fit');
        if (/\{\d\}|undefined|NaN/.test(await said(e.id)) || /undefined|NaN/.test(await p.innerText('#' + e.id + ' .ex-chart'))) throw new Error(e.id + ' has a hole in it');
        for (let k = 0; k < e.fields.length; k++) {
          const f = e.fields[k], box = p.locator('#' + e.id + ' .ex-in input').nth(k), was = await box.inputValue(), a = await seen(e.id), w = await said(e.id);
          const next = f.type === 'time' ? was.replace(/\d$/, d => d === '1' ? '2' : '1') : String(+(+was + (+was + 5 * f.step <= f.max ? 5 : -5) * f.step).toFixed(2)); await box.fill(next); await box.dispatchEvent('change');
          await p.waitForFunction(([i, h]) => { const s = document.querySelector('#' + i + ' .ex-chart').innerHTML; return s.length + s !== h && !document.querySelector('#' + i + ' .ex-next'); }, [e.id, a], { timeout: 8000 }).catch(() => { throw new Error(e.id + ': ' + f.label + ' does not change the chart'); });
          if ((await said(e.id)) === w) throw new Error(e.id + ': ' + f.label + ' does not change the words'); moved++;
        }
      }
      const fund = p.locator('#tank-fund'), first = fund.locator('input').first(), ok = await seen('tank-fund'); await first.fill('-5'); await first.dispatchEvent('change');
      if (!/must be from \$0 to \$100,000/.test(await fund.locator('.ex-do p').textContent()) || (await seen('tank-fund')) !== ok) throw new Error('a wrong number was drawn or not explained'); await first.fill(''); await first.dispatchEvent('change'); if (!/must be/.test(await fund.locator('.ex-do p').textContent())) throw new Error('an empty box was not explained');
      await fund.getByText('Start again').click(); await p.waitForTimeout(400); if ((await first.inputValue()) !== '1500' || !/church fundraiser \$1,500/.test(await said('tank-fund')) || (await fund.locator('.ex-do p').textContent())) throw new Error('did not start again');
      const late = p.locator('#bus-run input').nth(1); await late.fill('09:00'); await late.dispatchEvent('change'); if (!/later than the one before/.test(await p.textContent('#bus-run .ex-do p'))) throw new Error('stops out of order were drawn');
      // the copied code really makes the chart, and copying can fail without losing it
      await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__copied = t; return Promise.resolve(); } } }); }); await fund.getByText('Use it').click(); const code = await p.evaluate(() => window.__copied);
      if (!/brand: 'soli-fiji'/.test(code)) throw new Error('code wrong: ' + code); const p2 = await p.context().newPage(); await p2.goto(p.url()); await p2.setContent('<body>' + code); await p2.waitForSelector('#tank-fund .di-brand', { timeout: 10000 }).catch(() => { throw new Error('the copied code makes no chart'); }); await p2.close();
      await fund.getByText('Copy the words').click(); if (!/#tank-fund and use Soli Fiji/.test(await p.evaluate(() => window.__copied))) throw new Error('words wrong');
      await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })); await fund.getByText('Copy the words').click(); await p.waitForTimeout(100); if (!(await fund.locator('.ex-code').isVisible())) throw new Error('nothing to copy by hand');
      const shown = () => p.$$eval('.ex', a => a.filter(x => x.offsetParent).map(x => x.id).join()); await p.fill('#ex-q', 'loan'); if (!/clear-debts,loan-cost/.test(await shown())) throw new Error('search: ' + await shown()); await p.fill('#ex-q', 'zebra'); if ((await shown()) || !(await p.isVisible('#ex-none'))) throw new Error('nothing found was not said');
      await p.fill('#ex-q', ''); await p.click('[data-app="fijian-bible"]'); if ((await shown()) !== 'new-testament,john-week,bible-books') throw new Error('app filter: ' + await shown());
      await p.evaluate(() => { location.hash = 'reef-tide'; }); await p.waitForTimeout(500); if (!(await shown()).includes('reef-tide')) throw new Error('a link to one example does not open it');
      const small = await p.$$eval('.ex-head .btn, .ex-do .btn, .ex-in span, .ex-apps button, #ex-q', a => a.filter(b => b.offsetParent && b.getBoundingClientRect().height < 47.5).length); if (small) throw new Error(small + ' controls under 48px'); return '24 drawn in their app\'s look, ' + moved + ' numbers each move the chart and the words, wrong numbers explained, copy, search, filter, link'; } },
  // the Brand page: pick, make your own, use it on the library's charts, go back
  { url: '/brand/', name: 'brand', check: async p => {
      const read = f => p.evaluate(f), first = () => read(() => getComputedStyle(document.querySelector('#c-barchart rect[fill^="#"], #c-barchart rect[fill^="rgb"]') || document.body).fill);
      await p.waitForFunction(() => document.querySelectorAll('.bk-charts .di-brand img').length === 4, null, { timeout: 20000 });
      const hidden = await p.isHidden('#off'); if (!hidden) throw new Error('"go back" shown before anything was saved');
      if ((await read(() => document.querySelector('#save').getBoundingClientRect().bottom)) > (await read(() => innerHeight))) throw new Error('the main button is below the first screen');
      const was = await first(); await p.click('[data-kit="fiji-navigate"]'); await p.waitForTimeout(300); const now = await first();
      if (was === now || now !== 'rgb(38, 168, 51)') throw new Error('the chart did not change colour: ' + was + ' ' + now);
      if (!/data-brand="fiji-navigate"/.test(await p.textContent('#code'))) throw new Error('code for a listed app wrong');
      await p.click('[data-mode="dark"]'); await p.waitForTimeout(300); if ((await read(() => getComputedStyle(document.querySelector('#c-barchart')).getPropertyValue('--di-surface').trim())) !== '#10202f') throw new Error('dark page not shown');
      await p.click('[data-mode="light"]');
      await p.fill('#f-name', 'My <b>shop</b>'); await p.evaluate(() => { const i = document.querySelector('#f-main'); i.value = '#7a1f5c'; i.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
      const mine = await read(() => [document.querySelector('#c-donut .di-brand').textContent, document.querySelectorAll('[data-kit][aria-pressed="true"]').length, /"main": "#7a1f5c"/.test(document.querySelector('#code').textContent)].join()); if (mine !== 'My <b>shop</b>,0,true' || (await first()) !== 'rgb(211, 70, 163)') throw new Error('own brand wrong: ' + mine + ' ' + await first());
      const copied = await read(() => { const m = document.querySelector('#code').textContent.match(/brand\(([\s\S]*)\);/); return new Function('return ' + m[1])().name; }); if (copied !== 'My <b>shop</b>') throw new Error('the copied code changes the name: ' + copied);
      await p.setInputFiles('#f-logo', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nothing') }); await p.waitForTimeout(300); if (!/not a picture/.test(await p.textContent('#note'))) throw new Error('a broken picture was not explained');
      await p.setInputFiles('#f-logo', path.join(ROOT, 'icons/icon-192.png')); await p.waitForFunction(() => /^data:image\/png/.test(document.querySelector('#c-donut .di-brand img').src), null, { timeout: 5000 });
      await p.click('#save'); if (!/Done/.test(await p.textContent('#note'))) throw new Error('not saved');
      const small = await p.$$eval('.bk-set button, .bk-form input[type=text], .bk-form select, .bk-form .btn, .bk-mode button', a => a.filter(b => b.offsetParent && b.getBoundingClientRect().height < 47.5).length); if (small) throw new Error(small + ' controls under 48px');
      await p.goto(p.url().replace('/brand/', '/templates/barchart/')); await p.waitForSelector('.stagewrap .di-brand img', { timeout: 15000 });
      if (!/My <b>shop<\/b>/.test(await p.getAttribute('#plot-tools a', 'aria-label')) || !(await read(() => [...document.querySelectorAll('.stagewrap rect')].some(r => getComputedStyle(r).fill === 'rgb(211, 70, 163)')))) throw new Error('the saved brand is not on the chart pages');
      await p.goBack(); await p.waitForSelector('#off:not([hidden])'); await p.click('#off'); if (await read(() => localStorage.getItem('di-brand'))) throw new Error('not taken off'); return 'pick an app, make your own, light and dark, saved for every chart page, taken off'; } },
  // category names with spaces keep their colours, brand or not
  { url: '/templates/switchback/', name: 'brand-names', check: async p => {
      const r = await p.evaluate(async () => { await new Promise(f => { const s = document.createElement('script'); s.src = '/v1/dimau-infographics.js'; s.onload = f; document.head.append(s); });
        const d = document.createElement('div'); d.style.width = '700px'; document.body.append(d); const see = () => { const c = d.querySelector('.tl-chip'); return c ? getComputedStyle(c).getPropertyValue('--c').trim() : 'no chip'; };
        await DimauInfographics.mount(d, { template: 'switchback', data: { title: 'x', categories: [{ id: 'war & peace 1.0', label: 'War' }, { id: 'sea', label: 'Sea' }], events: [{ id: 'a', date: '1874', title: 'A', category: 'war & peace 1.0' }, { id: 'b', date: '1970', title: 'B', category: 'sea' }] } });
        const plain = see(); await DimauInfographics.brand('fiji-navigate'); await new Promise(f => setTimeout(f, 150)); return [plain, see()]; });
      if (!/^#[0-9a-f]{6}$/i.test(r[0]) || r[1] !== '#26a833') throw new Error('colour lost: ' + r.join(' | ')); return 'a category name with spaces keeps its colour, and takes the brand'; } },
  // the brand on charts in an app: before, after, one of its own, none, dark page, app's own values, chart taken away
  { url: '/templates/barchart/', name: 'brand-in-apps', check: async p => {
      const r = await p.evaluate(async () => {
        const wait = ms => new Promise(f => setTimeout(f, ms)), get = (e, n) => getComputedStyle(e).getPropertyValue(n).trim(), say = [], box = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.append(d); return d; };
        await new Promise(f => { const s = document.createElement('script'); s.src = '/v1/dimau-infographics.js'; s.onload = f; document.head.append(s); });
        const D = DimauInfographics, a = box(), b = box(), c = box(), d = box(), mk = (e, o) => D.mount(e, Object.assign({ template: 'barchart', data: BARCHART_DATA }, o)), bar = e => { const x = [...e.querySelectorAll('rect')].map(q => getComputedStyle(q).fill); return x.includes('rgb(38, 168, 51)') ? 'teal' : x.includes('rgb(237, 28, 46)') ? 'soli' : x.includes('rgb(10, 140, 240)') ? 'blue' : x.slice(0, 3).join(); };
        const A = await mk(a); const plain = a.innerHTML; say.push(bar(a), !!window.DimauBrand);
        await D.brand('fiji-navigate'); await wait(100); say.push(bar(a), a.lastElementChild.textContent);
        await mk(b); await mk(c, { brand: 'soli-fiji' }); await mk(d, { brand: false }); say.push(bar(b), bar(c), bar(d), !!d.querySelector('.di-brand'));
        await D.brand('fijian-bible'); await wait(100); say.push(bar(c), bar(d));
        a.style.setProperty('--di-accent', '#aa0000'); await D.brand('fiji-tap'); say.push(get(a, '--di-accent')); a.style.removeProperty('--di-accent');
        const light = get(b, '--di-accent'); document.documentElement.setAttribute('data-theme', 'dark'); await wait(150); const dark = get(b, '--di-accent'); document.documentElement.removeAttribute('data-theme'); await wait(150); say.push(light !== dark, get(b, '--di-accent') === light);
        let no = ''; await D.brand('nobody').catch(e => { no = e.message.slice(0, 40); }); say.push(no); await D.brand(null); await wait(100); say.push(bar(a), a.querySelectorAll('.di-brand').length, a.innerHTML === plain, a.style.length);
        // a name that does not exist leaves the brand as it was, for charts still to come too
        await D.brand('fiji-navigate'); await D.brand('nobody').catch(() => {}); const e = box(); await mk(e); say.push(bar(e));
        // changed while a chart is still downloading; and a chart that asked for no logo never gets one
        const f = box(), slow = D.mount(f, { template: 'histobins', data: { label: 'x', values: [1, 2, 2, 3, 3, 3, 4, 5] } }), g = box(); await mk(g, { logo: false });
        await D.brand('soli-fiji'); await slow; await wait(100); say.push(get(f, '--di-s1'), bar(g), !!g.querySelector('.di-brand')); [e, f, g].forEach(x => x.remove());
        await D.brand('fiji-tap'); A.destroy(); await wait(100); say.push(a.childElementCount); const quick = [D.brand('soli-fiji'), D.brand('fiji-navigate')]; await Promise.all(quick); await wait(100); say.push(bar(b)); return say.join('|'); });
      const want = 'blue|false|teal|Fiji Navigate|teal|soli|blue|false|soli|blue|#aa0000|true|true|Dimau Infographics: no brand called "nob|blue|0|true|1|teal|#ed1c2e|soli|false|0|teal';
      if (r !== want) throw new Error('\n got ' + r + '\nwant ' + want); return 'set before or after, one chart its own, none, dark page, the app\'s own values, put back exactly, chart taken away'; } },
  { url: '/', name: 'library', check: async p => {
      await drawAll(p);
      // Ops #2595: the page opens with a working chart and its label, the category filter sits right under it
      const order = await p.evaluate(() => Array.from(document.querySelectorAll('main.wrap > section')).slice(0, 3).map(s => s.id || s.className));
      if (order.join() !== 'study,browse,discover') throw new Error('opening order is ' + order.join());
      const rows = await p.locator('#subject-counts li').count();
      if (rows < 2) throw new Error('opening chart has ' + rows + ' rows');
      const chartTop = await p.evaluate(() => document.getElementById('subject-counts').getBoundingClientRect().top);
      // 27 Dec 2026: the photo sits behind the opening words, so it takes no room of its own; on a phone the chart still starts on the first screen
      const opening = await p.evaluate(() => { const box = s => document.querySelector(s).getBoundingClientRect(), f = box('.study .hero-photo'), h = box('.study-heading'); return { inside: f.top >= h.top - 1 && f.bottom <= h.bottom + 1, chart: box('.study .chart-frame').top + scrollY }; });
      if (!opening.inside) throw new Error('the photo is outside the opening words');
      if (chartTop > opening.chart && opening.chart > 780) throw new Error('the opening chart starts below the first screen: ' + opening.chart);
      // Every chart says what it is used for, where and why; an area lists only the charts used there
      const facts = await p.evaluate(() => Array.from(document.querySelectorAll('.cu')).filter(c => c.querySelectorAll('li button').length === 3 && c.querySelectorAll(':scope > p').length === 2).length);
      if (facts < TOTAL) throw new Error('only ' + facts + ' cards say what the chart is used for');
      await p.click('#area-pills [data-area="health"]');
      const health = catalog.templates.filter(t => t.use.areas.some(a => a.area === 'health')).length;
      await p.waitForFunction(n => document.querySelectorAll('#fd-list li').length === n, health, { timeout: 8000 });
      await p.click('.fd-find .fd-x');
      await p.$eval('[data-metric="chapters"]', b => b.click());
      if (await p.getAttribute('[data-metric="chapters"]', 'aria-pressed') !== 'true') throw new Error('Chapters button did not switch the chart');
      const text = await p.evaluate(() => document.body.innerText);
      for (const w of ['value slots', 'shows its default', 'catalog.json']) if (text.includes(w)) throw new Error('internal wording on the page: ' + w);
      // 25 Dec 2026: every chart is out in the open, each with its picture; the tiles and the list jump to a subject
      if (await p.locator('.ftile').count() < 27) throw new Error('subject tiles missing');
      const shut = await p.evaluate(() => Array.from(document.querySelectorAll('main.wrap > section.family, #cards-top')).filter(s => s.offsetHeight < 200 || getComputedStyle(s).visibility === 'hidden').map(s => s.id).join());
      if (shut) throw new Error('subjects not on show: ' + shut);
      const noPicture = await p.evaluate(async () => {
        const out = [];
        await Promise.all(Array.from(document.querySelectorAll('.family-list a')).map(async a => {
          const id = a.getAttribute('href').split('/')[2];
          if (!a.querySelector('img')) out.push(id);
          for (const look of ['light', 'dark']) if (!(await fetch('/previews/' + id + '-' + look + '.webp')).ok) out.push(id + '-' + look);
        }));
        return out.join();
      });
      if (noPicture) throw new Error('no picture (run node tools/make-previews.cjs): ' + noPicture);
      const near = async id => { await p.waitForFunction(i => Math.abs(document.getElementById(i).getBoundingClientRect().top) < 200, id, { timeout: 8000 }); };
      await p.click('.ftile[data-family="charts"]');
      await near('charts');
      await p.click('#family-back');
      await near('browse');
      await p.selectOption('#family-pick', 'energy');
      await near('energy');
      // Subjects far off screen are skipped by the browser; a jump must still land on the subject itself.
      await p.waitForFunction(() => { const s = document.getElementById('energy'); return Math.abs(s.getBoundingClientRect().top - parseFloat(getComputedStyle(s).scrollMarginTop)) < 12; }, null, { timeout: 8000 });
      if (await p.evaluate(() => getComputedStyle(document.getElementById('sport')).contentVisibility) !== 'auto') throw new Error('subjects off screen are not skipped');
      await p.goto(p.url().split('#')[0] + '#%');
      await p.reload();
      await drawAll(p);
      // 27 Dec 2026: search and Help me pick in the header; only the apps that use a chart are listed, the rest is folded
      for (const [word, want] of [['loan', 'Loanpath'], ['tide', 'Tidecurve'], ['budget', 'Budgetplan'], ['timeline', 'Swimlane'], ['pie', 'Donut'], ['map', 'Tilemap'], ['sankey', 'Flowbank'], ['treemap', 'Mosaic']]) {
        await p.keyboard.press('Control+k');
        await p.waitForSelector('#fd-list li');
        await p.fill('.fd-find input', word);
        const found = await p.$$eval('#fd-list b', all => all.map(b => b.textContent));
        if (!found.slice(0, 8).includes(want)) throw new Error('search "' + word + '" does not show ' + want + ': ' + found.slice(0, 8).join(', '));
        await p.keyboard.press('Escape');
        await p.keyboard.press('Escape');
        if (await p.$('dialog.fd-find[open]')) throw new Error('Escape did not close the search');
      }
      await p.click('.site-head [data-find]');
      await p.fill('.fd-find input', 'zzzz');
      if (!/No chart matches/.test(await p.textContent('.fd-foot p'))) throw new Error('no-match message missing');
      await p.fill('.fd-find input', '漢字 ???');
      if (!/No chart matches/.test(await p.textContent('.fd-foot p'))) throw new Error('unreadable search listed charts');
      await p.click('.fd-foot [data-pick]');
      await p.waitForSelector('.fd-pick[open] .fd-stage button');
      await p.click('.fd-pick .fd-x');
      const uses = await p.evaluate(() => ({ apps: document.querySelectorAll('#live-apps li').length, rows: document.querySelectorAll('#uses tr').length, open: document.querySelector('.all-uses').open, none: /None yet/.test(document.body.textContent) }));
      if (uses.apps !== new Set(catalog.templates.flatMap(t => t.usedBy.map(u => u.app))).size || uses.rows !== TOTAL || uses.open || uses.none) throw new Error('apps list wrong: ' + JSON.stringify(uses));
      await p.click('#snippet .code-tabs button:nth-child(2)');
      if (!/import DimauInfographic/.test(await p.textContent('#snippet pre'))) throw new Error('React tab did not show React code');
      const bare = await p.evaluate(async ids => { const out = []; for (const id of ids) if (!(await fetch('/previews/' + id + '-light.webp')).ok) out.push(id); return out.join(); }, catalog.templates.map(t => t.id));
      if (bare) throw new Error('no picture for the search list (run node tools/make-previews.cjs): ' + bare);
      return '33 live templates mounted; search, picker, apps list and code tabs work; chart first, filter under it, every chart on show with its picture, no internal wording';
  } },
  { url: '/video/', name: 'chart-video', check: async p => {
      await p.waitForSelector('#stage canvas', { timeout: 20000 });
      const varied = await p.evaluate(() => { const c = document.querySelector('#stage canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 40) n++; return n; });
      if (varied < 50) throw new Error('the preview is blank');
      if (await p.textContent('#play') !== 'Play') throw new Error('the preview plays by itself');
      await p.click('#cards button >> nth=1');
      await p.fill('#rows', 'Suva, lots');
      await p.waitForFunction(() => /Card 2: .*number/.test(document.getElementById('error').textContent), null, { timeout: 8000 });
      await p.fill('#rows', 'Suva, 1,250\nNadi, 300');
      await p.waitForFunction(() => !document.getElementById('error').textContent, null, { timeout: 15000 });
      // From here every clock reading and every new picture is noted, so a wrong one is caught even if it lasts one frame.
      await p.evaluate(() => {
        const time = document.getElementById('time'), stage = document.getElementById('stage');
        window.seen = { times: [], pictures: [] };
        new MutationObserver(() => window.seen.times.push(time.textContent)).observe(time, { childList: true, characterData: true, subtree: true });
        new MutationObserver(() => { const c = stage.querySelector('canvas'); if (c) window.seen.pictures.push(c.toDataURL()); }).observe(stage, { childList: true });
      });
      // The Big number box must never turn 12,5 into 125, and too many seconds must not push the slider past the end.
      await p.selectOption('#type', 'number');
      await p.fill('#value', '12,5');
      await p.waitForFunction(() => /Card 2: .*on its own/.test(document.getElementById('error').textContent), null, { timeout: 8000 });
      await p.fill('#value', '12.5');
      await p.fill('#seconds', '30');
      await p.waitForFunction(() => !document.getElementById('error').textContent && document.getElementById('seek').max === '21', null, { timeout: 15000 });
      const clock = await p.textContent('#time');
      if (!/^0:1[56] \/ 0:21$/.test(clock)) throw new Error('the slider went past the end of the card: ' + clock);
      await p.waitForTimeout(400); // long enough for a late jump to show itself
      const landed = await p.evaluate(() => ({ wrong: window.seen.times.filter(t => / 0:21$/.test(t) && !/^0:1[56] /.test(t)), slider: document.getElementById('seek').value, same: window.seen.pictures.at(-1) === document.querySelector('#stage canvas').toDataURL() }));
      if (landed.wrong.length) throw new Error('the clock jumped to another place first: ' + landed.wrong.join(', '));
      if (landed.slider !== '15.5') throw new Error('the slider is at ' + landed.slider + ', not at the end of card 2');
      if (!landed.same) throw new Error('another card flashed up before the card being edited');
      // Pick card 3 while card 2 is still being drawn again: the preview must end on card 3 and never go back to card 2.
      const picked = await p.evaluate(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms)), type = document.getElementById('type'), time = document.getElementById('time'), was = document.querySelector('#stage canvas');
        type.onchange();
        await wait(0); // the page's own timer was set first, so the drawing has just started and cannot be done
        if (document.querySelector('#stage canvas') !== was) return { early: true };
        window.seen.times.length = 0;
        document.querySelectorAll('#cards button')[2].click();
        for (let i = 0; i < 100 && document.querySelector('#stage canvas') === was; i++) await wait(100);
        await wait(400);
        return { back: window.seen.times.filter(t => /^0:1[56] /.test(t)), end: time.textContent, slider: document.getElementById('seek').value };
      });
      if (picked.early) throw new Error('the card was drawn too soon to test picking another one');
      if (picked.back.length || picked.end !== '0:21 / 0:21' || picked.slider !== '20.5') throw new Error('picking a card while drawing went wrong: ' + JSON.stringify(picked));
      await p.click('#cards button >> nth=1');
      await p.fill('#seconds', '5');
      await p.selectOption('#type', 'bar');
      // Swapping a photo while a video is being made must not take the old photo away until the video is finished.
      const swap = await p.evaluate(async () => {
        const gone = [], real = URL.revokeObjectURL, box = document.getElementById('photo');
        URL.revokeObjectURL = u => { gone.push(u); real.call(URL, u); };
        const make = URL.createObjectURL, made = [];
        URL.createObjectURL = f => { const u = make.call(URL, f); made.push(u); return u; };
        const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40);
        const png = await new Promise(r => c.toBlob(r, 'image/png'));
        const choose = () => { const t = new DataTransfer(); t.items.add(new File([png], 'a.png', { type: 'image/png' })); box.files = t.files; box.onchange(); };
        choose();
        document.getElementById('gif').click();
        choose();
        const early = gone.includes(made[0]);
        document.getElementById('cancel').click();
        for (let i = 0; i < 100 && !gone.includes(made[0]); i++) await new Promise(r => setTimeout(r, 100));
        const late = gone.includes(made[0]);
        URL.revokeObjectURL = real; URL.createObjectURL = make;
        document.getElementById('nophoto').click();
        return { early, late };
      });
      if (swap.early) throw new Error('a photo was taken away while its video was being made');
      if (!swap.late) throw new Error('a replaced photo was never let go');
      await p.route('**/never-arrives.webp', () => {});
      const made = await p.evaluate(async () => {
        const word = async b => String.fromCharCode(...new Uint8Array(await b.slice(0, 12).arrayBuffer()));
        const story = { size: 'square', cards: [{ type: 'bar', title: 'Test', seconds: 2, points: [{ label: 'A', value: 3 }, { label: 'B', value: -1.5 }] }] };
        for (const gap of ['\n', '\r\n', '\r']) if (DimauMotion.parseRows('Suva,1' + gap + 'Nadi,2').length !== 2) throw Error('rows run together');
        // Cancel must work while a picture is still loading, and must free the maker for the next video.
        const stop = new AbortController(), stuck = DimauMotion.exportVideo({ cards: [{ type: 'picture', image: '/never-arrives.webp' }] }, { format: 'gif', signal: stop.signal });
        setTimeout(() => stop.abort(), 200);
        const how = await Promise.race([stuck.catch(e => e.name), new Promise(r => setTimeout(r, 5000, 'still waiting'))]);
        if (how !== 'AbortError') throw Error('cancel while loading: ' + how);
        const g = await DimauMotion.exportVideo(story, { format: 'gif' });
        if (!(await word(g)).startsWith('GIF89a')) throw Error('not a GIF');
        if (!await DimauMotion.supports('mp4', 'square')) return 'GIF ' + g.size + ' bytes, no MP4 encoder here';
        const m = await DimauMotion.exportVideo(story, { format: 'mp4' });
        if ((await word(m)).slice(4, 8) !== 'ftyp') throw Error('not an MP4');
        return 'GIF ' + g.size + ' and MP4 ' + m.size + ' bytes';
      });
      // The page must still work when its example figures or example photo don't arrive.
      for (const lost of ['**/sample-data.js*', '**/infographics-photo-*']) {
        const q = await p.context().newPage();
        try {
          await q.route(lost, r => r.abort());
          await q.goto(p.url());
          await q.waitForSelector('#stage canvas', { timeout: 20000 }).catch(() => { throw new Error('no preview without ' + lost); });
        } finally { await q.close(); }
      }
      { // A visitor's own broken picture is explained, and the example photo on another card stays.
        const q = await p.context().newPage();
        try {
          await q.goto(p.url());
          await q.waitForSelector('#stage canvas', { timeout: 20000 });
          await q.click('#cards button >> nth=1');
          await q.selectOption('#type', 'picture');
          await q.setInputFiles('#photo', { name: 'broken.webp', mimeType: 'image/webp', buffer: Buffer.from('not a picture') });
          await q.waitForFunction(() => /^Card 2: the picture could not be opened/.test(document.getElementById('error').textContent), null, { timeout: 15000 });
          await q.click('#cards button >> nth=0');
          if (!await q.isVisible('#nophoto')) throw new Error('a broken picture on card 2 took the example photo off card 1');
        } finally { await q.close(); }
      }
      return 'preview drawn and still, bad rows explained, works without its example files, ' + made;
  } },
  { url: '/templates/tilemap/', name: 'tilemap', check: async p => {
      if (await p.locator('.ds-hot').count() !== 15) throw new Error('expected 15 tiles');
      await p.click('.ds-hot[data-k="rewa"]');
      const n = await p.textContent('.ds-note');
      if (!/Rewa.*Central Division/.test(n) || !/Naitasiri/.test(n)) throw new Error('tile detail wrong: ' + n);
      return '15 tiles, Rewa in Central with its neighbours';
  } },
  { url: '/templates/mosaic/', name: 'mosaic', check: async p => {
      if (await p.locator('.mo-tile').count() !== 9) throw new Error('expected 9 subject blocks');
      await p.click('.mo-tile[data-k] >> nth=0');
      const n = await p.locator('.mo-tile').count();
      if (n !== 12) throw new Error('zoomed into ' + n + ' blocks, expected 12 maths courses');
      await p.keyboard.press('Escape');
      if (await p.locator('.mo-tile').count() !== 9) throw new Error('Escape did not zoom out');
      return 'zoom into Maths & Money (12 courses) and back';
  } },
  { url: '/templates/duel/', name: 'duel', check: async p => {
      const n = await p.textContent('.ds-note');
      if (!/Maths & Money<\/b>|Maths & Money/.test(n) || !/leads on/.test(n)) throw new Error('no score sentence: ' + n);
      await p.selectOption('select[data-side="b"]', 'vosa');
      if (!/Vosa Vakaviti/.test(await p.textContent('.ds-note'))) throw new Error('second side did not change');
      await p.click('[data-swap]');
      return 'score, change a side, swap';
  } },
  { url: '/templates/almanac/', name: 'almanac', check: async p => {
      const n = await p.textContent('.ds-note');
      if (!/Longest streak: \d+ days/.test(n)) throw new Error('no streak sentence: ' + n);
      await p.click('.ds-hot[data-k="2026-08-10"]');
      if (!/10 Aug 2026/.test(await p.textContent('.ds-note'))) throw new Error('day detail missing');
      return 'streak found, tap a day';
  } },
  { url: '/templates/goalmeter/', name: 'goalmeter', check: async p => {
      const n = await p.textContent('.ds-note');
      if (!/to go\./.test(n) || !/reached around/.test(n)) throw new Error('no projection: ' + n);
      await p.focus('.ds-hot[data-k="1"]'); await p.keyboard.press('Enter');
      if (!/Tank base poured.*reached/.test(await p.textContent('.ds-note'))) throw new Error('milestone status wrong');
      return 'projection, milestone reached';
  } },
  { url: '/templates/dayclock/', name: 'dayclock', check: async p => {
      await p.click('[data-d="market"]');
      await p.click('.ds-hot >> nth=3');
      const n = await p.textContent('.ds-note');
      if (!/Market.*06:00 to 14:00.*8h/.test(n)) throw new Error('slice detail wrong: ' + n);
      return 'switch day, tap a slice';
  } },
  { url: '/templates/dropoff/', name: 'dropoff', check: async p => {
      const n = await p.textContent('.dk-note');
      if (!/13% made it/.test(n) || !/between “Took a first lesson” and “Came back the next week”: 48% left/.test(n)) throw new Error('summary wrong: ' + n);
      await p.click('.dk-hot[data-k="2"]');
      if (!/Confirmed their phone number: 4,100, which is 41%.*2,100 \(34%\) dropped off/.test(await p.textContent('.dk-note'))) throw new Error('step detail wrong');
      return 'biggest drop found, tap a step';
  } },
  { url: '/templates/quadrant/', name: 'quadrant', check: async p => {
      if (await p.locator('.dk-hot').count() !== 10) throw new Error('expected 10 ideas');
      if (!/Quick wins: 4/.test(await p.textContent('.dk-legend'))) throw new Error('quick wins count wrong');
      await p.focus('.dk-hot[data-k="0"]');
      for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowRight');
      if (!/Gutters on the hall is in Big projects/.test(await p.textContent('.dk-note'))) throw new Error('arrow keys did not move it');
      const dot = await p.locator('.dk-hot[data-k="7"] circle >> nth=0').boundingBox(), box = await p.locator('.dk svg').boundingBox();
      await p.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2); await p.mouse.down();
      await p.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.2, { steps: 6 }); await p.mouse.up();
      if (!/Kava drying racks is in Quick wins/.test(await p.textContent('.dk-note'))) throw new Error('drag did not move it: ' + await p.textContent('.dk-note'));
      const st = await p.evaluate(() => window.timeline.getState().items.find(i => i.id === 'racks'));
      if (!(st.y > 5)) throw new Error('state not updated');
      return 'counts, arrow keys, drag, state';
  } },
  { url: '/templates/slope/', name: 'slope', check: async p => {
      const n = await p.textContent('.dk-note');
      if (!/4 of 8 went up, 3 went down/.test(n) || !/Biggest rise: Breadfruit/.test(n) || !/Biggest fall: Tomatoes/.test(n)) throw new Error('summary wrong: ' + n);
      await p.click('[data-f="down"]');
      await p.focus('.dk-hot[data-k="2"]'); await p.keyboard.press('Enter');
      if (!/Tomatoes went from \$6 to \$3: down \$3 \(−50%\)/.test(await p.textContent('.dk-note'))) throw new Error('line detail wrong: ' + await p.textContent('.dk-note'));
      return 'summary, filter, line detail';
  } },
  { url: '/templates/pathfinder/', name: 'pathfinder', check: async p => {
      const first = await p.locator('[data-opt]').count();
      if (first > 8) throw new Error('the first question offers ' + first + ' answers; keep it to 8 or fewer');
      await p.click('[data-opt="2"]'); await p.click('[data-opt="0"]'); await p.click('[data-opt="1"]'); await p.click('[data-opt="1"]');
      if ((await p.textContent('.pf-result')) !== 'Radar') throw new Error('expected Radar, got ' + await p.textContent('.pf-result'));
      if (await p.locator('.pf-trail button').count() !== 4) throw new Error('trail should list 4 answers');
      await p.click('[data-back="2"]');
      if (!/How are you comparing\?/.test(await p.textContent('.pf-q'))) throw new Error('going back failed');
      await p.click('[data-restart]');
      if (!/mainly about/.test(await p.textContent('.pf-q'))) throw new Error('start again failed');
      await p.click('[data-help]');
      if (await p.isHidden('.pf-pop')) throw new Error('help pop-up did not open');
      return first + ' first answers, four answers to Radar, change an answer, start again, help pop-up';
  } },
  { url: '/templates/radar/', name: 'radar', check: async p => {
      if (await p.locator('[data-s]').count() !== 5) throw new Error('expected 5 subjects');
      if (!/strongest on/.test(await p.textContent('.dk-note'))) throw new Error('no summary');
      await p.click('[data-s="english"]');
      if ((await p.getAttribute('[data-s="english"]', 'aria-pressed')) !== 'true') throw new Error('toggle failed');
      await p.focus('.dk-hot[data-k="0"]'); await p.keyboard.press('Enter');
      if (!/Courses: Maths & Money 12, Coding & AI 7, English 4/.test(await p.textContent('.dk-note'))) throw new Error('axis ranking wrong: ' + await p.textContent('.dk-note'));
      return 'switch a profile on, rank on a measure';
  } },
  { url: '/templates/pyramid/', name: 'pyramid', check: async p => {
      if (await p.locator('.dk-hot').count() !== 16) throw new Error('expected 16 age groups');
      if (!/Women 31,050/.test(await p.textContent('.dk-note'))) throw new Error('totals wrong: ' + await p.textContent('.dk-note'));
      await p.click('[data-m="share"]');
      await p.focus('.dk-hot[data-k="15"]'); await p.keyboard.press('Enter');
      if (!/Age 0–4: Women 4\.\d%, Men 4\.\d%/.test(await p.textContent('.dk-note'))) throw new Error('row detail wrong: ' + await p.textContent('.dk-note'));
      return 'totals, share mode, row detail';
  } },
  { url: '/templates/factwall/', name: 'factwall', check: async p => {
      if (await p.locator('.fw-card').count() !== 6) throw new Error('expected 6 facts');
      for (const id of ['courses', 'per', 'maths']) { await p.locator('.fw-card[data-id="' + id + '"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
      await p.waitForTimeout(1200);
      const v = await p.evaluate(() => ['courses', 'per', 'maths'].map(id => document.querySelector('.fw-card[data-id="' + id + '"] .fw-num').textContent));
      if (v.join('|') !== '40|2.7|30%') throw new Error('numbers did not finish counting: ' + v.join('|'));
      await p.click('.fw-card[data-id="chapters"]');
      if ((await p.getAttribute('.fw-card[data-id="chapters"]', 'aria-expanded')) !== 'true' || !/Source: FijiLearn/.test(await p.textContent('.fw-card[data-id="chapters"] .fw-more'))) throw new Error('detail did not open');
      const said = await p.evaluate(() => ['chapters', 'templates'].map(id => document.querySelector('.fw-card[data-id="' + id + '"]').getAttribute('aria-label')).join('|'));
      if (said !== '109 chapters to work through|' + TOTAL + ' templates in Dimau Infographics') throw new Error('figures wrong: ' + said);
      // 27 Dec 2026: before it is scrolled to, or if the count never starts, a card shows its real figure and not 0
      const still = await p.evaluate(() => { const io = window.IntersectionObserver; window.IntersectionObserver = class { observe() {} disconnect() {} }; const box = document.createElement('div'); document.body.append(box); const f = new window.Factwall(box, window.FACTWALL_DATA, {}); const v = [...box.querySelectorAll('.fw-num')].map(n => n.textContent).join('|'); f.destroy(); box.remove(); window.IntersectionObserver = io; return v; });
      if (still !== '40|109|9|2.7|30%|' + TOTAL) throw new Error('a waiting card does not show its real figure: ' + still);
      return 'count up to the real figures, never stuck at 0, open a source';
  } },
  { url: '/templates/swarm/', name: 'swarm', check: async p => {
      if (await p.locator('.dn-hot').count() !== 84) throw new Error('expected 84 dots');
      if (!/71 of 84 are at or above the pass mark/.test(await p.textContent('.dn-note'))) throw new Error('marker count wrong: ' + await p.textContent('.dn-note'));
      await p.click('[data-l="all"]');
      await p.focus('.dn-hot[data-k="0"]'); await p.keyboard.press('Enter');
      if (!/Student A1 \(Class 9A\): \d+\. Number \d+ of 84/.test(await p.textContent('.dn-note'))) throw new Error('dot detail wrong: ' + await p.textContent('.dn-note'));
      return 'pass-mark count, all together, dot rank';
  } },
  { url: '/templates/scatter/', name: 'scatter', check: async p => {
      if (!/a strong link: as distance to town goes up, weekly income tends to go down \(r = −0\.87\)/.test(await p.textContent('.dn-note'))) throw new Error('link sentence wrong: ' + await p.textContent('.dn-note'));
      await p.click('[data-g="boat"]');
      if (await p.locator('.dn-hot').count() !== 16) throw new Error('hiding boat villages failed');
      await p.click('[data-t]');
      await p.focus('.dn-hot >> nth=0'); await p.keyboard.press('Enter');
      if (!/Village [A-X]: Distance to town \d+ km, Weekly income \$\d+/.test(await p.textContent('.dn-note'))) throw new Error('dot detail wrong');
      return 'strength in words, hide a group, dot detail';
  } },
  { url: '/templates/heatgrid/', name: 'heatgrid', check: async p => {
      if (await p.locator('.dn-hot').count() !== 126) throw new Error('expected 126 cells');
      await p.focus('.dn-hot[tabindex="0"]'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown');
      if (!/Tue, 06:00: 20, /.test(await p.textContent('.dn-note'))) throw new Error('arrow keys did not move: ' + await p.textContent('.dn-note'));
      await p.click('[data-s="total"]');
      if ((await p.getAttribute('[data-s="total"]', 'aria-pressed')) !== 'true') throw new Error('sort failed');
      return 'arrow keys between cells, sort rows';
  } },
  { url: '/templates/bridge/', name: 'bridge', check: async p => {
      const n = await p.textContent('.dn-note');
      if (!/From \$640 to \$1,039: \+\$399 overall/.test(n) || !/Biggest addition: Wages/.test(n) || !/Biggest cost: Food/.test(n)) throw new Error('summary wrong: ' + n);
      await p.click('[data-play]'); await p.click('[data-play]');
      if (!/Wages: \+\$1,480, taking the running total from \$640 to \$2,120/.test(await p.textContent('.dn-note'))) throw new Error('step through wrong: ' + await p.textContent('.dn-note'));
      return 'summary, step through';
  } },
  { url: '/templates/overlap/', name: 'overlap', check: async p => {
      if (await p.locator('[data-r]').count() !== 8) throw new Error('expected 8 regions');
      if (!/28 \(7%\) are in all three/.test(await p.textContent('.dn-note'))) throw new Error('summary wrong');
      await p.click('[data-r="wallet&card"]');
      if (!/Mobile wallet and Bank card only: 66 people, 17% of 400/.test(await p.textContent('.dn-note'))) throw new Error('chip wrong: ' + await p.textContent('.dn-note'));
      const b = await p.locator('.dn svg').boundingBox();
      await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2 + 6);
      if (!/Mobile wallet, Bank card and Savings group: 28/.test(await p.textContent('.dn-note'))) throw new Error('tap on the middle wrong: ' + await p.textContent('.dn-note'));
      return 'regions, chip, tap the middle';
  } },
  { url: '/templates/flashdeck/', name: 'flashdeck', check: async p => {
      if (!/Card 1 of 14 · you know 0 of 14/.test(await p.textContent('[data-count]'))) throw new Error('count wrong');
      await p.click('.fd-card');
      if (!(await p.getAttribute('.fd-card', 'class')).includes('flip')) throw new Error('card did not turn over');
      await p.click('[data-know]');
      if (!/Card 2 of 14 · you know 1 of 14/.test(await p.textContent('[data-count]'))) throw new Error('marking known failed');
      await p.click('[data-only]');
      if (!/of 13 · you know 1 of 14/.test(await p.textContent('[data-count]'))) throw new Error('practise-only failed: ' + await p.textContent('[data-count]'));
      await p.focus('.fd-card'); await p.keyboard.press('ArrowRight');
      return 'turn over, mark known, practise the rest';
  } },
  { url: '/templates/quizline/', name: 'quizline', check: async p => {
      await p.click('[data-o="1"]');
      if (!/^Correct\./.test(await p.textContent('.qz-why'))) throw new Error('right answer not marked');
      await p.click('[data-next]'); await p.click('[data-o="0"]');
      if (!/Not quite\. The answer is Nothing about cause/.test(await p.textContent('.qz-why'))) throw new Error('wrong answer not explained');
      for (const o of [1, 1, 0, 0]) { await p.click('[data-next]'); await p.click('[data-o="' + o + '"]'); }
      await p.click('[data-next]');
      if (!/You scored 5 out of 6\./.test(await p.textContent('.qz-q'))) throw new Error('score wrong: ' + await p.textContent('.qz-q'));
      await p.click('[data-again]');
      return 'right and wrong explained, score 5 of 6, try again';
  } },
  { url: '/templates/hotspot/', name: 'hotspot', check: async p => {
      if (await p.locator('.hs-list button').count() !== 7) throw new Error('expected 7 parts');
      await p.click('svg .hs-pin[data-k="3"]');
      if ((await p.textContent('.hs-panel h4')) !== 'First-flush pipe') throw new Error('pin did not open');
      await p.click('[data-step="1"]');
      if ((await p.textContent('.hs-panel h4')) !== 'Tank') throw new Error('tour did not move on');
      return 'tap a part, tour to the next';
  } },
  { url: '/templates/checklist/', name: 'checklist', check: async p => {
      if (await p.locator('.ck-item input').count() !== 6) throw new Error('expected 6 steps');
      if (!/0 of 6 done · about 50 minutes left/.test(await p.textContent('[data-sum]'))) throw new Error('summary wrong');
      await p.check('#ck-shape');
      if (!/1 of 6 done · about 45 minutes left/.test(await p.textContent('[data-sum]'))) throw new Error('tick did not count');
      if (!(await p.getAttribute('.ck-item >> nth=1', 'class')).includes('next')) throw new Error('next step not highlighted');
      await p.click('[data-more="data"]');
      if ((await p.getAttribute('[data-more="data"]', 'aria-expanded')) !== 'true') throw new Error('how-to did not open');
      return 'tick a step, time left, next step, show how';
  } },
  { url: '/templates/scaleup/', name: 'scaleup', check: async p => {
      if (await p.locator('[data-row] .hs-pin').count() !== 9) throw new Error('expected 9 circles');
      if (!/Maths & Money is the biggest at 36 chapters/.test(await p.textContent('.dl-note'))) throw new Error('summary wrong');
      await p.focus('[data-row] [data-k="0"]'); await p.keyboard.press('Enter');
      await p.focus('[data-row] [data-k="1"]'); await p.keyboard.press('Enter');
      if (!/Maths & Money \(36 chapters\) is 2 times the size of Coding & AI \(18 chapters\)/.test(await p.textContent('.dl-note'))) throw new Error('comparison wrong: ' + await p.textContent('.dl-note'));
      if (await p.isHidden('[data-cmp]')) throw new Error('comparison drawing hidden');
      return 'pick two, how many times bigger';
  } },
  { url: '/templates/sorter/', name: 'sorter', check: async p => {
      if (await p.locator('.so-tray .so-chip').count() !== 10) throw new Error('expected 10 words');
      await p.click('.so-chip[data-id="bula"]'); await p.click('.so-bin[data-bin="greet"]');
      await p.click('.so-chip[data-id="kana"]'); await p.click('.so-bin[data-bin="home"]');
      await p.focus('.so-chip[data-id="wai"]'); await p.keyboard.press('Enter'); await p.focus('.so-bin[data-bin="food"]'); await p.keyboard.press('Enter');
      await p.click('[data-check]');
      if (!/2 of 10 right\. 7 still to sort\./.test(await p.textContent('.dl-note'))) throw new Error('check wrong: ' + await p.textContent('.dl-note'));
      if (!(await p.getAttribute('.so-chip[data-id="kana"]', 'class')).includes('no')) throw new Error('wrong answer not marked');
      await p.click('.so-chip[data-id="kana"]');
      if (!/Kana: Kana means to eat\./.test(await p.textContent('.dl-note'))) throw new Error('why not shown');
      return 'tap and keyboard sorting, check, why it is wrong';
  } },
  { url: '/templates/loanpath/', name: 'loanpath', check: async p => {
      const k = await p.textContent('.dq-kpis');
      if (!/\$471each month/.test(k) || !/\$1,298total interest/.test(k) || !/\$138saved by paying \$50 extra/.test(k)) throw new Error('figures wrong: ' + k);
      if (!/finishes 2 months sooner/.test(await p.textContent('.dq-note'))) throw new Error('extra-payment sentence wrong');
      await p.focus('input[data-k="years"]'); await p.keyboard.press('ArrowRight');
      if (!/\$332each month/.test(await p.textContent('.dq-kpis'))) throw new Error('slider did not recalculate: ' + await p.textContent('.dq-kpis'));
      return 'payment, interest, extra saved, slider by keyboard';
  } },
  { url: '/templates/savegrow/', name: 'savegrow', check: async p => {
      const k = await p.textContent('.dq-kpis');
      if (!/\$15,052after 10 years/.test(k) || !/\$12,500you put in/.test(k) || !/\$2,552interest earned/.test(k) || !/10 yearsto reach \$15,000/.test(k)) throw new Error('figures wrong: ' + k);
      await p.evaluate(() => window.timeline.set('monthly', 50));
      if (!/out of reach|You reach/.test(await p.textContent('.dq-note'))) throw new Error('goal sentence missing');
      return 'balance, deposits, interest, goal date, change a slider';
  } },
  { url: '/templates/countdown/', name: 'countdown', check: async p => {
      if (!/days until the end of \d{4}/.test(await p.textContent('.dq-note'))) throw new Error('countdown sentence missing: ' + await p.textContent('.dq-note'));
      if (await p.locator('svg [data-k]').count() !== 4) throw new Error('expected 4 milestones');
      await p.focus('svg [data-k="3"]'); await p.keyboard.press('Enter');
      if (!/Christmas Day: 25 Dec \d{4}, (in \d+ days|\d+ days ago)/.test(await p.textContent('.dq-note'))) throw new Error('milestone detail wrong');
      return 'days left, milestones, tap one';
  } },
  { url: '/templates/pollbar/', name: 'pollbar', check: async p => {
      if (!/438 votes\. Staying safe from phone scams leads with 32%, 13 ahead of Budgeting for a family/.test(await p.textContent('.dq-note'))) throw new Error('summary wrong: ' + await p.textContent('.dq-note'));
      await p.click('[data-v="garden"]');
      if (!/439 votes/.test(await p.textContent('.dq-note')) || !/your vote/.test(await p.textContent('.pb-row.mine'))) throw new Error('vote not counted');
      await p.click('[data-v="budget"]'); await p.click('[data-v="budget"]');
      if (!/438 votes/.test(await p.textContent('.dq-note')) || await p.locator('.pb-row.mine').count()) throw new Error('change or take back failed');
      return 'vote, change, take back';
  } },
  { url: '/templates/rankit/', name: 'rankit', check: async p => {
      await p.click('[data-id="price"] [data-mv="1"]');
      await p.focus('[data-id="coverage"] [data-mv="-1"]'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
      const order = await p.evaluate(() => window.timeline.getState().order.join(','));
      if (order !== 'coverage,data,price,speed,service,contract') throw new Error('order wrong: ' + order);
      await p.click('[data-done]');
      if (!/You put 2 of 6 in the same place/.test(await p.textContent('.dq-note'))) throw new Error('comparison wrong: ' + await p.textContent('.dq-note'));
      return 'move by click and keyboard, compare with the group';
  } },
  { url: '/templates/opinion/', name: 'opinion', check: async p => {
      const n = await p.textContent('.dq-note');
      if (!/Most agreed: I have used something I learned \(77% agree\)/.test(n) || !/The app uses too much data \(42% disagree\)/.test(n)) throw new Error('summary wrong: ' + n);
      await p.click('[data-s="net"]');
      await p.focus('svg [data-k="0"]'); await p.keyboard.press('Enter');
      if (!/The lessons are easy to follow.*In all, 77% agree and 9% disagree \(220 answers\)/.test(await p.textContent('.dq-note'))) throw new Error('detail wrong: ' + await p.textContent('.dq-note'));
      return 'most and least agreed, sort, full split';
  } },
  { url: '/templates/dial/', name: 'dial', check: async p => {
      if (!/Water tank level: 38%, which is getting low\. Cut back on washing and garden water\. Down from 41% last time\. Target: 60%\./.test(await p.textContent('.dt-note'))) throw new Error('summary wrong: ' + await p.textContent('.dt-note'));
      await p.focus('[data-dial] [data-k="0"]'); await p.keyboard.press('Enter');
      if (!/Low: 0% to 20%\. Keep the water for drinking and cooking\./.test(await p.textContent('.dt-note'))) throw new Error('zone detail wrong');
      await p.keyboard.press('Enter');
      await p.evaluate(() => window.timeline.setValue(15));
      if (!/15%, which is low/.test(await p.textContent('.dt-note'))) throw new Error('setValue failed');
      return 'zone in words, zone range, live value';
  } },
  { url: '/templates/statusboard/', name: 'statusboard', check: async p => {
      if (await p.locator('svg [data-k]').count() !== 120) throw new Error('expected 4 services x 30 days');
      const n = await p.textContent('.dt-note');
      if (!/Today: Text messages is slow\./.test(n) || !/Lowest over 30 days: Payments \(96\.7% up\)/.test(n)) throw new Error('summary wrong: ' + n);
      await p.focus('svg [tabindex="0"]'); await p.keyboard.press('ArrowDown');
      if (!/Payments, \w{3} 11 Nov 2026: Working\./.test(await p.textContent('.dt-note'))) throw new Error('arrow down wrong: ' + await p.textContent('.dt-note'));
      for (let i = 0; i < 9; i++) await p.keyboard.press('ArrowLeft');
      if (!/Payments, \w{3} 2 Nov 2026: Down\. The payment provider was down/.test(await p.textContent('.dt-note'))) throw new Error('note not shown: ' + await p.textContent('.dt-note'));
      return 'today in words, uptime, arrow keys, day notes';
  } },
  { url: '/templates/sparkgrid/', name: 'sparkgrid', check: async p => {
      if (await p.locator('.sg-card').count() !== 8) throw new Error('expected 8 cards');
      if (!/Biggest rise: Dalo; biggest fall: Bele and greens/.test(await p.textContent('.dt-note'))) throw new Error('summary wrong: ' + await p.textContent('.dt-note'));
      await p.click('[data-s="up"]');
      if ((await p.textContent('.sg-card >> nth=0 >> b')) !== 'Dalo') throw new Error('sort by rise failed');
      await p.click('[data-same]');
      if ((await p.getAttribute('[data-same]', 'aria-pressed')) !== 'true') throw new Error('same scale toggle failed');
      await p.click('.sg-card >> nth=1');
      if (!/in Week 1, .* in Week 12/.test(await p.textContent('.dt-note'))) throw new Error('card detail wrong');
      return 'rise and fall, sort, same scale, card detail';
  } },
  { url: '/templates/treeline/', name: 'treeline', check: async p => {
      if (await p.locator('.tl-row').count() !== PARTS + 1) throw new Error('expected root and ' + PARTS + ' families: ' + await p.locator('.tl-row').count());
      await p.fill('.tl-tools input', 'loan');
      if (!/1 match for “loan”/.test(await p.textContent('.dt-note')) || !(await p.isVisible('text=Loanpath'))) throw new Error('search failed');
      await p.fill('.tl-tools input', '');
      await p.focus('.tl-row[tabindex="0"]'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight');
      if ((await p.getAttribute('.tl-row[tabindex="0"]', 'aria-expanded')) !== 'true') throw new Error('arrow right did not open');
      await p.keyboard.press('ArrowRight');
      if (!/Explore: the first four › Lanternfield/.test(await p.textContent('.dt-note'))) throw new Error('arrow into branch failed: ' + await p.textContent('.dt-note'));
      return 'families, search, arrow keys open and enter';
  } },
  { url: '/templates/monthview/', name: 'monthview', check: async p => {
      if ((await p.textContent('.mv-head h4')) !== 'November 2026') throw new Error('wrong month');
      if (!/10 events in November/.test(await p.textContent('[data-day]'))) throw new Error('count wrong');
      await p.click('[data-k="2026-11-14"]');
      if (await p.locator('.mv-list li').count() !== 2) throw new Error('day list wrong');
      await p.click('[data-next]');
      if ((await p.textContent('.mv-head h4')) !== 'December 2026') throw new Error('next month failed');
      return 'month, tap a day, next month';
  } },
  { url: '/templates/slotgrid/', name: 'slotgrid', check: async p => {
      if (!/12 free slots\. The first is Mon 16 at 15:00/.test(await p.textContent('.dt-note'))) throw new Error('summary wrong: ' + await p.textContent('.dt-note'));
      await p.click('[data-k="mon|7"]');
      if (!/You picked Mon 16 at 15:00/.test(await p.textContent('.dt-note'))) throw new Error('pick failed');
      await p.click('[data-book]');
      if (!/Booked: Mon 16 at 15:00/.test(await p.textContent('.dt-note')) || !(await p.isDisabled('[data-k="mon|7"]'))) throw new Error('book failed');
      return 'free count, pick, book';
  } },
  { url: '/templates/stackbar/', name: 'stackbar', check: async p => {
      await p.click('[data-p="c4"]');
      if (!/Sorted by 4 chapters\. The biggest share is in Other subjects \(40%\)/.test(await p.textContent('.dv-note'))) throw new Error('focus sort wrong: ' + await p.textContent('.dv-note'));
      await p.click('[data-p="c4"]');
      await p.focus('svg [data-k="maths|c3"]'); await p.keyboard.press('Enter');
      if (!/Maths & Money: 3 chapters is 8 of 12 \(67%\)/.test(await p.textContent('.dv-note'))) throw new Error('piece detail wrong: ' + await p.textContent('.dv-note'));
      await p.click('[data-m="count"]');
      return 'focus and sort by a part, piece detail, numbers mode';
  } },
  { url: '/templates/featuregrid/', name: 'featuregrid', check: async p => {
      if (!/9 of 10 features differ/.test(await p.textContent('.dv-note'))) throw new Error('summary wrong: ' + await p.textContent('.dv-note'));
      await p.click('[data-diff]');
      if (await p.locator('tbody tr:not(.grp)').count() !== 9) throw new Error('differences filter wrong');
      await p.click('[data-o="render"]');
      if (!/Render API has 5 of 10, and 1 partly\. It does not have: interactive in the page, tells the app what the reader did, saves the reader’s progress, downloads only the template you use\./.test(await p.textContent('.dv-note'))) throw new Error('pick wrong: ' + await p.textContent('.dv-note'));
      return 'only differences, pick an option';
  } },
  { url: '/templates/ringflow/', name: 'ringflow', check: async p => {
      if (!/The biggest: Outer islands → Suva \(140 people\)/.test(await p.textContent('.dv-note'))) throw new Error('summary wrong');
      await p.click('.dv-legend [data-g="suva"]');
      if (!/Suva: 175 people out, most to Overseas \(51%\); 285 people in, most from Outer islands \(49%\)/.test(await p.textContent('.dv-note'))) throw new Error('group wrong: ' + await p.textContent('.dv-note'));
      return 'biggest flow, follow a group';
  } },
  { url: '/templates/bumpline/', name: 'bumpline', check: async p => {
      if (!/Top in Aug: Dalo\. Biggest climber: Crafts \(up 5\); biggest drop: Kava \(down 3\)/.test(await p.textContent('.dv-note'))) throw new Error('summary wrong: ' + await p.textContent('.dv-note'));
      await p.focus('svg [data-k="3"]'); await p.keyboard.press('Enter');
      if (!/Crafts went from 7th in Jan to 2nd in Aug \(up 5 places\)/.test(await p.textContent('.dv-note'))) throw new Error('line detail wrong: ' + await p.textContent('.dv-note'));
      return 'ranks from values, follow a line';
  } },
  { url: '/templates/spiral/', name: 'spiral', check: async p => {
      if (await p.locator('svg [data-k]').count() !== 48) throw new Error('expected 48 months');
      await p.click('[data-m="0"]');
      if (!/Jan each year: 2022 [\d,]+ mm, 2023 [\d,]+ mm, 2024 [\d,]+ mm, 2025 [\d,]+ mm\./.test(await p.textContent('.dv-note'))) throw new Error('month compare wrong: ' + await p.textContent('.dv-note'));
      await p.focus('svg [data-k="6"]'); await p.keyboard.press('Enter');
      if (!/Jul 2022: [\d,]+ mm\. The average Jul is/.test(await p.textContent('.dv-note'))) throw new Error('segment detail wrong');
      return 'one month across years, one segment';
  } },
  { url: '/templates/streamgraph/', name: 'streamgraph', check: async p => {
      if (!new RegExp('From 4 templates in v1\\.0 to ' + TOTAL + ' templates in ' + NEWEST + '\\. Biggest layer now: Stories').test(await p.textContent('.dv-note'))) throw new Error('summary wrong: ' + await p.textContent('.dv-note'));
      await p.click('.dv-legend [data-s="learn"]');
      if (!new RegExp('Learn: 6 templates in ' + NEWEST + ' \\(' + Math.round(600 / TOTAL) + '% of the total\\), first appearing in v1\\.7').test(await p.textContent('.dv-note'))) throw new Error('layer wrong: ' + await p.textContent('.dv-note'));
      await p.click('[data-m="stack"]');
      return 'growth in words, follow a layer, stacked mode';
  } },
  { url: '/templates/weighscore/', name: 'weighscore', check: async p => {
      if (!/Plan D comes first, 4 points ahead of Plan B\. Most of its score comes from village coverage/.test(await p.textContent('.dg-note'))) throw new Error('ranking wrong: ' + await p.textContent('.dg-note'));
      await p.focus('input[data-c="coverage"]'); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowLeft');
      if (!/Plan C comes first, 8 points ahead of Plan A/.test(await p.textContent('.dg-note'))) throw new Error('re-rank wrong: ' + await p.textContent('.dg-note'));
      if (await p.evaluate(() => window.timeline.getState().weights.coverage) !== 0) throw new Error('state wrong');
      return 'ranking, re-rank by slider, state';
  } },
  { url: '/templates/routeline/', name: 'routeline', check: async p => {
      await p.evaluate(() => { window.timeline.o.now = '06:52'; window.timeline.render(); });
      if (!/Now between School and Health centre\. Next stop: Health centre at 07:00, in 8 minutes/.test(await p.textContent('.dg-note'))) throw new Error('position wrong: ' + await p.textContent('.dg-note'));
      await p.focus('svg [data-k="3"]'); await p.keyboard.press('Enter');
      if (!/Market at 07:20: in 28 minutes/.test(await p.textContent('.dg-note'))) throw new Error('stop wrong');
      return 'where it is now, minutes to a stop';
  } },
  { url: '/templates/levelup/', name: 'levelup', check: async p => {
      if (!/420 points, level Builder\. 180 more to reach Navigator/.test(await p.textContent('.dg-note'))) throw new Error('summary wrong: ' + await p.textContent('.dg-note'));
      await p.click('[data-k="4"]');
      if (!/Mentor: 1,000 points, 580 to go\. Unlocks: Help other learners/.test(await p.textContent('.dg-note'))) throw new Error('level detail wrong');
      const ev = await p.evaluate(() => { let got = null; window.timeline.on('levelup', e => { got = e.label; }); window.timeline.setValue(650); return got; });
      if (ev !== 'Navigator') throw new Error('levelup event missing: ' + ev);
      return 'where you are, what a level unlocks, levelup event';
  } },
  { url: '/templates/orgchart/', name: 'orgchart', check: async p => {
      if (!/14 in all/.test(await p.textContent('.dg-note'))) throw new Error('count wrong');
      await p.click('[data-k="o4"]');
      if (!/Learning \(Head teacher\), part of School committee\. 3 directly below, 3 in all\./.test(await p.textContent('.dg-note'))) throw new Error('detail wrong: ' + await p.textContent('.dg-note'));
      if (!(await p.locator('[data-k="o6"]').count())) throw new Error('team did not open');
      await p.click('[data-all]');
      if (await p.locator('[data-k]').count() !== 14) throw new Error('open all failed');
      return 'open a team, detail, open all';
  } },
  { url: '/templates/numberline/', name: 'numberline', check: async p => {
      if (!/From A cup of tea \(\$2\) to A new school building \(\$2,000,000\): 1,000,000 times bigger/.test(await p.textContent('.dg-note'))) throw new Error('summary wrong: ' + await p.textContent('.dg-note'));
      await p.focus('svg [data-k="5"]'); await p.keyboard.press('Enter');
      if (!/A second-hand car: \$15,000\. That is 37\.5 times a month’s rent for a room\. It would take 7,500 × a cup of tea/.test(await p.textContent('.dg-note'))) throw new Error('compare wrong: ' + await p.textContent('.dg-note'));
      await p.click('[data-s="linear"]');
      return 'span in words, compare with the one below, true to scale';
  } },
  { url: '/templates/glossary/', name: 'glossary', check: async p => {
      if (!/20 terms/.test(await p.textContent('.dg-note'))) throw new Error('count wrong');
      await p.fill('.gl-tools input', 'causes');
      if (!/1 of 20 terms match/.test(await p.textContent('.dg-note')) || (await p.locator('.gl-term').count()) !== 1) throw new Error('search wrong');
      await p.fill('.gl-tools input', '');
      await p.click('[data-id="median"] [data-see="average"]');
      if (!(await p.getAttribute('[data-id="average"]', 'class')).includes('hl')) throw new Error('see-also did not highlight');
      return 'search, see-also jump';
  } },
  { url: '/templates/beforeafter/', name: 'beforeafter', check: async p => {
      const note = () => p.textContent('#stage .dy-note'), tags = () => p.$$eval('#stage .ba-tag', a => a.map(t => getComputedStyle(t).visibility).join());
      if (!/Bare slope on the left, Planted along the slope on the right/.test(await note())) throw new Error('summary wrong');
      await p.waitForFunction(() => [...document.querySelectorAll('.ba-frame img')].every(i => i.complete && i.naturalWidth > 0));
      if (await tags() !== 'visible,visible') throw new Error('both names should show');
      await p.focus('.ba-handle'); await p.keyboard.press('End');
      if (!/Showing all of Bare slope/.test(await note()) || (await p.getAttribute('.ba-handle', 'aria-valuenow')) !== '100') throw new Error('keyboard failed');
      if (await tags() !== 'visible,hidden') throw new Error('the name of a covered picture still shows');
      const inside = await p.evaluate(() => { const h = document.querySelector('.ba-handle').getBoundingClientRect(), f = document.querySelector('.ba-frame').getBoundingClientRect(); return h.right <= f.right + 1 && h.width >= 48; });
      if (!inside) throw new Error('the handle is cut off at the end');
      await p.click('[data-go="0"]');
      if (!/Showing all of Planted along the slope/.test(await note())) throw new Error('jump failed');
      await p.evaluate(() => { window.__m = []; timeline.on('mark', e => __m.push(e.id)).on('change', e => __m.push(e.position)); });
      await p.click('.ba-mark[data-i="0"]');
      if (!/^1\. Grass strips/.test(await note()) || (await p.evaluate(() => __m.join())) !== 'strips') throw new Error('change point failed: ' + await note());
      // the points stay on the same spot of the picture however much of it shows
      const spots = await p.evaluate(async () => { const out = []; for (const w of [300, 900]) { const d = document.createElement('div'); d.style.width = w + 'px'; document.body.append(d); const b = new Beforeafter(d, BEFOREAFTER_DATA); await new Promise(r => setTimeout(r, 400)); const f = d.querySelector('.ba-frame').getBoundingClientRect(), i = d.querySelector('.ba-frame>img'), k = Math.max(f.width / i.naturalWidth, f.height / i.naturalHeight), [fx, fy] = BEFOREAFTER_DATA.focus.split(' ').map(parseFloat); d.querySelectorAll('.ba-mark:not([hidden])').forEach((m, n) => { const r = m.getBoundingClientRect(), x = r.x + r.width / 2 - f.x - (f.width - i.naturalWidth * k) * fx / 100, y = r.y + r.height / 2 - f.y - (f.height - i.naturalHeight * k) * fy / 100, q = BEFOREAFTER_DATA.marks[+m.dataset.i]; out.push(Math.abs(x / (i.naturalWidth * k) * 100 - q.x) < 1.5 && Math.abs(y / (i.naturalHeight * k) * 100 - q.y) < 1.5); }); b.destroy(); d.remove(); } return out.join(); });
      if (spots !== 'true,true,true,true') throw new Error('points moved off their spot: ' + spots);
      // old data, without the newer parts, still draws at the picture's own shape
      const old = await p.evaluate(() => { const d = document.createElement('div'); d.style.width = '300px'; document.body.append(d); const b = new Beforeafter(d, { before: { src: BEFOREAFTER_DATA.before.src, label: 'A' }, after: { src: BEFOREAFTER_DATA.after.src, label: 'B' } }); const f = d.querySelector('.ba-frame'), r = [d.querySelectorAll('.ba-mark').length, f.style.aspectRatio]; b.destroy(); d.remove(); return r.join('|'); });
      if (old !== '0|') throw new Error('plain data changed: ' + old);
      // two pictures of the reader's own
      const png = c => Buffer.from(c, 'base64'), dot = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', sent = []; p.on('request', r => { if (r.method() !== 'GET') sent.push(r.url()); });
      await p.setInputFiles('#own-before', { name: 'a.png', mimeType: 'image/png', buffer: png(dot) }); await p.setInputFiles('#own-after', { name: 'b.png', mimeType: 'image/png', buffer: png(dot) });
      await p.waitForFunction(() => [...document.querySelectorAll('#stage .ba-frame img')].every(i => i.src.startsWith('blob:') && i.naturalWidth === 1));
      if (!/Before on the left, After on the right/.test(await note()) || sent.length) throw new Error('own pictures failed');
      // two files picked for one side, the first slow to open: the last one stays
      const last = await p.evaluate(async () => { const I = window.Image, made = []; window.Image = function () { const o = { set src(v) { this.u = v; } }; made.push(o); return o; }; const inp = document.getElementById('own-before'), pick = () => { const t = new DataTransfer(); t.items.add(new File(['x'], 'x.png', { type: 'image/png' })); inp.files = t.files; inp.dispatchEvent(new Event('change')); }; pick(); pick(); window.Image = I; made.forEach(m => { m.naturalWidth = m.naturalHeight = 1; }); made[1].onload(); made[0].onload(); return document.querySelector('#stage .ba-top img').src === made[1].u; });
      if (!last) throw new Error('an earlier choice replaced the later picture');
      return 'pictures load, names go when covered, keyboard slider, change points, old data, own pictures';
  } },
  { url: '/templates/buildup/', name: 'buildup', check: async p => {
      const note = () => p.textContent('.dy-note'), shown = () => p.$$eval('.bu-layer.on', a => a.map(x => x.dataset.i).join());
      await p.click('.bu-steps [data-i="0"]');
      if (!/^Step 1 of 4: Land/.test(await note()) || await shown() !== '0') throw new Error('first step wrong: ' + await note() + ' / ' + await shown());
      if ((await p.getAttribute('[data-play]', 'aria-pressed')) !== 'false') throw new Error('a tap should stop it playing');
      await p.evaluate(() => { window.__s = []; timeline.on('step', e => __s.push(e.index + e.id)).on('complete', e => __s.push('all' + e.total)); });
      await p.click('[data-d="1"]');
      if (!/^Step 2 of 4: Roads/.test(await note()) || await shown() !== '0,1') throw new Error('next failed');
      await p.focus('.bu-steps [data-i="1"]'); await p.keyboard.press('ArrowRight');
      if (!/^Step 3 of 4: Buildings/.test(await note())) throw new Error('arrow key failed: ' + await note());
      await p.click('.bu-steps [data-i="3"]');
      if (!/^Step 4 of 4: Names/.test(await note()) || !(await p.isDisabled('[data-d="1"]'))) throw new Error('last step wrong');
      if ((await p.evaluate(() => __s.join())) !== '1roads,2town,3names,all4') throw new Error('events wrong: ' + await p.evaluate(() => __s.join()));
      if ((await p.textContent('[data-play]')) !== 'Play again') throw new Error('play again missing');
      // every name inside the picture, none on another, and readable
      const bad = await p.evaluate(() => { const f = document.querySelector('.bu-frame').getBoundingClientRect(), r = [...document.querySelectorAll('.bu-label text')].map(t => [t.textContent, t.getBoundingClientRect()]), out = []; if (r.length < 4) out.push('only ' + r.length + ' names'); r.forEach(([n, a], i) => { if (a.left < f.left || a.right > f.right || a.top < f.top || a.bottom > f.bottom) out.push(n + ' is cut'); if (a.height < 13) out.push(n + ' is too small'); r.slice(i + 1).forEach(([m, b]) => { if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(n + ' is on ' + m); }); }); return out; });
      if (bad.length) throw new Error(bad.join('; '));
      const small = await p.$$eval('#stage button', a => a.filter(b => b.getBoundingClientRect().height < 47.5).length); if (small) throw new Error(small + ' buttons under 48px');
      // plays to the end by itself, and waits for a picture that is late
      const seen = await p.evaluate(async () => { const d = document.createElement('div'); document.body.append(d); const b = new Buildup(d, { viewBox: '0 0 10 10', stages: [{ id: 'a', title: 'A', shapes: [{ type: 'path', d: 'M0 0L9 9' }] }, { id: 'b', title: 'B', src: '/templates/buildup/no-such-picture.webp' }, { id: 'c', title: '<i>C</i>' }] }, { interval: 60 }); const s = []; b.on('step', e => s.push(e.id)); const end = new Promise(r => b.on('complete', r)); b.play(true); await Promise.race([end, new Promise(r => setTimeout(r, 5000))]); s.push(b.playing, d.querySelectorAll('i').length, /could not be loaded/.test((b.go(1), d.querySelector('.dy-note').textContent)), JSON.stringify(b.getState())); b.destroy(); s.push(d.innerHTML === ''); d.remove(); return s.join(); });
      if (seen !== 'b,c,b,false,0,true,{"v":1,"step":1},true') throw new Error('playing failed: ' + seen);
      // pause and play while a picture is on its way: one run, not two. A saved step comes back; nothing saved changes nothing
      const runs = await p.evaluate(async () => {
        const d = document.createElement('div'), s = [], saved = [], wait = ms => new Promise(r => setTimeout(r, ms)), here = []; document.body.append(d);
        const b = new Buildup(d, { stages: 'abcdefgh'.split('').map(id => ({ id, title: id })) }, { interval: 200 }), real = b._picture.bind(b); let late = true; b.on('step', e => s.push(e.id)).on('statechange', e => saved.push(e.step));
        b._picture = i => i === 1 && late ? new Promise(r => here.push(r)) : real(i);
        b.play(true); await wait(260); b.play(false); b.play(true); late = false; here.forEach(r => r(true)); await wait(60); const early = s.length; await wait(500); b.play(false);
        const at = b.i; b.setState(null); b.setState({}); b.setState({ step: null }); const same = b.i === at && b.i > 0; b.setState({ v: 1, step: 4 }); const back = b.i; b.destroy(); d.remove(); return [early, saved.length === s.length, same, back].join();
      });
      if (runs !== '0,true,true,4') throw new Error('play, pause or saved step wrong: ' + runs);
      // an app steps in while it plays: moving it stops it, starting again tells the app, and an app may restart or remove it from an event
      const app = await p.evaluate(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms)), make = o => { const d = document.createElement('div'); document.body.append(d); return new Buildup(d, { stages: 'abcd'.split('').map(id => ({ id, title: id })) }, Object.assign({ interval: 80 }, o)); }, out = [], errs = []; addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
        let b = make(); b.play(true); b.setState({ step: 2 }); const said = b.el.querySelector('[data-play]').textContent; await wait(200); out.push(b.i, b.playing, said);
        const saved = []; b.go(3); b.on('statechange', e => saved.push(e.step)); b.play(true); out.push(saved.join('')); b.destroy();
        b = make({ interval: 200 }); let n = 0; b.on('step', () => { n++; if (n === 1) { b.play(false); b.play(true); } }); b.play(true); await wait(520); out.push(n); b.destroy();
        b = make(); b.on('step', () => b.destroy()); b.play(true); await wait(200); b = make(); b.go(3); b.on('step', () => b.destroy()); b.play(true); await wait(50); out.push(errs.length); return out.join();
      });
      if (app !== '2,false,Play,0,2,0') throw new Error('an app stepping in went wrong: ' + app);
      // less motion: it does not start by itself and nothing slides
      await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForTimeout(500);
      const still = await p.evaluate(() => [timeline.playing, getComputedStyle(document.querySelector('.bu-layer')).transitionDuration].join()); if (still !== 'false,0s') throw new Error('moves when asked not to: ' + still);
      return 'steps, arrow keys, events, names clear of each other, plays through, late picture, less motion';
  } },
  { url: '/templates/slidestory/', name: 'slidestory', check: async p => {
      if (!/1 \/ 7/.test(await p.textContent('.ss-card'))) throw new Error('first slide wrong');
      await p.click('[data-d="1"]');
      await p.focus('.ss-card'); await p.keyboard.press('ArrowRight');
      if (!/3 \/ 7/.test(await p.textContent('.ss-card'))) throw new Error('next/arrow failed: ' + await p.textContent('.ss-num'));
      await p.click('.ss-dots [data-i="6"]');
      if (!/7 \/ 7/.test(await p.textContent('.ss-card')) || !(await p.isDisabled('[data-d="1"]'))) throw new Error('last slide wrong');
      return 'next, arrow key, jump to the end';
  } },
  { url: '/templates/verdict/', name: 'verdict', check: async p => {
      await p.click('[data-id="avg"] [data-v="true"]');
      if (!/You got it\./.test(await p.textContent('[data-id="avg"] .vd-res'))) throw new Error('right guess not confirmed');
      await p.click('[data-id="zero"] [data-v="false"]');
      if (!/Not quite\./.test(await p.textContent('[data-id="zero"] .vd-res')) || !/PARTLY TRUE/.test(await p.textContent('[data-id="zero"] .vd-res'))) throw new Error('wrong guess not explained');
      if (!/1 of 2 right so far/.test(await p.textContent('.dy-note'))) throw new Error('score wrong');
      await p.click('[data-reveal]');
      if (await p.locator('.vd-stamp').count() !== 6) throw new Error('reveal failed');
      return 'right and wrong guesses explained, score, reveal';
  } },
  { url: '/templates/annotline/', name: 'annotline', check: async p => {
      if (!new RegExp('From 4 in v1\\.0 to ' + TOTAL + ' in ' + NEWEST).test(await p.textContent('.dy-note'))) throw new Error('summary wrong: ' + await p.textContent('.dy-note'));
      await p.click('[data-d="1"]');
      if (!/Note 1 of \d+ · v1\.0 · 4.*Four to start\./.test(await p.textContent('.dy-note'))) throw new Error('first note wrong');
      await p.focus('svg [data-k="3"]'); await p.keyboard.press('Enter');
      if (!/Infographics Fiji v2 lands/.test(await p.textContent('.dy-note'))) throw new Error('tap note wrong');
      return 'whole story, step, tap a note';
  } },
  { url: '/templates/liveticker/', name: 'liveticker', check: async p => {
      await p.waitForTimeout(1200);
      if (!/Since you opened this page \d+ seconds? ago/.test(await p.textContent('[data-head]'))) throw new Error('heading wrong');
      const v = await p.evaluate(() => window.timeline.value('light'));
      if (!(v > 100000)) throw new Error('light counter not running: ' + v);
      await p.click('[data-pause]'); const a = await p.textContent('[data-v="light"]'); await p.waitForTimeout(400);
      if (a !== await p.textContent('[data-v="light"]')) throw new Error('pause failed');
      return 'counters run from real rates, pause';
  } },
  { url: '/templates/flowchart/', name: 'flowchart', check: async p => {
      if (!/10 boxes, 2 of them decisions \(diamonds\)\. The main path has 8 stops/.test(await p.textContent('.dy-note'))) throw new Error('summary wrong: ' + await p.textContent('.dy-note'));
      for (let i = 0; i < 3; i++) await p.click('[data-walk]');
      if (!/Run the tests\. Comes from: Build it on a branch; Find the cause and fix it; Make the changes asked for\. Leads to: All checks pass\?/.test(await p.textContent('.dy-note'))) throw new Error('walk wrong: ' + await p.textContent('.dy-note'));
      await p.focus('svg [data-k="pass"]'); await p.keyboard.press('Enter');
      if (!/Leads to: Yes: Open a pull request; No: Find the cause and fix it/.test(await p.textContent('.dy-note'))) throw new Error('decision wrong');
      return 'walk the main path, ways in and out of a decision';
  } },
  { url: '/templates/daylight/', name: 'daylight', check: async p => {
      await p.focus('.dz svg'); await p.keyboard.press('Home');
      const n = await p.textContent('.dz-note');
      if (!/1 Jan 2026 in Suva: sunrise 0[56]:\d\d, sunset 1[89]:\d\d/.test(n)) throw new Error('first day wrong: ' + n);
      if (!/Longest day 2[12] Dec \(13 h 1\d min\), shortest 2[012] Jun \(11 h 0\d min\)/.test(n)) throw new Error('extremes wrong: ' + n);
      await p.keyboard.press('End');
      if (!/31 Dec 2026/.test(await p.textContent('.dz-note'))) throw new Error('end key failed');
      return 'real sun times for Suva, keyboard, longest and shortest day';
  } },
  { url: '/templates/moonmonth/', name: 'moonmonth', check: async p => {
      const n = await p.textContent('.dz-note');
      if (!/New moon on 9 November at about 19:\d\d; Full moon on 25 November at about 0[23]:\d\d/.test(n)) throw new Error('key days wrong: ' + n);
      await p.click('[data-k="2026-11-17"]');
      if (!/first quarter, \d\d% lit/.test(await p.textContent('.dz-note'))) throw new Error('day detail wrong: ' + await p.textContent('.dz-note'));
      await p.click('[data-n]');
      if ((await p.textContent('.mm-head h4')) !== 'December 2026') throw new Error('next month failed');
      return 'new and full moon from the sky, day detail, next month';
  } },
  { url: '/templates/windrose/', name: 'windrose', check: async p => {
      if (!/Most often from the south-east \(17% of the time\)/.test(await p.textContent('.dz-note'))) throw new Error('summary wrong: ' + await p.textContent('.dz-note'));
      await p.focus('svg [data-k="4"]'); await p.keyboard.press('Enter');
      if (!/From the east: 9% of the time \(Light/.test(await p.textContent('.dz-note'))) throw new Error('petal wrong: ' + await p.textContent('.dz-note'));
      return 'most common direction, petal breakdown';
  } },
  { url: '/templates/pullapart/', name: 'pullapart', check: async p => {
      const note = () => p.textContent('#stage .pa-note'), ink = () => p.evaluate(() => timeline.sample()); // share of the picture that is drawn on, and its different colours
      await p.waitForFunction(() => window.timeline && timeline.ready, null, { timeout: 20000 });
      if ((await p.getAttribute('#stage .pa', 'data-mode')) !== '3d') throw new Error('not drawn in 3D');
      await p.waitForFunction(() => timeline.spread === 100 && !timeline._raf, null, { timeout: 8000 });
      const full = await ink(); if (full.share < 0.12 || full.colours < 40) throw new Error('looks blank: ' + JSON.stringify(full));
      if (!/5 layers/.test(await note())) throw new Error('summary wrong: ' + await note());
      // the numbers sit inside the picture, clear of each other and in order from the bottom
      const tags = await p.evaluate(() => { const f = document.querySelector('.pa-frame').getBoundingClientRect(), r = [...document.querySelectorAll('.pa-tag')].filter(t => !t.hidden).map(t => t.getBoundingClientRect()); return [r.length, r.every(a => a.left >= f.left && a.right <= f.right && a.top >= f.top && a.bottom <= f.bottom), r.every((a, i) => !i || a.bottom <= r[i - 1].top + 1)].join(); });
      if (tags !== '5,true,true') throw new Error('layer names wrong: ' + tags);
      await p.evaluate(() => { window.__e = []; timeline.on('select', e => __e.push(e.id)).on('change', e => __e.push(e.spread)); });
      await p.click('.pa-layers [data-i="3"]');
      if (!/^4\. Roads/.test(await note()) || (await p.getAttribute('.pa-layers [data-i="3"]', 'aria-pressed')) !== 'true') throw new Error('layer failed: ' + await note());
      await p.click('.pa-layers [data-i="3"]'); if (!/5 layers/.test(await note())) throw new Error('second tap should show all');
      // tapping a layer in the drawing picks it
      await p.locator('.pa canvas').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('.pa-frame').scrollIntoView({ block: 'center' }));
      const spot = await p.evaluate(() => { const c = document.querySelector('.pa canvas').getBoundingClientRect(); for (let y = c.height - 20; y > 0; y -= 6) for (let x = 20; x < c.width; x += 14) if (c.y + y > 130 && c.y + y < innerHeight - 5 && timeline.layerAt(x, y) === 0) return [c.x + x, c.y + y]; });
      if (!spot) throw new Error('the bottom layer cannot be found in the drawing'); await p.mouse.click(...spot); if (!/^1\. Sea/.test(await note())) throw new Error('tap on the drawing failed: ' + await note()); await p.click('.pa-layers [data-i="0"]');
      await p.click('[data-pull]'); await p.waitForFunction(() => timeline.spread === 0 && !timeline._raf, null, { timeout: 5000 });
      if ((await p.textContent('[data-pull]')) !== 'Pull apart' || await p.$$eval('.pa-tag', a => a.some(t => !t.hidden))) throw new Error('did not go together');
      const names = await p.evaluate(() => { const r = [...document.querySelectorAll('.pa-place')].filter(t => !t.hidden).map(t => t.getBoundingClientRect()), f = document.querySelector('.pa-frame').getBoundingClientRect(); return [r.length > (innerWidth < 600 ? 0 : 1), r.every(a => a.left >= f.left && a.right <= f.right), r.every((a, i) => r.slice(i + 1).every(b => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top))].join(); });
      if (names !== 'true,true,true') throw new Error('place names wrong: ' + names);
      const turn = await p.evaluate(() => timeline.getState().turn); await p.click('[data-turn="1"]'); await p.waitForTimeout(600); if ((await p.evaluate(() => timeline.getState().turn)) === turn) throw new Error('turn failed');
      await p.fill('.pa-slide', '50'); if ((await p.evaluate(() => timeline.getState().spread)) !== 50) throw new Error('slider failed');
      const ev = await p.evaluate(() => __e.join()); if (!/^roads,,sea,,0/.test(ev)) throw new Error('events wrong: ' + ev);
      const small = await p.$$eval('#stage button, #stage input', a => a.filter(b => b.offsetParent && b.getBoundingClientRect().height < 47.5).length); if (small) throw new Error(small + ' controls under 48px');
      // saved state, nonsense states, the drawing taken away and given back, removal
      const odd = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); timeline.setState(null); timeline.setState({ spread: 'x', layer: 'none', turn: null }); const same = timeline.getState().spread === 50; timeline.setState({ v: 1, spread: 100, turn: 40, layer: 'land' }); const s = JSON.stringify(timeline.getState());
        const x = timeline.gl.getExtension('WEBGL_lose_context'); x.loseContext(); await wait(150); x.restoreContext(); await wait(500); const back = timeline.sample().share > 0.05; return [same, s, back].join(' '); });
      if (odd !== 'true {"v":1,"spread":100,"turn":40,"layer":"land"} true') throw new Error('state or recovery wrong: ' + odd);
      // turning, dragging or picking a layer while it opens leaves the opening alone; moving the slider leaves a turn alone
      const mid = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), out = [], c = document.querySelector('.pa canvas'), r = c.getBoundingClientRect();
        const drag = () => { const at = (t, x) => c.dispatchEvent(new PointerEvent(t, { isPrimary: true, bubbles: true, clientX: r.x + x, clientY: r.y + 40 })); at('pointerdown', 60); at('pointermove', 70); at('pointermove', 110); at('pointerup', 110); };
        for (const [name, act] of [['turn', () => timeline.setState({ turn: 40 })], ['layer', () => timeline.setState({ layer: 'land' })], ['drag', drag]]) { timeline.setState({ spread: 0, turn: 0, layer: null }); timeline._go({ spread: 100 }, 900); await wait(150); const was = timeline.spread; act(); const now = timeline.spread, turned = timeline.turn; await wait(1100); out.push([name, was > 1 && was < 95 && Math.abs(now - was) < 1, timeline.spread, name === 'layer' || Math.abs(turned) > 5 && timeline.turn === turned].join('/')); }
        timeline.setState({ spread: 100, turn: 0, layer: null }); timeline._go({ turn: 90 }, 900); await wait(150); const was = timeline.turn; timeline.setState({ spread: 50 }); const now = timeline.turn; await wait(1100); out.push(['slide', was > 1 && was < 89 && Math.abs(now - was) < 1, timeline.spread, timeline.turn].join('/')); return out.join(' '); });
      if (mid !== 'turn/true/100/true layer/true/100/true drag/true/100/true slide/true/50/90') throw new Error('a change part way through made it jump: ' + mid);
      // two quick turns go on from where the map is, and a layer picked before it has opened does not keep it shut
      const quick = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); timeline.setState({ spread: 100, turn: 0, layer: null }); timeline._go({ turn: 90 }); await wait(150); const was = timeline.turn; timeline._go({ turn: 180 }); const now = timeline.turn; await wait(900); const end = timeline.turn;
        const d = document.createElement('div'); d.style.cssText = 'width:600px;margin-top:3000px'; document.body.append(d); const b = new Pullapart(d, PULLAPART_DATA); for (let i = 0; i < 80 && !b.ready; i++) await wait(50); b.setState({ layer: 'roads' }); const shut = b.spread; d.scrollIntoView({ block: 'center', behavior: 'instant' }); await wait(2600); const open = b.spread, kept = b.getState().layer; b.destroy(); d.remove(); document.querySelector('.pa-frame').scrollIntoView({ block: 'center', behavior: 'instant' }); return [Math.abs(now - was) < 1 && was > 5 && was < 89, end, shut, open, kept].join(); });
      if (quick !== 'true,180,0,100,roads') throw new Error('quick turns or early choice wrong: ' + quick);
      // without 3D: flat, all of it, not blank, and the layers still work
      const flat = await p.evaluate(async () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return /webgl/.test(t) ? null : g.call(this, t, o); }; const d = document.createElement('div'); d.style.width = '340px'; document.body.append(d); const b = new Pullapart(d, PULLAPART_DATA); for (let i = 0; i < 60 && !b.ready; i++) await new Promise(r => setTimeout(r, 50)); const all = b.sample(), r = [d.querySelector('.pa').dataset.mode, Math.abs(all.share - 0.85) < 0.03, all.colours > 40, !!d.querySelector('[data-pull]').offsetParent]; d.querySelector('[data-i="4"]').click(); r.push(/^5\. Buildings/.test(d.querySelector('.pa-note').textContent), b.sample().colours !== all.colours); b.destroy(); r.push(d.innerHTML === ''); d.remove(); HTMLCanvasElement.prototype.getContext = g; return r.join(); });
      if (flat !== 'flat,true,true,false,true,true,true') throw new Error('flat view wrong: ' + flat);
      // it does nothing while it is still
      const idle = await p.evaluate(async () => { timeline.setState({ spread: 100, turn: 40 }); await new Promise(r => setTimeout(r, 700)); const n = timeline.draws; await new Promise(r => setTimeout(r, 600)); return timeline.draws - n; }); if (idle) throw new Error('keeps drawing while still: ' + idle);
      await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.waitForFunction(() => window.timeline && timeline.ready, null, { timeout: 20000 }); if ((await p.evaluate(() => timeline.getState().spread)) !== 100) throw new Error('should start apart for less motion');
      return '3D, layer names, tap a layer or the drawing, pull and turn, saved state, recovery, flat view, still when still';
  } },
  { url: '/templates/reachrings/', name: 'reachrings', check: async p => {
      if (!/13 of 13 places within 20 km of Village\. Nearest: Village store \(0\.3 km\)/.test(await p.textContent('.dz-note'))) throw new Error('summary wrong');
      await p.$eval('.dz-range input', i => { i.value = 5; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/5 of 13 places within 5 km/.test(await p.textContent('.dz-note'))) throw new Error('slider wrong: ' + await p.textContent('.dz-note'));
      const k = await p.evaluate(() => [...document.querySelectorAll('svg [data-k]')].findIndex(g => /^Hospital/.test(g.getAttribute('aria-label'))));
      await p.focus('svg [data-k="' + k + '"]'); await p.keyboard.press('Enter');
      if (!/Hospital \(health\): 14 km to the west of Village/.test(await p.textContent('.dz-note'))) throw new Error('place wrong: ' + await p.textContent('.dz-note'));
      return 'within-reach slider, distance and direction';
  } },
  { url: '/templates/profileline/', name: 'profileline', check: async p => {
      if (!/12 km with \d+ m of climbing/.test(await p.textContent('.dz-note'))) throw new Error('summary wrong');
      await p.focus('.dz svg'); await p.keyboard.press('End');
      if (!/At 12 km: \d+ m up, \d+ m climbed so far, 0 km to go/.test(await p.textContent('.dz-note'))) throw new Error('end wrong: ' + await p.textContent('.dz-note'));
      await p.keyboard.press('Home'); for (let i = 0; i < 20; i++) await p.keyboard.press('ArrowRight');
      if (!/At 4\.8 km/.test(await p.textContent('.dz-note'))) throw new Error('arrow wrong: ' + await p.textContent('.dz-note'));
      return 'totals, keyboard along the route';
  } },
  { url: '/templates/floorplan/', name: 'floorplan', check: async p => {
      await p.fill('.fp-tools input', 'blood');
      if (!/Blood tests \(care\)\. Go in the morning.*it is ahead and to the left\./.test(await p.textContent('.dz-note'))) throw new Error('search wrong: ' + await p.textContent('.dz-note'));
      await p.fill('.fp-tools input', 'room');
      if (!/4 rooms match/.test(await p.textContent('.dz-note'))) throw new Error('multi match wrong: ' + await p.textContent('.dz-note'));
      await p.fill('.fp-tools input', '');
      return 'search, which way from you are here';
  } },
  { url: '/templates/histobins/', name: 'histobins', check: async p => {
      if (!/40 values\. Most fall between 70 and 75 characters \(12\)/.test(await p.textContent('.dw-note'))) throw new Error('summary wrong: ' + await p.textContent('.dw-note'));
      const k = await p.evaluate(() => [...document.querySelectorAll('svg [data-k]')].findIndex(g => /^70 to 75/.test(g.getAttribute('aria-label'))));
      await p.focus('svg [data-k="' + k + '"]'); await p.keyboard.press('Enter');
      if (!/70 to 75 characters: 12 of 40 \(30%\)/.test(await p.textContent('.dw-note')) || (await p.locator('.dw-list li').count()) !== 12) throw new Error('bar detail wrong: ' + await p.textContent('.dw-note'));
      await p.$eval('.dw-range input', i => { i.value = 4; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if ((await p.locator('svg [data-k]').count()) > 6 || !/^40 values/.test(await p.textContent('.dw-note'))) throw new Error('fewer ranges failed');
      return 'summary, what is in a bar, change the ranges';
  } },
  { url: '/templates/boxplot/', name: 'boxplot', check: async p => {
      if (!/Highest typical value: Business \(71\.5 characters\)\. Lowest: Maths \(59\.5 characters\)/.test(await p.textContent('.dw-note'))) throw new Error('summary wrong: ' + await p.textContent('.dw-note'));
      await p.click('[data-sort]');
      if (!/^Business/.test(await p.getAttribute('svg [data-k]:first-of-type', 'aria-label'))) throw new Error('sort failed');
      await p.focus('svg [data-k="4"]'); await p.keyboard.press('Enter');
      if (!/Science \(4 values\).*Unusual: .*96 characters/.test(await p.textContent('.dw-note'))) throw new Error('group wrong: ' + await p.textContent('.dw-note'));
      await p.click('[data-points]');
      if ((await p.locator('svg circle').count()) !== 35) throw new Error('points wrong: ' + await p.locator('svg circle').count());
      return 'medians in words, sort, unusual values, every point';
  } },
  { url: '/templates/dumbbell/', name: 'dumbbell', check: async p => {
      if (!/6 of 8 went up.*Biggest change: School E \(\+19\)/.test(await p.textContent('.dw-note'))) throw new Error('summary wrong: ' + await p.textContent('.dw-note'));
      await p.click('[data-sort="change"]');
      if (!/^School E/.test(await p.getAttribute('svg [data-k]:first-of-type', 'aria-label'))) throw new Error('sort by change failed');
      await p.focus('svg [data-k="3"]'); await p.keyboard.press('Enter');
      if (!/School D.*down 2 \(−3%\)/.test(await p.textContent('.dw-note'))) throw new Error('row wrong: ' + await p.textContent('.dw-note'));
      return 'summary, sort by change, row detail';
  } },
  { url: '/templates/bulletbar/', name: 'bulletbar', check: async p => {
      if (!/3 of 5 targets met; short: Sales, Average wait/.test(await p.textContent('.dw-note'))) throw new Error('summary wrong: ' + await p.textContent('.dw-note'));
      await p.focus('svg [data-k="3"]'); await p.keyboard.press('Enter');
      if (!/Average wait.*12 min against a target of 10 min \(120%\)\. 2 min to go\. Rated ok/.test(await p.textContent('.dw-note'))) throw new Error('row wrong: ' + await p.textContent('.dw-note'));
      await p.click('[data-show="percent"]');
      if (!/92% of target/.test(await p.textContent('svg'))) throw new Error('percent mode failed');
      return 'targets met, lower is better, percent of target';
  } },
  { url: '/templates/ridgeline/', name: 'ridgeline', check: async p => {
      if (!/Highest median: Friday \(\d+ min\); lowest: Saturday \(\d+ min\)/.test(await p.textContent('.dw-note'))) throw new Error('summary wrong: ' + await p.textContent('.dw-note'));
      await p.focus('svg [data-k="0"]'); await p.keyboard.press('Enter');
      if (!/Monday \(60 values\): most common around/.test(await p.textContent('.dw-note'))) throw new Error('group wrong: ' + await p.textContent('.dw-note'));
      await p.focus('.dw svg'); await p.keyboard.press('ArrowRight');
      if (!/At or below .*Monday \d+%, Tuesday \d+%/.test(await p.textContent('.dw-note'))) throw new Error('read across failed: ' + await p.textContent('.dw-note'));
      return 'medians in words, a group, read across at one value';
  } },
  { url: '/templates/marimekko/', name: 'marimekko', check: async p => {
      if (!/Widest column: South \(48% of the total 20,200 people\)\. Largest part overall: Bus \(42%\)/.test(await p.textContent('.dw-note'))) throw new Error('summary wrong: ' + await p.textContent('.dw-note'));
      await p.focus('svg [data-k="2:1"]'); await p.keyboard.press('Enter');
      if (!/South · Bus.*4,300 people\. That is 44% of South/.test(await p.textContent('.dw-note'))) throw new Error('block wrong: ' + await p.textContent('.dw-note'));
      await p.click('[data-row="3"]');
      if (!/Boat: 8% overall\. Biggest share in West/.test(await p.textContent('.dw-note'))) throw new Error('key wrong: ' + await p.textContent('.dw-note'));
      return 'two-way shares, block detail, highlight a part';
  } },
  { url: '/templates/sunburst/', name: 'sunburst', check: async p => {
      if (!new RegExp('Dimau Infographics: ' + TOTAL + ' templates in ' + PARTS + ' parts\\. Biggest: Stories \\(' + Math.round(100 * STORIES / TOTAL) + '%\\)').test(await p.textContent('.dx-note'))) throw new Error('summary wrong: ' + await p.textContent('.dx-note'));
      const k = await p.evaluate(() => [...document.querySelectorAll('svg [data-k]')].find(g => /^Charts:/.test(g.getAttribute('aria-label'))).dataset.k);
      await p.focus('svg [data-k="' + k + '"]'); await p.keyboard.press('Enter');
      if (!/Charts: 6 templates \(\d+% of everything\) in 6 parts, all the same size/.test(await p.textContent('.dx-note')) || !/DimauInfographics›Charts/.test((await p.textContent('.dx-crumbs')).replace(/\s/g, ''))) throw new Error('zoom wrong: ' + await p.textContent('.dx-note'));
      await p.keyboard.press('Escape');
      if (!new RegExp('^Dimau Infographics: ' + TOTAL).test(await p.textContent('.dx-note'))) throw new Error('back up failed');
      return 'summary, zoom into a family, Escape back up';
  } },
  { url: '/templates/circlepack/', name: 'circlepack', check: async p => {
      if (!/Library files \(v1\): [\d,.]+ KB in 3 parts\. Biggest: Template families/.test(await p.textContent('.dx-note'))) throw new Error('summary wrong: ' + await p.textContent('.dx-note'));
      await p.focus('svg [data-k="0.0"]'); await p.keyboard.press('Enter');
      if (!/Template families/.test(await p.textContent('.dx-crumbs b'))) throw new Error('zoom failed');
      await p.focus('svg [data-k="0.0.0"]'); await p.keyboard.press('Enter');
      if (!/Template families › Timelines \(timelines\.js\)<?\/?b?>?: [\d.]+ KB, \d+% of Template families/.test(await p.textContent('.dx-note')) && !/Template families › Timelines \(timelines\.js\): [\d.]+ KB, \d+% of Template families/.test(await p.textContent('.dx-note'))) throw new Error('leaf wrong: ' + await p.textContent('.dx-note'));
      return 'summary, zoom in, a file in words';
  } },
  { url: '/templates/icicle/', name: 'icicle', check: async p => {
      if (!/FijiLearn: 109 chapters in 9 parts\. Biggest: Maths \(33%\)/.test(await p.textContent('.dx-note'))) throw new Error('summary wrong: ' + await p.textContent('.dx-note'));
      const k = await p.evaluate(() => [...document.querySelectorAll('svg [data-k]')].find(g => /^Maths:/.test(g.getAttribute('aria-label'))).dataset.k);
      await p.click('svg [data-k="' + k + '"] rect');
      if (!/Maths: 36 chapters \(33% of everything\) in 12 parts/.test(await p.textContent('.dx-note'))) throw new Error('zoom wrong: ' + await p.textContent('.dx-note'));
      await p.click('.dx-crumbs [data-go="0"]');
      if (!/^FijiLearn: 109/.test(await p.textContent('.dx-note'))) throw new Error('crumb back failed');
      return 'summary, zoom into a subject, breadcrumb back';
  } },
  { url: '/templates/arcflow/', name: 'arcflow', check: async p => {
      if (!/Busiest link: Island D – Island E \(42 trips\)\. Most linked: Island D/.test(await p.textContent('.dx-note'))) throw new Error('summary wrong: ' + await p.textContent('.dx-note'));
      await p.focus('svg [data-k="4"]'); await p.keyboard.press('Enter');
      if (!/Island E: 74 trips with 4 others — most with Island D \(42 trips\)/.test(await p.textContent('.dx-note'))) throw new Error('item wrong: ' + await p.textContent('.dx-note'));
      await p.click('[data-sort="total"]');
      if (!/^Island D/.test(await p.getAttribute('svg g[data-k]:first-of-type', 'aria-label'))) throw new Error('sort failed: ' + await p.getAttribute('svg g[data-k]:first-of-type', 'aria-label'));
      return 'busiest link, one item’s links, sort by total';
  } },
  { url: '/templates/linkmatrix/', name: 'linkmatrix', check: async p => {
      if (!/Strongest: Operations → Support \(52 messages\)\. Least linked: People/.test(await p.textContent('.dx-note'))) throw new Error('summary wrong: ' + await p.textContent('.dx-note'));
      await p.focus('svg [data-k="0:0"]'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
      if ((await p.evaluate(() => document.activeElement.dataset.k)) !== '2:1') throw new Error('arrow keys failed');
      await p.focus('svg [data-k="2:0"]'); await p.keyboard.press('Enter');
      if (!/Support → Operations: 48 messages; the other way, 52 messages/.test(await p.textContent('.dx-note'))) throw new Error('cell wrong: ' + await p.textContent('.dx-note'));
      return 'strongest pair, arrow keys, both directions';
  } },
  { url: '/templates/lifespans/', name: 'lifespans', check: async p => {
      if (!/16 spans from 1564 to 1958\. Longest: Florence Nightingale \(90 years\)\. Most at once: 7, first in 1834/.test(await p.textContent('.dx-note'))) throw new Error('summary wrong: ' + await p.textContent('.dx-note'));
      await p.$eval('.dx-range input', i => { i.value = 1850; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/In 1850: 7 at once — .*Ada Lovelace \(35\)/.test(await p.textContent('.dx-note'))) throw new Error('year wrong: ' + await p.textContent('.dx-note'));
      const k = await p.evaluate(() => [...document.querySelectorAll('svg [data-k]')].find(g => /^Alan Turing/.test(g.getAttribute('aria-label'))).dataset.k);
      await p.focus('svg [data-k="' + k + '"]'); await p.keyboard.press('Enter');
      if (!/Alan Turing.*Overlapped with 3: Marie Curie, Albert Einstein, Rosalind Franklin/.test(await p.textContent('.dx-note'))) throw new Error('overlap wrong: ' + await p.textContent('.dx-note'));
      await p.focus('svg [data-k="' + k + '"]'); await p.keyboard.press('Enter');
      await p.click('[data-g="life"]');
      if ((await p.locator('svg [data-k]').count()) !== 12) throw new Error('hiding a group failed');
      return 'summary, who was alive in a year, overlaps, hide a group';
  } },
  { url: '/templates/bubbletrail/', name: 'bubbletrail', check: async p => {
      if (!/In 2026, highest finishing secondary school: District G \([\d.]+%\)\. Biggest rise since 2016: District E/.test(await p.textContent('.du-note'))) throw new Error('summary wrong: ' + await p.textContent('.du-note'));
      await p.focus('svg [data-k="4"]'); await p.keyboard.press('Enter');
      if (!/District E in 2026: .*Since 2016: average household income up \$[\d,]+, finishing secondary school up [\d.]+%/.test(await p.textContent('.du-note'))) throw new Error('trail wrong: ' + await p.textContent('.du-note'));
      await p.$eval('.du-range input', i => { i.value = 0; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/District E in 2016/.test(await p.textContent('.du-note'))) throw new Error('slider wrong: ' + await p.textContent('.du-note'));
      await p.click('[data-play]');
      if ((await p.textContent('[data-play]')) !== 'Pause') throw new Error('play failed');
      await p.click('[data-play]');
      return 'summary, follow one bubble, change year, play and pause';
  } },
  { url: '/templates/fanchart/', name: 'fanchart', check: async p => {
      if (!/By Oct 27: most likely \$[\d,]+; an even chance it is between \$[\d,]+ and \$[\d,]+, and a 9-in-10 chance .* most likely reached in/.test(await p.textContent('.du-note'))) throw new Error('summary wrong: ' + await p.textContent('.du-note'));
      await p.focus('.du svg'); await p.keyboard.press('Home');
      if (!/^Nov 25: \$[\d,]+ \(actual\)/.test(await p.textContent('.du-note'))) throw new Error('home wrong: ' + await p.textContent('.du-note'));
      await p.keyboard.press('End');
      if (!/^Oct 27 \(forecast\)/.test(await p.textContent('.du-note'))) throw new Error('end wrong: ' + await p.textContent('.du-note'));
      await p.click('[data-wide]');
      if ((await p.getAttribute('[data-wide]', 'aria-pressed')) !== 'false') throw new Error('range toggle failed');
      return 'forecast in words, goal date, keyboard, hide the wide range';
  } },
  { url: '/templates/rangebars/', name: 'rangebars', check: async p => {
      if (!/Highest: Dec \(13\.2\d hours\)\. Lowest: Jun \(11\.0\d hours\)/.test(await p.textContent('.du-note'))) throw new Error('summary wrong: ' + await p.textContent('.du-note'));
      await p.focus('svg [data-k="5"]'); await p.keyboard.press('Enter');
      if (!/Jun: shortest day 11\.0\d hours, longest day 11\.1\d hours, average 11\.\d+ hours/.test(await p.textContent('.du-note'))) throw new Error('bar wrong: ' + await p.textContent('.du-note'));
      return 'real daylight by month, a month in words';
  } },
  { url: '/templates/pareto/', name: 'pareto', check: async p => {
      if (!/5 of 9 \(56% of the items\) make up 85% of the total 109 chapters/.test(await p.textContent('.du-note'))) throw new Error('summary wrong: ' + await p.textContent('.du-note'));
      await p.$eval('.du-range input', i => { i.value = 50; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/3 of 9 .* make up 65%.*Maths, Coding, Business\./.test(await p.textContent('.du-note'))) throw new Error('share wrong: ' + await p.textContent('.du-note'));
      const k = await p.evaluate(() => [...document.querySelectorAll('svg [data-k]')].find(g => /^Maths/.test(g.getAttribute('aria-label'))).dataset.k);
      await p.focus('svg [data-k="' + k + '"]'); await p.keyboard.press('Enter');
      if (!/Maths: 36 chapters \(33% of the total\), number 1 of 9/.test(await p.textContent('.du-note'))) throw new Error('bar wrong: ' + await p.textContent('.du-note'));
      return 'the few in words, share slider, rank and share';
  } },
  { url: '/templates/parallelaxes/', name: 'parallelaxes', check: async p => {
      await p.focus('svg [data-k="acost"]'); await p.keyboard.press('Enter');
      if (!/4 of 8 are in the better half on cost a month: Plan A, Plan B, Plan D, Plan F/.test(await p.textContent('.du-note'))) throw new Error('filter wrong: ' + await p.textContent('.du-note'));
      await p.focus('svg [data-k="adata"]'); await p.keyboard.press('Enter');
      if (!/0 of 8 are in the better half on cost a month and data/.test(await p.textContent('.du-note'))) throw new Error('two filters wrong: ' + await p.textContent('.du-note'));
      await p.focus('svg [data-k="acost"]'); await p.keyboard.press('Enter'); await p.focus('svg [data-k="adata"]'); await p.keyboard.press('Enter');
      await p.focus('svg [data-k="6"]'); await p.keyboard.press('Enter');
      if (!/Plan G: cost a month \$55, .*Best at data \(number 1 of 8\)/.test(await p.textContent('.du-note'))) throw new Error('line wrong: ' + await p.textContent('.du-note'));
      return 'better-half filters, ranks for one item';
  } },
  { url: '/templates/radialbars/', name: 'radialbars', check: async p => {
      if (!new RegExp('Largest: Stories \\(' + STORIES + ' templates\\)\\..*Total ' + TOTAL + ' templates').test(await p.textContent('.du-note'))) throw new Error('summary wrong: ' + await p.textContent('.du-note'));
      await p.click('[data-sort="size"]');
      if (!/^Stories/.test(await p.getAttribute('svg g[data-k]:first-of-type', 'aria-label'))) throw new Error('sort failed');
      await p.focus('svg g[data-k]:first-of-type'); await p.keyboard.press('Enter');
      if (!new RegExp('Stories: ' + STORIES + ' templates \\(\\d+% of the total\\), number 1 of ' + PARTS).test(await p.textContent('.du-note'))) throw new Error('bar wrong: ' + await p.textContent('.du-note'));
      return 'largest and total, sort by size, share and rank';
  } },
  { url: '/templates/wordbars/', name: 'wordbars', check: async p => {
      if (!/^[\d,]+ words in \d+ texts, [\d,]+ different \(leaving out common words/.test(await p.textContent('.dr-note'))) throw new Error('summary wrong: ' + await p.textContent('.dr-note'));
      await p.click('[data-hide]');
      if (!/^the$|^and$|^a$/.test(await p.evaluate(() => document.querySelector('svg [data-k]').dataset.k))) throw new Error('common words not shown');
      await p.click('[data-hide]');
      await p.fill('.dr-bar input', 'budget');
      await p.focus('svg [data-k="budgets"]'); await p.keyboard.press('Enter');
      if (!/budgets: used \d+ times, in \d+ of \d+ texts/.test(await p.textContent('.dr-note')) || (await p.locator('.dr-quotes li mark').count()) < 1) throw new Error('word detail wrong: ' + await p.textContent('.dr-note'));
      return 'counts, common words on and off, search, examples in use';
  } },
  { url: '/templates/tagcloud/', name: 'tagcloud', check: async p => {
      if (!/\d+ words; the bigger the word, the more it is used\. Biggest: money, build, fiji/.test(await p.textContent('.dr-note'))) throw new Error('summary wrong: ' + await p.textContent('.dr-note'));
      await p.focus('svg [data-k="money"]'); await p.keyboard.press('Enter');
      if (!/money: \d+ times?, number 1 of/.test(await p.textContent('.dr-note'))) throw new Error('word wrong: ' + await p.textContent('.dr-note'));
      const ov = await p.evaluate(() => { const r = [...document.querySelectorAll('svg [data-k] text')].map(t => t.getBBox()); let n = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], b = r[j]; if (a.x < b.x + b.width - 3 && b.x < a.x + a.width - 3 && a.y < b.y + b.height - 3 && b.y < a.y + a.height - 3) n++; } return n; });
      if (ov) throw new Error(ov + ' words overlap');
      return 'real chapter titles, count and rank, no overlaps';
  } },
  { url: '/templates/wordtree/', name: 'wordtree', check: async p => {
      if (!/“a” appears 38 times; most often followed by “small” \(2\)/.test(await p.textContent('.dr-note'))) throw new Error('summary wrong: ' + await p.textContent('.dr-note'));
      await p.focus('svg [data-k="small"]'); await p.keyboard.press('Enter');
      if (!/“a small” appears 2 times/.test(await p.textContent('.dr-note')) || (await p.inputValue('.dr-bar input')) !== 'a small') throw new Error('follow failed: ' + await p.textContent('.dr-note'));
      await p.click('[data-back]');
      await p.fill('.dr-bar input', 'not'); await p.press('.dr-bar input', 'Enter');
      if (!/“not” appears \d+ times/.test(await p.textContent('.dr-note'))) throw new Error('new start word failed');
      return 'branches, follow a phrase, back, new start word';
  } },
  { url: '/templates/textdiff/', name: 'textdiff', check: async p => {
      if (!/9 changes: 19 words added, 16 removed, 19 kept/.test(await p.textContent('.dr-note'))) throw new Error('summary wrong: ' + await p.textContent('.dr-note'));
      await p.click('[data-step="1"]'); await p.click('[data-step="1"]');
      if (!/Change 2 of 9: “16 November” was added/.test(await p.textContent('.dr-note')) || (await p.locator('.td-text .on').count()) !== 1) throw new Error('step wrong: ' + await p.textContent('.dr-note'));
      await p.click('[data-step="1"]');
      if (!/Change 3 of 9: “Patients who” became “If you”/.test(await p.textContent('.dr-note'))) throw new Error('replace wrong: ' + await p.textContent('.dr-note'));
      await p.click('[data-view="side"]');
      if ((await p.locator('.td-cols .td-text').count()) !== 2) throw new Error('side by side failed');
      return 'summary, step through, phrase replaced, side by side';
  } },
  { url: '/templates/readscore/', name: 'readscore', check: async p => {
      if (!/Reading ease \d+ out of 100/.test(await p.textContent('.dr-note'))) throw new Error('summary wrong: ' + await p.textContent('.dr-note'));
      await p.fill('.rs-box', 'Notwithstanding the aforementioned considerations, the organisational infrastructure necessitates comprehensive reconsideration of administrative responsibilities, institutional accountability mechanisms and interdepartmental communication procedures before implementation.');
      await p.waitForTimeout(300);
      if (!/very hard|hard/.test(await p.textContent('.dr-note')) || (await p.locator('.rs-long li').count()) !== 1) throw new Error('hard text not caught: ' + await p.textContent('.dr-note'));
      await p.fill('.rs-box', 'The shop is open. Come in. We have fish and bread.');
      await p.waitForTimeout(300);
      if (!/very easy|easy/.test(await p.textContent('.dr-note'))) throw new Error('easy text not caught: ' + await p.textContent('.dr-note'));
      return 'score as you type, hard and easy text, long sentences listed';
  } },
  { url: '/templates/keyline/', name: 'keyline', check: async p => {
      if (!/“time” is used \d+ times, in \d+ of \d+ texts\. Often after “waiting”/.test(await p.textContent('.dr-note'))) throw new Error('summary wrong: ' + await p.textContent('.dr-note'));
      await p.click('[data-sort="before"]');
      const firsts = await p.$$eval('.kl .l', ls => ls.map(l => l.textContent.trim().split(' ').pop().toLowerCase()));
      if (firsts.join('|') !== firsts.slice().sort((a, b) => a.localeCompare(b)).join('|')) throw new Error('sort by word before failed: ' + firsts.join('|'));
      await p.click('.kl button:first-child');
      if ((await p.locator('.dr-quotes li mark').count()) !== 1) throw new Error('full line not shown');
      await p.fill('.dr-bar input', 'zzzz');
      if (!/No text uses “zzzz”/.test(await p.textContent('.dr-note'))) throw new Error('no-match wrong');
      return 'uses counted, sort by word before, full line, no match';
  } },
  { url: '/templates/worldclock/', name: 'worldclock', check: async p => {
      if (!/^\d\d:\d\d in Suva is Auckland \d\d:\d\d, Sydney \d\d:\d\d, Brisbane \d\d:\d\d, Los Angeles/.test(await p.textContent('.dj-note'))) throw new Error('summary wrong: ' + await p.textContent('.dj-note'));
      await p.$eval('.dj-range input', i => { i.value = 36; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/^09:00 in Suva is Auckland 1\d:00/.test(await p.textContent('.dj-note')) || !/^Suva: 09:00/.test(await p.textContent('.dj-range output'))) throw new Error('slider wrong: ' + await p.textContent('.dj-note'));
      await p.focus('svg [data-k="london"]'); await p.keyboard.press('Enter');
      if (!/in London is Suva/.test(await p.textContent('.dj-note'))) throw new Error('home change failed: ' + await p.textContent('.dj-note'));
      return 'live local times, slide to 9:00, line up on London';
  } },
  { url: '/templates/lifegrid/', name: 'lifegrid', check: async p => {
      if (!/Someone born in March 1990: [\d,]+ of 960 months \(\d+% of 80 years\)\. Age \d+, /.test(await p.textContent('.dj-note'))) throw new Error('summary wrong: ' + await p.textContent('.dj-note'));
      if ((await p.locator('svg rect[rx="2"]').count()) !== 960) throw new Error('expected 960 months');
      await p.focus('svg [data-k="30"]'); await p.keyboard.press('Enter');
      if (!/Age 30 \(2020–2021\): working life\. Lived\./.test(await p.textContent('.dj-note'))) throw new Error('year wrong: ' + await p.textContent('.dj-note'));
      return 'months lived to today, 960 squares, a year in words';
  } },
  { url: '/templates/settleup/', name: 'settleup', check: async p => {
      if (!/\$441\.00 spent by 4 people\. 3 payments settle everything/.test(await p.textContent('.dj-note'))) throw new Error('summary wrong: ' + await p.textContent('.dj-note'));
      if (!/Friend D pays Friend A \$69\.00/.test(await p.textContent('.su-pay'))) throw new Error('payments wrong: ' + await p.textContent('.su-pay'));
      await p.focus('svg [data-k="a"]'); await p.keyboard.press('Enter');
      if (!/Friend A paid \$240\.00 and their share is \$114\.00, so they are owed \$126\.00/.test(await p.textContent('.dj-note'))) throw new Error('person wrong: ' + await p.textContent('.dj-note'));
      await p.uncheck('[data-e="3"]');
      if (!/Friend D pays Friend A \$99\.00/.test(await p.textContent('.su-pay'))) throw new Error('untick failed: ' + await p.textContent('.su-pay'));
      return 'fewest payments, a person in words, leave a cost out';
  } },
  { url: '/templates/unitprice/', name: 'unitprice', check: async p => {
      if (!/For 12 kg, the cheapest way is 6 × Rice 2 kg for \$35\.40\. Most expensive: Rice 10 kg \(\$56\.00\)/.test(await p.textContent('.dj-note'))) throw new Error('need wrong: ' + await p.textContent('.dj-note'));
      await p.fill('.dj-field input', '');
      if (!/Best value: Rice 5 kg at \$2\.70 per kg\. Rice 500 g costs 30% more per kg/.test(await p.textContent('.dj-note'))) throw new Error('best wrong: ' + await p.textContent('.dj-note'));
      await p.focus('svg [data-k="4"]'); await p.keyboard.press('Enter');
      if (!/Rice 10 kg: \$28\.00 for 10 kg = \$2\.80 per kg, 4% more per kg than Rice 5 kg/.test(await p.textContent('.dj-note'))) throw new Error('item wrong: ' + await p.textContent('.dj-note'));
      return 'cheapest for 12 kg, best per kilo, grams converted, bigger is not always cheaper';
  } },
  { url: '/templates/seatarc/', name: 'seatarc', check: async p => {
      if ((await p.locator('svg circle').count()) !== 31) throw new Error('expected 31 seats, got ' + await p.locator('svg circle').count());
      if (!/31 seats; 16 make a majority\. Largest: Party A \(12\), 4 short on its own/.test(await p.textContent('.dj-note'))) throw new Error('summary wrong');
      await p.click('[data-p="a"]'); await p.click('[data-p="b"]');
      if (!/Together: 21 seats\. That is a majority \(5 to spare\)/.test(await p.textContent('.dj-note'))) throw new Error('majority wrong: ' + await p.textContent('.dj-note'));
      await p.click('[data-p="b"]'); await p.click('[data-p="d"]');
      if (!/Together: 15 seats\. 1 short of the 16 needed/.test(await p.textContent('.dj-note'))) throw new Error('short wrong: ' + await p.textContent('.dj-note'));
      return '31 seats drawn, build a majority, seats short';
  } },
  { url: '/templates/leaderboard/', name: 'leaderboard', check: async p => {
      if (!/After Round 6, Team A leads with 58 points, 5 ahead of Team E\. Biggest climb: Team D \(up 1\)/.test(await p.textContent('.dj-note'))) throw new Error('summary wrong: ' + await p.textContent('.dj-note'));
      await p.$eval('.dj-range input', i => { i.value = 0; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/After Round 1, Team E leads with 11 points, 3 ahead of Team A/.test(await p.textContent('.dj-note')) || !/^Team E/.test(await p.textContent('.lb li:first-child button span:nth-child(2)'))) throw new Error('round 1 wrong: ' + await p.textContent('.dj-note'));
      await p.$eval('.dj-range input', i => { i.value = 5; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.click('[data-id="a"]');
      if (!/Team A: 58 points, place 1 after Round 6\. Places so far: 2 → /.test(await p.textContent('.dj-note'))) throw new Error('story wrong: ' + await p.textContent('.dj-note'));
      return 'leader and climber, slide rounds, places so far';
  } },
  { url: '/templates/cohortgrid/', name: 'cohortgrid', check: async p => {
      if (!/On average 64% are still active in month 1 and 27% by month 6\. Best start: May 2026 \(61% in month 2\)/.test(await p.textContent('.dm-note'))) throw new Error('summary wrong: ' + await p.textContent('.dm-note'));
      await p.focus('svg [data-k="0:0"]'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight');
      if ((await p.evaluate(() => document.activeElement.dataset.k)) !== '1:1') throw new Error('arrow keys failed');
      await p.focus('svg [data-k="0:0"]'); await p.keyboard.press('Enter');
      if (!/Of the 410 who started in Jan 2026, 254 \(62%\) were still active in month 1/.test(await p.textContent('.dm-note'))) throw new Error('cell wrong: ' + await p.textContent('.dm-note'));
      await p.click('[data-show="count"]');
      if ((await p.textContent('svg [data-k="0:0"] text')) !== '254') throw new Error('people view failed');
      return 'averages in words, arrow keys, a cell in words, people view';
  } },
  { url: '/templates/burndown/', name: 'burndown', check: async p => {
      if (!/33 tasks left with 8 days to the due date \(20 Nov\)\. At the recent pace of 3\.2 a day, it finishes on 23 Nov — 3 days late/.test(await p.textContent('.dm-note'))) throw new Error('summary wrong: ' + await p.textContent('.dm-note'));
      await p.focus('.dm svg'); await p.keyboard.press('Home');
      if (!/^2 Nov: 60 tasks left; the plan said 60 — right on plan/.test(await p.textContent('.dm-note'))) throw new Error('first day wrong: ' + await p.textContent('.dm-note'));
      await p.keyboard.press('End');
      if (!/^12 Nov: 33 tasks left; the plan said 27 — 6 behind/.test(await p.textContent('.dm-note'))) throw new Error('last day wrong: ' + await p.textContent('.dm-note'));
      return 'finish date at the pace, ahead or behind on any day';
  } },
  { url: '/templates/controlchart/', name: 'controlchart', check: async p => {
      if (!/Average 23\.2 min; readings normally fall between [\d.]+ min and [\d.]+ min\. 4 unusual: 23 Oct, 8 Nov, 9 Nov, 10 Nov/.test(await p.textContent('.dm-note'))) throw new Error('summary wrong: ' + await p.textContent('.dm-note'));
      await p.focus('svg [data-k="11"]'); await p.keyboard.press('Enter');
      if (!/23 Oct: 34 min\. Unusual: above the usual range\. .*Two nurses were off sick/.test(await p.textContent('.dm-note'))) throw new Error('point wrong: ' + await p.textContent('.dm-note'));
      await p.focus('svg [data-k="27"]'); await p.keyboard.press('Enter');
      if (!/8 in a row on one side of the average/.test(await p.textContent('.dm-note'))) throw new Error('run rule wrong');
      return 'usual range, unusual points with reasons, the run rule';
  } },
  { url: '/templates/cumflow/', name: 'cumflow', check: async p => {
      if (!/59 requests done; 36 in progress \(up from 1 at the start\)/.test(await p.textContent('.dm-note'))) throw new Error('summary wrong: ' + await p.textContent('.dm-note'));
      await p.focus('.dm svg'); await p.keyboard.press('Home');
      if (!/^13 Oct: waiting 7, doing 1, checking 0, done 2\. Work in progress: 1\./.test(await p.textContent('.dm-note'))) throw new Error('first day wrong: ' + await p.textContent('.dm-note'));
      return 'done and in progress, any day in words';
  } },
  { url: '/templates/kpitiles/', name: 'kpitiles', check: async p => {
      const up = await p.evaluate(() => KPITILES_DATA.tiles.filter(t => t.value > t.prev).length); if (up < 1) throw new Error('nothing went up at the last release');
      if (!new RegExp(up + ' of 4 moved the right way on the last release').test(await p.textContent('.dm-note'))) throw new Error('summary wrong: ' + await p.textContent('.dm-note'));
      await p.click('.kt [data-id="templates"]');
      if ((await p.getAttribute('.kt [data-id="templates"]', 'aria-expanded')) !== 'true' || !/Templates: \d+, up on the last release \(good\)/.test(await p.textContent('.dm-note'))) throw new Error('tile wrong: ' + await p.textContent('.dm-note'));
      return 'right way in words, tile opens';
  } },
  { url: '/templates/abtest/', name: 'abtest', check: async p => {
      if ((await p.textContent('.ab-verdict')) !== 'Version B is very likely better.' || !/Chance it is really better: 98%/.test(await p.textContent('.dm-note'))) throw new Error('verdict wrong: ' + await p.textContent('.dm-note'));
      await p.fill('[data-f="b.conversions"]', '175');
      if ((await p.textContent('.ab-verdict')) !== 'Not enough evidence yet to pick one.' || !/more visitors each would usually settle it/.test(await p.textContent('.dm-note'))) throw new Error('weak result wrong: ' + await p.textContent('.ab-verdict'));
      return 'clear winner, weak result, visitors still needed';
  } },
  { url: '/templates/donut/', name: 'donut', check: async p => {
      if (!/Total 40 courses\. Largest: Maths \(30%\), then Business \(20%\)/.test(await p.textContent('.db-note'))) throw new Error('summary wrong: ' + await p.textContent('.db-note'));
      await p.focus('svg [data-k="coding"]'); await p.keyboard.press('Enter');
      if (!/Coding: 7 courses, 18% of the total — number 3 of 9/.test(await p.textContent('.db-note'))) throw new Error('slice wrong: ' + await p.textContent('.db-note'));
      await p.focus('svg [data-k="coding"]'); await p.keyboard.press('Enter');
      await p.click('[data-key="maths"]');
      if (!/Total 28 courses \(with 1 hidden\)\. Largest: Business \(29%\)/.test(await p.textContent('.db-note'))) throw new Error('hide wrong: ' + await p.textContent('.db-note'));
      await p.click('[data-table]');
      if ((await p.locator('.db-table tbody tr').count()) !== 8) throw new Error('table wrong');
      return 'shares, a slice in words, hide a part, table view';
  } },
  { url: '/templates/barchart/', name: 'barchart', check: async p => {
      if (!/Highest: Maths \(48 in all\)\. Lowest: Vosa \(language\) \(4\)\. Courses totals 40; Chapters totals 109/.test(await p.textContent('.db-note'))) throw new Error('summary wrong: ' + await p.textContent('.db-note'));
      await p.focus('svg [data-k="0:1"]'); await p.keyboard.press('Enter');
      if (!/Maths, Chapters: 36 \(75% of Maths’s total 48\)/.test(await p.textContent('.db-note'))) throw new Error('bar wrong: ' + await p.textContent('.db-note'));
      await p.click('[data-mode="stacked"]');
      if ((await p.getAttribute('[data-mode="stacked"]', 'aria-pressed')) !== 'true') throw new Error('stacked failed');
      await p.click('[data-table]');
      if (!/Total/.test(await p.textContent('.db-table thead')) || (await p.locator('.db-table tbody tr').count()) !== 9) throw new Error('table wrong');
      // 27 Dec 2026: Try your own numbers draws the reader's data, and says so when it cannot
      await p.click('.own summary');
      await p.fill('.own textarea', '{"categories":["Suva","Nadi"],"series":[{"id":"a","label":"Boats","values":[7,5]}]}');
      await p.click('.own [data-draw]');
      if (!/Suva/.test(await p.textContent('.own-stage')) || /Maths/.test(await p.textContent('.own-stage'))) throw new Error('own numbers were not drawn');
      await p.fill('.own textarea', '{"categories":[');
      await p.click('.own [data-draw]');
      if (!/not complete JSON/.test(await p.textContent('.own [role="status"]'))) throw new Error('broken data was not explained');
      await p.click('.own [data-reset]');
      if (!/Maths/.test(await p.inputValue('.own textarea'))) throw new Error('the example did not come back');
      // 27 Dec 2026: the same figures as a picture with its own address
      const said = () => p.textContent('.pic [role="status"]');
      const make = async () => { await p.click('.pic [type="submit"]'); await p.waitForFunction(() => !/^(Making|Changed|$)/.test(document.querySelector('.pic [role="status"]').textContent)); };
      await p.click('.pic summary');
      await make();
      if (!/^Ready/.test(await said()) || await p.evaluate(() => document.querySelector('.pic img').decode().then(() => document.querySelector('.pic img').naturalWidth)) !== 1200) throw new Error('the example picture was not made: ' + await said());
      await p.fill('.pic textarea', 'Suva, Fiji, 1,200\nBa 7.50');
      if (await p.inputValue('.pic [name="source"]')) throw new Error("the example's source stayed on the reader's own figures");
      if (await p.isVisible('.pic-out')) throw new Error('the old picture stayed after a change');
      await make();
      const made = new URL(await p.textContent('.pic pre')).searchParams;
      if (made.get('labels') !== 'Suva, Fiji|Ba' || made.get('values') !== '1200|7.50' || made.has('source')) throw new Error('wrong picture address: ' + made);
      await p.fill('.pic textarea', 'Suva, 7\nBa');
      await make();
      if (!/^Line 2/.test(await said()) || await p.isVisible('.pic-out')) throw new Error('a line without a figure was not explained');
      for (const line of ['Monday, 12,5', 'Mon 12,5', 'Mon 1,200', 'Ba, 1 200', 'Mon, -3,5', 'Mon 10:30']) {
        await p.fill('.pic textarea', line); await make();
        if (!/two ways/.test(await said())) throw new Error(line + ' was cut into another figure: ' + await said());
      }
      for (const [line, label, value] of [['Total, 1,200', 'Total', '1200'], ['2024, 120', '2024', '120'], ['Term 1, 5', 'Term 1', '5'], ['15 Jan 13.2', '15 Jan', '13.2']]) {
        await p.fill('.pic textarea', line); await make();
        const q = new URL(await p.textContent('.pic pre')).searchParams;
        if (!/^Ready/.test(await said()) || q.get('labels') !== label || q.get('values') !== value) throw new Error(line + ' was read as ' + q + ': ' + await said());
      }
      await p.route('**/api/v1/chart.png*', r => r.abort());
      await p.click('.pic [data-reset]'); await make();
      if (!/connection/.test(await said())) throw new Error('no signal was not explained');
      return 'totals in words, a bar in words, stacked, table view';
  } },
  { url: '/templates/linechart/', name: 'linechart', check: async p => {
      if (!/Suva: 11 h \(18 Jun\) to 13\.2 h \(24 Dec\); Auckland: .*London: 7\.8 h/.test(await p.textContent('.db-note'))) throw new Error('summary wrong: ' + await p.textContent('.db-note'));
      await p.focus('.db-view svg'); await p.keyboard.press('Home');
      if (!/^1 Jan: Suva 13\.\d h, Auckland 1\d\.\d h, London \d\.\d h/.test(await p.textContent('.db-note'))) throw new Error('first point wrong: ' + await p.textContent('.db-note'));
      await p.click('[data-key="london"]');
      if (/London/.test(await p.textContent('.db-note'))) throw new Error('hide failed');
      return 'ranges in words, read every line at a point, hide a line';
  } },
  { url: '/templates/areachart/', name: 'areachart', check: async p => {
      if (!/^Total \$[\d,]+ at Jan, \$[\d,]+ at Dec\. Biggest gain in share: /.test(await p.textContent('.db-note'))) throw new Error('summary wrong: ' + await p.textContent('.db-note'));
      await p.click('[data-mode="share"]');
      await p.focus('.db-view svg'); await p.keyboard.press('End');
      if (!/^Dec: Food \d+%, Rent \d+%/.test(await p.textContent('.db-note'))) throw new Error('share wrong: ' + await p.textContent('.db-note'));
      return 'totals in words, shares of 100%, read a point';
  } },
  { url: '/templates/combochart/', name: 'combochart', check: async p => {
      if (!/Most rainfall in Mar \(360 mm\); highest average temperature in Feb \(27\.4 °C\)\. The two tend to rise and fall together/.test(await p.textContent('.db-note'))) throw new Error('summary wrong: ' + await p.textContent('.db-note'));
      await p.focus('.db-view svg'); await p.keyboard.press('End');
      if (!/^Dec: rainfall 290 mm, average temperature 26\.6 °C/.test(await p.textContent('.db-note'))) throw new Error('point wrong: ' + await p.textContent('.db-note'));
      return 'peaks and link in words, read a period';
  } },
  { url: '/templates/waffle/', name: 'waffle', check: async p => {
      if ((await p.locator('.db-view svg rect').count()) !== 100) throw new Error('expected 100 squares');
      if (!/Each square is 1% of \d+ templates\. Marked example figures \d+, Real data \d+, Worked out from real formulas \d+ squares/.test(await p.textContent('.db-note'))) throw new Error('summary wrong: ' + await p.textContent('.db-note'));
      await p.focus('svg [data-k="real"]'); await p.keyboard.press('Enter');
      if (!/Real data: \d+ templates — \d+ in every 100/.test(await p.textContent('.db-note'))) throw new Error('part wrong: ' + await p.textContent('.db-note'));
      return '100 squares rounded fairly, a part in words';
  } },
  { url: '/templates/matchup/', name: 'matchup', check: async p => {
      await p.click('[data-side="a"][data-id="fj"]'); await p.click('[data-side="b"][data-id="fj"]');
      if (!/Right: Fiji goes with Suva\. 1 of 8 matched/.test(await p.textContent('.de-note'))) throw new Error('right match wrong: ' + await p.textContent('.de-note'));
      await p.click('[data-side="a"][data-id="ws"]'); await p.click('[data-side="b"][data-id="to"]');
      if (!/Not quite: Samoa does not go with Nukuʻalofa\. 1 of 8 matched, 1 miss/.test(await p.textContent('.de-note'))) throw new Error('miss wrong: ' + await p.textContent('.de-note'));
      for (const id of ['ws', 'to', 'vu', 'sb', 'pg', 'tv', 'ki']) { await p.click('[data-side="a"][data-id="' + id + '"]'); await p.click('[data-side="b"][data-id="' + id + '"]'); }
      if (!/All 8 matched with 1 miss/.test(await p.textContent('.de-note'))) throw new Error('finish wrong: ' + await p.textContent('.de-note'));
      return 'right match, a miss, all matched';
  } },
  { url: '/templates/sequence/', name: 'sequence', check: async p => {
      const first = await p.textContent('.sq li:first-child .t');
      await p.click('.sq li:first-child [aria-label^="Move"][aria-label$="down"]');
      if ((await p.textContent('.sq li:first-child .t')) === first) throw new Error('move failed');
      await p.click('[data-check]');
      if (!/\d of 7 in the right place|All 7 in the right place/.test(await p.textContent('.de-note'))) throw new Error('check wrong: ' + await p.textContent('.de-note'));
      await p.click('[data-show]');
      if (!/^Lapita voyagers/.test(await p.textContent('.sq li:first-child .t')) || !/about 1000 BCE/.test(await p.textContent('.sq li:first-child .t')) || (await p.locator('.sq li.ok').count()) !== 7) throw new Error('answer wrong');
      return 'move with buttons, check, show the answer with dates';
  } },
  { url: '/templates/fillgap/', name: 'fillgap', check: async p => {
      const right = ['savings', 'interest', 'cost of the loan', 'budget', 'kilo'];
      for (let i = 0; i < 5; i++) await p.selectOption('select[data-g="' + i + '.0"]', right[i]);
      await p.click('[data-check]');
      if (!/All 5 right\./.test(await p.textContent('.de-note'))) throw new Error('all right wrong: ' + await p.textContent('.de-note'));
      await p.selectOption('select[data-g="0.0"]', 'interest'); await p.click('[data-check]');
      if (!/4 of 5 right\./.test(await p.textContent('.de-note')) || await p.isHidden('[data-why="0"]')) throw new Error('hint wrong: ' + await p.textContent('.de-note'));
      return 'all right, one wrong with a hint';
  } },
  { url: '/templates/estimator/', name: 'estimator', check: async p => {
      await p.$eval('.es input[type=range]', i => { i.value = 13.2; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.click('[data-lock]');
      if (!/The answer is 13\.2 hours; you said 13\.2 hours — spot on\. 100 points\./.test(await p.textContent('.de-note'))) throw new Error('first answer wrong: ' + await p.textContent('.de-note'));
      await p.click('[data-next]');
      await p.$eval('.es input[type=range]', i => { i.value = 1000; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.click('[data-lock]');
      if (!/The answer is 2,110 km; you said 1,000 km — 1,110 km too low/.test(await p.textContent('.de-note'))) throw new Error('second answer wrong: ' + await p.textContent('.de-note'));
      for (let i = 0; i < 3; i++) { await p.click('[data-next]'); await p.click('[data-lock]'); }
      await p.click('[data-next]');
      if (!/Your score: \d+ out of 100/.test(await p.textContent('.es'))) throw new Error('score page wrong');
      return 'spot on, too low, final score';
  } },
  { url: '/templates/masterygrid/', name: 'masterygrid', check: async p => {
      if (!/27% of skills are “got it”\. Most help needed with fractions \(4 of 8\), then measuring \(3\)/.test(await p.textContent('.de-note'))) throw new Error('summary wrong: ' + await p.textContent('.de-note'));
      await p.click('[data-cell="1:5"]');
      if (!/Learner B, money: not started\. 2 others also need help with this: Learner C, Learner E/.test(await p.textContent('.de-note'))) throw new Error('cell wrong: ' + await p.textContent('.de-note'));
      await p.click('[data-help]');
      if ((await p.locator('.mg tbody tr').count()) !== 7) throw new Error('help filter wrong: ' + await p.locator('.mg tbody tr').count());
      return 'summary, who else needs the same help, only who needs help';
  } },
  { url: '/templates/leitner/', name: 'leitner', check: async p => {
      await p.click('.lt-card');
      if (!/Suva/.test(await p.textContent('.lt-card'))) throw new Error('flip failed');
      await p.click('[data-knew="0"]');
      if ((await p.textContent('.lt-box:first-child b')) !== '8') throw new Error('did not stay in box 1');
      for (let i = 0; i < 16; i++) { await p.click('.lt-card'); await p.click('[data-knew="1"]'); }
      if (!/All 8 cards are in the last box/.test(await p.textContent('.de'))) throw new Error('finish wrong: ' + await p.textContent('.de-note'));
      return 'flip, back to box 1, all cards known';
  } },
  { url: '/templates/paysplit/', name: 'paysplit', check: async p => {
      if (!/Of \$2,400 a month: 18% is taken off, 38% goes on bills and 8% is saved, leaving \$848 to spend/.test(await p.textContent('.df-note'))) throw new Error('summary wrong: ' + await p.textContent('.df-note'));
      await p.click('[data-per="week"]');
      if (!/Of \$554 a week/.test(await p.textContent('.df-note'))) throw new Error('per week wrong: ' + await p.textContent('.df-note'));
      await p.click('[data-per="month"]');
      await p.focus('svg [data-k="rent"]'); await p.keyboard.press('Enter');
      if (!/Rent: \$650 a month \(27% of pay\)/.test(await p.textContent('.df-note'))) throw new Error('part wrong: ' + await p.textContent('.df-note'));
      return 'shares in words, per week, a part in words';
  } },
  { url: '/templates/budgetplan/', name: 'budgetplan', check: async p => {
      if (!/needs are \$170 over the plan; savings are \$160 short of the plan\. \$130 of income is not yet given a job/.test(await p.textContent('.df-note'))) throw new Error('summary wrong: ' + await p.textContent('.df-note'));
      await p.fill('[data-i="5"]', '360');
      if (/savings are/.test(await p.textContent('.df-note')) || !/\$30 more is planned than comes in/.test(await p.textContent('.df-note'))) throw new Error('edit wrong: ' + await p.textContent('.df-note'));
      return 'over and short in words, live editing';
  } },
  { url: '/templates/debtplan/', name: 'debtplan', check: async p => {
      if (!/Paying \$290 a month on \$6,300 of debt\. Highest interest first saves \$65 in interest; smallest first clears the first debt sooner \(month 5\)/.test(await p.textContent('.df-note'))) throw new Error('summary wrong: ' + await p.textContent('.df-note'));
      if ((await p.locator('.df-card').count()) !== 2 || !/2 yr 2 mo/.test(await p.textContent('.df-cards'))) throw new Error('cards wrong: ' + await p.textContent('.df-cards'));
      await p.$eval('.df-range input', i => { i.value = 300; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/Paying \$490 a month/.test(await p.textContent('.df-note'))) throw new Error('extra wrong');
      return 'both methods compared, extra payment';
  } },
  { url: '/templates/sendmoney/', name: 'sendmoney', check: async p => {
      if (!/most arrives with Provider A — 383\.50 FJD\. Lost: 6\.65 FJD to the fee and 8\.85 FJD to the exchange rate \(3\.9% in all\)/.test(await p.textContent('.df-note'))) throw new Error('summary wrong: ' + await p.textContent('.df-note'));
      await p.fill('.df-field input', '50');
      if (!/most arrives with Provider B — 63\.50 FJD/.test(await p.textContent('.df-note'))) throw new Error('small amount wrong: ' + await p.textContent('.df-note'));
      return 'best provider, losses split, fixed fees on small sends';
  } },
  { url: '/templates/cashcalendar/', name: 'cashcalendar', check: async p => {
      if (!/Starts at \$180, ends at \$470\. Lowest: −\$420 on 1 Dec — the account goes below zero/.test(await p.textContent('.df-note'))) throw new Error('summary wrong: ' + await p.textContent('.df-note'));
      await p.uncheck('[data-e="1"]');
      if (!/Lowest: \$180 on 1 Dec\./.test(await p.textContent('.df-note'))) throw new Error('untick wrong: ' + await p.textContent('.df-note'));
      await p.focus('.df svg'); await p.keyboard.press('End');
      if (!/^31 Dec: balance \$1,070/.test(await p.textContent('.df-note'))) throw new Error('day wrong: ' + await p.textContent('.df-note'));
      return 'below zero warning, bill off, any day';
  } },
  { url: '/templates/pricerise/', name: 'pricerise', check: async p => {
      if (!/If prices rise 4% a year, \$100 kept as cash buys only what \$68 buys today after 10 years/.test(await p.textContent('.df-note'))) throw new Error('summary wrong: ' + await p.textContent('.df-note'));
      if (!/\$148/.test(await p.textContent('.df-cards')) || !/18 years/.test(await p.textContent('.df-cards'))) throw new Error('cards wrong: ' + await p.textContent('.df-cards'));
      await p.$eval('[data-r]', i => { i.value = 0; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/never/.test(await p.textContent('.df-cards'))) throw new Error('zero rate wrong');
      return 'what money buys, needed to keep up, doubling time';
  } },
  { url: '/templates/tidecurve/', name: 'tidecurve', check: async p => {
      const n = () => p.textContent('.dh-note');
      if (!/^Tue 15 Dec, 10:30 am: 0\.53 m and rising\. Next high: 1\.66 m at 4:18 pm \(in 5 h 48 min\)\. Below 0\.5 m \(reef walk\) on Tue 15 Dec: 9:13 pm–12:08 am \(next day\)\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.focus('.dh svg'); await p.keyboard.press('PageDown');
      if (!/^Wed 16 Dec, 10:30 am: 0\.56 m and falling\..*until 12:08 am and 10:03 pm–1:03 am \(next day\)/.test(await n())) throw new Error('next day wrong: ' + await n());
      return 'height, next high and low-water times in words, a day later by key';
  } },
  { url: '/templates/warmstripes/', name: 'warmstripes', check: async p => {
      const n = () => p.textContent('.dh-note');
      if (!/^Warmest: 2023, 1\.1 °C above the 1961–1990 average\. Coolest: 1947, 0\.6 °C below the 1961–1990 average\. The last 10 years were all above the average/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.focus('.dh svg'); await p.keyboard.press('Home');
      if (!/^1901: 25\.57 °C, 0\.3 °C below the 1961–1990 average — the 99th warmest of 125 years\./.test(await n())) throw new Error('year wrong: ' + await n());
      await p.click('[data-mode="bars"]');
      if ((await p.getAttribute('[data-mode="bars"]', 'aria-pressed')) !== 'true') throw new Error('bars did not switch on');
      return 'warmest and coolest in words, a year ranked, bars';
  } },
  { url: '/templates/stormtrack/', name: 'stormtrack', check: async p => {
      const n = () => p.textContent('.dh-note');
      if (!/^Storm A, Mon 12 Jan 6:00 pm: category 4, winds about 180 km\/h\. Closest pass: Island A 55 km at 1:30 am Mon 12 Jan \(category 4\); Island B 80 km/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.$eval('.dh-range input', i => { i.value = 0; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/Sat 10 Jan 12:00 am: below cyclone strength, winds about 45 km\/h/.test(await n())) throw new Error('slider wrong: ' + await n());
      await p.click('[data-play]'); await p.waitForTimeout(800);
      if ((await p.getAttribute('[data-play]', 'aria-pressed')) !== 'true' || /Sat 10 Jan 12:00 am/.test(await n())) throw new Error('play did not move on');
      await p.click('[data-play]');
      return 'category and closest pass in words, time slider, play and pause (crosses 180°)';
  } },
  { url: '/templates/uvday/', name: 'uvday', check: async p => {
      const n = () => p.textContent('.dh-note');
      if (!/^21 Dec in Suva: on a clear day the UV index peaks at about 14 \(extreme\) at 12:05 pm\. It is 3 or more from 7:45 am to 4:25 pm/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.$eval('.dh-range input', i => { i.value = 171; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/^21 Jun in Suva: on a clear day the UV index peaks at about 7 \(high\)/.test(await n())) throw new Error('winter day wrong: ' + await n());
      await p.focus('.dh svg'); await p.keyboard.press('Home');
      if (!/^21 Jun in Suva, 6:30 am: UV about 0, low/.test(await n())) throw new Error('time wrong: ' + await n());
      return 'peak and cover-up hours worked out from the sun, another day, any time';
  } },
  { url: '/templates/feelslike/', name: 'feelslike', check: async p => {
      const n = () => p.textContent('.dh-note');
      if (!/^32 °C at 70% humidity feels like 40 °C: danger\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-r="early"]');
      if (!/^26 °C at 90% humidity feels like 27 °C: caution\./.test(await n())) throw new Error('reading wrong: ' + await n());
      await p.$eval('[data-t]', i => { i.value = 24; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/^24 °C at 90% humidity feels like 25 °C: lower risk\..*the ring is at its edge/.test(await n())) throw new Error('slider wrong: ' + await n());
      return 'heat index and risk in words, saved reading, slider';
  } },
  { url: '/templates/forecastrow/', name: 'forecastrow', check: async p => {
      const n = () => p.textContent('.dh-note');
      if (!/Warmest: Sat \(32 °C\)\. Wettest: Wed \(80% chance\)\. Driest: Fri \(10%\)/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('.dh-day[data-k="2"]');
      if (!/^Wed 16 Dec: thunderstorms, 23–28 °C, 80% chance of rain \(about 22 mm\), wind 30 km\/h\./.test(await n())) throw new Error('day wrong: ' + await n());
      if ((await p.getAttribute('.dh-day[data-k="2"]', 'aria-pressed')) !== 'true') throw new Error('day not marked');
      return 'warmest, wettest and driest in words, a day in full';
  } },
  { url: '/templates/scoreworm/', name: 'scoreworm', check: async p => {
      const n = () => p.textContent('.da-note');
      if (!/^Team A won 33–25 against Team B\. The lead changed 6 times\. Biggest lead: Team A by 8 \(79′\)\. In front: Team A 38 minutes, Team B 25 minutes\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.focus('.da svg'); await p.keyboard.press('Home'); for (let i = 0; i < 4; i++) await p.keyboard.press('PageDown');
      if (!/^40′: Team A 15–17 Team B \(Team B leads by 2\)\. Last score: conversion, Team B, 39′\./.test(await n())) throw new Error('minute wrong: ' + await n());
      if (!/15\s*40′\s*17/.test(await p.textContent('.da-board'))) throw new Error('scoreboard wrong: ' + await p.textContent('.da-board'));
      return 'result, lead changes and time in front in words, scoreboard at half time by key';
  } },
  { url: '/templates/pitchmap/', name: 'pitchmap', check: async p => {
      const n = () => p.textContent('.da-note');
      if (!/^19 events shown: Team A 4 tries, 3 penalty goals, 4 line breaks; Team B 3 tries, 2 penalty goals, 3 line breaks\. Most were in the middle third \(7 of 19\)/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-f="t:b"]');
      if (!/^11 events shown: Team A .* Most were in the right third \(7 of 11\)/.test(await n())) throw new Error('filter wrong: ' + await n());
      await p.focus('svg [data-k="0"]'); await p.keyboard.press('Enter');
      if (!/^18′ Try, Team A: 97% of the way along/.test(await n())) throw new Error('mark wrong: ' + await n());
      return 'counts and pitch third in words, team filter, a mark by key';
  } },
  { url: '/templates/splitpace/', name: 'splitpace', check: async p => {
      const n = () => p.textContent('.da-note');
      if (!/49:36 for 10 km \(4:58\/km\)\. First half 24:51, second half 24:45 — a negative split: the second half was 6 s faster\. Fastest: km 10 \(4:44\); slowest: km 6 \(5:06\)\. Finished 24 s inside the target time of 50:00\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-mode="gap"]'); await p.focus('svg [data-k="5"]'); await p.keyboard.press('Enter');
      if (!/^km 6: 5:06, 29:57 so far, 3 s ahead of target\./.test(await n())) throw new Error('split wrong: ' + await n());
      return 'halves, fastest and slowest in words, ahead or behind by split';
  } },
  { url: '/templates/bracket/', name: 'bracket', check: async p => {
      const n = () => p.textContent('.da-note');
      if (!/^Still to play: Team E v Team C \(Final\)\. Tap a team to pick the winner\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-k="2-0-1"]');
      if (!/^Your pick for champion: Team C — beat Team F 31–7, then beat Team B 19–17, then picked over Team E\./.test(await n())) throw new Error('pick wrong: ' + await n());
      await p.click('[data-k="0-1-0"]');
      if (!/^Team D: lost to Team E 17–19 in the Quarter-finals\./.test(await n())) throw new Error('path wrong: ' + await n());
      return 'unplayed final, pick a champion, follow a team';
  } },
  { url: '/templates/teamsheet/', name: 'teamsheet', check: async p => {
      const n = () => p.textContent('.da-note');
      if (!/^Example XV: 15 starters and 8 on the bench\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.focus('svg [data-k="10"]'); await p.keyboard.press('Enter');
      if (!/^10 · Player J, Fly-half\. Goal kicker\./.test(await n())) throw new Error('player wrong: ' + await n());
      await p.click('[data-view="list"]');
      if ((await p.locator('.da-list li').count()) !== 23) throw new Error('list should show 23 players');
      return 'line-up in words, a player by key, list view with bench';
  } },
  { url: '/templates/medaltable/', name: 'medaltable', check: async p => {
      const n = () => p.textContent('.da-note');
      if (!/^Gold first: Team A top with 9 gold medals\. By total medals: Team B top with 26\. 9 teams change place between the two orders\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-by="total"]'); await p.focus('svg [data-k="d"]'); await p.keyboard.press('Enter');
      if (!/^Team D: 2nd by total, 4th by gold first\. 5 gold, 8 silver, 12 bronze \(25 in all\)\./.test(await n())) throw new Error('row wrong: ' + await n());
      return 'both orders in words, re-rank by total, a row by key';
  } },
  { url: '/templates/recipescale/', name: 'recipescale', check: async p => {
      const n = () => p.textContent('.fo-note');
      if (!/^Rice and lentil pot for 4 people: the amounts as written\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-d="1"]'); await p.click('[data-d="1"]');
      if (!/for 6 people: everything × 1\.5 \(written for 4\)/.test(await n()) || !/^2¼ cups\s*rice/.test(await p.textContent('.fo-ing li:first-child'))) throw new Error('scaling wrong: ' + await p.textContent('.fo-ing li:first-child'));
      await p.click('[data-metric]');
      if (!/^565 ml\s*rice/.test(await p.textContent('.fo-ing li:first-child')) || !/^4 ml\s*salt/.test(await p.textContent('.fo-ing li:nth-child(9)'))) throw new Error('metric wrong');
      return 'six people, kitchen fractions, millilitres';
  } },
  { url: '/templates/seasonwheel/', name: 'seasonwheel', check: async p => {
      const n = () => p.textContent('.fo-note');
      if (!/^In June: Crop A, Crop C and Crop D\. Best now: Crop A\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-m="12"]');
      if (!/^In December: Crop B, Crop C and Crop F\. Best now: Crop B\./.test(await n())) throw new Error('month wrong: ' + await n());
      await p.focus('.fo-legend [data-k="b"]'); await p.keyboard.press('Enter');
      if (!/^Crop B: October to February; best in December and January\./.test(await n())) throw new Error('item wrong: ' + await n());
      return 'in season now, another month, a season across the new year';
  } },
  { url: '/templates/platesplit/', name: 'platesplit', check: async p => {
      const n = () => p.textContent('.fo-note');
      if (!/^Meal A: vegetables and fruit 20% \(guide 50%, 30 points less\); starchy food 55% \(guide 25%, 30 points more\)\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-m="b"]');
      if (!/^Meal B: vegetables and fruit 45% \(guide 50%, 5 points less\); protein 30%/.test(await n())) throw new Error('meal wrong: ' + await n());
      return 'over and under the guide in words, another meal';
  } },
  { url: '/templates/labelcard/', name: 'labelcard', check: async p => {
      const n = () => p.textContent('.fo-note');
      if (!/^Example breakfast cereal, 40 g: 632 kJ \(151 kcal\), 8% of an adult's day\. High in sugars\. Low in saturates\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-show="100"]');
      if (!/Sugars24 gHigh · 27% RI/.test(await p.textContent('.fo-lights'))) throw new Error('per 100 g wrong: ' + await p.textContent('.fo-lights'));
      await p.fill('[data-amt]', '60');
      if (!/, 60 g: 948 kJ/.test(await n())) throw new Error('amount wrong: ' + await n());
      return 'per serving in words, per 100 g colours, any amount';
  } },
  { url: '/templates/harvestplan/', name: 'harvestplan', check: async p => {
      const n = () => p.textContent('.fo-note');
      if (!/^Sown on 2 Mar: Crop A is ready first, from 1 Apr; Crop F last, from 30 Jun\. On 20 May: Crop C and Crop D ready to pick\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.fill('[data-sow]', '2026-04-01'); await p.dispatchEvent('[data-sow]', 'change');
      if (!/^Sown on 1 Apr: .* On 20 May: Crop A and Crop B ready to pick\./.test(await n())) throw new Error('new date wrong: ' + await n());
      await p.focus('svg [data-k="c"]'); await p.keyboard.press('Enter');
      if (!/^Crop C: about 60 days, ready from 31 May and can be picked until 30 Jun\./.test(await n())) throw new Error('crop wrong: ' + await n());
      return 'first and last ready, what is ready today, new sowing date, a crop by key';
  } },
  { url: '/templates/servetime/', name: 'servetime', check: async p => {
      const n = () => p.textContent('.fo-note');
      if (!/^To serve at 6:30 pm, start with chop vegetables at 5:20 pm\..*Busy twice at once: chop vegetables and fry onions and spices from 5:30 pm to 5:40 pm/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.fill('[data-serve]', '19:00'); await p.dispatchEvent('[data-serve]', 'change');
      if (!/^To serve at 7:00 pm, start with chop vegetables at 5:50 pm\./.test(await n())) throw new Error('new time wrong: ' + await n());
      return 'start times worked back, clashes in words, new serving time';
  } },
  { url: '/templates/appliancecost/', name: 'appliancecost', check: async p => {
      const n = () => p.textContent('.ek-note');
      if (!/^These 8 things use 4\.4 kWh a day, about \$53 a month at \$0\.40 a kWh\. Biggest: fridge, 41% of the total\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.uncheck('[data-on="0"]');
      if (!/^These 7 things use 2\.6 kWh a day, .* Biggest: water pump, 29% of the total\. An hour less of it each day saves \$9\.00 a month\./.test(await n())) throw new Error('switch off wrong: ' + await n());
      await p.fill('[data-h="6"]', '3');
      if (!/use 4\.1 kWh a day, .* water pump, 55%/.test(await n())) throw new Error('hours wrong: ' + await n());
      return 'cost a month and biggest user in words, switch off, change hours';
  } },
  { url: '/templates/solarday/', name: 'solarday', check: async p => {
      const n = () => p.textContent('.ek-note');
      if (!/^On a clear 21 Dec in Suva, the panels make about 18\.7 kWh and the home uses 12\.8 kWh\. Solar covers 43% of the use; 71%/.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.$eval('.ek-range input', i => { i.value = 171; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/^On a clear 21 Jun in Suva, the panels make about 10\.9 kWh .* Solar covers 33%/.test(await n())) throw new Error('winter wrong: ' + await n());
      return 'made, used and covered worked out from the sun, another day';
  } },
  { url: '/templates/backuptime/', name: 'backuptime', check: async p => {
      const n = () => p.textContent('.ek-note');
      if (!/lasts about 22 h 51 min running lights, fridge and phone chargers\. Without the fridge it would last 72 h 44 min\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.click('[data-l="6"]');
      if (!/lasts about 4 h 34 min running .* and water pump/.test(await n()) || !/875 W/.test(await p.textContent('.ek-big'))) throw new Error('load wrong: ' + await n());
      return 'hours left in words, without the biggest load, add a load';
  } },
  { url: '/templates/tariffsteps/', name: 'tariffsteps', check: async p => {
      const n = () => p.textContent('.ek-note');
      if (!/^160 kWh costs \$49\.75 including \$5\.00 fixed: 75 kWh × \$0\.20 \+ 85 kWh × \$0\.35\. The next 10 kWh would cost \$3\.50\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.$eval('.ek-range input', i => { i.value = 250; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/^250 kWh costs \$86\.25 .* \+ 50 kWh × \$0\.45\./.test(await n())) throw new Error('third block wrong: ' + await n());
      return 'cost block by block in words, into the top block';
  } },
  { url: '/templates/meterreading/', name: 'meterreading', check: async p => {
      const n = () => p.textContent('.ek-note');
      if (!/^From 1 Aug to 31 Oct: 1118 kWh, 12\.3 a day on average\. Highest: 20 Sep to 27 Sep \(14\.1 a day\)\. At the latest rate a month is about 376 kWh, or \$150\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.focus('svg [data-k="4"]'); await p.keyboard.press('Enter');
      if (!/^6 Sep to 20 Sep: 183 kWh in 14 days, 13\.1 a day \(\$5\.23 a day\)\./.test(await n())) throw new Error('period wrong: ' + await n());
      return 'use per day across uneven gaps, a month ahead, a period by key';
  } },
  { url: '/templates/payback/', name: 'payback', check: async p => {
      const n = () => p.textContent('.ek-note');
      if (!/paid back after 51 months, then \$3,790 ahead by year 10\./.test(await n())) throw new Error('summary wrong: ' + await n());
      await p.$eval('[data-s]', i => { i.value = 15; i.dispatchEvent(new Event('input', { bubbles: true })); });
      if (!/not paid back within 10 years\./.test(await n())) throw new Error('slider wrong: ' + await n());
      return 'payback month and ahead in words, too small a saving';
  } },
  { url: '/templates/lanternfield/', name: 'lanternfield', check: async p => {
      await p.evaluate(() => { localStorage.clear(); window.lanternfield.open('pumping'); });
      await p.waitForTimeout(900);
      const t = await p.textContent('#detail h2');
      if (t !== 'Pumping stations') throw new Error('detail panel shows ' + t);
      await p.evaluate(() => window.lanternfield.tourStart(window.CITY_DATA.tours[0]));
      await p.waitForTimeout(400);
      if (await p.isHidden('#tourcard')) throw new Error('tour card did not open');
      await p.evaluate(() => window.lanternfield.tourStop());
      return 'open topic, start tour';
  } },
  { url: '/templates/tidepool/', name: 'tidepool', check: async p => {
      const glass = p.locator('.tp-glass[aria-label="Savings"]');
      await glass.focus();
      for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowUp');
      const r = await p.evaluate(() => ({ total: window.tidepool.total(), savings: window.tidepool.items.find(i => i.id === 'savings').value, rent: window.tidepool.items.find(i => i.id === 'rent').value }));
      if (r.savings !== 80) throw new Error('savings ' + r.savings + ', expected 80');
      if (r.total !== 1110) throw new Error('total changed to ' + r.total);
      if (r.rent !== 420) throw new Error('locked rent moved to ' + r.rent);
      const story = await p.textContent('.tp-story');
      if (!/took/.test(story)) throw new Error('no trade-off sentence: ' + story);
      return 'savings +20, total kept, locked rent untouched';
  } },
  { url: '/templates/strata/', name: 'strata', check: async p => {
      await p.click('.st-band >> nth=0');
      await p.waitForTimeout(500);
      const d = await p.textContent('.st-depth');
      if (!/Level 2/.test(d)) throw new Error('depth reads ' + d);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      if (!/Level 1/.test(await p.textContent('.st-depth'))) throw new Error('could not climb back up');
      return 'drill down and back up';
  } },
  { url: '/templates/riverline/', name: 'riverline', check: async p => {
      await p.focus('.rl-stage canvas');
      await p.keyboard.press('ArrowRight');
      await p.waitForTimeout(200);
      const on = await p.locator('.rl-card.on').count();
      if (on !== 1) throw new Error('no selected event card');
      return 'step to an event';
  } },
  { url: '/templates/archive-desk/', name: 'archive-desk', check: async p => {
      const before = await p.textContent('.ad-folio');
      await p.click('.ad-next');
      await p.waitForTimeout(1200);
      const after = await p.textContent('.ad-folio');
      if (before === after) throw new Error('page did not turn');
      await p.click('.ad-hud button[data-mode="watch"]');
      await p.waitForTimeout(400);
      if (await p.isHidden('.ad-frame')) throw new Error('lightbox did not open');
      await p.click('.ad-hud button[data-mode="read"]');
      await p.click('.ad-badge >> nth=0');
      if (await p.isHidden('.ad-card')) throw new Error('picture card did not open');
      return 'turn a page, lightbox, picture card';
  } },
  { url: '/templates/switchback/', name: 'switchback', check: async p => {
      const n = await p.locator('.sb-item').count();
      if (n < 20) throw new Error('only ' + n + ' events');
      await p.click('.tl-chip >> nth=0');
      const m = await p.locator('.sb-item').count();
      if (m >= n) throw new Error('filter did not hide anything');
      await p.click('.sb-play');
      await p.waitForTimeout(300);
      if (await p.locator('.sb-item.on').count() !== 1) throw new Error('story mode did not open an event');
      await p.click('.sb-play');
      return n + ' events, filter, story mode';
  } },
  { url: '/templates/swimlane/', name: 'swimlane', check: async p => {
      await p.click('.sl-stage .ev >> nth=0');
      if (await p.isHidden('.sl-detail')) throw new Error('detail panel did not open');
      const before = await p.evaluate(() => window.timeline.view.slice());
      await p.click('[data-z="in"]');
      const after = await p.evaluate(() => window.timeline.view.slice());
      if (!(after[1] - after[0] < before[1] - before[0])) throw new Error('zoom did not narrow the view');
      await p.click('.sl-detail [data-n="1"]');
      return 'open detail, zoom, next';
  } },
  { url: '/templates/roadmap/', name: 'roadmap', check: async p => {
      const before = await p.evaluate(() => window.timeline._finish());
      // three weeks is more than the plan's slack, so the finish must move
      await p.focus('.rm-bar[data-id="data"]');
      for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight');
      const after = await p.evaluate(() => window.timeline._finish());
      if (!(after > before)) throw new Error('finish did not move after slipping a task on the critical path');
      const msg = await p.textContent('.rm-msg');
      if (!/moves the finish/.test(msg)) throw new Error('no plain-language result: ' + msg);
      return 'slip a task, dependants and finish move';
  } },
  { url: '/templates/waypath/', name: 'waypath', check: async p => {
      await p.click('.wp-stop >> nth=2');
      if (!/Stop 3 of 6/.test(await p.textContent('.wp-card'))) throw new Error('stop 3 did not open');
      for (const s of ['cycle', 'steps', 'road']) { await p.click('[data-s="' + s + '"]'); if (await p.locator('.wp-stop').count() !== 6) throw new Error(s + ' lost stops'); }
      return 'reveal a stop, three shapes';
  } },
  { url: '/templates/stagepath/', name: 'stagepath', check: async p => {
      if (await p.locator('.sp-stage').count() !== 8) throw new Error('expected 8 stages');
      if (await p.locator('.sp-seg').count() !== 6) throw new Error('the bar should have the 6 counted steps');
      await p.waitForFunction(() => document.querySelector('.sp-num').textContent === '206', null, { timeout: 5000 });
      await p.click('.sp-chip[data-holder="TLTB"]');
      if (await p.getAttribute('.sp-chip[data-holder="TLTB"]', 'aria-pressed') !== 'true') throw new Error('holder chip not pressed');
      if (await p.locator('.sp-stage.sp-on').count() !== 4) throw new Error('TLTB should hold 4 stages');
      await p.waitForTimeout(350);
      const dim = await p.evaluate(() => [...document.querySelectorAll('.sp-stage')].map(c => +getComputedStyle(c).opacity));
      if (dim[2] > 0.5 || dim[1] < 0.99) throw new Error('stages of other holders did not dim: ' + dim.join(','));
      if (!/TLTB.*holds 4 of 8/.test(await p.textContent('#out'))) throw new Error('filter event did not report');
      await p.focus('.sp-chip[data-holder="TLTB"]'); await p.keyboard.press('Enter');
      if (await p.locator('.sp-stage.sp-on').count() !== 0 || await p.getAttribute('.sp-chip[data-holder="TLTB"]', 'aria-pressed') !== 'false') throw new Error('pressing the chip again did not clear it');
      // Observe the brief highlight in the page, even if the test runner stalls after the click.
      await p.evaluate(() => {
        const stage = document.querySelector('.sp-stage[data-id="survey"]');
        const observer = new MutationObserver(() => {
          if (stage.classList.contains('sp-flash')) {
            observer.disconnect();
            stage.dataset.sawFlash = 'true';
          }
        });
        observer.observe(stage, { attributes: true, attributeFilter: ['class'] });
      });
      await p.click('.sp-seg[data-go="survey"]');
      await p.waitForSelector('.sp-stage[data-id="survey"][data-saw-flash="true"]', { state: 'attached', timeout: 5000 });
      if (!/Survey.*usual 60 days/.test(await p.textContent('#out'))) throw new Error('open event did not report');
      const same = await p.evaluate(async () => {
        const css = (await (await fetch('/v1/stagepath.css')).text()).replace(/\r\n/g, '\n').replace(/^\/\*[\s\S]*?\*\/\n/, '').trim();
        return css === window.Stagepath.css.replace(/\r\n/g, '\n').trim() && document.querySelectorAll('#sp-style').length === 1;
      });
      if (!same) throw new Error('v1/stagepath.css and the CSS inside stagepath.js differ');
      return '8 stages, total 206, filter by holder (mouse and keyboard), bar jumps to a stage, CSS file matches';
  } },
  { url: '/templates/rankrace/', name: 'rankrace', check: async p => {
      for (const at of [0, 3.5, 7]) { // no amount may cover a name or a bar, or run off the end
        await p.evaluate(i => window.timeline.seek(i), at); await p.waitForTimeout(500);
        const clash = await p.evaluate(() => [...document.querySelectorAll('.rr-row:not(.out)')].filter(r => {
          const box = c => r.querySelector(c).getBoundingClientRect(), v = box('.rr-val');
          return v.left < box('.rr-name').right || v.left < box('.rr-fill').right || v.right > box('.rr-track').right + 1;
        }).map(r => r.textContent).join());
        if (clash) throw new Error('amounts overlap at ' + at + ': ' + clash);
      }
      await p.evaluate(() => window.timeline.seek(7));
      const note = await p.textContent('.rr-note');
      if (!/leads in Week 8/.test(note)) throw new Error('no leader sentence: ' + note);
      const first = await p.evaluate(() => [...document.querySelectorAll('.rr-row')].find(r => r.style.transform === 'translateY(0px)').textContent);
      if (!/Yaqona/.test(first)) throw new Error('wrong leader at the end: ' + first);
      await p.click('.rr-play'); await p.waitForTimeout(300); await p.click('.rr-play');
      return 'scrub to the end, leader correct, play/pause';
  } },
  { url: '/templates/peoplegrid/', name: 'peoplegrid', check: async p => {
      const n = await p.locator('.pg-u').count();
      if (n !== 109) throw new Error(n + ' squares, expected 109');
      const before = await p.evaluate(() => document.querySelectorAll('.pg-u')[108].style.transform);
      await p.click('[data-v="bars"]');
      const after = await p.evaluate(() => document.querySelectorAll('.pg-u')[108].style.transform);
      if (before === after) throw new Error('squares did not move');
      await p.click('.pg-key[data-g="maths"]');
      if (!/36 chapters/.test(await p.textContent('.pg-note'))) throw new Error('maths share sentence missing');
      return '109 squares regroup, highlight a group';
  } },
  { url: '/templates/guessline/', name: 'guessline', check: async p => {
      const b = await p.locator('.gl-svg').boundingBox();
      await p.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.6);
      await p.mouse.down();
      for (let k = 1; k <= 12; k++) await p.mouse.move(b.x + b.width * (0.4 + 0.6 * k / 12), b.y + b.height * (0.6 - 0.35 * k / 12));
      await p.mouse.up();
      if (await p.isDisabled('.gl-show')) throw new Error('drawing did not complete the guess');
      await p.click('.gl-show');
      await p.waitForFunction(() => /Score/.test(document.querySelector('.gl-note').textContent), null, { timeout: 4000 });
      return 'draw a guess, reveal, score';
  } },
  { url: '/templates/flowbank/', name: 'flowbank', check: async p => {
      const n = await p.locator('.fb-link').count();
      if (n !== 9) throw new Error(n + ' flows, expected 9');
      await p.focus('.fb-node[data-i="0"]'); await p.keyboard.press('Enter');
      if (!/Biggest share goes to/.test(await p.textContent('.fb-note'))) throw new Error('node sentence missing');
      return '9 flows, follow a node';
  } },
  { url: '/templates/ledger/', name: 'ledger', check: async p => {
      if (await p.locator('tr.lg-row').count() !== 40) throw new Error('expected 40 courses');
      await p.fill('.lg-tools input', 'money');
      const m = await p.locator('tr.lg-row').count();
      if (m < 2 || m >= 40) throw new Error('search returned ' + m);
      await p.click('tr.lg-row >> nth=0');
      if (await p.locator('tr.lg-detail').count() !== 1) throw new Error('row did not open');
      await p.click('th button[data-c="course"]');
      return 'search, open a row, sort';
  } },
  { url: '/templates/storyscroll/', name: 'storyscroll', check: async p => {
      await p.locator('.ss-step[data-i="1"]').scrollIntoViewIfNeeded();
      await p.evaluate(() => document.querySelector('.ss-step[data-i="1"]').scrollIntoView({ block: 'center' }));
      await p.waitForFunction(() => document.querySelector('.ss-step.on') && +document.querySelector('.ss-step.on').dataset.i === 1, null, { timeout: 4000 });
      const first = await p.evaluate(() => document.querySelector('.ss-graphic svg text').childNodes[0].nodeValue);
      if (first !== 'Maths & Money') throw new Error('chart not re-sorted for step 2: ' + first);
      return 'scroll to step 2, chart re-sorts';
  } },
  ...['rbf-sandbox-settlement-flow', 'sota-kece-community-pulse', 'pacific-backhaul-node-map', 'debt-freedom-trajectory'].map(id => ({
    url: '/templates/' + id + '/', name: id, check: async p => {
      await p.waitForSelector('#stage svg');
      const first = (await p.$$('#fields input'))[0];
      await first.fill('Test value 4321');
      await p.waitForFunction(() => document.querySelector('#stage svg').textContent.includes('4321'), null, { timeout: 4000 });
      await p.click('#theme [data-v="light"]');
      const bg = await p.evaluate(() => document.querySelector('#stage svg rect').getAttribute('fill'));
      if (bg !== '#F8FAFC') throw new Error('light theme not applied: ' + bg);
      await p.click('#variant [data-v="card"]');
      const vb = await p.evaluate(() => document.querySelector('#stage svg').getAttribute('viewBox'));
      if (vb !== '0 0 1200 630') throw new Error('share card viewBox ' + vb);
      const size = await p.evaluate(() => window.card.toPNG({ scale: 1 }).then(b => b.size));
      if (size < 5000) throw new Error('PNG export too small: ' + size);
      return 'edit value, light theme, share card, PNG ' + Math.round(size / 1024) + ' KB';
    }
  }))
];

// 3. strict style policy: one template from every family file, mounted through the loader on a page whose
//    Content-Security-Policy has no 'unsafe-inline' for styles (the CSS comes from v1/<file>.css instead)
const STRICT = (() => {
  const picks = [], seen = new Set();
  for (const t of catalog.templates) {
    if (seen.has(t.file)) continue;
    const demo = path.join(ROOT, 'templates', t.id, 'index.html');
    if (!fs.existsSync(demo)) continue;
    const html = fs.readFileSync(demo, 'utf8'), d = html.match(/window\.([A-Z0-9_]+_DATA)\b/), src = html.match(/<script src="(\/templates\/[^"]+\/sample-data\.js)"/);
    if (!d || !src) continue;
    seen.add(t.file); picks.push({ id: t.id, file: t.file, data: d[1], src: src[1] });
  }
  // templates whose demos need no data file (the signal cards fill in their own defaults)
  for (const t of catalog.templates) if (!seen.has(t.file)) { seen.add(t.file); picks.push({ id: t.id, file: t.file, data: null, src: null }); }
  return picks;
})();
const STRICT_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'";
const STRICT_HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Strict style policy</title></head><body>' +
  '<main id="root"></main><script src="/v1/dimau-infographics.js"></script>' + [...new Set(STRICT.map(x => x.src).filter(Boolean))].map(s => '<script src="' + s + '"></script>').join('') + '<script src="/__strict/run.js"></script></body></html>';
const STRICT_JS = 'window.__picks = ' + JSON.stringify(STRICT.map(({ id, file, data }) => ({ id, file, data }))) + ';\n' +
  "DimauInfographics.brand('fiji-navigate'); window.__done = Promise.all(window.__picks.map(function (p) { var d = document.createElement('section'); d.id = 'm-' + p.id; d.className = 'strict-box'; d.style.minHeight = '480px'; document.getElementById('root').appendChild(d);" +
  " return DimauInfographics.mount(d, { template: p.id, data: (p.data && window[p.data]) || {} }).then(function () { return null; }, function (e) { return p.id + ': ' + e.message; }); }));\n";

// The one drawn address, answered by the real Worker code with the files of public/ behind it
let worker;
async function chartPicture(req, res) {
  worker ||= (await import('../cloudflare/worker.js')).default;
  const env = { ASSETS: { fetch: async u => new Response(fs.readFileSync(path.join(ROOT, new URL(u).pathname))) } };
  const r = await worker.fetch(new Request('http://127.0.0.1' + req.url), env, { waitUntil() {} });
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
}
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/v1/chart.png')) { chartPicture(req, res).catch(e => { res.writeHead(500); res.end(e.stack); }); return; }
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__strict/') { res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Content-Security-Policy': STRICT_CSP }); res.end(STRICT_HTML); return; }
  if (u === '/__strict/run.js') { res.writeHead(200, { 'Content-Type': TYPES['.js'] }); res.end(STRICT_JS); return; }
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  for (const vp of [{ name: 'desktop', width: 1360, height: 860 }, { name: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    console.log('\n' + vp.name);
    for (const pg of PAGES) {
      if (ONLY && !ONLY.test(pg.name)) continue;
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, deviceScaleFactor: 1, serviceWorkers: 'block' });
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', e => errs.push(e.message));
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
      // outside services (fonts, shared Dimau footer, Workbox) are not needed for these checks
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      try {
        await p.goto(base + pg.url, { waitUntil: 'load', timeout: pg.name === 'library' ? 150000 : 30000 });
        await p.waitForTimeout(700);
        const what = await pg.check(p);
        const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (over > 1) throw new Error('page scrolls sideways by ' + over + 'px');
        if (errs.length) throw new Error('page errors: ' + errs.join(' | '));
        pass(pg.name + ': ' + what);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, vp.name + '-' + pg.name + '.png'), fullPage: vp.name === 'phone' });
      } catch (e) {
        fail(pg.name + ' (' + vp.name + '): ' + e.message);
      }
      await ctx.close();
    }
  }
  console.log('\nstrict style policy');
  {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Content Security Policy|Failed to load resource|ERR_|net::/.test(m.text())) errs.push(m.text()); });
    try {
      await p.goto(base + '/__strict/', { waitUntil: 'load' });
      const bad = (await p.evaluate(() => window.__done)).filter(Boolean);
      if (bad.length) throw new Error('mount failed: ' + bad.join(' | '));
      await p.waitForTimeout(800);
      const r = await p.evaluate(() => {
        const ls = [...document.querySelectorAll('link[rel=stylesheet][id$="-style"]')];
        const out = { strict: DimauInfographics.strictStyles(), styleEls: document.querySelectorAll('style').length, links: ls.length, empty: ls.filter(l => { try { return !l.sheet || !l.sheet.cssRules.length; } catch (e) { return true; } }).map(l => l.id), small: [], unapplied: [] };
        document.querySelectorAll('.strict-box').forEach(b => {
          if (b.querySelectorAll('*').length < 5) out.small.push(b.id);
          b.querySelectorAll('[style]').forEach(n => { if ((n.getAttribute('style') || '').trim() && n.style.length === 0) out.unapplied.push(b.id + ' ' + n.tagName.toLowerCase() + '[style="' + n.getAttribute('style').slice(0, 40) + '"]'); });
        });
        return out;
      });
      if (!r.strict) throw new Error('the loader did not notice the strict policy');
      if (r.styleEls) throw new Error(r.styleEls + ' <style> element(s) were added; under a strict policy the CSS must come from linked files');
      if (r.links !== STRICT.length) throw new Error('expected ' + STRICT.length + ' linked family stylesheets, found ' + r.links);
      const worn = await p.evaluate(() => [...document.querySelectorAll('.strict-box')].filter(b => { const m = b.querySelector('.di-brand'); return !m || getComputedStyle(m).display !== 'flex' || !b.style.getPropertyValue('--di-s1'); }).map(b => b.id)); if (worn.length) throw new Error('no brand on: ' + worn.join(', '));
      if (r.empty.length) throw new Error('stylesheet did not load: ' + r.empty.join(', '));
      if (r.small.length) throw new Error('did not draw: ' + r.small.join(', '));
      if (r.unapplied.length) throw new Error(r.unapplied.length + ' inline style(s) not applied, e.g. ' + r.unapplied.slice(0, 3).join('; '));
      if (errs.length) throw new Error('page errors: ' + errs.join(' | '));
      pass(STRICT.length + ' family files mounted under style-src \'self\': CSS linked, no <style> added, every inline style applied');
    } catch (e) { fail('strict style policy: ' + e.message); }
    // each linked .css must match what the script itself would inject
    try {
      const diff = [];
      for (const pk of STRICT) {
        const pg2 = await ctx.newPage();
        await pg2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        await pg2.goto(base + '/templates/' + pk.id + '/', { waitUntil: 'load' });
        const same = await pg2.evaluate(async f => {
          const src = await (await fetch('/v1/' + f)).text(), m = src.match(/getElementById\('([a-z]+-style)'\)/);
          const el = m && document.getElementById(m[1]);
          if (!el || el.tagName !== 'STYLE') return 'no <style id=' + (m && m[1]) + '> on the demo page';
          const css = (await (await fetch('/v1/' + f.replace(/\.js$/, '.css'))).text()).replace(/\r\n/g, '\n').replace(/^\/\*[\s\S]*?\*\/\n/, '').trim();
          return css === el.textContent.replace(/\r\n/g, '\n').trim() ? '' : 'differs';
        }, pk.file);
        if (same) diff.push(pk.file.replace('.js', '.css') + ' ' + same);
        await pg2.close();
      }
      if (diff.length) throw new Error(diff.join('; ') + ' — run: node scripts/build-css.cjs');
      pass('every v1/<file>.css matches the CSS its script injects');
    } catch (e) { fail('css copies: ' + e.message); }
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(failures.length ? '\n' + failures.length + ' check(s) failed' : '\nAll checks passed');
  process.exit(failures.length ? 1 : 0);
})();
