// Own colours on the Chart video page: the sums behind them. Run: node --test tests/video-colours.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { THEMES, validate } from '../motion/src/story.js';
const require = createRequire(import.meta.url), V = require('../public/video/colours.js'), Look = require('../public/stories/look.js');
const good = { bar: '#0a7d4b', bg: '#fff8e7', ink: '#112233', font: 'book' };

test('a ring gets eight colours that can be seen and told apart, on any background', () => {
  const steps = [0, 51, 102, 118, 119, 128, 153, 204, 255].map(n => n.toString(16).padStart(2, '0'));
  let least = 9;
  for (const r of steps) for (const g of steps) for (const b of steps) for (const bar of ['#c2472b', '#777777', '#0a7d4b', '#ffcc00']) {
    const l = Look.mended({ ...good, bar, bg: '#' + r + g + b }), all = V.slices(l);
    assert.equal(all.length, 8); assert.equal(all[0], l.bar, 'the bar colour comes first');
    all.forEach((c, i) => {
      assert.match(c, /^#[0-9a-f]{6}$/);
      assert.ok(Look.contrast(c, l.bg) >= 3, c + ' cannot be seen on ' + l.bg);
      for (const d of all.slice(0, i)) least = Math.min(least, V.difference(c, d));
    });
  }
  // As far apart as the closest two in the page's own Dark set, and further than those in Light.
  const closest = set => Math.min(...set.flatMap((a, i) => set.slice(0, i).map(b => V.difference(a, b))));
  assert.ok(least > closest(THEMES.light.series) && least > closest(THEMES.dark.series), 'closest two are ' + least);
});
test('the difference between two colours matches the published OKLab figures', () => {
  assert.ok(Math.abs(V.difference('#ffffff', '#000000') - 1) < 0.001);
  assert.equal(V.difference('#0a7d4b', '#0a7d4b'), 0);
  assert.ok(Math.abs(V.difference('#ff0000', '#000000') - Math.hypot(0.62796, 0.22486, 0.12585)) < 0.001);
});
test('the video maker accepts every colour and font as they are', () => {
  for (const font of Object.keys(V.fonts)) {
    const theme = V.theme({ ...good, font }), made = validate({ theme, font: V.fonts[font].family, cards: [{ type: 'title', title: 'A' }] });
    assert.deepEqual([made.theme.bg, made.theme.ink, made.theme.series], ['#fff8e7', '#112233', V.slices(good)]);
    assert.deepEqual([made.theme.muted, made.theme.rule], [theme.muted, theme.rule]);
    assert.deepEqual([theme.muted, theme.rule], [Look.shades(good).soft, Look.shades(good).rule], 'quiet words and thin guide lines keep their own shades');
    assert.notEqual(theme.rule, theme.muted); assert.notEqual(theme.rule, theme.ink);
    assert.ok(Look.contrast(theme.muted, theme.bg) >= 4.5);
    assert.equal(made.font, V.fonts[font].family);
  }
});
test('kept colours are used whole or not at all', () => {
  assert.deepEqual(V.read({ ...good, bar: '0A7D4B', extra: 1 }), good);
  for (const bad of [null, undefined, 'x', 5, [], {}, { ...good, bar: 'url(x)' }, { ...good, bg: undefined }, { ...good, ink: 'red;}' }, { ...good, font: 'constructor' }, { ...good, font: 'bold' }, { ...good, font: ['book'] }]) assert.equal(V.read(bad), null, JSON.stringify(bad));
});
test('Story studio colours come across, and its Bold font is Plain in a video', () => {
  const story = { ...good, total: 'Altogether' };
  assert.deepEqual(V.fromStory(story), good);
  assert.equal(V.fromStory({ ...story, font: 'bold' }).font, 'plain');
  for (const font of Object.keys(Look.fonts)) assert.ok(V.read(V.fromStory({ ...story, font })), font);
  assert.equal(V.fromStory(null), null); assert.equal(V.fromStory({ ...story, bg: 'blue' }), null);
});
test('the page loads the parts in the right order and names files that exist', () => {
  const page = readFileSync(new URL('../public/video/index.html', import.meta.url), 'utf8');
  const order = ['/v1/motion.js', '/stories/look.js', '/video/colours.js', '/video/video.js'].map(f => page.indexOf('src="' + f + '?v='));
  assert.ok(order.every((n, i) => n > 0 && (!i || n > order[i - 1])));
  for (const [, f] of page.matchAll(/(?:src|href)="(\/(?:video|stories)\/[^"?]+\.(?:js|css))/g)) assert.ok(existsSync(new URL('../public' + f, import.meta.url)), f);
  // The Story studio and this page ask for the same copy of look.js, so the saved offline copy serves both.
  assert.equal(page.match(/\/stories\/look\.js\?v=(\w+)/)[1], readFileSync(new URL('../public/stories/index.html', import.meta.url), 'utf8').match(/look\.js\?v=(\w+)/)[1]);
});
