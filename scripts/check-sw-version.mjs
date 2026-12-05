#!/usr/bin/env node
// Fails a pull request that changes a file the service worker keeps on phones (its PRECACHE list)
// without changing VERSION in that sw.js. Without a new VERSION, installed apps keep serving the old file.
// Usage: node scripts/check-sw-version.mjs [base-ref]   (default origin/main)
// Shared Dimau check, same bytes in every app that uses the Workbox sw.js template.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const base = process.argv[2] || process.env.SW_BASE || 'origin/main';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();

let changed;
try {
  changed = git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean);
} catch (e) {
  console.error(`Could not compare with ${base}: ${e.message.split('\n')[0]}`);
  process.exit(2);
}

const sws = git('ls-files').split('\n').filter((p) => /(^|\/)(sw|service-worker)\.js$/.test(p) && !/node_modules|archive/.test(p));
const problems = [];

for (const sw of sws) {
  const src = readFileSync(sw, 'utf8');
  const pre = src.match(/const PRECACHE = \[([^\]]*)\]/);
  if (!pre || !/const VERSION = '/.test(src)) continue; // not the Workbox template
  const dir = dirname(sw) === '.' ? '' : dirname(sw);
  const files = pre[1].split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean).map((url) => {
    const rel = url === '/' ? 'index.html' : url.replace(/^\//, '').replace(/\/$/, '/index.html');
    return dir ? join(dir, rel).replace(/\\/g, '/') : rel;
  }).filter((p) => existsSync(p) || changed.includes(p));
  const touched = files.filter((p) => changed.includes(p));
  if (!touched.length) continue;
  let versionChanged = false;
  if (changed.includes(sw)) {
    let old = '';
    try { old = git('show', `${base}:${sw}`); } catch { old = ''; }
    const v = (s) => (s.match(/const VERSION = '([^']*)'/) || [])[1];
    versionChanged = v(old) !== v(src);
  }
  if (!versionChanged) problems.push(`${sw}: ${touched.join(', ')} changed but VERSION did not. Change VERSION in ${sw} (for example to today's date) so installed apps fetch the new copy.`);
}

if (problems.length) {
  console.error('Installed apps would keep the old file:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`sw VERSION check: ok (${sws.length} service worker file(s), ${changed.length} changed file(s))`);
