// npm ci --ignore-scripts && node build.mjs  ->  ../public/v1/motion.js and its licence notices.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] || path.join(dir, '../public/v1'));
const slash = p => p.replaceAll('\\', '/');

// Motion Canvas also draws LaTeX. Its maths engine is over 1 MB and no chart uses it, so it is left out.
const leaveOut = {
  name: 'leave-out-latex',
  setup(b) {
    // Motion Canvas 3.17.2 points at its own source folder here, which it does not publish.
    b.onResolve({ filter: /^@motion-canvas\/2d\/src\/lib\/jsx-runtime$/ }, () => ({ path: path.join(dir, 'node_modules/@motion-canvas/2d/lib/jsx-runtime.js') }));
    b.onResolve({ filter: /^mathjax-full\// }, a => ({ path: a.path, namespace: 'empty' }));
    b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ loader: 'js', contents: `
      const none = () => ({});
      module.exports = { mathjax: { document: none }, TeX: class {}, SVG: class {}, AllPackages: [], liteAdaptor: none, RegisterHTMLHandler: none };` }));
  },
};

const result = await build({
  absWorkingDir: dir, entryPoints: ['src/index.js'], outfile: path.join(out, 'motion.js'), bundle: true, format: 'iife', globalName: 'DimauMotion',
  platform: 'browser', target: 'es2022', minify: true, tsconfigRaw: { compilerOptions: { alwaysStrict: true } }, keepNames: false, legalComments: 'none', metafile: true, plugins: [leaveOut],
  define: { 'import.meta.hot': 'undefined', 'import.meta.env': '{}' },
});

const packages = new Map();
for (const input of Object.keys(result.metafile.inputs)) {
  const m = /^(.*node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(slash(input));
  if (!m || packages.has(m[1])) continue; // by folder, so two versions of one package are both listed
  const base = path.join(dir, m[1]), p = JSON.parse(fs.readFileSync(path.join(base, 'package.json'), 'utf8'));
  p.license = p.license?.type || p.license || p.licenses?.map(l => l.type || l).join(' OR ') || 'none stated';
  const names = fs.readdirSync(base).filter(n => /^(licen[cs]e|copying|copyright)(\.|$|-)/i.test(n));
  packages.set(m[1], { name: p.name, version: p.version, license: p.license, text: names.map(n => fs.readFileSync(path.join(base, n), 'utf8').trim()).join('\n') || `Licence stated in package.json: ${p.license}` });
}
const allowed = ['MIT', 'ISC', 'BSD-3-Clause', 'BSD-2-Clause', 'Apache-2.0', '0BSD', '(BSD-3-Clause AND Apache-2.0)'];
for (const p of packages.values()) if (!allowed.includes(p.license)) throw Error(`Check the licence of ${p.name}: ${p.license}`);
const list = [...packages.values()].sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(out, 'motion-licences.txt'), list.map(p => `${p.name}@${p.version} (${p.license})\n${p.text}`).join('\n\n----\n\n') + '\n');
const file = path.join(out, 'motion.js'), code = fs.readFileSync(file, 'utf8');

fs.writeFileSync(file, '/* DimauMotion: charts and storyboards to MP4 or GIF. Built from motion/ in dimau-infographics. Licences: motion-licences.txt */\n' + code);
console.log(`motion.js ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${list.length} packages: ${list.map(p => p.name + ' ' + p.license).join(', ')}`);
