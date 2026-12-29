// The brand kit (public/v1/brand.js): colours that can be read and told apart, whatever an app picks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const load = () => { const w = { document: { currentScript: null, documentElement: {} } }; w.self = w; vm.runInNewContext(fs.readFileSync(new URL('../public/v1/brand.js', import.meta.url), 'utf8'), w); return w.DimauBrand; };
const B = load(), PAPER = { light: '#ffffff', dark: '#10202f' };
const parts = t => Array.from({ length: 12 }, (_, i) => t['--di-s' + (i + 1)]);
function sound(kit, name) {
  for (const mode of ['light', 'dark']) {
    const t = B.look(kit, mode), s = parts(t);
    assert.ok(B.contrast(t['--di-accent'], PAPER[mode]) >= 4.5, `${name} ${mode}: buttons and links ${t['--di-accent']}`);
    s.forEach((c, i) => { assert.match(c, /^#[0-9a-f]{6}$/); assert.ok(B.contrast(c, PAPER[mode]) >= 2.95, `${name} ${mode}: colour ${i + 1} ${c} is too faint`); });
    s.slice(0, 8).forEach((c, i) => assert.ok(B.contrast(c, '#ffffff') >= 3, `${name} ${mode}: white lettering on ${c}`));
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert.ok(B.apart(s[i], s[j]) >= 0.055, `${name} ${mode}: ${s[i]} and ${s[j]} look alike`);
  }
}
test('every app kit is complete, readable and has its logo here', () => {
  assert.equal(B.kits.length, 8);
  for (const id of B.kits) { const k = B.kit(id); sound(id, id); for (const p of ['name', 'main', 'second', 'third', 'heading', 'body']) assert.ok(k[p], id + ' ' + p); assert.ok(fs.statSync(new URL('../public' + k.logo, import.meta.url)).size > 500); }
});
test('hard colours an app might pick are still readable', () => {
  for (const main of ['#ffffff', '#000000', '#ffff00', '#808080', '#ff0000', '#00ff00', '#0000ff', '#87ceeb', '#111111', '#fefefe']) { sound({ main }, main); sound({ main, second: main, third: main }, main + ' three times'); }
});
test('a colour that is already bright and readable is not touched', () => { assert.equal(B.look('fiji-tap', 'light')['--di-s1'], '#0a84ff'); });
test('no dark or murky colours, even when an app picks one', () => {
  const hsl = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b); return { bright: hi, rich: hi ? (hi - lo) / hi : 0 }; };
  for (const kit of [...B.kits, { main: '#012169', second: '#7b1f3a', third: '#124a49' }]) for (const mode of ['light', 'dark']) parts(B.look(kit, mode)).slice(0, 8).forEach((c, i) => { const v = hsl(c); assert.ok(v.bright >= 0.6 && v.rich >= 0.45, `${kit.id || kit} ${mode}: colour ${i + 1} ${c} is dull`); });
});
test('only safe values are taken from a kit', () => {
  const k = B.kit({ name: 'x'.repeat(200), main: 'red;}', second: '#abc', logo: 'javascript:alert(1)', heading: 'A;} body{display:none', body: 'Manrope, sans-serif' });
  assert.equal(k.main, null); assert.equal(k.second, '#aabbcc'); assert.equal(k.logo, ''); assert.equal(k.heading, ''); assert.equal(k.name.length, 60); assert.equal(k.body, 'Manrope, sans-serif');
  for (const bad of ['//evil.example/x.png', 'data:text/html,x', 'http://evil.example/x.png']) assert.equal(B.kit({ main: '#123456', logo: bad }).logo, '');
  for (const good of ['/logo.png', './logo.png', 'https://a.example/x.png', 'data:image/png;base64,AAAA']) assert.equal(B.kit({ main: '#123456', logo: good }).logo, good);
  assert.equal(B.kit({}), null); assert.equal(B.kit(null), null); assert.throws(() => B.kit('nobody'), /no brand called/); assert.throws(() => B.kit('constructor'), /no brand called/);
});
test('a kit without a main colour still uses its others, and one with only a name or fonts changes no colours', () => {
  assert.equal(B.look({ second: '#0a84ff' }, 'light')['--di-s1'], '#0a84ff');
  assert.equal(B.look({ name: 'x', body: 'Manrope' }, 'light')['--di-s1'], undefined);
});
