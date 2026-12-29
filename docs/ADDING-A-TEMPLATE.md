# Adding a template

A template earns a place here when it handles a shape of information the library doesn't cover yet, or covers an existing shape in a clearly different way. Each one should have at least one interaction that isn't a stock chart.

## The contract every template follows

- **One file** at `v1/<id>.js`, no dependencies, UMD style: it defines `window.<Global>` in a browser and `module.exports` under CommonJS.
- **Constructor:** `new Global(element, data, options)`. It renders into `element` and never touches the rest of the page.
- **Events:** `on(type, fn)` and `off(type, fn)`. Payloads are plain objects. Document every event in `catalog.json`.
- **Cleanup:** `destroy()` removes listeners, observers and markup.
- **Optional:** `getState()` / `setState(state)` with `{ v: 1, … }` if the reader's progress is worth keeping. The React wrapper's `persistKey` uses them.
- **Theme:** read colours and fonts from the shared `--di-*` tokens (`--di-bg`, `--di-surface`, `--di-fg`, `--di-muted`, `--di-line`, `--di-accent`, `--di-font`, `--di-display`, `--di-mono`, `--di-c-<categoryId>`), with sensible fallbacks. Inject your own CSS once, under a prefix unique to the template.
- **Bright colours only:** copy `PALETTE` from a recent family file. Good is `#078a4a`, bad is `#e0303f`, a warning is `#d57e00`, the accent is `#0a74d8`. No navy, maroon, brown, olive or terracotta fills.
- **An app's own brand:** where a chart picks a colour itself, take the data's colour first, then `kitColour(el, i)` (it reads `--di-s1` to `--di-s12`, set by `v1/brand.js`), then your own palette. Colours that carry a meaning (up or down, late, a warning) stay as they are. With no brand set the chart must look exactly as before.
- **Access:** works with a keyboard, has visible focus, respects `prefers-reduced-motion`, and works at phone width (about 390px) without making the page scroll sideways.
- **Plain language:** messages say what happened in everyday words.

## Steps

Adding a whole family? Follow `.claude/skills/add-template-family/SKILL.md`: `scripts/new-family.py` does steps 3–5's wiring from one spec file, and `scripts/shots.cjs` takes the desktop and phone screenshots.

1. Build `v1/<id>.js` to the contract above.
2. Add sample data at `templates/<id>/sample-data.js`. Say in the first line whether it is real (with source and date) or illustrative.
3. Add a demo page at `templates/<id>/index.html`. Copy an existing one; the "Use it in an app" panel fills itself from `catalog.json`.
4. Add the template to `catalog.json`, the `TEMPLATES` map in `v1/dimau-infographics.js`, the `LOADERS` map in `v1/react/DimauInfographic.jsx`, the site navigation, and a card on `index.html`.
5. Keep the CSS in one `const STYLE = `...`` string added once as `<style id="<prefix>-style">`, then run `node scripts/build-css.cjs` to write `v1/<file>.css` and add the file and its id to `STYLE_IDS` in the loader. This is what lets apps with a strict style policy use it (see README, "Strict style policies").
   Then fill in `use` in `catalog.json` (everyday name, what it is used for, three areas with an example, why) and run `node scripts/build-chart-uses.mjs`, which writes it on the front page and the chart's own page.
6. Add it to `PAGES` in `tests/smoke.cjs` with one interaction, then run `npm test`.
7. Update `TRACKER.md` and open a pull request.
