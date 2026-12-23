// The chart video page must never draw a figure that differs from what was typed. Run: node --test tests/chart-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { format, parseNumber, parseRows, validate } from '../motion/src/story.js';

test('ordinary rows keep their name and number', () => {
  for (const [row, label, value] of [
    ['Suva, 1,250', 'Suva', 1250], ['A, $1,250.50', 'A', 1250.5], ['A, FJ$1,000', 'A', 1000], ['A, 5%', 'A', 5], ['A, −5', 'A', -5], ['A\u00091,250', 'A', 1250], ['A, 5 km²', 'A', 5], ['A, 5 m²', 'A', 5], ['CO₂, 5', 'CO₂', 5],
    ['A, (500)', 'A', -500], ['Net, (500) loss', 'Net', -500], ['A, 5 (est)', 'A', 5], ['A, (+500)', 'A', 500], ['A, (-500)', 'A', -500], ['A, minus 5', 'A', -5], ['A, 5 kids', 'A', 5], ['A, 5 tonnes', 'A', 5], ['1 May, 2026, 40', '1 May, 2026', 40], ['"Jan 5, 2026", 40', 'Jan 5, 2026', 40], ['Suva, Fiji, 12', 'Suva, Fiji', 12], ['10:30, 5', '10:30', 5], ['Room 12, 5', 'Room 12', 5], ['Opens 8:30, 5', 'Opens 8:30', 5], ['A, 5 km', 'A', 5], ['10:30,120', '10:30', 120], ['Suva:12', 'Suva', 12], ['2020: 45', '2020', 45], ['A, 5 min', 'A', 5], ['A, 5 mm', 'A', 5], ['A, 5 overs', 'A', 5], ['Suva, Fiji\u00095', 'Suva, Fiji', 5], ['Suva, Fiji\u0009$1,250', 'Suva, Fiji', 1250], ['A, minus €60,275 km', 'A', -60275], ['A, USD 5', 'A', 5], ['A, about 1,250', 'A', 1250], ['2020,500', '2020', 500], ['Room 12, 500', 'Room 12', 500], ['"Week 1",250', 'Week 1', 250], ['1 May, 2026,400', '1 May, 2026', 400],
    ['A, \u20135', 'A', -5], ['A, \u20145', 'A', -5], ['A, \u2011 5', 'A', -5], ['A, \uff0d5', 'A', -5],
  ]) assert.deepEqual(parseRows(row), [{ label, value }], row);
});
test('a row that could be read wrongly is refused, not guessed', () => {
  for (const row of ['A, 12,5', 'A, 1.250,50', 'A, 1,25,000', 'A, 10, 20', 'A, 10%, 5', 'Suva: 12, 5']) assert.throws(() => parseRows(row), /more than one number/, row);
  for (const row of ['A, 5k', 'A, 3 million', 'A, $5m', 'A, FJ$5m', 'A, 5m', 'A, 5 M', 'A, 5k people', 'A, 1.5 millions', 'A, $5m loss', 'A, 2 lakh', 'A, (5k)', 'A, 5 cr', 'A, 5 mill', 'A, 5 thou', 'A, 5 dozen', 'A, $M5', 'A, US$bn 5']) assert.throws(() => parseRows(row), /in full/, row);
  for (const row of ['A, <5', 'A, >5', 'A, ≤5', 'A, under 5', 'A, over 5', 'A, 5+', 'A, 5 or more', 'A, 5 negative']) assert.throws(() => parseRows(row), /one exact number/, row);
});
test('a thousands comma is never taken for the gap after the name', () => {
  for (const row of ['Suva 1,250', 'A, approx 1,250', 'A, roughly $1,250', '1,250,300', 'Suva 1,250 people']) assert.throws(() => parseRows(row), /a comma and a space/, row);
  for (const row of ['Suva, Fiji 5', 'Suva, Lami 5']) assert.throws(() => parseRows(row), /write a name/, row);
});
test('an amount that cannot be read exactly is refused, even on the first row', () => {
  for (const row of ['A, 5½', 'A, 5²', 'A, ½', 'A, ٥', 'A, (500', 'A, 500)', 'A, 1 250', 'A, 1.250.000', 'A, 5e3', 'A, 1/2', 'A, 5-10', 'A, ((500)', 'A, (500))', 'A, )500(', 'A, (5)(', '10:30', 'Opens 8:30', 'A, 5:30', 'A, 0,500', 'A, $0,500']) assert.throws(() => parseRows(row + '\nB, 3'), /Line 1: write a name/, row);
  assert.deepEqual(parseRows('\n\nTown, People\nSuva, 3'), [{ label: 'Suva', value: 3 }]);
  for (const heading of ['Town, People', 'CO₂, People', 'Town, CO₂', 'Town, km²', 'Town']) assert.deepEqual(parseRows(heading + '\nSuva, 3'), [{ label: 'Suva', value: 3 }], heading);
});
test('the Big number box reads one number or refuses it', () => {
  for (const [said, value] of [['1,250', 1250], ['1 250 000', 1250000], ['12.5', 12.5], ['-5', -5], ['\u22125', -5], ['\u2013 5', -5], ['.5', 0.5], ['5.', 5], ['+7', 7], ['0', 0], [100, 100]]) assert.equal(parseNumber(said), value, said);
  for (const said of ['12,5', '1 2', '1,2,3', '1.250,5', '0,500', '0x10', '1e5', '$500', '5%', '5k', '-', '.', '٥']) assert.throws(() => parseNumber(said), /on its own/, said);
  assert.throws(() => parseNumber(' '), /needs a number/);
});
test('a small figure is never drawn as nothing', () => {
  const drawn = value => { const c = validate({ cards: [{ type: 'number', value }] }).cards[0]; return format(c.value, c.decimals); };
  for (const [value, text] of [[0.004, '0.004'], [0.001, '0.001'], [-0.0025, '−0.0025'], [1e-7, '0.0000001'], [0.05, '0.05'], [3.14159, '3.14'], [12.5, '12.5'], [1250, '1,250'], [0, '0']]) assert.equal(drawn(value), text);
  assert.throws(() => drawn(1e-12), /too small/);
});
test('a number too long to show exactly is refused', () => {
  assert.throws(() => validate({ cards: [{ type: 'number', value: '12345678901234567890' }] }), /too long/);
  assert.throws(() => validate({ cards: [{ type: 'bar', points: [{ label: 'A', value: 1e20 }] }] }), /too long/);
});
test('the engine can be rebuilt from the lock file on any computer', () => {
  const { packages } = JSON.parse(readFileSync(new URL('../motion/package-lock.json', import.meta.url)));
  for (const [name, p] of Object.entries(packages)) assert.ok(!p.link && !name.startsWith('..'), name + ' points outside the project');
  for (const [name, p] of Object.entries(packages)) if (name) assert.match(p.resolved || '', /^https:\/\/registry\.npmjs\.org\//, name + ' does not come from npm');
});
