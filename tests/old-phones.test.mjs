// iPhones before iOS 16.4 and browsers from before 2023: every script can be read there, the pages that need newer functions
// load the fill-ins first, and nothing loses its colour where color-mix() and oklch() are not known.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
const pub = new URL('../public/', import.meta.url), read = f => readFileSync(new URL(f, pub), 'utf8');
const families = readdirSync(new URL('v1/', pub)).filter(f => f.endsWith('.js') && f !== 'motion.js');

// One pattern that looks behind itself stops the whole script it is in.
const looksBehind = code => /(?<!\\)(?:\\\\)*\(\?<[=!]/.test(code);
test('no page or script has a text pattern iPhones before iOS 16.4 cannot read', () => {
  const seen = readdirSync(pub, { recursive: true }).map(n => n.replaceAll('\\', '/')).filter(n => /\.(?:html|m?js|jsx)$/.test(n));
  for (const name of seen) assert.ok(!looksBehind(read(name)), name + ': write it without (?<= or (?<!');
  for (const name of ['index.html', 'v1/words.js', 'v1/motion.js', 'stories/studio.js', 'video/video.js', 'sw.js']) assert.ok(seen.includes(name), name);
  for (const bad of ['/(?<=\\.)\\s/', '/a|(?<!x)b/', "RegExp('\\\\d(?<=1)')"]) assert.ok(looksBehind(bad), bad);
  for (const fine of ['/(?<year>\\d+)/', '/\\(?<=/', '/(?=a)(?!b)(?:c)/', 'a?b:c<=d']) assert.ok(!looksBehind(fine), fine);
});

test('the word charts split sentences exactly as before', () => {
  const now = vm.runInNewContext('(' + read('v1/words.js').match(/const sentences = (t => \{[\s\S]*?\n  \});/)[1] + ')');
  const before = t => String(t).replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[\p{Lu}\p{N}"“‘(])/u).map(s => s.trim()).filter(Boolean);
  const same = t => assert.equal(JSON.stringify(now(t)), JSON.stringify(before(t)), JSON.stringify(t));
  ['', ' ', '.', null, undefined, 7, 'One only', 'Bula! Vinaka. 3 left? “Yes.” (No.) ok', 'Mr. Tui came. e.g. this. Then he left.', 'It cost $3.50. 4 more... Then?! End. ', 'Sa vinaka.\n\nĀ na. É te.'].forEach(same);
  const bits = ['.', '!', '?', ' ', '  ', '\n', 'A', 'b', 'Éa', 'ā', '"', '“', '(', ')', 'Mr.', '3', '3.5', '...', '\u00a0', 'Tui', '😀'];
  let seed = 7; const next = n => (seed = seed * 48271 % 2147483647) % n;
  for (let i = 0; i < 20000; i++) same(Array.from({ length: next(14) }, () => bits[next(bits.length)]).join(''));
});

// Rules of a style sheet as [selector, body], without what is inside the given @supports block.
const plain = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
function split(css, block) {
  css = plain(css);
  const at = css.indexOf(block); if (at < 0) return [css, ''];
  let i = css.indexOf('{', at), depth = 0, start = i;
  do { depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0; i++; } while (depth);
  return [css.slice(0, at) + css.slice(i), css.slice(start + 1, i - 1)];
}
const rules = css => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(m => m[1].split(',').map(s => [s.trim().replace(/\s+/g, ' '), m[2]]));
function covered(css, block, uses, name) {
  const [rest, inside] = split(css, block), old = new Map(rules(inside));
  assert.ok(!uses.test(inside), name + ': the older way must not use the new one');
  // With a var() in it, a browser that cannot read the value drops the whole line, and any plain line before it is lost too.
  for (const [selector, body] of rules(rest)) if (uses.test(body)) assert.ok(old.has(selector), name + ': give ' + selector + ' a colour in ' + block + ' too');
}
test('each mixed colour in a chart has another for browsers that cannot mix', () => {
  let n = 0;
  for (const file of families) {
    const src = read('v1/' + file), style = (src.match(/const STYLE = `([\s\S]*?)\n`;/) || [])[1] || '';
    if (style.includes('color-mix(')) { covered(style, '@supports not (color:color-mix(in srgb,#000,#fff))', /color-mix\(/, file); n++; }
    // Outside the style only mix() may write it.
    const code = src.replace(style, '').replace(/^ *\/\/.*$/gm, '').replace(/ {2}const CAN_MIX = [\s\S]*? {2}function mix[\s\S]*?\n {2}\}\n/, '');
    assert.ok(!code.includes('color-mix('), file + ': use mix() for a colour worked out in the script');
  }
  assert.equal(n, 10);
});
test('the front page opening has its colours without oklch()', () => {
  const style = [...read('index.html').matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).find(s => s.includes('oklch('));
  covered(style, '@supports not (color:oklch(0 0 0))', /oklch\(/, 'index.html');
});

test('mix() gives the same colour the browser would, and color-mix() where it is known', () => {
  const copies = ['charts.js', 'showcase.js'].map(f => read('v1/' + f).match(/ {2}const CAN_MIX = [\s\S]*? {2}function mix[\s\S]*?\n {2}\}\n/)[0]);
  assert.equal(copies[0], copies[1]);
  // A stand-in for the canvas: it keeps the last colour when it cannot read the new one, as browsers do.
  const known = { transparent: 'rgba(0, 0, 0, 0)', white: '#ffffff', 'rgb(10, 20, 30)': '#0a141e' };
  const pen = { v: '#000000', set fillStyle(c) { if (/^#[0-9a-f]{6}$|^rgba/.test(c)) this.v = c; else if (known[c]) this.v = known[c]; }, get fillStyle() { return this.v; } };
  const box = supports => vm.runInNewContext('(function(){' + copies[0] + 'return mix})()', { CSS: { supports: () => supports }, document: { createElement: () => ({ getContext: () => pen }) } });
  const old = box(false);
  assert.equal(old('#0b6fa4', 25, '#ffffff'), 'rgba(194,219,232,1)');
  assert.equal(old('#0b6fa4', 40, 'transparent'), 'rgba(11,111,164,0.4)');
  assert.equal(old('rgb(10, 20, 30)', 50, 'white'), 'rgba(133,138,143,1)');
  assert.equal(old('rgba(200, 0, 0, 0.5)', 50, '#0000ff'), 'rgba(67,0,170,0.75)');
  assert.equal(old('transparent', 50, 'transparent'), 'rgba(0,0,0,0)');
  assert.equal(old('oklch(0.5 0.1 20)', 25, '#ffffff'), old('#0b6fa4', 25, '#ffffff'), "a colour it cannot read gives the library's blue");
  assert.equal(old('#000000', 50, 'oklch(1 0 0)'), 'rgba(128,128,128,1)');
  known['hsl(0, 0%, 100%)'] = 'rgb(255, 255, 255)'; // some browsers give a solid colour back this way
  assert.equal(old('#000000', 50, 'hsl(0, 0%, 100%)'), 'rgba(128,128,128,1)');
  assert.equal(box(true)('#0b6fa4', 25, '#ffffff'), 'color-mix(in srgb,#0b6fa4 25%,#ffffff)');
});

test('the studio and the video page load the fill-ins first, under the address kept for offline use', () => {
  const src = read('sw.js').match(/'(\/old-phones\.js\?v=[^']+)'/)[1];
  for (const page of ['stories/index.html', 'video/index.html']) {
    const first = read(page).replace(/<!--[\s\S]*?-->/g, '').match(/<script\b[^>]*>/)[0];
    assert.equal(first, page.startsWith('stories') ? `<script defer src="${src}">` : `<script src="${src}">`, page);
  }
  const box = vm.createContext({ setTimeout });
  vm.runInContext('var window=this,document={createElement:()=>({showModal(){}})};delete Object.hasOwn;delete Array.prototype.at;', box);
  vm.runInContext(read('old-phones.js'), box);
  assert.equal(vm.runInContext(`Object.hasOwn({a:1},'a')&&!Object.hasOwn({},'toString')&&[1,2].at(-1)===2&&structuredClone({a:[1]}).a[0]`, box), 1);
});

// Added by the Red Team: parts the tests above did not hold in place.
test('each chart style file is the same as the style its script writes', () => {
  for (const file of readdirSync(new URL('../public/v1/', import.meta.url)).filter(f => f.endsWith('.js'))) {
    const style = (read('v1/' + file).match(/const STYLE = `([\s\S]*?)`;/) || [])[1];
    if (style && style.includes('@supports not (color:color-mix(')) {
      const block = s => s.slice(s.indexOf('@supports not (color:color-mix(')).trim();
      assert.equal(block(read('v1/' + file.replace('.js', '.css'))), block(style), file);
    }
  }
});

test('shades in a chart come from the colour the chart is about', () => {
  const show = read('v1/showcase.js'), charts = read('v1/charts.js');
  assert.match(show, /const valCol = v => mix\(T\.accent, .*, T\.surface\);/);
  assert.match(show, /const colour = v => \(v <= 0 \? T\.line : mix\(T\.accent, .*, T\.surface\)\);/);
  assert.match(charts, /background:' \+ mix\(T\.accent, .*, 'transparent'\)/);
});

test('a film plays on when the frame clock starts a moment behind', () => {
  const line = read('stories/film.js').match(/const t=(Math\.min\(duration\(\),begin\+.*?\/1000\));/)[1];
  const at = (now, start) => vm.runInNewContext(line, { Math, duration: () => 20, begin: 0, now, start });
  assert.equal(at(990, 1000), 0);
  assert.equal(at(3000, 1000), 2);
  assert.equal(at(90000, 1000), 20);
});

test('older browsers give the video preview a height, and newer ones never use that rule', () => {
  const css = read('video/video.css'), rule = css.slice(css.indexOf('@supports not (accent-color: red)'));
  assert.match(rule, /^@supports not \(accent-color: red\)/);
  assert.match(rule, /\.cv-stage canvas \{[^}]*width: auto; height: auto; max-width: 100%/);
});

test('the front page keeps its words readable without oklch()', () => {
  const page = read('index.html'), old = page.slice(page.indexOf('@supports not (color:oklch(0 0 0))'));
  assert.match(old, /#family-back\{color:#051729;background:#ff734e/);
});

test('a closed pop-up is hidden where the browser does not know pop-ups', () => {
  assert.match(read('old-phones.js'), /'dialog:not\(\[open\]\)\{display:none!important\}'/);
});

// A PDF in the Story studio: browsers from before 2024 cannot walk through a stream by themselves.
test('a stream can be walked through where the browser cannot do it, and is let go afterwards', async () => {
  const code = read('stories/documents.js').match(/function walkStreams\(\)\{[\s\S]*?\n\}\n/)[0];
  class Old { constructor(parts, bad) { Object.assign(this, { parts: [...parts], bad, held: false, stopped: false }); }
    getReader() { assert.ok(!this.held); this.held = true; const s = this;
      return { async read() { if (s.parts.length) return { done: false, value: s.parts.shift() }; if (s.bad) throw s.bad; return { done: true }; },
        async cancel() { if (s.bad) throw s.bad; s.stopped = true; }, releaseLock() { s.held = false; } }; } }
  const run = Stream => vm.runInNewContext(code + 'walkStreams()', { window: { ReadableStream: Stream }, ReadableStream: Stream });
  run(Old);
  const seen = [], all = new Old([1, 2, 3]); for await (const v of all) seen.push(v);
  assert.deepEqual([seen, all.held, all.stopped], [[1, 2, 3], false, false]);
  const part = new Old([1, 2, 3]); for await (const v of part) if (v === 2) break;
  assert.deepEqual([part.held, part.stopped], [false, true]);
  const bad = new Old([1], Error('line lost')); await assert.rejects(async () => { for await (const v of bad); }, /line lost/); assert.equal(bad.held, false);
  const own = () => {}; class New { [Symbol.asyncIterator]() {} } New.prototype[Symbol.asyncIterator] = own; run(New);
  assert.equal(New.prototype[Symbol.asyncIterator], own, "a browser's own way is left alone");
  run(undefined);
});
