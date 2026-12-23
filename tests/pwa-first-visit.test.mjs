import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// 14 Dec 2026: a first visit loaded the whole page twice. sw.js takes charge of the open page straight away
// (clientsClaim), that fires controllerchange, and dimau-pwa.js reloaded on every controllerchange. These tests
// run the real kit in a sandbox with stand-ins for the browser.
const pwaSource = readFileSync(new URL('../public/dimau-pwa.js', import.meta.url), 'utf8');

function runPwaKit({controlled}) {
  const calls = {reloads: 0};
  const listeners = {serviceWorker: {}};
  const loadHandlers = [];
  const element = () => ({setAttribute() {}, appendChild() {}, append() {}, remove() {}, addEventListener() {}, querySelector: () => ({}), style: {}, dataset: {}});
  const document = {
    currentScript: {dataset: {sw: '/sw.js'}},
    createElement: element, head: element(), body: element(), documentElement: element(),
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
  };
  const location = {href: 'https://app.test/', reload: () => { calls.reloads++; }};
  const navigator = {
    onLine: true,
    serviceWorker: {
      controller: controlled ? {postMessage() {}} : null,
      register: () => Promise.resolve({addEventListener() {}, update: () => Promise.resolve(), waiting: null}),
      getRegistrations: () => Promise.resolve([]),
      addEventListener: (type, fn) => { listeners.serviceWorker[type] = fn; },
    },
  };
  const window = {
    addEventListener: (type, fn) => { if (type === 'load') loadHandlers.push(fn); },
    matchMedia: () => ({matches: false, addEventListener() {}}),
  };
  window.self = window;
  window.top = window;
  vm.runInNewContext(pwaSource, {
    window, document, navigator, location, URL, Promise, setTimeout, clearTimeout, console,
    localStorage: {getItem: () => '1', setItem() {}},
  });
  loadHandlers.forEach(fn => fn());
  return {calls, listeners};
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('a first visit is not reloaded when the new worker takes charge of it', async () => {
  const {calls, listeners} = runPwaKit({controlled: false});
  await settle();
  listeners.serviceWorker.controllerchange();
  assert.equal(calls.reloads, 0, 'the page came from the network, so it is already current');
});

test('a page served by an older worker still reloads once when a new version takes over', async () => {
  const {calls, listeners} = runPwaKit({controlled: true});
  await settle();
  listeners.serviceWorker.controllerchange();
  listeners.serviceWorker.controllerchange();
  assert.equal(calls.reloads, 1);
});

test('after a first visit, a later new version still reloads the page', async () => {
  const {calls, listeners} = runPwaKit({controlled: false});
  await settle();
  listeners.serviceWorker.controllerchange();
  assert.equal(calls.reloads, 0);
  listeners.serviceWorker.controllerchange();
  assert.equal(calls.reloads, 1, 'a deploy while the first-visit tab stays open still updates it');
});

// 23 Dec 2026: the saved list held the home page, so returning visitors kept the old page after a release.
test('the saved list never holds a page, and every site file in it carries a version', () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  const list = [...sw.match(/const PRECACHE = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.ok(list.length > 0);
  assert.deepEqual(list.filter(u => u.endsWith('/') || /\.html(\?|$)/.test(u)), []);
  assert.deepEqual(list.filter(u => /\.(css|js)$/.test(u) && u !== '/dimau-pwa.js'), []);
});
