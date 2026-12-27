#!/usr/bin/env node
// Writes what every chart is used for (its everyday name, the job it does, three areas with an example, and why it suits)
// from public/catalog.json into the front page and all chart pages. Run after any change to a chart's "use" in the catalogue:
//   node scripts/build-chart-uses.mjs           write the pages
//   node scripts/build-chart-uses.mjs --check   fail if a page is out of date (part of npm test)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../public');
const CHECK = process.argv.includes('--check');
const { areas, templates } = JSON.parse(readFileSync(join(ROOT, 'catalog.json'), 'utf8'));
const label = Object.fromEntries(areas.map(a => [a.id, a.label]));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

for (const t of templates) {
  const u = t.use;
  if (!u || !u.known || !u.usedFor || !u.why || !Array.isArray(u.areas) || u.areas.length < 3) throw new Error(t.id + ': fill in "use" (known, usedFor, three areas, why) in catalog.json');
  for (const a of u.areas) if (!label[a.area] || !a.example) throw new Error(t.id + ': area "' + a.area + '" is not in the catalogue list, or has no example');
}
const byId = Object.fromEntries(templates.map(t => [t.id, t]));

const where = u => u.areas.map(a => `<li><button type="button" data-area="${a.area}"><b>${esc(label[a.area])}</b> <span>${esc(upper(a.example))}</span></button></li>`).join('');
const facts = u => `<div class="cu"><h4>Used for</h4><p>${esc(u.usedFor)}</p><h4>Where</h4><ul>${where(u)}</ul><h4>Why this chart</h4><p>${esc(u.why)}</p></div>`;
const card = id => `<!--use:${id}-->${facts(byId[id].use)}<!--/use-->`;
const swap = /<!--use:[\w-]+-->[\s\S]*?<!--\/use-->/g;

function home(html) {
  const seen = new Set();
  html = html.replace(swap, '');
  // Cards in a subject: the everyday name sits with the chart's own name, the facts sit under the link.
  html = html.replace(/<li><a href="\/templates\/([\w-]+)\/">(?:<span class="nm">)?<b>([^<]*)<\/b>(?:<i>[^<]*<\/i><\/span>)?<span>([^<]*)<\/span><\/a>\s*<\/li>/g, (_, id, name, look) => {
    seen.add(id);
    return `<li><a href="/templates/${id}/"><span class="nm"><b>${name}</b><i>${esc(byId[id].use.known)}</i></span><span>${look}</span></a>${card(id)}</li>`;
  });
  // The four big cards at the top
  html = html.replace(/(\n *)(<div class="row"><a class="btn primary" href="\/templates\/([\w-]+)\/">)/g, (_, gap, rest, id) => { seen.add(id); return `${gap}${card(id)}${rest}`; });
  // Signal cards
  html = html.replace(/(<a class="card-tile" href="\/templates\/([\w-]+)\/">.*?<\/a>)/g, (_, link, id) => { seen.add(id); return link + card(id); });
  const missing = templates.filter(t => !seen.has(t.id)).map(t => t.id);
  if (missing.length) throw new Error('no card on the front page for: ' + missing.join(', '));
  const count = id => templates.filter(t => t.use.areas.some(a => a.area === id)).length;
  const pills = areas.map(a => `<button type="button" data-area="${a.id}">${esc(a.label)} <em>${count(a.id)}</em></button>`).join('');
  if (!/<!--areas-->[\s\S]*?<!--\/areas-->/.test(html)) throw new Error('index.html: the <!--areas--> place is missing');
  return html.replace(/<!--areas-->[\s\S]*?<!--\/areas-->/, () => `<!--areas-->${pills}<!--/areas-->`);
}
function page(html, t) {
  const u = t.use;
  html = html.replace(/ *<!--use:[\w-]+-->[\s\S]*?<!--\/use-->\n/g, '');
  if (!html.includes('href="/premium.css')) html = html.replace('<link rel="stylesheet" href="/site.css">', '<link rel="stylesheet" href="/site.css">\n<link rel="stylesheet" href="/premium.css?v=1">');
  const block = `  <!--use:${t.id}--><section class="panel chart-use" aria-labelledby="cu-h"><h2 id="cu-h">What it is used for</h2><p class="cu-known">Also known as: <b>${esc(u.known)}</b></p><div class="cu-grid"><div><h3>The job it does</h3><p>${esc(u.usedFor)}</p></div><div><h3>Where it is used</h3><ul>${where(u)}</ul></div><div><h3>Why this chart</h3><p>${esc(u.why)}</p></div></div></section><!--/use-->\n`;
  const at = html.search(/ *<section class="panel use stack"/);
  if (at < 0) throw new Error(t.id + ': no "use" section to put the facts above');
  return html.slice(0, at) + block + html.slice(at);
}

const stale = [];
function put(file, make) {
  const was = readFileSync(join(ROOT, file), 'utf8'), now = make(was);
  if (was === now) return;
  if (CHECK) stale.push(file); else writeFileSync(join(ROOT, file), now);
}
put('index.html', home);
for (const t of templates) put(`templates/${t.id}/index.html`, html => page(html, t));
if (stale.length) { console.error('Out of date, run node scripts/build-chart-uses.mjs:\n  ' + stale.join('\n  ')); process.exit(1); }
console.log(`What it is used for: ${templates.length} charts, ${areas.length} areas ${CHECK ? 'checked' : 'written'}`);
