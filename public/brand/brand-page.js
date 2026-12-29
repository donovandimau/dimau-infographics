/* The Brand page: pick an app's kit or make one, see it on live charts, use it across the library or copy it for an app. */
(function () {
  'use strict';
  var B = window.DimauBrand, D = window.DimauInfographics, $ = function (id) { return document.getElementById(id); };
  var FONTS = [['Manrope', 'Manrope, system-ui, sans-serif'], ['Lexend', 'Lexend, system-ui, sans-serif'], ['Sora', 'Sora, system-ui, sans-serif'], ['Verdana', 'Verdana, Geneva, Arial, sans-serif'], ['Arial', 'Arial, Helvetica, sans-serif'], ['Segoe UI', '"Segoe UI", system-ui, sans-serif'], ['Georgia', 'Georgia, "Times New Roman", serif']];
  var CHARTS = [['barchart', window.BARCHART_DATA], ['donut', window.DONUT_DATA], ['tidepool', window.TIDEPOOL_DATA], ['roadmap', window.ROADMAP_DATA]];
  var kit = null, mode = 'light', busy = null;
  function copyOf(k) { return { id: k.id, name: k.name, main: k.main, second: k.second, third: k.third, heading: k.heading, body: k.body, logo: k.logo }; }
  function listed() { return B.kits.indexOf(kit.id) >= 0; }
  function nearest(font) { var first = String(font || '').split(',')[0].replace(/["']/g, '').trim(); return (FONTS.find(function (f) { return f[0] === first; }) || ['Arial', 'Arial, Helvetica, sans-serif'])[1]; }
  ['f-heading', 'f-body'].forEach(function (id) { FONTS.forEach(function (f) { var o = document.createElement('option'); o.textContent = f[0]; o.value = f[1]; $(id).appendChild(o); }); });
  B.kits.forEach(function (id) {
    var k = B.kit(id), b = document.createElement('button'), im = document.createElement('img'); b.type = 'button'; b.dataset.kit = id; im.src = k.logo; im.alt = ''; im.width = im.height = 40; b.append(im, k.name);
    b.onclick = function () { choose(copyOf(k)); }; $('kits').appendChild(b);
  });
  function choose(k) { kit = k; fill(); draw(); }
  /** The form shows the kit as it is. */
  function fill() {
    $('f-name').value = kit.name || ''; ['main', 'second', 'third'].forEach(function (p) { $('f-' + p).value = kit[p] || '#0b6fa4'; });
    $('f-heading').value = nearest(kit.heading); $('f-body').value = nearest(kit.body);
    $('logo').hidden = $('no-logo').hidden = !kit.logo; if (kit.logo) $('logo').src = kit.logo;
    document.querySelectorAll('[data-kit]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.kit === kit.id)); });
  }
  /** Any change makes it the reader's own kit. */
  function own() { if (listed()) kit = copyOf(kit); kit.id = 'own'; }
  function mounted() {
    return busy || (busy = Promise.all(CHARTS.map(function (c) { return D.mount('#c-' + c[0], { template: c[0], data: c[1], brand: kit }); })));
  }
  function draw() {
    var look = B.look(kit, mode), code = snippet();
    document.querySelectorAll('.bk-chart').forEach(function (box) { box.setAttribute('data-di-theme', mode); B.apply(box, kit, { logo: false }); });
    $('swatches').replaceChildren.apply($('swatches'), [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { var li = document.createElement('li'); li.style.background = look['--di-s' + i]; return li; }));
    CHARTS.forEach(function (c) { $('c-' + c[0]).setAttribute('data-di-theme', mode); });
    mounted().then(function () { CHARTS.forEach(function (c) { B.apply($('c-' + c[0]), kit); }); B.redraw(); }).catch(function (e) { busy = null; say('The charts could not be shown. ' + e.message); });
    $('code').textContent = code.replace(/(data:image\/\w+;base64,.{24})[^"']+/, '$1…');
    var moved = B.check(kit).filter(function (c) { return c[mode] !== c.from; }).map(function (c) { return { main: 'main', second: 'second', third: 'third' }[c.part]; });
    say(moved.length ? 'Your ' + moved.join(' and ') + (moved.length > 1 ? ' colours are' : ' colour is') + ' adjusted a little on charts, so they are easy to read.' : 'These colours are easy to read as they are.');
    $('off').hidden = !B.saved();
  }
  function say(t) { $('note').textContent = t; }
  function snippet() {
    var src = location.origin + '/v1/dimau-infographics.js';
    if (listed()) return '<script src="' + src + '" data-brand="' + kit.id + '"><\/script>';
    var k = copyOf(kit); delete k.id; Object.keys(k).forEach(function (n) { if (!k[n]) delete k[n]; });
    return '<script src="' + src + '"><\/script>\n<script>\n  DimauInfographics.brand(' + JSON.stringify(k, null, 2).replace(/</g, '\\u003c').replace(/\n/g, '\n  ') + ');\n<\/script>';
  }
  $('form').onsubmit = function (e) { e.preventDefault(); };
  $('f-name').oninput = function () { own(); kit.name = this.value.trim(); fillPicked(); draw(); };
  function fillPicked() { document.querySelectorAll('[data-kit]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); }
  ['main', 'second', 'third'].forEach(function (p) { $('f-' + p).oninput = function () { own(); kit[p] = this.value; fillPicked(); draw(); }; });
  ['heading', 'body'].forEach(function (p) { $('f-' + p).onchange = function () { own(); kit[p] = this.value; fillPicked(); draw(); }; });
  $('no-logo').onclick = function () { own(); kit.logo = ''; $('f-logo').value = ''; fill(); draw(); };
  /** The logo never leaves the device: it is made small here and kept inside the kit. */
  $('f-logo').onchange = function () {
    var f = this.files && this.files[0]; if (!f) return; var url = URL.createObjectURL(f), im = new Image();
    im.onload = function () {
      var c = document.createElement('canvas'), k = Math.min(1, 96 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); own(); kit.logo = c.toDataURL('image/png'); fill(); draw();
    };
    im.onerror = function () { URL.revokeObjectURL(url); say('That file is not a picture we can use. Choose a PNG, JPG or WebP.'); };
    im.src = url;
  };
  $('save').onclick = function () { var ok = B.saved(listed() ? kit.id : kit); $('off').hidden = !ok; say(ok ? 'Done. Open any chart here and it wears ' + (kit.name || 'your brand') + '.' : 'This browser would not keep it. Copy it for an app instead.'); };
  $('off').onclick = function () { B.saved(null); this.hidden = true; say('The charts here are back to the library look.'); };
  $('copy').onclick = function () { var t = snippet(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { say('Copied. Paste it into the app before its charts.'); }, function () { document.querySelector('.bk details').open = true; say('Select the code below the charts and copy it.'); }); };
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { mode = b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw(); }; });
  var had = B.saved(); choose(had ? copyOf(had) : copyOf(B.kit('fijian-bible')));
})();
