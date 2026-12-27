// /api/v1/chart.png: the address is read strictly, the picture is a sound PNG with everything inside its edges,
// and every other address still goes to the files. Run: node --test tests/chart-picture.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crc32, inflateSync } from 'node:zlib';
import { ChartError, HEIGHT, WIDTH, drawChart, readChart, readFont, ticks } from '../cloudflare/chart-picture.js';
import ts from 'typescript';
import worker from '../cloudflare/worker.js';

const file = p => fs.readFileSync(new URL('../public' + p, import.meta.url));
const font = n => { const b = file('/fonts/' + n); return readFont(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const fonts = { regular: font('Inter_400Regular.ttf'), bold: font('Inter_700Bold.ttf') };
const read = o => readChart(new URLSearchParams(o));
const ok = { title: 'Mangoes', labels: 'Mon|Tue|Wed', values: '12|18|9' };

function decode(png) {
  const b = Buffer.from(png), parts = {};
  assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  for (let o = 8; o < b.length;) {
    const n = b.readUInt32BE(o), body = b.subarray(o + 4, o + 8 + n);
    assert.equal(b.readUInt32BE(o + 8 + n), crc32(body), 'checksum');
    parts[body.toString('latin1', 0, 4)] = body.subarray(4); o += n + 12;
  }
  assert.equal(parts.IHDR.readUInt32BE(0), WIDTH); assert.equal(parts.IHDR.readUInt32BE(4), HEIGHT);
  const rows = inflateSync(parts.IDAT);
  assert.equal(rows.length, (WIDTH + 1) * HEIGHT);
  const at = (x, y) => { const i = rows[y * (WIDTH + 1) + 1 + x] * 3; assert.ok(i < parts.PLTE.length); return parts.PLTE.subarray(i, i + 3).toString('hex'); };
  return { at, count: hex => { let n = 0; for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) if (at(x, y) === hex) n++; return n; } };
}

test('reads figures as they were written', () => {
  const c = read({ ...ok, labels: 'Suva, Fiji|Ba|Nadi|Labasa', values: '1,200|007.50|-3|-0', unit: 'FJ$' });
  assert.deepEqual(c.points.map(p => p.value), [1200, 7.5, -3, 0]);
  assert.deepEqual(c.points.map(p => p.text), ['FJ$1,200', 'FJ$7.50', '\u2212FJ$3', 'FJ$0']);
  assert.equal(read({ ...ok, unit: '%' }).points[0].text, '12%');
  assert.equal(read({ ...ok, unit: 'kg' }).points[0].text, '12 kg');
  assert.equal(c.type, 'bar'); assert.equal(c.theme, 'dark');
});

test('refuses what it cannot draw truthfully, in words', () => {
  const bad = (o, words) => assert.throws(() => read(o), e => e instanceof ChartError && words.test(e.message), JSON.stringify(o).slice(0, 90));
  bad({ labels: 'a', values: '1' }, /title/);
  bad({ ...ok, title: '\u202e\u0000 ' }, /title/);
  bad({ ...ok, labels: '' }, /labels/);
  bad({ ...ok, values: '12|18' }, /3 labels and 2 values/);
  bad({ ...ok, labels: 'a,b', values: '1,200,5' }, /put \|/);
  bad({ ...ok, values: '12||9' }, /"Tue" is empty/);
  bad({ ...ok, labels: 'Mon||Wed' }, /Label 2/);
  for (const v of ['NaN', 'Infinity', '1e9', '0x10', '$5', '1.2.3', '.', '-', '--1', '1,20', '५']) bad({ ...ok, values: `12|${v}|9` }, /not a plain number/);
  bad({ ...ok, values: '12|1234567890123456|9' }, /too many digits/); bad({ ...ok, values: '12|0.0000001|9' }, /too many digits/);
  bad({ ...ok, type: 'pie' }, /bar or line/); bad({ ...ok, type: 'constructor' }, /bar or line/);
  bad({ ...ok, theme: '__proto__' }, /dark or light/);
  bad({ ...ok, titel: 'x' }, /"titel" is not known/);
  bad({ ...ok, title: 'x'.repeat(91) }, /too long/); bad({ ...ok, unit: 'x'.repeat(11) }, /too long/); bad({ ...ok, source: 'x'.repeat(91) }, /too long/);
  bad({ ...ok, labels: 'x'.repeat(33) + '|b|c' }, /Label 1 is too long/);
  bad({ ...ok, labels: Array(13).fill('a').join('|'), values: Array(13).fill(1).join('|') }, /up to 12/);
  bad({ ...ok, type: 'line', labels: Array(61).fill('a').join('|'), values: Array(61).fill(1).join('|') }, /up to 60/);
  bad({ ...ok, type: 'line', labels: 'a', values: '1' }, /at least two/);
  assert.throws(() => readChart(new URLSearchParams('title=a&title=b&labels=a&values=1')), /twice/);
});

test('refuses letters the font does not have', async () => {
  for (const o of [{ title: 'Mangoes \u{1F96D}' }, { labels: 'Mon|\u5468\u4e8c|Wed' }, { source: '\u0938\u0941\u0935\u093e' }]) await assert.rejects(drawChart(read({ ...ok, ...o }), fonts), /cannot be drawn/);
  await drawChart(read({ ...ok, title: 'S\u00e3o \u2014 cafe\u0301 \u0101 \u20b9' }), fonts);
});

test('bars are as long as their figures, from 0', async () => {
  const pic = decode(await drawChart(read({ title: 'T', labels: 'a|b|c|d', values: '100|50|0|-50' }), fonts));
  const run = hex => { const out = []; for (let y = 60; y < HEIGHT; y++) { let n = 0; for (let x = 0; x < WIDTH; x++) if (pic.at(x, y) === hex) n++; out.push(n); } return out; };
  const up = [...new Set(run('38bdf8'))].sort((a, b) => b - a), down = Math.max(...run('ff8a66'));
  const half = up.find(n => n < up[0] * 0.6);
  assert.ok(Math.abs(half / up[0] - 0.5) < 0.01, half + ' of ' + up[0]);
  assert.ok(Math.abs(down / up[0] - 0.5) < 0.01, down + ' of ' + up[0]);
});

test('the longest things allowed stay inside the picture, in both kinds and themes', async () => {
  const W = 'W'.repeat(90), big = i => (i % 2 ? '-' : '') + '999999999999.999';
  for (const type of ['bar', 'line']) for (const theme of ['dark', 'light']) {
    const n = type === 'bar' ? 12 : 60;
    const pic = decode(await drawChart(read({ type, theme, title: W, unit: 'W'.repeat(10), source: W, labels: Array(n).fill('W'.repeat(32)).join('|'), values: Array.from({ length: n }, (_, i) => big(i)).join('|') }), fonts));
    const bg = theme === 'dark' ? '0b1f33' : 'ffffff';
    for (let y = 12; y < HEIGHT; y++) for (const x of [10, 40, WIDTH - 40, WIDTH - 10]) assert.equal(pic.at(x, y), bg, `${type} ${theme} ${x},${y}`);
    for (let x = 0; x < WIDTH; x++) assert.equal(pic.at(x, HEIGHT - 8), bg);
  }
});

test('odd but true figures draw', async () => {
  for (const values of ['0|0|0', '5|5|5', '-1|-2|-3', '0.000001|0.000002|0.000001', '999999999999999|1|0', '999999999999999|999999999999998|999999999999999', '9.000001|9.000002|9.000001', '0|0|0.1']) for (const type of ['bar', 'line']) {
    const pic = decode(await drawChart(read({ ...ok, type, values }), fonts));
    assert.ok(pic.count('f2f9ff') > 500, type + ' ' + values);
  }
});

test('the scale beside a line is round and takes in every value', () => {
  assert.deepEqual(ticks(0, 24).list, [0, 10, 20, 30]);
  assert.deepEqual(ticks(11.04, 13.22).list, [11, 12, 13, 14]);
  for (const [a, b] of [[0, 1], [-9, -1], [3, 3], [0, 0], [-7, -7], [0.1, 0.3], [1e14, 1e14 + 3], [-1e12, 1e12], [0, 0.000003]]) {
    const { list } = ticks(a, b);
    assert.ok(list[0] <= a && list.at(-1) >= b && list.length >= 2 && list.length <= 8, a + '..' + b + ': ' + list);
    assert.equal(new Set(list).size, list.length);
  }
});

const asked = [];
const env = { ASSETS: { fetch: async r => { const u = new URL(r.url || r); asked.push(u.pathname); return u.pathname.startsWith('/fonts/') ? new Response(file(u.pathname)) : new Response('file', { status: 404 }); } } };
const go = (path, init, e = env) => worker.fetch(new Request('https://infographics.dimau-fintech.com' + path, init), e, { waitUntil() {} });
const GOOD = '/api/v1/chart.png?' + new URLSearchParams(ok);

test('a font that does not come is an honest 500 and is asked for again next time', async t => {
  t.mock.method(console, 'error', () => {});
  const down = await go(GOOD, {}, { ASSETS: { fetch: async () => new Response('', { status: 503 }) } });
  assert.equal(down.status, 500); assert.equal(down.headers.get('cache-control'), 'no-store');
  assert.equal((await go(GOOD)).status, 200);
});

test('the Worker answers its one address and leaves the rest to the files', async () => {
  const r = await go(GOOD);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.equal(r.headers.get('cross-origin-resource-policy'), 'cross-origin');
  assert.match(r.headers.get('cache-control'), /public/);
  decode(await r.arrayBuffer());
  const wrong = await go('/api/v1/chart.png?title=%3Cscript%3E&labels=a&values=x');
  assert.equal(wrong.status, 400); assert.match(wrong.headers.get('content-type'), /^text\/plain/); assert.equal(wrong.headers.get('cache-control'), 'no-store'); assert.equal(wrong.headers.get('x-content-type-options'), 'nosniff');
  const long = n => '/api/v1/chart.png?' + 'a'.repeat(n);
  assert.equal((await go(long(3000))).status, 400); // read, and refused for what it says
  assert.equal((await go(long(3001))).status, 414);
  assert.equal((await go(GOOD, { method: 'POST', body: 'x' })).status, 405);
  const head = await go(GOOD, { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal((await head.arrayBuffer()).byteLength, 0);
  asked.length = 0;
  assert.equal((await go('/nothing')).status, 404); assert.equal((await go('/api/v1/render/x')).status, 404);
  assert.deepEqual(asked, ['/nothing', '/api/v1/render/x']);
});

test('files are answered before the Worker', () => {
  const { config: conf } = ts.parseConfigFileTextToJson('wrangler.jsonc', fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(conf.main, 'cloudflare/worker.js');
  assert.deepEqual(conf.assets, { directory: './public', binding: 'ASSETS', not_found_handling: 'none' });
  assert.ok(!fs.existsSync(new URL('../public/api', import.meta.url)));
});

// Red Team, 27 Dec 2026: parts that were right but that no test would have missed.
test('bars that are all above 0 still start at 0', async () => {
  const pic = decode(await drawChart(read({ title: 'T', labels: 'a|b', values: '100|50' }), fonts)), runs = [];
  for (let y = 60; y < HEIGHT; y++) { let n = 0; for (let x = 0; x < WIDTH; x++) if (pic.at(x, y) === '38bdf8') n++; runs.push(n); }
  const long = Math.max(...runs), half = Math.max(...runs.filter(n => n < long * 0.8));
  assert.ok(Math.abs(half / long - 0.5) < 0.01, half + ' of ' + long);
});

test('a line stands at the height of its figures, evenly spaced', async () => {
  const pic = decode(await drawChart(read({ type: 'line', title: 'T', labels: 'a|b|c', values: '0|20|10' }), fonts));
  const dots = []; // every dot in the colour of the line, below the band at the top
  for (let y = 12; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) if (pic.at(x, y) === '38bdf8') dots.push([x, y]);
  const xs = dots.map(d => d[0]), left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...dots.map(d => d[1]));
  const height = side => { const ys = dots.filter(d => d[0] === side).map(d => d[1]); return ys.reduce((a, b) => a + b, 0) / ys.length; };
  const peak = dots.filter(d => d[1] === top).map(d => d[0]), first = height(left), last = height(right), high = top + 7; // a mark is 7 dots round its middle
  assert.ok(first - high > 250, 'the figures use the height of the picture: ' + (first - high));
  assert.ok(Math.abs((first - last) / (first - high) - 0.5) < 0.02, `10 is half way from 0 to 20: ${first} ${last} ${high}`);
  assert.ok(Math.abs((peak[0] + peak.at(-1)) / 2 - (left + right) / 2) < 2, 'the middle point is in the middle');
});

test('a long line ends with its last figure and names points along the way', async () => {
  const long = first => read({ type: 'line', title: 'T', labels: Array.from({ length: 13 }, (_, i) => 'P' + i).join('|'), values: first + '|0|9|3|3|3|3|3|3|3|3|3|5' });
  const one = decode(await drawChart(long(1), fonts)), two = decode(await drawChart(long(8), fonts));
  let ink = 0;
  for (let y = 100; y < HEIGHT; y++) for (let x = 1118; x < WIDTH; x++) { assert.equal(one.at(x, y), two.at(x, y), 'the figure at the end follows the first value'); if (one.at(x, y) === 'f2f9ff') ink++; }
  assert.ok(ink > 40, 'the last figure is written');
  let names = 0;
  for (let y = 566; y < 590; y++) for (let x = 400; x < 800; x++) if (one.at(x, y) === 'a9c3d8') names++;
  assert.ok(names > 100, 'names between the first and the last');
});

test('a kept picture is given only for its own address, and a refusal is not kept', async t => {
  const kept = new Map(), before = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: { match: async k => kept.get(k.url)?.clone(), put: async (k, r) => { kept.set(k.url, r); } } } });
  t.after(() => { if (before) Object.defineProperty(globalThis, 'caches', before); else delete globalThis.caches; });
  const bytes = async path => Buffer.from(await (await go(path)).arrayBuffer()).toString('base64'), other = GOOD.replace('18', '19');
  const a = await bytes(GOOD), b = await bytes(other);
  assert.notEqual(a, b); assert.equal(kept.size, 2);
  assert.equal(await bytes(GOOD), a); assert.equal(await bytes(other), b); assert.equal(kept.size, 2);
  assert.equal((await go(GOOD + '&theme=pink')).status, 400); assert.equal(kept.size, 2);
});
