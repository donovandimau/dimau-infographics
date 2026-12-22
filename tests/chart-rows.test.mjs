// The chart video page must never draw a figure that differs from what was typed. Run: node --test tests/chart-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRows, validate } from '../motion/src/story.js';

test('ordinary rows keep their name and number', () => {
  for (const [row, label, value] of [
    ['Suva, 1,250', 'Suva', 1250], ['A, $1,250.50', 'A', 1250.5], ['A, FJ$1,000', 'A', 1000], ['A, 5%', 'A', 5], ['A, −5', 'A', -5], ['A\t1,250', 'A', 1250],
    ['A, (500)', 'A', -500], ['Net, (500) loss', 'Net', -500], ['A, 5 (est)', 'A', 5], ['1 May, 2026, 40', '1 May, 2026', 40], ['"Jan 5, 2026", 40', 'Jan 5, 2026', 40], ['Suva, Fiji, 12', 'Suva, Fiji', 12], ['10:30, 5', '10:30', 5], ['Room 12, 5', 'Room 12', 5], ['Opens 8:30, 5', 'Opens 8:30', 5], ['A, 5 km', 'A', 5],
  ]) assert.deepEqual(parseRows(row), [{ label, value }], row);
});
test('a row that could be read wrongly is refused, not guessed', () => {
  for (const row of ['A, 12,5', 'A, 1.250,50', 'A, 1,25,000', 'A, 10, 20', 'A, 10%, 5', 'Suva: 12, 5']) assert.throws(() => parseRows(row), /more than one number/, row);
  for (const row of ['A, 5k', 'A, 3 million', 'A, $5m', 'A, FJ$5m', 'A, 5m', 'A, 5 M']) assert.throws(() => parseRows(row), /in full/, row);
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
