// Next.js mended eight security faults on 15 December 2026, in 16.5.2 and 15.5.31
// (https://nextjs.org/blog/december-2026-security-release). This stops an older copy coming back,
// for example when two pull requests that both change the lock file are joined.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

/** True for a full release that holds the December 2026 mends. Early test releases do not count. */
function mended(version) {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!parts) return false;
  const [major, minor, patch] = parts.slice(1).map(Number);
  if (major === 15) return minor === 5 && patch >= 31;
  if (major === 16) return minor > 5 || (minor === 5 && patch >= 2);
  return major > 16;
}

test('the rule itself tells mended versions from older ones', () => {
  for (const good of ['15.5.31', '16.5.2', '16.5.3', '16.6.0', '17.0.0']) assert.ok(mended(good), good);
  for (const old of ['14.2.35', '15.5.30', '15.4.99', '16.4.6', '16.5.1', '16.5.2-canary.1', '', 'latest']) assert.ok(!mended(old), old);
});

test('package.json asks for a mended Next.js', () => {
  const { dependencies } = JSON.parse(read('package.json'));
  assert.ok(mended(dependencies.next.replace(/^[\^~]/, '')), `package.json asks for next ${dependencies.next}`);
});

test('every copy of Next.js in the lock file is mended', () => {
  const { packages } = JSON.parse(read('package-lock.json'));
  const versions = Object.entries(packages).filter(([path]) => /(^|\/)node_modules\/next$/.test(path)).map(([, entry]) => entry.version);
  assert.ok(versions.length > 0, 'no copy of next found in the lock file');
  for (const version of versions) assert.ok(mended(version), `the lock file holds next ${version}`);
});

// Six faults in domutils up to 4.0.2 let a deeply nested file slow or stop the part that turns charts into pictures.
// Mended in 4.1.0 (https://github.com/advisories/GHSA-42h4-gpjh-8xhf and five more). linkedom's own parts still ask for
// older copies, so package.json holds every copy at the mended one. This stops an old copy coming back.
function domutilsMended(version) {
  const m = /^(\d+)\.(\d+)\.\d+$/.exec(version);
  return !!m && (+m[1] > 4 || (+m[1] === 4 && +m[2] >= 1));
}
test('the domutils rule tells mended copies from older ones', () => {
  for (const good of ['4.1.0', '4.1.2', '4.2.0', '5.0.0']) assert.ok(domutilsMended(good), good);
  for (const old of ['3.2.2', '4.0.2', '2.8.0', '4.1.0-beta.1', '', 'latest']) assert.ok(!domutilsMended(old), old);
});
test('every copy of domutils in the lock file is mended', () => {
  const { packages } = JSON.parse(read('package-lock.json'));
  const found = Object.entries(packages).filter(([path]) => /(^|\/)node_modules\/domutils$/.test(path));
  assert.ok(found.length > 0, 'no copy found: if linkedom no longer uses domutils, these two tests and the override can go');
  for (const [path, entry] of found) assert.ok(domutilsMended(entry.version), `${path} is ${entry.version}`);
});
