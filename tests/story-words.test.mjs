// The words under a Story studio chart. Run: node --test tests/story-words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { describe, overTime, gap } = createRequire(import.meta.url)('../public/stories/words.js');
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const chart = (pairs, more = {}) => ({ title: 'Market sales', unit: 'FJ$', labels: pairs.map(p => p[0]), values: pairs.map(p => p[1]), source: '', ...more });

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

test('the whole reading of a plain chart', () => {
  assert.equal(describe(chart([['Cassava', 168], ['Taro', 115], ['Bananas', 74.5]], { source: 'Suva market, May 2026' })),
    'Market sales. 3 items. Total: FJ$357.50. Highest: Cassava, FJ$168 (47% of the total). Lowest: Bananas, FJ$74.50. Source: Suva market, May 2026.'.replaceAll('.50', '.5'));
  assert.equal(describe(chart([['A', 1], ['B', 3]], { unit: 'min', title: 'How long?' })), 'How long? 2 items, counted in min. Total: 4. Highest: B, 3 (75% of the total). Lowest: A, 1.');
  assert.match(describe(chart([['A', 1], ['B', 3]], { unit: '' })), /^Market sales\. 2 items\. Total: 4\./);
});
test('money signs go in front, other units are never glued to a number', () => {
  for (const unit of ['£', '$', 'A$', 'NZ$', 'US$', '€']) assert.ok(describe(chart([['A', 1200], ['B', 1]], { unit })).includes('A, ' + unit + '1,200'), unit);
  assert.match(describe(chart([['A', 1], ['B', 3]], { unit: 'bananas' })), /counted in bananas\..*Lowest: A, 1\./);
});
test('ties, all the same and all nothing', () => {
  assert.match(describe(chart([['A', 5], ['B', 5], ['C', 1]])), /Highest: A and B, FJ\$5 each\. Lowest: C/);
  assert.match(describe(chart([['A', 5], ['B', 5], ['C', 5], ['D', 1]])), /Highest: A, B and C, FJ\$5 each/);
  assert.match(describe(chart([['A', 5], ['B', 5], ['C', 5], ['E', 5], ['D', 1]])), /Highest: A, B and 2 more, FJ\$5 each/);
  assert.match(describe(chart([['A', 5], ['B', 5]])), /Both are the same: FJ\$5\.$/);
  const none = describe(chart([['Jan', 0], ['Feb', 0], ['Mar', 0]]), { every: true });
  assert.match(none, /Total: FJ\$0\. All 3 are the same: FJ\$0\./); assert.doesNotMatch(none, /NaN|Infinity|%/);
});
test('nothing to compare says nothing', () => { assert.equal(describe(chart([])), ''); assert.equal(describe(chart([['A', 1]])), ''); });
test('decimals add up without dust, and a share is never rounded to all or nothing', () => {
  assert.match(describe(chart([['A', .1], ['B', .2]])), /Total: FJ\$0\.3\./);
  assert.match(describe(chart([['A', 1e9], ['B', .01]])), /over 99\.9% of the total/);
  assert.match(describe(chart([['A', 1e9], ['B', 0]])), /\(100% of the total\)/);
  assert.match(describe(chart([['A', .01], ['B', 0]]), { before: { name: 'May', values: [1e9, 0] } }), /down FJ\$999,999,999\.99 \(over 99\.9%\)/);
});
test('things that do not add up get no total and no share', () => {
  for (const more of [{ unit: '%' }, { unit: '°C' }, { unit: 'km/h' }, { unit: 'FJ$ per kg' }, { unit: 'average mm' }, { unit: 'percent' }, { title: 'Average pay' }, { title: 'Fish prices' }, { title: 'Fish price' }, { title: 'Price of fish' }, { title: 'Exchange rates' }, { title: 'Cost per person' }]) {
    const t = describe(chart([['A', 40], ['B', 70]], more), { before: { name: 'May', values: [30, 70] } });
    assert.doesNotMatch(t, /total/i, JSON.stringify(more)); assert.match(t, /Highest: B.*Compared with May: Biggest rise: A/);
  }
  assert.match(describe(chart([['A', 40], ['B', 70]], { unit: '%' })), /Highest: B, 70%\. Lowest: A, 40%\./);
  for (const more of [{ unit: 'pages' }, { unit: 'litres' }, { title: 'Costs per month' }, { title: 'A price basket' }, { title: 'Operating hours' }]) assert.match(describe(chart([['A', 40], ['B', 70]], more)), /Total: /, JSON.stringify(more));
});
test('told from the title: what is measured one by one gets no total, what is counted keeps it', () => {
  const total = (title, unit = 'FJ$') => /Total/.test(describe(chart([['Suva', 30], ['Nadi', 20], ['Labasa', 25]], { title, unit })));
  for (const no of ['Fuel price in Fiji', 'FUEL PRICE', 'Fuel price Suva 2026', 'Bread price list', 'Price for a loaf', 'What is the price of bread?', 'Comparison of fuel prices', 'Suva: price of taro', 'Bread prices went up', 'Changes in the price of bread', 'Ticket prices', 'Price paid for lunch', 'Taro price (per bundle)', 'Cost of a loaf', 'What a loaf costs', 'How much is a loaf of bread', 'Test scores', 'Cost per 100 km', 'Cost/litre',
    'Age of chiefs', 'Ages in the team', 'Customer ages', 'How old are our chiefs?', 'Life expectancy', 'Heights of players', 'How tall are the players', 'Speed', 'Wind speed Nadi', 'Hourly wage', 'Minimum wage Fiji', 'Hourly pay', 'Teacher salaries', 'Bus fares', 'Sea temperature', 'Population density', 'Water depth', 'Blood pressure', 'Homes with power (%)', 'Percentages of homes',
    'Weight of the players', 'Weights of our rugby team', 'Player weights', 'My weight', 'Student marks', 'Marks in maths', 'Distance from Suva', 'Distance to school', 'Distances between towns', 'Cost of one coconut', 'Blood sugar', 'My blood sugar level', 'Battery level']) assert.equal(total(no), false, no);
  for (const yes of ['A price basket', 'Explore a household price basket', 'Sales at half price', 'Sales before the price rise', 'How much is spent', 'Rice sold at market price', 'Sales of high price items', 'The cost of living', 'What does a car cost each month?', 'Population by age', 'Tickets sold (by age)', 'Age groups in the village', 'Old age pensions', 'Speed cameras installed', 'Wages paid in May', 'Bus fares collected', 'Money spent on fares', 'Pages read', 'Garage sales', 'Build a trip budget', 'Bags sold each hour', 'Degrees awarded', 'Rent, food and bills', 'Food/drink sales',
    'Weight of fish caught', 'Weight of the harvest', 'Weight lifted by the players', 'Distance walked', 'Cost of the wedding', 'Cost of one week', 'My weight loss', 'Batteries sold', 'Blood sugar tests done', 'Sugar sold']) assert.equal(total(yes), true, yes);
  for (const unit of ['pct', 'PCT', 'Percentages', '％', 'C', 'F', 'ºC', 'deg C', 'kmh', 'kph', 'mph', 'knots', 'years old', 'FJ$ each', 'cm tall']) assert.equal(total('Results', unit), false, unit);
  for (const unit of ['c', 'pc', 'cents', 'kg', 'min', 'bags', 'points', 'pages', 'm²', 'units', '']) assert.equal(total('Results', unit), true, unit);
  assert.equal(total('Age of chiefs', 'people'), true); assert.equal(total('Read a rating distribution', 'reviews'), true);
  // The same people counted again a year later are not twice as many; new ones are.
  const years = title => /Total/.test(describe(chart([['2024', 90], ['2025', 95]], { title, unit: 'people' })));
  assert.equal(years('Population of Suva'), false); assert.equal(years('Members'), false); assert.equal(years('New members'), true); assert.equal(total('Population of three towns', 'people'), true);
});
test('a change in a percentage is said in percentage points, everywhere a change is said', () => {
  for (const unit of ['%', 'percent', 'pct', 'Percentage', '% of homes']) {
    const more = { title: 'Unemployment', unit }, sign = unit === '%' ? '%' : '';
    assert.ok(describe(chart([['2024', 4], ['2025', 6]], more)).endsWith(`2024 4${sign}, 2025 6${sign}, up 2 percentage points.`), unit);
    assert.match(describe(chart([['2024', 6], ['2025', 4.5]], more)), /down 1\.5 percentage points\.$/);
    assert.match(describe(chart([['2024', 4], ['2025', 5]], more)), /up 1 percentage point\.$/);
    const two = describe(chart([['Ba', 20], ['Bua', 30], ['Ra', 5], ['Nadi', 1]], more), { before: { name: '2024', values: [10, 20, 7, 3] } });
    assert.match(two, /Biggest rise: Ba and Bua, 10 percentage points each\. Biggest fall: Ra and Nadi, 2 percentage points each\.$/);
    for (const t of [two, describe(chart([['2024', 4], ['2025', 6]], more))]) assert.doesNotMatch(t, /(up|down) [\d.]+%|\(\d/, unit); // no percentage of a percentage
  }
  // Per thousand is not per hundred, and still no percentage of it.
  assert.match(describe(chart([['2024', 4], ['2025', 6]], { title: 'Births', unit: '‰' })), /up 2\.$/);
  assert.doesNotMatch(describe(chart([['Ba', 20], ['Bua', 30]], { title: 'Births', unit: '‰' }), { before: { name: '2024', values: [10, 20] } }), /percentage|Total/);
  assert.equal(gap(2, '‰'), ''); assert.equal(gap(2, '%'), '2 percentage points');
  assert.match(describe(chart([['2024', 40], ['2025', 60]], { title: 'Homes with power (%)', unit: 'units' })), /up 20\.$/);
  assert.match(describe(chart([['2024', 4], ['2025', 6]])), /up FJ\$2 \(50%\)\.$/);
});
test('first to last is said only for times that run forwards', () => {
  for (const yes of [['January', 'February', 'April'], ['Nov', 'Dec', 'Jan'], ['2019', '2020', '2024'], ['Week 1', 'Week 2', 'Week 10'], ['Q1', 'Q2'], ['Friday', 'Saturday', 'Sunday', 'Monday'], ['Dec 2025', 'Jan 2026'], ['2026-01-31', '2026-02-01'], ['2024-02-29', '2024-03-01']]) assert.equal(overTime(yes), true, yes.join());
  for (const no of [['March', 'February'], ['2024', '2019'], ['Suva', 'Nadi'], ['May', 'Suva'], ['Jan', '2024'], ['Jan', 'January'], ['Week 2', 'Week 1'], ['Jan', 'Mar', 'Feb'], ['Jan 2026', 'Dec 2025'], ['12', '15'], ['2026-02-31', '2026-03-01'], ['2026-01-00', '2026-01-02'], ['March for women', 'April fair']]) assert.equal(overTime(no), false, no.join());
  assert.match(describe(chart([['January', 120], ['February', 90], ['March', 168]])), /First to last: January FJ\$120, March FJ\$168, up FJ\$48 \(40%\)\./);
  for (const more of [{ unit: '°C' }, { unit: 'degrees' }, { unit: 'C', title: 'Sea temperature' }]) assert.match(describe(chart([['May', 10], ['June', 20]], more)), /June 20, up 10\./);
  assert.match(describe(chart([['May', 10], ['June', 20]], { title: 'Fish prices' })), /up FJ\$10 \(100%\)/); // a price can double
  assert.doesNotMatch(describe(chart([...MONTHS, 'January'].map((m, i) => [m, i + 1]))), /First to last/); // a year and then January again
  assert.match(describe(chart([['2024', 0], ['2025', 4]])), /up FJ\$4\./); // nothing to take a share of
  assert.match(describe(chart([['2024', 4], ['2025', 9], ['2026', 4]])), /2026 FJ\$4, the same\./);
});
test('what changed since the original', () => {
  const now = chart([['A', 10], ['B', 30], ['C', 20]]);
  assert.match(describe(now, { before: { name: 'January', values: [10, 20, 25] } }), /Compared with January, the total is up FJ\$5 \(9\.1%\)\. Biggest rise: B, from FJ\$20 to FJ\$30\. Biggest fall: C, from FJ\$25 to FJ\$20\.$/);
  assert.match(describe(now, { before: { name: 'January', values: [20, 20, 20] } }), /the total is the same\. Biggest rise: B, .* Biggest fall: A,/);
  assert.match(describe(now, { before: { name: 'January', values: [5, 25, 20] } }), /Biggest rise: A and B, FJ\$5 each\.$/);
  assert.match(describe(now, { before: { name: 'January', values: [10, 30, 20] } }), /Nothing is different from January\.$/);
  assert.match(describe(now, { period: { name: 'April', changed: true } }), /Figures for April, with some changed by hand\./);
  assert.match(describe(now, { period: { name: 'April', changed: false } }), /Figures for April\. Total/);
});
test('made-up figures say so first, and the word for the total is the person\'s own', () => {
  assert.match(describe(chart([['A', 1], ['B', 2]]), { example: true }), /^Made-up example, not real figures\. /);
  assert.match(describe(chart([['A', 1], ['B', 2]]), { total: 'Altogether:' }), /\. Altogether: FJ\$3\./);
});
test('a picture that stands alone lists every figure', () => {
  const pairs = Array.from({ length: 100 }, (_, i) => ['Name ' + i, i]);
  const t = describe(chart(pairs), { every: true });
  for (const [n, v] of pairs) assert.ok(t.includes(n + ' FJ$' + v + (n === 'Name 99' ? '.' : ';')), n);
  assert.doesNotMatch(describe(chart(pairs)), /Every figure/);
});
test('odd names cannot break or turn round a sentence', () => {
  const t = describe(chart([['a\u202eb\u200b', 1], ['\ud83d', 2], ['<b>&', 3]], { title: 'One\r\ntwo\u0000', source: '\u2066x' }), { every: true });
  assert.doesNotMatch(t, /[\u0000-\u001f\u200b\u202a-\u202e\u2066-\u2069]|[\ud800-\udfff]/); assert.match(t, /^One two\. /); assert.match(t, /<b>& FJ\$3/);
  const t0 = performance.now(); describe(chart(Array.from({ length: 100 }, (_, i) => [' '.repeat(50000) + '1'.repeat(400) + i, i])), { every: true }); assert.ok(performance.now() - t0 < 1500);
  for (const c of ['a', ' ', '1', 'of ', 'price ', 'how ', 'the ', 'is', '(', '%', 'a price ', 'change of ', ' / ']) { const t1 = performance.now(), long = c.repeat(400) + 'zz'; describe(chart([['a', 1], ['b', 2]], { title: long, unit: long })); assert.ok(performance.now() - t1 < 100, c); }
});
test('every ready story reads well: no blanks, no broken numbers', () => {
  const box = {}; new Function('window', read('stories/profiles.js'))(box);
  for (const [k, p] of Object.entries(box.storyProfiles)) assert.doesNotMatch(describe({ title: p[0], unit: p[1], labels: p[2], values: p[3], source: 's' }, { every: true }), /undefined|NaN|null| {2}|\.\./, k);
});
test('the page, the saved list for no signal and the script agree on the file', () => {
  const page = read('stories/index.html'), sw = read('sw.js');
  for (const f of ['words.js', 'studio.js', 'studio.css', 'film.js', 'scenarios.js', 'questions.js']) { const tag = new RegExp(f.replace('.', '\\.') + '\\?v=(\\w+)'); assert.equal(tag.exec(page)[1], tag.exec(sw)[1], f); }
  assert.ok(page.indexOf('words.js') < page.indexOf('studio.js?'), 'the words load before the page that uses them');
});
