// No dull colours in the charts: the owner turned them down on 29 December 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const DIR = new URL('../public/v1/', import.meta.url), DULL = ['2f7fd1', 'd9822b', '1fa38a', 'cf4b6a', '8a5cd6', '4a9c3b', 'b8862f', '3b8fa8', 'c2563a', '1f8a5b', '0b6fa4', '7a6bd1', '6a7f2a', 'a04f9a', 'b05a2c'];
test('the old dull colours have not come back', () => { for (const f of fs.readdirSync(DIR).filter(f => /\.(js|css)$/.test(f))) { const s = fs.readFileSync(new URL(f, DIR), 'utf8').toLowerCase(); for (const c of DULL) assert.ok(!s.includes('#' + c), f + ' uses #' + c); assert.ok(!/11, ?111, ?164/.test(s), f + ' still has the old blue for older browsers'); } });
test('every chart palette is bright and can be seen on white', () => {
  const light = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  let n = 0; for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js') && f !== 'stagepath.js' && f !== 'motion.js')) { const m = fs.readFileSync(new URL(f, DIR), 'utf8').match(/const PALETTE = \[([^\]]+)\]/); if (!m) continue; n++;
    for (const c of m[1].match(/#[0-9a-f]{6}/g)) { const p = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hi = Math.max(...p), lo = Math.min(...p); assert.ok(1.05 / (light(c) + 0.05) >= 3, f + ' ' + c + ' is too faint'); assert.ok(hi >= 140 && (hi - lo) / hi >= 0.43, f + ' ' + c + ' is dull'); } }
  assert.ok(n >= 20, 'only ' + n + ' palettes were read');
});
