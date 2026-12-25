// Reading a PDF in the Story studio: in today's browser, in one from before 2024 (made by taking the newer function away),
// in one too old for the PDF reader, and with the line lost and back.
// Run: python3 -m http.server 8091 -d public &  then  node tests/story-pdf.cjs   (CHROME_PATH tries another Chrome)
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091';
function pdf(pages) {
  const parts = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => 4 + i * 2 + ' 0 R').join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  pages.forEach((lines, i) => {
    const text = 'BT /F1 18 Tf 60 760 Td ' + lines.map(l => `(${l}) Tj 0 -30 Td `).join('') + 'ET';
    parts.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${text.length}>>stream\n${text}\nendstream`);
  });
  let out = '%PDF-1.4\n'; const at = parts.map((p, i) => { const o = out.length; out += `${i + 1} 0 obj${p}endobj\n`; return o; }), x = out.length;
  return Buffer.from(out + `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n` + at.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer<</Size ${parts.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`, 'latin1');
}
const market = pdf([['Market takings', 'Dalo 1,240', 'Yaqona 860', 'Total 2,100'], ['Mangoes 40', 'Coconuts 75']]);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const open = async (size = [390, 844], setup) => {
    const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] }, serviceWorkers: 'block' })).newPage();
    p.problems = []; p.on('pageerror', e => p.problems.push(e.message));
    if (setup) await setup(p);
    await p.goto(origin + '/stories/?topic=create'); await p.evaluate(() => { document.getElementById('importer').open = true; });
    return p;
  };
  const read = async (p, buffer, page = 1) => {
    if (buffer) await p.locator('#photo').setInputFiles({ name: 'paper.pdf', mimeType: 'application/pdf', buffer });
    await p.locator('#pageNumber').fill(String(page)); await p.locator('#extract').click();
    await p.waitForFunction(() => !document.getElementById('extract').disabled, null, { timeout: 30000 });
    return p.evaluate(() => [document.getElementById('scanNote').textContent, document.getElementById('draftRows').value, document.getElementById('excluded').textContent]);
  };
  const older = p => p.addInitScript(() => { delete ReadableStream.prototype[Symbol.asyncIterator]; delete ReadableStream.prototype.values; });
  try {
    for (const [name, setup] of [['today', null], ['before 2024', older]]) {
      const p = await open([390, 844], setup);
      let [note, rows, left] = await read(p, market);
      assert.match(note, /^2 candidate rows · 2 lines excluded/, name); assert.equal(rows, 'Dalo\t1240\nYaqona\t860'); assert.equal(left, 'Market takings\nTotal 2,100');
      assert.equal((await read(p, null, 2))[1], 'Mangoes\t40\nCoconuts\t75', name + ': second page');
      assert.match((await read(p, null, 9))[0], /Choose a page within this PDF/, name);
      assert.match((await read(p, Buffer.from('%PDF-1.7 not a pdf')))[0], /Invalid PDF structure/, name);
      assert.equal((await read(p, market))[1], rows, name + ': a good file after a bad one');
      await p.locator('#transfer').click(); await p.locator('#apply').click(); assert.equal(await p.locator('#chart .row').count(), 2, name);
      assert.deepEqual(p.problems, [], name); await p.context().close(); console.log(name, 'passed');
    }
    // A reader this browser cannot parse stands in for an old browser: 'let 1' fails in every one. A reader that is not reached says something else, below.
    for (const size of [[320, 568], [390, 844], [1440, 900]]) {
      const p = await open(size, p => p.route('**/pdf.min.mjs*', r => r.fulfill({ contentType: 'text/javascript', body: 'class A{static{}} let 1;' })));
      const [note] = await read(p, market);
      assert.equal(note, 'Unable to read the document. This browser is too old to read a PDF. Take a photo or a screenshot of the page and choose that here instead.');
      assert.ok(await p.evaluate(() => { const r = document.getElementById('scanNote').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }), 'seen without scrolling at ' + size);
      await p.context().close();
    }
    console.log('too old passed');
    for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
      let lost = true;
      const p = await open([390, 844], p => p.route('**/' + file + '*', r => lost ? r.abort() : r.continue()));
      for (let i = 0; i < 2; i++) assert.equal((await read(p, i ? null : market))[0], 'Unable to read the document. The PDF reader could not load. Check the connection and press Read this page again.', file);
      lost = false; assert.equal((await read(p, null))[1], 'Dalo\t1240\nYaqona\t860', file + ': the line is back, no reload'); await p.context().close();
    }
    console.log('line lost and back passed');
    const p = await open([390, 844], p => p.route('**/pdf.min.mjs*', r => r.fulfill({ contentType: 'text/javascript', body: 'export const GlobalWorkerOptions={},getDocument=()=>({promise:Promise.resolve({numPages:1,getPage:()=>nothing()}),destroy(){}})' })));
    assert.equal((await read(p, market))[0], 'Unable to read the document. Something went wrong inside the PDF reader. Take a photo or a screenshot of the page and choose that here instead.');
    console.log('fault inside the reader passed');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
