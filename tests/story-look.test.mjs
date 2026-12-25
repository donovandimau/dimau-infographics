// Own colours in the Story studio: the sums behind them. Run: node --test tests/story-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const Look = createRequire(import.meta.url)('../public/stories/look.js');
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');

test('a colour code is read exactly or refused', () => {
  for (const [said, got] of [['#0A7D4B', '#0a7d4b'], ['0a7d4b', '#0a7d4b'], ['  #abc ', '#aabbcc'], ['FFF', '#ffffff'], ['#000000', '#000000']]) assert.equal(Look.code(said), got, said);
  for (const said of ['', '#', '#ab', '#abcd', '#abcde', '#0a7d4bff', '##0a7d4b', '#0a7d4g', 'red', 'rgb(1,2,3)', '#fff;}', '#fff"/>', '０a7d4b', null, undefined, 123456, {}, ['#ffffff']]) assert.equal(Look.code(said), null, String(said));
});
test('contrast matches the published figures', () => {
  assert.equal(Look.contrast('#ffffff', '#000000').toFixed(2), '21.00');
  assert.equal(Look.contrast('#777777', '#777777'), 1);
  assert.equal(Look.contrast('#777777', '#ffffff').toFixed(2), '4.48'); // the well-known grey that just fails
  assert.equal(Look.contrast('#767676', '#ffffff').toFixed(2), '4.54'); // and the one that just passes
});
test('words need 4.5 to 1 and bars 3 to 1, checked on each side of the line', () => {
  const on = (ink, bar) => Look.trouble({ ink, bar, bg: '#ffffff' });
  assert.deepEqual(on('#767676', '#000000'), []);
  assert.deepEqual(on('#777777', '#000000'), ['ink']);
  assert.deepEqual(on('#000000', '#949494'), []);
  assert.deepEqual(on('#000000', '#959595'), ['bar']);
  assert.deepEqual(on('#ffff00', '#ffffff'), ['ink', 'bar']);
  assert.deepEqual(Look.trouble(Look.standard), []);
  assert.equal(Look.sentence(Look.standard), '');
});
test('the advice points the right way, and the one-tap repair always works', () => {
  assert.match(Look.sentence({ ink: '#ffff00', bar: '#000000', bg: '#ffffff' }), /^The words .* darker/);
  assert.match(Look.sentence({ ink: '#ffffff', bar: '#101010', bg: '#000000' }), /^The bars .* lighter/);
  const steps = [0, 51, 102, 118, 119, 128, 153, 204, 255].map(n => n.toString(16).padStart(2, '0')), all = [];
  for (const r of steps) for (const g of steps) for (const b of steps) all.push('#' + r + g + b);
  for (const bg of all) for (const other of ['#ffffff', '#000000', '#777777', bg, '#c2472b']) {
    const before = { bar: other, ink: other, bg, font: 'book', total: 'Altogether' }, after = Look.mended(before), s = Look.shades(after);
    assert.deepEqual(Look.trouble(after), [], bg + ' ' + other);
    assert.deepEqual([after.bg, after.font, after.total], [bg, 'book', 'Altogether']);
    assert.ok(Look.contrast(s.soft, bg) >= 4.5 && Look.contrast(after.ink, s.field) >= 4.5 && Look.contrast(s.onBar, after.bar) >= 4.5, 'shades on ' + bg);
  }
  const fine = { bar: '#0a7d4b', ink: '#102a1c', bg: '#ffffff', font: 'plain', total: 'Total' };
  assert.deepEqual(Look.mended(fine), fine, 'colours that can be read are left alone');
  const onlyBar = Look.mended({ ...fine, bar: '#ffee88' });
  assert.equal(onlyBar.ink, fine.ink);
});
test('a look from a file is used whole or not at all', () => {
  const good = { bar: '#0A7D4B', ink: '#102a1c', bg: 'fff', font: 'book', total: ' Altogether ' };
  assert.deepEqual(Look.read(good), { bar: '#0a7d4b', ink: '#102a1c', bg: '#ffffff', font: 'book', total: 'Altogether' });
  assert.equal(Look.read({ ...good, total: '  ' }).total, 'Total');
  assert.deepEqual(Object.keys(Look.read({ ...good, extra: 1 })), ['bar', 'bg', 'ink', 'font', 'total']);
  for (const bad of [null, undefined, 'x', 5, [], {}, { ...good, bar: 'url(x)' }, { ...good, bg: undefined }, { ...good, font: 'Comic' }, { ...good, font: 'constructor' }, { ...good, font: ['book'] }, { ...good, total: 'x'.repeat(31) }, { ...good, total: 'a\nb' }, { ...good, total: 7 }]) assert.equal(Look.read(bad), null, JSON.stringify(bad));
});
test('the page and the saved offline list ask for the same files', () => {
  const page = read('stories/index.html'), sw = read('sw.js');
  for (const name of ['look.js', 'studio.js', 'film.js', 'studio.css']) {
    const tagged = page.match(new RegExp('"(' + name.replace('.', '\\.') + '[^"]*)"'))[1];
    assert.ok(sw.includes("'" + tagged + "'"), tagged);
  }
  assert.ok(page.indexOf('look.js') < page.indexOf('studio.js'));
});
