/*! Dimau Infographics brand kit 1.0
 *  An app's logo, colours and fonts, set once and used by every chart.
 *
 *  DimauInfographics.brand('fijian-bible');                       a kit kept in this file
 *  DimauInfographics.brand({ name, main, second, third, heading, body, logo });   the app's own
 *  DimauInfographics.brand(null);                                 back to the shared look
 *
 *  Colours are #rrggbb. On the charts a dark or dull one is lifted to a bright one of the same hue, and one too faint to
 *  read is made a little stronger. A colour that a chart's own data gives keeps its meaning and is left alone,
 *  and so is any --di-* value the app sets on the chart itself. Fonts must be ones the app already loads.
 */
(function (root) {
  'use strict';
  var here = document.currentScript && document.currentScript.src, base = here ? here.replace(/[^/]*(\?.*)?$/, '') : '/v1/';
  var KITS = {
    'fiji-tap': { name: 'Fiji Tap', main: '#0a84ff', second: '#ff6b2c', third: '#00b4c8', heading: 'Manrope, system-ui, sans-serif', body: 'Lexend, system-ui, sans-serif' },
    'soli-fiji': { name: 'Soli Fiji', main: '#ed1c2e', second: '#1b9cf0', third: '#ff6d1f', heading: '"Segoe UI", system-ui, sans-serif', body: 'Arial, Helvetica, sans-serif' },
    'bula-score': { name: 'Bula Score', main: '#1479e8', second: '#16b857', third: '#ff4a5e', heading: '"Segoe UI", Arial, sans-serif', body: 'Arial, Helvetica, sans-serif' },
    'fijian-bible': { name: 'Fijian Bible', main: '#1a8cf0', second: '#ff701f', third: '#00aea0', heading: 'Manrope, system-ui, sans-serif', body: 'Manrope, system-ui, sans-serif' },
    'fijilearn': { name: 'FijiLearn', main: '#1697e8', second: '#ff701f', third: '#f43f8e', heading: 'Verdana, Geneva, Arial, sans-serif', body: 'Verdana, Geneva, Arial, sans-serif' },
    'fiji-history': { name: 'Fiji History', main: '#1fa9e8', second: '#ff701f', third: '#f0386b', heading: 'Manrope, system-ui, sans-serif', body: 'Manrope, system-ui, sans-serif' },
    'fiji-3d-maps': { name: 'Fiji 3D Maps', main: '#00a9c4', second: '#ff6a3d', third: '#2fb344', heading: 'Verdana, Geneva, Arial, sans-serif', body: 'Verdana, Geneva, Arial, sans-serif' },
    'fiji-navigate': { name: 'Fiji Navigate', main: '#2fae3a', second: '#1e96f0', third: '#ff6a1a', heading: 'Verdana, Geneva, Arial, sans-serif', body: 'Verdana, Geneva, Arial, sans-serif' }
  };
  Object.keys(KITS).forEach(function (id) { KITS[id].id = id; KITS[id].logo = base + 'brands/' + id + '.webp'; });

  /* ---------- colour ---------- */
  var REST = ['#0091f0', '#ff6a1a', '#00ab55', '#f5325c', '#8b5cf6', '#00a5b5', '#ec3fa0', '#e07b00', '#5b7cfa', '#5fa800', '#c44be0', '#ff5a4a', '#00a98a', '#3f9be0', '#e0559a', '#4f6df5', '#f0483a', '#b07cf0'];
  var PAPER = { light: { surface: '#ffffff', bg: [0.972, 0.012], line: [0.885, 0.026] }, dark: { surface: '#10202f', bg: null, line: null } };
  function hex(c) { var m = /^\s*#?([0-9a-f]{3}|[0-9a-f]{6})\s*$/i.exec(c == null ? '' : c); if (!m) return null; var h = m[1].toLowerCase(); return '#' + (h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h); }
  function parts(h) { return [1, 3, 5].map(function (i) { var v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }
  function glow(h) { var p = parts(h); return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; }
  function contrast(a, b) { var x = glow(a), y = glow(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function lab(p) { var l = Math.cbrt(0.4122214708 * p[0] + 0.5363325363 * p[1] + 0.0514459929 * p[2]), m = Math.cbrt(0.2119034982 * p[0] + 0.6806995451 * p[1] + 0.1073969566 * p[2]), s = Math.cbrt(0.0883024619 * p[0] + 0.2817188376 * p[1] + 0.6299787005 * p[2]); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; }
  function unlab(q) { var l = Math.pow(q[0] + 0.3963377774 * q[1] + 0.2158037573 * q[2], 3), m = Math.pow(q[0] - 0.1055613458 * q[1] - 0.0638541728 * q[2], 3), s = Math.pow(q[0] - 0.0894841775 * q[1] - 1.291485548 * q[2], 3); return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; }
  function write(p) { return '#' + p.map(function (v) { v = Math.max(0, Math.min(1, v)); v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join(''); }
  /** Lightness l, strength c and hue h (radians) as #rrggbb, giving up strength rather than hue when a screen cannot show it. */
  function mix(l, c, h) { for (var k = 0; k < 40; k++) { var p = unlab([l, c * Math.cos(h), c * Math.sin(h)]); if (Math.min.apply(0, p) >= -0.0005 && Math.max.apply(0, p) <= 1.0005) return write(p); c *= 0.92; } return write(unlab([l, 0, 0])); }
  /** The same colour, moved only as far as it must be to stand out from the paper. */
  function readable(c, paper, least) {
    if (contrast(c, paper) >= least) return c;
    var q = lab(parts(c)), s = Math.hypot(q[1], q[2]), h = Math.atan2(q[2], q[1]), step = glow(paper) > 0.18 ? -0.01 : 0.01, out = c;
    for (var l = q[0] + step; l > 0 && l < 1; l += step) { out = mix(l, s, h); if (contrast(out, paper) >= least) break; }
    return out;
  }
  // how a colour looks to the most common kind of colour blindness (Machado 2009, deuteranopia)
  function unred(p) { return [0.367322 * p[0] + 0.860646 * p[1] - 0.227968 * p[2], 0.280085 * p[0] + 0.672501 * p[1] + 0.047413 * p[2], -0.01182 * p[0] + 0.04294 * p[1] + 0.968881 * p[2]].map(function (v) { return Math.max(0, Math.min(1, v)); }); }
  function gap(a, b) { var x = lab(a), y = lab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
  function apart(a, b) { var x = parts(a), y = parts(b); return Math.min(gap(x, y), 1.6 * gap(unred(x), unred(y))); }
  /** Bright, never murky: a dark or dull colour is lifted to a lively one of the same hue. Greys and blacks stay grey. */
  function lively(c) {
    var q = lab(parts(c)), s = Math.hypot(q[1], q[2]), h = Math.atan2(q[2], q[1]); if (s < 0.03) return q[0] < 0.5 ? mix(0.5, s, h) : c;
    if (h > 1.25 && h < 1.95) h = 1.1; // yellow turns brown when it is made readable, so it becomes amber
    return q[0] >= 0.58 && s >= 0.13 && h !== 1.1 ? c : mix(Math.max(0.62, Math.min(q[0], 0.68)), Math.max(s, 0.2), h);
  }
  /** A colour for a part of a chart: bright, it stands out from the page, and white lettering on it can still be read. */
  function part(c, paper) { c = lively(c); return glow(paper) > 0.18 ? readable(c, paper, 3.05) : readable(readable(c, '#ffffff', 3.05), paper, 3); }
  /** Twelve colours for the parts of a chart: the brand's own first, then others that cannot be mistaken for them. */
  function series(kit, paper) {
    var own = [kit.main, kit.second, kit.third].map(hex).filter(Boolean), out = [], pool = REST.map(function (c) { return part(c, paper); });
    own.forEach(function (c) { c = part(c, paper); if (out.every(function (o) { return apart(o, c) >= 0.06; })) out.push(c); });
    while (out.length < 12 && pool.length) {
      var best = 0, far = -1;
      pool.forEach(function (c, i) { var d = Math.min.apply(0, out.map(function (o) { return apart(o, c); })); if (d > far) { far = d; best = i; } });
      out.push(pool.splice(best, 1)[0]);
    }
    return out;
  }
  function look(kit, mode) {
    var P = PAPER[mode], main = hex(kit.main), t = {};
    if (main) {
      var q = lab(parts(main)), h = Math.atan2(q[2], q[1]), grey = Math.hypot(q[1], q[2]) < 0.02 ? 0 : 1;
      t['--di-accent'] = readable(main, P.surface, 4.6); t['--di-water'] = readable(main, P.surface, 3);
      if (P.bg) { t['--di-bg'] = mix(P.bg[0], P.bg[1] * grey, h); t['--di-line'] = mix(P.line[0], P.line[1] * grey, h); }
    }
    if (main || hex(kit.second) || hex(kit.third)) series(kit, P.surface).forEach(function (c, i) { t['--di-s' + (i + 1)] = c; });
    if (font(kit.body)) t['--di-font'] = font(kit.body);
    if (font(kit.heading || kit.body)) t['--di-display'] = font(kit.heading || kit.body);
    return t;
  }
  function font(f) { f = String(f == null ? '' : f).trim(); return /^[\w\s"',.-]{1,160}$/.test(f) ? f : ''; }
  function picture(u) { u = String(u == null ? '' : u).trim(); return /^(https:\/\/|\/(?!\/)|\.{1,2}\/|data:image\/(png|jpeg|webp|svg\+xml)[;,])/i.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u) ? u : ''; }
  /** A kit by name, or a kit made safe to use. Null when there is nothing in it to use. */
  function kitOf(k) {
    if (typeof k === 'string') { if (!Object.prototype.hasOwnProperty.call(KITS, k)) throw new Error('Dimau Infographics: no brand called "' + k + '". Available: ' + Object.keys(KITS).join(', ')); return KITS[k]; }
    if (!k || typeof k !== 'object') return null;
    var out = { id: String(k.id || 'own'), name: String(k.name == null ? '' : k.name).slice(0, 60), main: hex(k.main), second: hex(k.second), third: hex(k.third), heading: font(k.heading), body: font(k.body), logo: picture(k.logo) };
    return out.main || out.second || out.third || out.heading || out.body || out.logo || out.name ? out : null;
  }
  /** What had to change for the colours to be readable: [{ part, from, light, dark }]. */
  function check(k) { k = kitOf(k); return !k ? [] : ['main', 'second', 'third'].filter(function (p) { return k[p]; }).map(function (p) { return { part: p, from: k[p], light: part(k[p], PAPER.light.surface), dark: part(k[p], PAPER.dark.surface) }; }); }

  /* ---------- on the page ---------- */
  var worn = new Map(), html = document.documentElement, night = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : null, watching = false;
  function modeOf(el) { var own = el.getAttribute('data-di-theme') || html.getAttribute('data-theme'); return own === 'dark' || own === 'light' ? own : night && night.matches ? 'dark' : 'light'; }
  function dress(el, w) {
    w.mode = modeOf(el); var t = look(w.kit, w.mode);
    Object.keys(w.set).forEach(function (n) { if (!(n in t) && el.style.getPropertyValue(n) === w.set[n]) el.style.removeProperty(n); });
    Object.keys(t).forEach(function (n) { var now = el.style.getPropertyValue(n); if (now && now !== w.set[n]) return delete t[n]; el.style.setProperty(n, t[n]); t[n] = el.style.getPropertyValue(n); });
    w.set = t;
  }
  function badge(el, w) {
    if (!w.logo) return;
    if (w.mark && w.mark.parentNode === el) { if (el.lastElementChild !== w.mark) el.appendChild(w.mark); else if (el.childElementCount === 1) el.removeChild(w.mark); return; }
    if (!el.childElementCount) return; // the chart has been taken away
    var p = w.mark; if (!p) {
      p = w.mark = document.createElement('p'); p.className = 'di-brand';
      Object.assign(p.style, { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', margin: '8px 0 0', padding: '0 4px', fontSize: '13px', fontWeight: '600', lineHeight: '24px', color: 'var(--di-muted)', fontFamily: 'var(--di-font)' });
      if (w.kit.logo) { var im = document.createElement('img'); im.alt = w.kit.name ? '' : 'Logo'; im.width = im.height = 24; Object.assign(im.style, { width: '24px', height: '24px', objectFit: 'contain', borderRadius: '5px', margin: '0' }); im.onerror = function () { im.remove(); if (!p.childNodes.length) p.remove(); }; im.src = w.kit.logo; p.appendChild(im); }
      if (w.kit.name) { var b = document.createElement('span'); b.textContent = w.kit.name; p.appendChild(b); }
    }
    el.appendChild(p);
  }
  function watch() {
    if (watching) return; watching = true;
    var turn = function () { var any = false; worn.forEach(function (w, el) { if (!el.isConnected) return; if (modeOf(el) !== w.mode) { dress(el, w); any = true; } }); if (any) redraw(); };
    new MutationObserver(turn).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
    if (night) night.addEventListener ? night.addEventListener('change', turn) : night.addListener(turn);
  }
  /** Charts already on the page draw themselves again when the page's theme is set, even to what it was. */
  function redraw() { var was = html.getAttribute('class'); html.setAttribute('class', was || ''); if (was == null) html.removeAttribute('class'); }
  function clear(el) { var w = worn.get(el); if (!w) return; worn.delete(el); w.eye && w.eye.disconnect(); if (w.mark && w.mark.parentNode === el) el.removeChild(w.mark); Object.keys(w.set).forEach(function (n) { if (el.style.getPropertyValue(n) === w.set[n]) el.style.removeProperty(n); }); el.removeAttribute('data-di-brand'); }
  /** Puts a kit on one chart's box. Call with { logo: false } to leave the logo and name off. */
  function apply(el, k, o) {
    k = kitOf(k); clear(el); worn.forEach(function (_, e) { if (!e.isConnected) clear(e); }); if (!k) return null;
    var w = { kit: k, set: {}, logo: !(o && o.logo === false) && !!(k.logo || k.name), mark: null, mode: '' }; worn.set(el, w); el.setAttribute('data-di-brand', k.id); dress(el, w); watch();
    if (w.logo) { w.eye = new MutationObserver(function () { badge(el, w); }); w.eye.observe(el, { childList: true }); badge(el, w); }
    return k;
  }
  /** The kit saved on this device by the library's Brand page. Only the library's own pages read it. */
  function saved(k) { try { if (k === undefined) return kitOf(JSON.parse(localStorage.getItem('di-brand') || 'null')); if (k) localStorage.setItem('di-brand', JSON.stringify(typeof k === 'string' ? k : kitOf(k))); else localStorage.removeItem('di-brand'); return true; } catch (_) { return k === undefined ? null : false; } }

  root.DimauBrand = { kits: Object.keys(KITS), kit: kitOf, look: function (k, mode) { k = kitOf(k); return k ? look(k, mode === 'dark' ? 'dark' : 'light') : {}; }, check: check, contrast: contrast, apart: apart, apply: apply, clear: clear, redraw: redraw, saved: saved };
})(typeof self !== 'undefined' ? self : this);
