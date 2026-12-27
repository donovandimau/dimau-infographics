## 27 December 2026 - Claude (Creator Builder) - A bar or line chart as a picture from a web address

- `/api/v1/chart.png?type=bar&title=...&labels=Mon|Tue&values=12|18` answers with a 1200 x 630 PNG for an email, a link preview or an `<img>`. Parts and limits are in the README. A wrong address gets a 400 with one plain sentence, never a guessed chart.
- The live Worker had only files. It now has a small script, `cloudflare/worker.js`, reached only when no file has the address, so every page and `/v1/` file is served as before.
- `cloudflare/chart-picture.js` draws it with no package: it reads the letters from `public/fonts/` and writes the PNG itself. The package first suggested (@cf-wasm/resvg) was not needed.
- The bar chart and line chart pages have a form for it: "Get it as a picture with its own address" (`templates/demo.js`, `find.css?v=3`).
- `sw.js` VERSION `2026-12-27-chart-picture`. No template, option or event in `/v1/` changed. To undo: revert the pull request.
- Not tried: the live service, Safari, Firefox, a real phone, a real email or link preview.

## 2026-12-27 - Claude - Only named places may run code on the page
Owner approved on 27 Dec 2026, after the Dimau Bati check. The page rules in `public/_headers` now list where scripts may come from; the browser refuses any other. Who may frame the page is unchanged. Tried on the live site at 390 and 1440 wide before merging: nothing refused. **A script from a new address must be added to that list or it will not run.**
## 27 December 2026 - Claude - No more freezing while scrolling the front page
## 2026-12-27 - Claude - No code runs from public library sites
Owner approved on 27 Dec 2026 (Dimau Bati follow-up). `cdn.jsdelivr.net` is off the list in `public/_headers`. The install box and date picker are in `public/vendor/`, and all 160 pages point there. Nothing under `/v1/` changed. The offline helper (`sw.js`) had stopped starting earlier today, because the new page rules refused its Workbox files; it now loads them from `/vendor/workbox-7.4.1/` and starts again. The kit's own `cdn` option in `dimau-pwa.js` would now be refused: use `data-vendor="/vendor/"`. To add an outside library, put an exact version in `vendor/`; do not add a public library site back to the list. Tried in a real browser at 1440 and 390 wide with the new rules on: nothing refused.

