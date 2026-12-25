// The GIF saved from the Story studio is drawn in the chosen colours, not only the film preview.
// Run: python3 -m http.server 8091 -d public &  then  node tests/story-look-movie.cjs
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const origin = process.env.STORY_ORIGIN || 'http://127.0.0.1:8091';
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto(origin + '/stories/?topic=create'); await p.waitForSelector('#chart .row');
    await p.evaluate(() => { document.querySelector('#importer').open = true; document.querySelector('#gif').closest('details').open = true; });
    for (const [id, v] of [['barCode', '#ff0000'], ['bgCode', '#fff8e7'], ['inkCode', '#112233']]) { await p.fill('#' + id, v); await p.locator('#' + id).blur(); }
    const saved = p.waitForEvent('download', { timeout: 60000 }); await p.click('#gif');
    const gif = fs.readFileSync(await (await saved).path()).toString('base64');
    // Share of each chosen colour on the last frame, allowing for the GIF's smaller set of colours.
    const seen = await p.evaluate(async src => {
      const data = Uint8Array.from(atob(src), c => c.charCodeAt(0)), reader = new ImageDecoder({ data, type: 'image/gif' });
      await reader.tracks.ready;
      const { image } = await reader.decode({ frameIndex: reader.tracks.selectedTrack.frameCount - 1 });
      const c = document.createElement('canvas'); c.width = image.displayWidth; c.height = image.displayHeight;
      const g = c.getContext('2d'); g.drawImage(image, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data, count = { bg: 0, bar: 0, ink: 0 }, want = { bg: [255, 248, 231], bar: [255, 0, 0], ink: [17, 34, 51] };
      for (let i = 0; i < px.length; i += 4) for (const k in want) if (want[k].every((v, n) => Math.abs(px[i + n] - v) < 24)) count[k]++;
      for (const k in count) count[k] /= px.length / 4;
      return count;
    }, gif);
    console.log(seen);
    assert.ok(seen.bg > .5, 'background'); assert.ok(seen.bar > .01, 'bars'); assert.ok(seen.ink > .001, 'words');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
