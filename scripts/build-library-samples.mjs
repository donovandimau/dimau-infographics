#!/usr/bin/env node
// Rewrites every sample that describes this library (counts, lists, growth by release) from public/catalog.json,
// so no page can quote an old total. Run after any change to the catalogue:
//   node scripts/build-library-samples.mjs           write the files
//   node scripts/build-library-samples.mjs --check   fail if a file is out of date (part of npm test)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../public');
const CHECK = process.argv.includes('--check');
const catalog = JSON.parse(readFileSync(join(ROOT, 'catalog.json'), 'utf8'));
const { version, families, templates } = catalog;
const file = id => join(ROOT, 'templates', id, 'sample-data.js');
const load = (id, name) => {
  const src = readFileSync(file(id), 'utf8');
  return JSON.parse(src.slice(src.indexOf('window.' + name + ' =') + name.length + 9).trim().replace(/;$/, ''));
};
const sum = list => list.reduce((a, b) => a + b, 0);

const familyOf = t => {
  if (t.family) return t.family;
  if (t.shape === 'card') return 'cards';
  if (['lanternfield', 'tidepool', 'strata', 'riverline'].includes(t.id)) return 'explore';
  throw new Error(t.id + ' has no family in catalog.json');
};
const groups = families.map(f => ({ ...f, items: templates.filter(t => familyOf(t) === f.id) }));
for (const t of templates) if (!families.some(f => f.id === familyOf(t))) throw new Error(t.id + ': family "' + familyOf(t) + '" is not in catalog.json families');
const total = templates.length;

// Releases that added templates, oldest first
const rank = v => v.split('.').map(Number).reduce((a, n) => a * 1000 + n, 0);
const since = t => t.since || families.find(f => f.id === familyOf(t)).since;
const releases = [...new Set(templates.map(since))].sort((a, b) => rank(a) - rank(b));
const upTo = (list, r) => list.filter(t => rank(since(t)) <= rank(r)).length;
const growth = releases.map(r => upTo(templates, r));
const newest = releases[releases.length - 1];

// What kind of sample each template ships with, read from its own label
const kind = t => {
  const s = t.sample.toLowerCase(), label = (s.match(/\([^)]*\)/g) || [s]).join(' ');
  if (/worked out|calculated/.test(label)) return 'worked';
  if (/example|illustrative/.test(label)) return 'example';
  return 'real';
};
const kinds = k => templates.filter(t => kind(t) === k).length;

// Smoke test checks at each release that added templates, from the TRACKER entries. Add a line with each new family.
const CHECKS = { 1.18: 221, 1.19: 233, '1.20': 245, 1.21: 257, 1.22: 269, 1.23: 271, 1.24: 283, 1.25: 295, 1.26: 307, 1.27: 319, 1.29: 325, '1.30': 327 };
const last10 = releases.slice(-10);
for (const r of last10) if (!CHECKS[r]) throw new Error('add the smoke test count for v' + r + ' to CHECKS in scripts/build-library-samples.mjs');
const tile = (id, label, history, note, extra) => ({ id, label, value: history[9], prev: history[8], ...extra, history, note });

const out = {};
const texts = templates.map(t => ({ label: t.name, text: t.bestFor }));

out.treeline = ['TREELINE_DATA', `Real data: this library (catalog.json, v${version}), every family and template.`, {
  root: { label: 'Dimau Infographics ' + version, children: groups.map(g => ({ label: g.id === 'explore' ? 'Explore: the first four' : g.label, children: g.items.map(t => ({ label: t.name, sub: t.bestFor, link: t.demo })) })) }
}];
out.sunburst = ['SUNBURST_DATA', `Real data: this library (catalog.json, v${version}), each family and its templates, one slice per template.`, {
  unit: 'templates', root: { label: 'Dimau Infographics', children: groups.map(g => ({ label: g.label, children: g.items.map(t => ({ label: t.name, value: 1, note: t.bestFor })) })) }
}];
out.radialbars = ['RADIALBARS_DATA', `Real data: templates in each family of this library (catalog.json, v${version}).`, {
  unit: 'templates', items: groups.map((g, i) => ({ id: 'f' + i, label: g.label, value: g.items.length }))
}];
out.streamgraph = ['STREAMGRAPH_DATA', 'Real data: how this library grew, release by release (templates per family, from catalog.json).', {
  unit: 'templates', periods: releases.map(r => 'v' + r),
  series: groups.slice().sort((a, b) => rank(a.items.map(since).sort((x, y) => rank(x) - rank(y))[0]) - rank(b.items.map(since).sort((x, y) => rank(x) - rank(y))[0]))
    .map(g => ({ id: g.id, label: g.label, values: releases.map(r => upTo(g.items, r)) }))
}];
out.kpitiles = ['KPITILES_DATA', `Real data: this library at v${newest}, the last release that added charts, compared with v${releases[releases.length - 2]}. From catalog.json and the smoke test.`, {
  period: 'the last release',
  tiles: [
    tile('templates', 'Templates', growth.slice(-10), (n => `${n} ${n === 1 ? 'was' : 'were'} added in v${newest}.`)(growth[growth.length - 1] - growth[growth.length - 2])),
    tile('families', 'Families', last10.map(r => groups.filter(g => upTo(g.items, r)).length), 'Counting Explore and Signal cards.'),
    tile('checks', 'Smoke test checks', last10.map(r => CHECKS[r]), 'Every page at desktop and phone width, plus a check for each template.'),
    tile('pertpl', 'Checks per template', last10.map((r, i) => +(CHECKS[r] / growth.slice(-10)[i]).toFixed(2)), 'Higher means each template is tested more.', { decimals: 2 })
  ]
}];
out.waffle = ['WAFFLE_DATA', `Real data: what kind of sample each template in this library ships with (catalog.json, v${version}).`, {
  unit: 'templates', items: [
    { id: 'real', label: 'Real data', value: kinds('real') },
    { id: 'worked', label: 'Worked out from real formulas', value: kinds('worked') },
    { id: 'example', label: 'Marked example figures', value: kinds('example') }
  ]
}];
out.keyline = ['KEYLINE_DATA', `Real data: the "best for" line of every template in this library (catalog.json, v${version}).`, { word: 'time', texts }];
out.wordbars = ['WORDBARS_DATA', `Real data: the "best for" line of every template in this library (catalog.json, v${version}).`, { texts }];

// Annotline keeps its written notes; only the line itself is worked out. Every release with a new family needs a note.
const line = load('annotline', 'ANNOTLINE_DATA');
const NOTES = {
  1.23: ['Stagepath', 'Steps as cards: who holds each one, and where the time goes.'],
  1.24: ['Weather', 'Tides, warming, storm paths, sunburn risk, felt heat and the days ahead.'],
  1.25: ['Sport', 'Match momentum, pitch maps, race pace, knockout draws, line-ups and medals.'],
  1.26: ['Food', 'Recipes, seasons, plates, nutrition labels, sowing to harvest and serving on time.'],
  1.27: ['Energy', 'Appliances, solar, batteries, stepped prices, meter readings and paying back.'],
  1.29: ['Buildup', 'Maps and drawings that put themselves together, one part at a time.'],
  '1.30': ['Pullapart', 'A place in 3D, taken to pieces layer by layer.']
};
line.points = releases.map((r, i) => ({ label: 'v' + r, value: growth[i] }));
line.notes = line.notes.filter(n => !(releases[n.at] in NOTES)).concat(releases.flatMap((r, at) => NOTES[r] ? [{ at, title: NOTES[r][0], text: NOTES[r][1] }] : []));
if (!line.notes.some(n => n.at === releases.length - 1)) throw new Error('add a note for v' + newest + ' to NOTES in scripts/build-library-samples.mjs');
out.annotline = ['ANNOTLINE_DATA', 'Real data: templates in this library at each release, from catalog.json.', line];

const guess = load('estimator', 'ESTIMATOR_DATA'), q = guess.questions.find(x => x.id === 'templates');
q.answer = total; q.max = Math.ceil(total * 1.4 / 50) * 50; q.source = 'This library’s catalogue, v' + version + '.';
out.estimator = ['ESTIMATOR_DATA', "Real figures: worked out from the sun's position, map coordinates, the FijiLearn catalogue (exported 11 November 2026) and this library's catalogue.", guess];

// Factwall: the FijiLearn figures are worked out from the same export the front-page chart uses
const learn = load('barchart', 'BARCHART_DATA'), series = id => learn.series.find(s => s.id === id).values;
const courses = sum(series('courses')), chapters = sum(series('chapters')), most = Math.max(...series('courses'));
const wall = load('factwall', 'FACTWALL_DATA'), fact = id => wall.facts.find(f => f.id === id);
fact('courses').value = courses;
fact('chapters').value = chapters;
fact('subjects').value = learn.categories.length;
fact('per').value = +(chapters / courses).toFixed(1); fact('per').detail = `${chapters} chapters across ${courses} courses.`;
fact('maths').value = Math.round(100 * most / courses); fact('maths').share = +(most / courses).toFixed(2); fact('maths').detail = `${most} of the ${courses} courses.`;
fact('templates').value = total; fact('templates').label = 'templates in Dimau Infographics'; fact('templates').source = 'This library, v' + version;
out.factwall = ['FACTWALL_DATA', `Real data: the published FijiLearn catalogue (exported 11 Nov 2026) and this library (v${version}).`, wall];

let stale = 0;
for (const [id, [name, note, data]] of Object.entries(out)) {
  const text = `/* ${note} */\nwindow.${name} = ${JSON.stringify(data, null, 1)};\n`;
  if (readFileSync(file(id), 'utf8').replace(/\r\n/g, '\n') === text) continue;
  stale++;
  if (CHECK) console.error('out of date: templates/' + id + '/sample-data.js');
  else { writeFileSync(file(id), text); console.log('wrote templates/' + id + '/sample-data.js'); }
}
if (CHECK && stale) { console.error('Run: node scripts/build-library-samples.mjs'); process.exit(1); }
console.log(`Library samples ${CHECK ? 'match' : 'built from'} catalog.json: ${total} templates in ${groups.length} families, v${version}.`);
