#!/usr/bin/env node
// Writes public/examples/examples.json: ready-made charts for real jobs, three for each flagship app.
// Each has the numbers to start with, the chart they make, and the words that ask for it.
//   node scripts/build-examples.mjs           write the file
//   node scripts/build-examples.mjs --check   fail if it is out of date (part of npm test)
// "example" figures are made up. "real" ones come from this library's own checked samples or can be counted by anyone.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const PUB = new URL('../public/', import.meta.url), read = p => readFileSync(new URL(p, PUB), 'utf8');
const sample = (file, name) => { const w = {}; w.window = w; for (const f of [].concat(file)) vm.runInNewContext(read(f), w); return JSON.parse(JSON.stringify(w[name])); };
const money = (path, label, max = 100000, step = 1) => ({ path, label, min: 0, max, step, prefix: '$' });
const num = (path, label, min, max, step = 1, suffix = '') => ({ path, label, min, max, step, suffix });
const time = (path, label) => ({ path, label, type: 'time' });
const items = list => list.map(([id, label, value]) => ({ id, label, value }));

const river = sample('templates/riverline/sample-data.js', 'RIVERLINE_DATA');
const events = ['1643', '1774', '1874-10-10', '1879-05-14', '1970-10-10'].map(d => { const e = river.events.find(x => String(x.date) === d); if (!e) throw new Error('no event dated ' + d + ' in the Riverline sample'); return { date: e.date, title: e.title, summary: e.summary }; });

const EXAMPLES = [
  /* ---------- Fiji Tap ---------- */
  { id: 'week-spend', app: 'fiji-tap', job: 'Where did my money go this week?', find: 'spending budget wallet food bus', template: 'donut',
    data: { prefix: '$', centre: 'spent', items: items([['food', 'Food', 62], ['bus', 'Bus and taxi', 18], ['data', 'Phone data', 12], ['church', 'Church and family', 25], ['other', 'Everything else', 21]]) },
    fields: [money('items.0.value', 'Food', 5000), money('items.1.value', 'Bus and taxi', 5000), money('items.2.value', 'Phone data', 5000), money('items.3.value', 'Church and family', 5000), money('items.4.value', 'Everything else', 5000)],
    words: 'Show what I spent this week as a ring: food ${0}, bus and taxi ${1}, phone data ${2}, church and family ${3}, everything else ${4}.' },
  { id: 'stall-week', app: 'fiji-tap', job: 'Which day does my stall sell most?', find: 'market shop sales takings business', template: 'barchart',
    data: { prefix: '$', categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], series: [{ id: 'taps', label: 'Paid by tap', values: [45, 38, 52, 60, 118, 164] }, { id: 'cash', label: 'Paid in cash', values: [70, 66, 64, 72, 95, 120] }] },
    fields: [money('series.0.values.4', 'Friday, by tap', 20000), money('series.1.values.4', 'Friday, in cash', 20000), money('series.0.values.5', 'Saturday, by tap', 20000), money('series.1.values.5', 'Saturday, in cash', 20000)],
    words: 'Show my stall’s takings for each day, Monday to Saturday, with tap and cash side by side. Friday was ${0} by tap and ${1} in cash. Saturday was ${2} by tap and ${3} in cash.' },
  { id: 'send-home', app: 'fiji-tap', job: 'Who gets the most money home?', find: 'remittance send transfer exchange rate fee family', template: 'sendmoney',
    data: { send: 300, from: 'NZD', to: 'FJD', mid: 1.33, providers: [{ id: 'a', label: 'Provider A', fee: 5, rate: 1.3, speed: 'in minutes' }, { id: 'b', label: 'Provider B', fee: 0, rate: 1.27, speed: 'same day' }, { id: 'c', label: 'Provider C', fee: 15, rate: 1.32, speed: 'in 1–2 days' }] },
    fields: [money('send', 'Amount to send (NZD)', 10000), money('providers.0.fee', 'Fee at Provider A', 100, 0.5), num('providers.0.rate', 'Rate at Provider A', 0.5, 3, 0.01), money('providers.2.fee', 'Fee at Provider C', 100, 0.5)],
    words: 'Compare three ways to send NZ${0} to Fiji. Provider A charges ${1} at a rate of {2}, Provider B is free at 1.27, and Provider C charges ${3} at 1.32. Show who gets the most home.' },
  /* ---------- Soli Fiji ---------- */
  { id: 'tank-fund', app: 'soli-fiji', job: 'How close are we to the water tank?', find: 'fundraising village soli goal church project', template: 'goalmeter',
    data: { label: 'Village water tank fund', goal: 12000, prefix: '$', milestones: [{ at: 3000, label: 'Pipes' }, { at: 6000, label: 'Tank base poured' }, { at: 10000, label: 'Tank delivered' }, { at: 12000, label: 'Installed' }], entries: [{ date: '2026-08-02', amount: 1500, note: 'Church fundraiser' }, { date: '2026-08-30', amount: 2400, note: 'Family overseas' }, { date: '2026-09-27', amount: 1100, note: 'Lovo day' }, { date: '2026-10-25', amount: 960, note: 'Bake sale' }] },
    fields: [money('entries.0.amount', 'Church fundraiser'), money('entries.1.amount', 'Family overseas'), money('entries.2.amount', 'Lovo day'), money('entries.3.amount', 'Bake sale')],
    words: 'Show how close our village is to a $12,000 water tank. So far: church fundraiser ${0}, family overseas ${1}, lovo day ${2}, bake sale ${3}. Mark what each step pays for.' },
  { id: 'village-vote', app: 'soli-fiji', job: 'What does the village want first?', find: 'vote poll meeting choose community', template: 'pollbar',
    data: { question: 'Which project should we do first?', options: [{ id: 'hall', label: 'Fix the hall roof', votes: 41 }, { id: 'path', label: 'A path to the school', votes: 58 }, { id: 'light', label: 'Solar street lights', votes: 36 }, { id: 'boat', label: 'A boat for the clinic run', votes: 23 }] },
    fields: [num('options.0.votes', 'Hall roof', 0, 5000), num('options.1.votes', 'Path to the school', 0, 5000), num('options.2.votes', 'Solar lights', 0, 5000), num('options.3.votes', 'Clinic boat', 0, 5000)],
    words: 'Let people vote on which project we do first. Votes so far: hall roof {0}, path to the school {1}, solar street lights {2}, clinic boat {3}.' },
  { id: 'share-cost', app: 'soli-fiji', job: 'Who owes who after the lovo?', find: 'split bill share friends family cost settle', template: 'settleup',
    data: { prefix: '$', people: [{ id: 'a', label: 'Mere' }, { id: 'b', label: 'Jone' }, { id: 'c', label: 'Asha' }, { id: 'd', label: 'Ravi' }], expenses: [{ id: 'meat', label: 'Pork and chicken', by: 'a', amount: 160 }, { id: 'root', label: 'Dalo and cassava', by: 'b', amount: 48 }, { id: 'drink', label: 'Drinks', by: 'c', amount: 36 }, { id: 'fuel', label: 'Fuel', by: 'd', amount: 30 }] },
    fields: [money('expenses.0.amount', 'Mere paid for meat', 10000), money('expenses.1.amount', 'Jone paid for dalo', 10000), money('expenses.2.amount', 'Asha paid for drinks', 10000), money('expenses.3.amount', 'Ravi paid for fuel', 10000)],
    words: 'Four of us shared a lovo. Mere paid ${0} for meat, Jone ${1} for dalo and cassava, Asha ${2} for drinks and Ravi ${3} for fuel. Show who pays who so it comes out even.' },
  /* ---------- Bula Score ---------- */
  { id: 'on-time', app: 'bula-score', job: 'Am I paying my bills on time?', find: 'credit score bills late payments', template: 'dial',
    data: { label: 'Bills paid on time', value: 86, min: 0, max: 100, suffix: '%', target: 95, zones: [{ to: 60, label: 'Often late', tone: 'bad', note: 'Pick one bill and set a reminder for it.' }, { to: 90, label: 'Nearly there', tone: 'warn', note: 'One or two late bills are holding this down.' }, { to: 100, label: 'On time', tone: 'good', note: 'Keep going as you are.' }], history: [['Jul', 68], ['Aug', 72], ['Sep', 75], ['Oct', 80], ['Nov', 83], ['Dec', 86]].map(([label, value]) => ({ label, value })) },
    fields: [num('value', 'Paid on time now', 0, 100, 1, '%'), num('target', 'My target', 0, 100, 1, '%')],
    words: 'Show the share of my bills paid on time as a dial. I am at {0}% and I want to reach {1}%. Show the last six months too.' },
  { id: 'clear-debts', app: 'bula-score', job: 'When will I be free of debt?', find: 'loan card owe repay interest plan', template: 'debtplan',
    data: { prefix: '$', extra: 100, maxExtra: 500, debts: [{ id: 'card', label: 'Store card', balance: 1200, rate: 24, min: 40 }, { id: 'loan', label: 'Personal loan', balance: 4500, rate: 14, min: 120 }, { id: 'phone', label: 'Phone plan', balance: 600, rate: 9, min: 30 }] },
    fields: [money('extra', 'Extra I can pay a month', 500, 10), money('debts.0.balance', 'Store card'), money('debts.1.balance', 'Personal loan'), money('debts.2.balance', 'Phone plan')],
    words: 'I owe ${1} on a store card at 24%, ${2} on a personal loan at 14% and ${3} on a phone plan at 9%. I can pay ${0} extra a month. Show when I am free and which debt to clear first.' },
  { id: 'loan-cost', app: 'bula-score', job: 'What will this loan really cost?', find: 'borrow repay interest car', template: 'loanpath',
    data: { prefix: '$', amount: { label: 'Amount borrowed', min: 1000, max: 50000, step: 500, value: 10000, prefix: '$' }, rate: { label: 'Interest rate a year', min: 1, max: 30, step: 0.5, value: 12, suffix: '%' }, years: { label: 'Years to repay', min: 1, max: 10, step: 1, value: 3, suffix: ' yrs' }, extra: { label: 'Extra paid each month', min: 0, max: 500, step: 10, value: 50, prefix: '$' } },
    fields: [{ ...money('amount.value', 'Amount borrowed', 50000, 500), min: 1000 }, num('rate.value', 'Interest a year', 1, 30, 0.5, '%'), num('years.value', 'Years to repay', 1, 10), money('extra.value', 'Extra a month', 500, 10)],
    words: 'I want to borrow ${0} at {1}% a year over {2} years and pay ${3} extra each month. Show what I pay in total and how much the extra saves.' },
  /* ---------- Fijian Bible ---------- */
  { id: 'new-testament', app: 'fijian-bible', kind: 'real', job: 'How far through the New Testament am I?', find: 'reading chapters progress bible gospel', template: 'levelup',
    data: { unit: 'chapters', current: 74, levels: [{ id: 'start', label: 'Matthew', need: 0, perks: 'The first of the four Gospels.' }, { id: 'acts', label: 'Acts', need: 89, perks: 'All four Gospels read.' }, { id: 'letters', label: 'Letters', need: 117, perks: 'Acts read. Romans comes next.' }, { id: 'rev', label: 'Revelation', need: 238, perks: 'Every letter read.' }, { id: 'done', label: 'Finished', need: 260, perks: 'The whole New Testament, all 260 chapters.' }] },
    fields: [num('current', 'Chapters read so far', 0, 260)],
    words: 'I have read {0} of the 260 chapters of the New Testament. Show how far I am, with a step for the Gospels, Acts, the letters and Revelation.' },
  { id: 'john-week', app: 'fijian-bible', kind: 'real', job: 'Read John in one week', find: 'plan checklist daily reading gospel', template: 'checklist', start: 'John has 21 chapters. Seven days makes three a day.',
    data: { title: 'The Gospel of John in seven days', steps: [[1, 'In the beginning, and the wedding at Cana'], [4, 'The woman at the well, and the five loaves'], [7, 'The light of the world, and the man born blind'], [10, 'The good shepherd, and Lazarus'], [13, 'He washes their feet, and the way, the truth and the life'], [16, 'His prayer, and the arrest'], [19, 'The cross, the empty tomb, and breakfast on the shore']].map(([c, detail], i) => ({ id: 'd' + (i + 1), label: 'Day ' + (i + 1) + ': John ' + c + ' to ' + (c + 2), detail })) }, fields: [],
    words: 'Make a tick list to read the Gospel of John in seven days, three chapters a day, with a short line on what each day holds.' },
  { id: 'bible-books', app: 'fijian-bible', kind: 'real', job: 'How the 66 books are grouped', find: 'old testament new testament law prophets letters', template: 'radialbars', start: 'The 66 books counted by kind, from Genesis to Revelation.',
    data: { unit: 'books', items: items([['letters', 'Letters', 21], ['prophets', 'Prophets', 17], ['history', 'History', 12], ['law', 'Law', 5], ['poetry', 'Poetry', 5], ['gospels', 'Gospels', 4], ['acts', 'Acts', 1], ['rev', 'Revelation', 1]]) }, fields: [],
    words: 'Show the 66 books of the Bible by kind: law 5, history 12, poetry 5, prophets 17, Gospels 4, Acts 1, letters 21 and Revelation 1.' },
  /* ---------- FijiLearn ---------- */
  { id: 'reading-year', app: 'fijilearn', job: 'Did reading get better this year?', find: 'school class scores teacher progress', template: 'dumbbell',
    data: { a: { label: 'Start of year' }, b: { label: 'End of year' }, suffix: '', rows: [{ id: 'y3', label: 'Year 3', a: 48, b: 63 }, { id: 'y4', label: 'Year 4', a: 54, b: 68 }, { id: 'y5', label: 'Year 5', a: 61, b: 66 }, { id: 'y6', label: 'Year 6', a: 58, b: 74 }] },
    fields: [num('rows.0.a', 'Year 3, start', 0, 100), num('rows.0.b', 'Year 3, end', 0, 100), num('rows.3.a', 'Year 6, start', 0, 100), num('rows.3.b', 'Year 6, end', 0, 100)],
    words: 'Compare reading scores at the start and end of the year for Years 3 to 6. Year 3 went from {0} to {1} and Year 6 from {2} to {3}. Show who moved most.' },
  { id: 'class-skills', app: 'fijilearn', job: 'Who needs help with what?', find: 'teacher class skills fractions mastery', template: 'masterygrid', start: 'Six learners, four skills, each marked from "not started" to "got it".',
    data: { levels: ['Not started', 'Learning', 'Nearly there', 'Got it'], skills: [['read', 'Reading'], ['write', 'Writing'], ['fraction', 'Fractions'], ['money', 'Money']].map(([id, label]) => ({ id, label })), learners: [['Learner A', [2, 2, 2, 2]], ['Learner B', [3, 2, 1, 0]], ['Learner C', [2, 3, 2, 2]], ['Learner D', [3, 3, 1, 1]], ['Learner E', [2, 1, 0, 1]], ['Learner F', [3, 2, 1, 2]]].map(([label, scores]) => ({ id: label.slice(-1).toLowerCase(), label, scores })) }, fields: [],
    words: 'Show my class as a grid: each learner down the side, each skill along the top, coloured from "not started" to "got it". Point out the skill most of them need help with.' },
  { id: 'money-quiz', app: 'fijilearn', job: 'A two-minute money quiz', find: 'lesson questions practice maths change', template: 'quizline', start: 'Three questions about change, prices and saving.',
    data: { title: 'Money at the market', questions: [{ id: 'change', q: 'Dalo costs $7. You pay with a $20 note. How much change do you get?', options: ['$12', '$13', '$17'], answer: 1, explain: '$20 take away $7 is $13.' }, { id: 'best', q: 'Which rice costs less for each kilo?', options: ['2 kg for $5', '5 kg for $11'], answer: 1, explain: '$5 for 2 kg is $2.50 a kilo. $11 for 5 kg is $2.20 a kilo.' }, { id: 'save', q: 'You save $4 every week. How much do you have after 12 weeks?', options: ['$16', '$44', '$48'], answer: 2, explain: '12 times $4 is $48.' }] }, fields: [],
    words: 'Make a three-question quiz about money at the market for Year 5: giving change, the best price for a kilo, and saving a little each week. Explain each answer.' },
  /* ---------- Fiji History ---------- */
  { id: 'five-moments', app: 'fiji-history', kind: 'real', job: 'Five moments that shaped Fiji', find: 'timeline cession independence girmit', template: 'waypath', start: 'Five dated events, one stop each.',
    data: { title: 'Five moments that shaped Fiji', categories: [{ id: 'all', label: 'Events' }], events }, fields: [],
    words: 'Walk through five moments in Fiji’s history, one stop at a time: ' + events.map(e => e.title).join('; ') + '. Give each its date and one short line.' },
  { id: 'levuka-grows', app: 'fiji-history', kind: 'real', job: 'Watch Levuka appear', find: 'map 3d town ovalau capital', template: 'buildup', start: 'One picture of the land, then roads, buildings and names on top.', src: '/templates/buildup/sample-data.js', global: 'BUILDUP_DATA', fields: [],
    words: 'Show Levuka seen from the sea and let it put itself together: first the land, then the roads, the buildings and the names. Let people stop at any step.' },
  { id: 'put-in-order', app: 'fiji-history', kind: 'real', job: 'Can you put these in order?', find: 'game school quiz timeline', template: 'sequence', start: 'Seven real events, shuffled.', src: '/templates/sequence/sample-data.js', global: 'SEQUENCE_DATA', fields: [],
    words: 'Make a game where people move seven events from Fiji’s history into the right order, then see the dates.' },
  /* ---------- Fiji 3D Maps ---------- */
  { id: 'levuka-layers', app: 'fiji-3d-maps', kind: 'real', job: 'Take a town apart, layer by layer', find: '3d levuka roads buildings steep land', template: 'pullapart', start: 'Five map layers of the same place: sea, land, steep land, roads and buildings.', src: '/templates/pullapart/sample-data.js', global: 'PULLAPART_DATA', fields: [],
    words: 'Show Levuka in 3D as five layers that float apart: sea, land, steep land, roads and buildings. Let people turn it and tap one layer to see it alone.' },
  { id: 'hill-walk', app: 'fiji-3d-maps', job: 'How steep is the walk?', find: 'hike climb height ridge track', template: 'profileline',
    data: { label: 'Coast to ridge walk', unit: 'km', hunit: 'm', points: [[0, 10], [1, 35], [2, 90], [3, 185], [4, 290], [5, 380], [6, 330], [7, 190], [8, 70]].map(([d, h]) => ({ d, h })) },
    fields: [num('points.0.h', 'Height at the start', 0, 1400, 1, ' m'), num('points.3.h', 'Height at 3 km', 0, 1400, 1, ' m'), num('points.5.h', 'Height at the top (5 km)', 0, 1400, 1, ' m'), num('points.8.h', 'Height at the end (8 km)', 0, 1400, 1, ' m')],
    words: 'Draw the side view of an 8 km walk. It starts at {0} m, is {1} m high after 3 km, reaches {2} m at the 5 km mark and ends at {3} m. Show the steepest part.' },
  { id: 'near-village', app: 'fiji-3d-maps', job: 'What is close to the village?', find: 'distance clinic school market services', template: 'reachrings',
    data: { centre: { label: 'Village' }, unit: 'km', rings: [5, 10, 15, 20], groups: [{ id: 'health', label: 'Health' }, { id: 'school', label: 'School' }, { id: 'shop', label: 'Shops and market' }], places: [{ id: 'clinic', label: 'Health centre', dist: 2, bearing: 40, group: 'health' }, { id: 'hosp', label: 'Hospital', dist: 14, bearing: 250, group: 'health' }, { id: 'pri', label: 'Primary school', dist: 1, bearing: 320, group: 'school' }, { id: 'sec', label: 'Secondary school', dist: 6, bearing: 120, group: 'school' }, { id: 'mkt', label: 'Town market', dist: 9, bearing: 200, group: 'shop' }] },
    fields: [num('places.0.dist', 'Health centre', 0, 20, 0.5, ' km'), num('places.1.dist', 'Hospital', 0, 20, 0.5, ' km'), num('places.3.dist', 'Secondary school', 0, 20, 0.5, ' km'), num('places.4.dist', 'Town market', 0, 20, 0.5, ' km')],
    words: 'Show how far things are from our village, in rings of 5 km. Health centre {0} km, hospital {1} km, secondary school {2} km, town market {3} km.' },
  /* ---------- Fiji Navigate ---------- */
  { id: 'bus-run', app: 'fiji-navigate', job: 'When does the bus reach my stop?', find: 'timetable stops route morning', template: 'routeline',
    data: { label: 'Morning bus', stops: [{ id: 'hall', label: 'Village hall', time: '06:30' }, { id: 'school', label: 'School', time: '06:45' }, { id: 'clinic', label: 'Health centre', time: '07:00' }, { id: 'market', label: 'Market', time: '07:20' }, { id: 'town', label: 'Town bus stand', time: '07:35' }] },
    fields: [time('stops.0.time', 'Village hall'), time('stops.1.time', 'School'), time('stops.3.time', 'Market'), time('stops.4.time', 'Town bus stand')], rising: 'stops.*.time',
    words: 'Show the morning bus as a line of stops. It leaves the village hall at {0}, reaches the school at {1}, the market at {2} and the town bus stand at {3}. Mark where the bus is now.' },
  { id: 'dry-day', app: 'fiji-navigate', job: 'Which day is driest for the drive?', find: 'weather rain forecast road week', template: 'forecastrow',
    data: { place: 'An example town', unit: '°C', days: [['2027-01-04', 31, 24, 20, 2, 15, 'part'], ['2027-01-05', 30, 24, 60, 9, 20, 'rain'], ['2027-01-06', 28, 23, 80, 22, 30, 'storm'], ['2027-01-07', 29, 23, 40, 4, 25, 'cloud'], ['2027-01-08', 31, 24, 10, 0, 15, 'sun']].map(([date, hi, lo, rain, mm, wind, sky]) => ({ date, hi, lo, rain, mm, wind, sky })) },
    fields: [num('days.0.rain', 'Chance of rain, Monday', 0, 100, 1, '%'), num('days.2.rain', 'Wednesday', 0, 100, 1, '%'), num('days.4.rain', 'Friday', 0, 100, 1, '%')],
    words: 'Show the next five days so I can pick the driest one to drive. The chance of rain is {0}% on Monday, {1}% on Wednesday and {2}% on Friday.' },
  { id: 'reef-tide', app: 'fiji-navigate', job: 'When is the water low enough for the reef?', find: 'tide sea boat low high', template: 'tidecurve',
    data: { place: 'an example harbour', unit: 'm', now: '2027-01-04T10:30', below: { h: 0.5, label: 'Reef walk' }, extremes: [['03T20:58', 0.33], ['04T03:21', 1.68], ['04T09:26', 0.53], ['04T15:28', 1.66], ['04T21:49', 0.33], ['05T04:12', 1.68], ['05T10:16', 0.53], ['05T16:18', 1.66], ['05T22:39', 0.33], ['06T05:02', 1.68]].map(([t, h]) => ({ t: '2027-01-' + t, h })) },
    fields: [num('below.h', 'Low enough at', 0.1, 1.5, 0.05, ' m')],
    words: 'Draw the tide for the next two days and mark the times the water is below {0} m, so I know when I can walk on the reef.' }
];

const cat = JSON.parse(read('catalog.json')), ids = new Set();
const w = { document: { currentScript: null, documentElement: {} } }; w.self = w; vm.runInNewContext(read('v1/brand.js'), w);
export const at = (o, path) => path.split('.').reduce((x, k) => x == null ? x : x[k], o);
for (const e of EXAMPLES) {
  const bad = m => { throw new Error(e.id + ': ' + m); };
  if (ids.has(e.id)) bad('used twice'); ids.add(e.id);
  e.kind ||= 'example';
  if (!cat.templates.some(t => t.id === e.template)) bad('no chart called ' + e.template);
  if (!w.DimauBrand.kits.includes(e.app)) bad('no app called ' + e.app);
  if (!e.data && !(e.src && e.global && sample(e.src.slice(1), e.global))) bad('no data');
  if (!e.fields.length && !e.start) bad('say what it starts from');
  e.fields.forEach((f, i) => { const v = at(e.data, f.path); if (v == null) bad('nothing at ' + f.path); if (f.type !== 'time' && !(v >= f.min && v <= f.max)) bad(f.path + ' is outside its own limits'); if (!e.words.includes('{' + i + '}')) bad('the words leave out ' + f.label); });
}
for (const app of w.DimauBrand.kits) if (EXAMPLES.filter(e => e.app === app).length !== 3) throw new Error('three examples for ' + app + ', please');
const out = JSON.stringify({ apps: w.DimauBrand.kits.map(id => ({ id, name: w.DimauBrand.kit(id).name })), examples: EXAMPLES }, null, 1) + '\n', file = new URL('examples/examples.json', PUB);
if (process.argv.includes('--check')) { if (readFileSync(file, 'utf8') !== out) { console.error('public/examples/examples.json is out of date. Run: node scripts/build-examples.mjs'); process.exit(1); } console.log('examples are up to date'); }
else { writeFileSync(file, out); console.log('wrote ' + EXAMPLES.length + ' examples'); }
