/* Ready-made charts: a job, the numbers to start with, the chart they make and the words that ask for it.
 * The examples are in examples.json (written by scripts/build-examples.mjs). A chart is drawn when it is near the screen. */
(function () {
  'use strict';
  var B = window.DimauBrand, D = window.DimauInfographics, $ = function (id) { return document.getElementById(id); };
  var list = $('ex-list'), all = [], app = '';
  function el(tag, props, kids) { var n = document.createElement(tag); Object.keys(props || {}).forEach(function (k) { if (k in n) n[k] = props[k]; else n.setAttribute(k, props[k]); }); (kids || []).forEach(function (c) { n.append(c); }); return n; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function put(o, path, v) { var p = path.split('.'), last = p.pop(); p.reduce(function (x, k) { return x[k]; }, o)[last] = v; }
  function at(o, path) { return path.split('.').reduce(function (x, k) { return x[k]; }, o); }
  function plain(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function scripts(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('The example could not be loaded.')); }; document.head.append(s); }); }
  function copy(text) { return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard')); }

  function card(e) {
    var data = e.data ? clone(e.data) : null, inst = null, turn = 0, timer = 0, changed = false, kit = B.kit(e.app), look = B.look(e.app, 'light');
    var stage = el('div'), box = el('div', { className: 'ex-chart di-theme' }, [stage]), say = el('p', { role: 'status' }), words = el('span'), code = el('pre', { className: 'ex-code', hidden: true, tabIndex: 0 });
    var inputs = e.fields.map(function (f) {
      var i = el('input', f.type === 'time' ? { type: 'time', required: true } : { type: 'number', min: f.min, max: f.max, step: f.step, inputMode: f.step < 1 ? 'decimal' : 'numeric', required: true });
      i.value = at(e.data, f.path); i.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(change, 300); }); i.addEventListener('change', function () { clearTimeout(timer); change(); }); return i;
    });
    var reset = el('button', { type: 'button', className: 'btn', textContent: 'Start again', hidden: true, onclick: function () { inputs.forEach(function (i, k) { i.value = at(e.data, e.fields[k].path); }); change(); say.textContent = ''; } });
    var use = el('button', { type: 'button', className: 'btn', textContent: 'Use it', onclick: function () { give(snippet(), 'Copied. Paste it into your page or app.'); } });
    use.setAttribute('aria-label', 'Use it: ' + e.job);
    var li = el('li', { className: 'ex', id: e.id }, [
      el('div', { className: 'ex-head' }, [el('img', { src: kit.logo, alt: kit.name, width: 44, height: 44 }), el('h2', { textContent: e.job }), use]),
      box,
      el('div', { className: 'ex-in' }, e.fields.length ? e.fields.map(function (f, k) { return el('label', {}, [f.label, el('span', {}, [f.prefix || '', inputs[k], (f.suffix || '').trim()])]); }) : [el('p', { textContent: e.start })]),
      el('div', { className: 'ex-words' }, [el('b', { textContent: 'Say this to make it' }), words]),
      el('div', { className: 'ex-do' }, [
        el('button', { type: 'button', className: 'btn primary', textContent: 'Copy the words', onclick: function () { give(ask(), 'Copied. Paste it to Claude or any AI helper.'); } }),
        el('a', { className: 'btn', href: '/templates/' + e.template + '/', textContent: 'See the chart' }), reset, say]),
      code
    ]);
    li.style.setProperty('--ex-a', look['--di-s1']); li.style.setProperty('--ex-b', look[e.app === 'fiji-3d-maps' ? '--di-s3' : '--di-s2']);
    Object.keys(look).forEach(function (k) { box.style.setProperty(k, look[k]); });
    function spoken() { return e.words.replace(/\{(\d+)\}/g, function (_, k) { var v = at(data, e.fields[k].path); return typeof v === 'number' ? v.toLocaleString('en-GB') : v; }); }
    function ask() { return spoken() + '\nStart from the tested example at ' + location.origin + '/examples/#' + e.id + ' and use ' + kit.name + '’s colours.'; }
    function snippet() {
      var src = location.origin + '/v1/dimau-infographics.js', own = data ? JSON.stringify(data).replace(/</g, '\\u003c') : 'window.' + e.global;
      return '<div id="' + e.id + '"></div>\n<script src="' + src + '"><\/script>\n' + (e.src ? '<script src="' + location.origin + e.src + '"><\/script>\n' : '') +
        '<script>\n  DimauInfographics.mount(\'#' + e.id + '\', { template: \'' + e.template + '\', brand: \'' + e.app + '\', data: ' + own + ' });\n<\/script>';
    }
    function give(text, done) { copy(text).then(function () { code.hidden = true; say.textContent = done; }, function () { code.textContent = text; code.hidden = false; say.textContent = 'Select the text below and copy it.'; }); }
    /** A number the chart cannot use is explained and never drawn: the last good chart stays. */
    function change() {
      var next = clone(e.data), wrong = '';
      e.fields.forEach(function (f, k) {
        var v = inputs[k].value, n = Number(v), ok = f.type === 'time' ? /^\d\d:\d\d$/.test(v) : v !== '' && isFinite(n) && n >= f.min && n <= f.max;
        inputs[k].setAttribute('aria-invalid', String(!ok));
        if (!ok) wrong = wrong || f.label + (f.type === 'time' ? ' needs a time.' : ' must be from ' + (f.prefix || '') + f.min + ' to ' + (f.prefix || '') + f.max.toLocaleString('en-GB') + (f.suffix || '') + '.'); else put(next, f.path, f.type === 'time' ? v : n);
      });
      if (!wrong && e.rising) { var parts = e.rising.split('.*.'), row = at(next, parts[0]).map(function (x) { return x[parts[1]]; }); if (row.some(function (t, i) { return i && t <= row[i - 1]; })) wrong = 'Each stop must be later than the one before it.'; }
      changed = e.fields.some(function (f) { return at(next, f.path) !== at(e.data, f.path); }) || !!wrong; reset.hidden = !changed;
      if (wrong) { say.textContent = wrong; return; }
      say.textContent = ''; if (JSON.stringify(next) === JSON.stringify(data)) return; data = next; words.textContent = spoken(); if (inst) draw();
    }
    function draw() {
      var mine = ++turn;
      return Promise.resolve(data || window[e.global] || scripts(e.src).then(function () { return window[e.global]; })).then(function (d) {
        if (mine !== turn) return; if (!d) throw new Error('The example could not be loaded.');
        // The new chart is made beside the old one, so the page does not jump.
        var fresh = el('div'); fresh.className = 'ex-next'; stage.style.position = 'relative'; stage.append(fresh);
        return D.mount(fresh, { template: e.template, data: clone(d), brand: e.app }).then(function (made) {
          if (mine !== turn) { made.destroy(); fresh.remove(); return; }
          if (inst) inst.destroy(); inst = made; [].forEach.call(stage.children, function (c) { if (c !== fresh) c.remove(); }); fresh.classList.remove('ex-next'); li.dataset.ready = '1';
        }, function (err) { fresh.remove(); throw err; });
      }).catch(function (err) { if (mine === turn) say.textContent = (err && err.message) || 'This chart could not be drawn.'; });
    }
    words.textContent = spoken();
    var text = plain([e.job, e.find, kit.name, e.template, e.words].join(' '));
    return { li: li, e: e, text: ' ' + text, draw: function () { if (!inst && !turn) draw(); } };
  }

  function show() {
    var q = plain($('ex-q').value).split(' ').filter(Boolean), n = 0;
    all.forEach(function (c) { var on = (!app || c.e.app === app) && q.every(function (w) { return c.text.indexOf(' ' + w) >= 0 || (w.length > 3 && c.text.indexOf(' ' + w.replace(/s$/, '')) >= 0); }); c.li.hidden = !on; c.li.style.display = on ? '' : 'none'; if (on) n++; });
    $('ex-none').hidden = n > 0; if (!n) $('ex-none').textContent = 'Nothing here for that yet. Try one word, such as rain, loan or bus, or choose All.';
  }
  /** Computers: each card starts straight under the one above it, so a short card leaves no hole. */
  var wide = window.matchMedia('(min-width: 1000px)');
  function pack() { all.forEach(function (c) { c.li.style.gridRowEnd = wide.matches && !c.li.hidden ? 'span ' + Math.ceil((c.li.offsetHeight + 18) / 2) : ''; }); }
  function pick(id) { app = id; $('ex-apps').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.app === id)); }); show(); }
  function open() { var c = all.find(function (x) { return x.e.id === location.hash.slice(1); }); if (!c) return; $('ex-q').value = ''; pick(''); c.draw(); c.li.scrollIntoView({ block: 'start' }); }

  fetch('/examples/examples.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    $('ex-apps').append(el('button', { type: 'button', textContent: 'All', onclick: function () { pick(''); } }));
    $('ex-apps').firstChild.dataset.app = '';
    d.apps.forEach(function (a) { var b = el('button', { type: 'button', onclick: function () { pick(a.id); } }, [el('img', { src: B.kit(a.id).logo, alt: '', width: 34, height: 34 }), a.name]); b.dataset.app = a.id; $('ex-apps').append(b); });
    all = d.examples.map(card); all.forEach(function (c) { list.append(c.li); });
    var eye = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { eye.unobserve(x.target); all.find(function (c) { return c.li === x.target; }).draw(); } }); }, { rootMargin: '500px' }) : null;
    all.forEach(function (c) { if (eye) eye.observe(c.li); else c.draw(); });
    if ('ResizeObserver' in window) { var size = new ResizeObserver(function () { requestAnimationFrame(pack); }); all.forEach(function (c) { size.observe(c.li); }); list.classList.add('packed'); }
    $('ex-q').addEventListener('input', show); window.addEventListener('hashchange', open); pick(''); open();
  }).catch(function () { $('ex-none').hidden = false; $('ex-none').textContent = 'The charts could not load. Check your signal and open the page again.'; });
})();
