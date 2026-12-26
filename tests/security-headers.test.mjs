// Security headers (red-team audit, 20 Dec 2026): every page sends a clickjacking guard
// (CSP frame-ancestors: this site and the Ops Room preview only), nosniff and a referrer policy.
// Run: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const text = fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Parse into { path: [header lines] }, ignoring comments.
function rules(src) {
  const out = {}; let cur = null;
  for (const line of src.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { assert.ok(!(line in out), `duplicate rule ${line}`); cur = out[line.trim()] = []; }
    else cur.push(line.trim());
  }
  return out;
}

test('every page gets frame-ancestors, nosniff and a referrer policy', () => {
  const all = rules(text)['/*'];
  assert.ok(all, 'a /* rule exists');
  assert.ok(all.includes('X-Content-Type-Options: nosniff'));
  assert.ok(all.includes('Referrer-Policy: strict-origin-when-cross-origin'));
  const csp = all.filter(l => /^Content-Security-Policy:/i.test(l));
  assert.equal(csp.length, 1, 'exactly one CSP line');
  assert.match(csp[0], /frame-ancestors 'self' https:\/\/ops\.dimau-fintech\.com/);
});

test('no other rule sets a second CSP', () => {
  for (const [p, lines] of Object.entries(rules(text))) {
    if (p === '/*') continue;
    assert.ok(!lines.some(l => /^Content-Security-Policy:/i.test(l)), `${p} must not add a second CSP`);
  }
});

test('search engines are told the site name, its address and who runs it', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const [site, company] = JSON.parse(blocks[0][1])['@graph'];
  assert.equal(site.name, 'Dimau Infographics');
  assert.equal(site.url, html.match(/<link rel="canonical" href="([^"]+)"/)[1]);
  assert.equal(site.publisher['@id'], company['@id']);
  assert.equal(company.name, 'Dimau Group');
});
