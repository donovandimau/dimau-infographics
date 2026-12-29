/* Shared helpers for template demo pages: the "Use it in an app" panel and tap/hover help. */
(function () {
  // Keep each demo's own plotting controls and the complete description.
  function plotTools() {
    var plot = document.querySelector('.stagewrap');
    if (!plot || document.getElementById('plot-tools')) return;
    var head = plot.parentNode.querySelector('.demo-head');
    var intro = head && head.querySelector('.lede');
    if (intro) plot.after(intro);
    var tools = document.createElement('div');
    tools.id = 'plot-tools';
    tools.setAttribute('role','group');
    tools.setAttribute('aria-label','Chart preview width');
    var sizes = ['Full width','Phone width'];
    var buttons = sizes.map(function (label,index) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed',String(index === 0));
      b.addEventListener('click',function () {
        buttons.forEach(function (btn,k) { btn.setAttribute('aria-pressed',String(k === index)); });
        plot.style.maxWidth = index ? 'min(320px, 90%)' : '';
        plot.style.marginInline = 'auto';
        window.dispatchEvent(new Event('resize'));
      });
      tools.appendChild(b);
      return b;
    });
    var kit = document.createElement('a');
    kit.href = '/brand/'; nameBrand(kit, '');
    tools.appendChild(kit);
    plot.before(tools);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',plotTools);
  else plotTools();
  // phones: the nav is one sideways-scrolling row; bring the current page's link into view
  var nav = document.querySelector('.site-nav'), cur = nav && nav.querySelector('[aria-current="page"]');
  if (nav && cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2);
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // The link to the Brand page: one short word on a phone, so the row stays one line.
  function nameBrand(link, name) {
    var full = name ? 'Brand: ' + name : 'Your brand', phone = window.matchMedia('(max-width: 480px)');
    link.setAttribute('aria-label', full);
    var put = function () { link.textContent = phone.matches ? 'Brand' : link.getAttribute('aria-label'); }; put();
    if (!name && phone.addEventListener) phone.addEventListener('change', put);
  }
  // A brand saved on the Brand page dresses every chart here too.
  function wearBrand() {
    var saved = null; try { saved = localStorage.getItem('di-brand'); } catch (_) { /* no storage */ }
    if (!saved || window.DI_BRAND_PAGE) return;
    var put = function () {
      var B = window.DimauBrand, kit = B && B.saved(); if (!kit) return;
      if (window.DimauInfographics && DimauInfographics.brand) DimauInfographics.brand(kit);
      document.querySelectorAll('.stagewrap .di-theme').forEach(function (el) { B.apply(el, kit); });
      B.redraw();
      var link = document.querySelector('#plot-tools a'); if (link && kit.name) nameBrand(link, kit.name);
    };
    if (window.DimauBrand) return put();
    var s = document.createElement('script'); s.src = '/v1/brand.js'; s.onload = put; document.head.appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wearBrand);
  else wearBrand();
  // The finder in the header (Search, Help me pick) comes with this file, so every chart page has it.
  if (!document.querySelector('link[href^="/find.css"]')) {
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/find.css?v=3'; document.head.appendChild(css);
  }
  if (!window.DimauFind && !document.querySelector('script[src^="/find.js"]')) {
    var find = document.createElement('script'); find.src = '/find.js?v=2'; document.head.appendChild(find);
  }

  // Ready-to-paste code for one chart, for a plain page or a React app
  function htmlCode(id, event) {
    return '<div id="explore" style="min-height:480px"></div>\n<script src="' + location.origin + '/v1/dimau-infographics.js"><\/script>\n<script>\n  DimauInfographics.mount("#explore", {\n    template: "' + id + '",\n    data: myData,\n    on: { ' + event + ': function (e) { console.log(e); } }\n  });\n<\/script>';
  }
  function reactCode(id, event) {
    return '// Copy the v1 folder into your app first\nimport DimauInfographic from "./v1/react/DimauInfographic.jsx";\n\nexport default function Chart({ data }) {\n  return (\n    <DimauInfographic\n      template="' + id + '"\n      data={data}\n      on' + event.charAt(0).toUpperCase() + event.slice(1) + '={e => console.log(e)}\n      style={{ minHeight: 480 }}\n    />\n  );\n}';
  }
  function copy(text, button) {
    var was = button.dataset.label || (button.dataset.label = button.textContent);
    var say = function (m) { button.textContent = m; setTimeout(function () { button.textContent = was; }, 2200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say('Copied'); }, function () { say('Select the text to copy'); });
    else say('Select the text to copy');
  }
  // Tabs for the two kinds of app, with one Copy button. Returns show(id, event) to switch chart.
  function codeTabs(host, id, event) {
    var kind = 'HTML', pre = document.createElement('pre'), bar = document.createElement('div');
    bar.className = 'code-tabs'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Kind of app');
    function draw() {
      pre.textContent = (kind === 'HTML' ? htmlCode : reactCode)(id, event);
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === kind)); });
    }
    var tabs = ['HTML', 'React'].map(function (name) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = name;
      b.addEventListener('click', function () { kind = name; draw(); });
      bar.appendChild(b); return b;
    });
    var c = document.createElement('button'); c.type = 'button'; c.textContent = 'Copy code';
    c.addEventListener('click', function () { copy(pre.textContent, c); });
    bar.appendChild(c); host.append(bar, pre); draw();
    return function (nextId, nextEvent) { id = nextId; event = nextEvent; draw(); return pre.textContent; };
  }

  // Remember what this page gives its chart, so "Try your own numbers" starts from the same data and settings.
  var first = null;
  function listen(id) {
    var key = id.replace(/-/g, ''), name = Object.getOwnPropertyNames(window).find(function (k) { return k.toLowerCase() === key && typeof window[k] === 'function'; });
    if (!name || typeof Proxy !== 'function') return;
    var Real = window[name];
    window[name] = new Proxy(Real, { construct: function (T, args) {
      if (!first) { first = { Chart: Real, data: args[1], options: args[2], text: JSON.stringify(args[1], null, 2) }; window[name] = Real; }
      return Reflect.construct(T, args);
    } });
  }
  function ownNumbers(el, name) {
    if (!first || !first.text) return;
    var box = document.createElement('details'); box.className = 'own';
    box.innerHTML = '<summary>Try your own numbers</summary><textarea spellcheck="false" autocapitalize="off" aria-label="Chart data as JSON"></textarea>' +
      '<div class="row"><button type="button" class="btn primary" data-draw>Draw my chart</button><button type="button" class="btn" data-reset>Back to the example</button></div>' +
      '<p role="status"></p><div class="own-stage"></div>';
    var area = box.querySelector('textarea'), note = box.querySelector('[role="status"]'), stage = box.querySelector('.own-stage'), live = null;
    area.value = first.text;
    function clear() { if (live && live.destroy) { try { live.destroy(); } catch (_) {} } live = null; stage.replaceChildren(); }
    function say(text, bad) { note.textContent = text; note.className = bad ? 'bad' : ''; }
    function draw() {
      var data;
      try { data = JSON.parse(area.value); } catch (err) { say('This is not complete JSON. Check for a missing comma, quote or bracket. ' + err.message, true); return; }
      if (!data || typeof data !== 'object' || Array.isArray(data)) { say('The data must start with { and end with }, like the example.', true); return; }
      clear();
      var host = document.createElement('div'); host.className = 'di-theme'; if (name === 'Lanternfield') host.style.cssText = 'position:relative;height:480px'; stage.appendChild(host);
      try { live = new first.Chart(host, data, first.options); say(name + ' with your numbers'); }
      catch (err) { clear(); say('These numbers do not fit ' + name + '. Keep the same names as the example and change the values.', true); }
    }
    box.querySelector('[data-draw]').addEventListener('click', draw);
    box.querySelector('[data-reset]').addEventListener('click', function () { area.value = first.text; clear(); say(''); });
    el.prepend(box);
  }

  // Bar chart and Line chart: the same figures as a picture with its own address (/api/v1/chart.png, drawn by cloudflare/worker.js)
  var PICTURES = {
    barchart: { type: 'bar', most: 12, series: 1, title: 'Chapters by subject in FijiLearn', unit: '', source: 'FijiLearn catalogue, 11 November 2026' },
    linechart: { type: 'line', most: 60, series: 0, title: 'Hours of daylight in Suva, 2026', unit: 'h', source: 'worked out from the sun\u2019s position' }
  };
  // One "name, figure" on each line. The figure may hold commas (1,200) and so may the name (Suva, Fiji).
  function readLines(text) {
    var out = { labels: [], values: [], wrong: '' };
    text.split('\n').forEach(function (raw, i) {
      var line = raw.trim();
      if (!line || out.wrong) return;
      var m = /^(.+?)(\s*[,;:\t]\s*)([-+\u2212]?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?)$/.exec(line) || /^(.+?)(\s+)([-+\u2212]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/.exec(line);
      if (!m || !/\d/.test(m[3])) out.wrong = 'Line ' + (i + 1) + ' needs a name, a comma and a plain number, such as Monday, 12. Put $, % or kg in the Unit box.';
      // "Monday, 12,5" or "Monday 1 200": a figure cut in two must never be drawn as another figure.
      else if (/\d$/.test(m[1]) && /[\s,;:]/.test(m[1]) && !/[,;:]\s|\t/.test(m[2])) out.wrong = 'Line ' + (i + 1) + ' can be read in two ways. Put a comma and a space before the figure, and a point for decimals, such as Monday, 12.5.';
      else if (m[1].indexOf('|') >= 0) out.wrong = 'Line ' + (i + 1) + ' has a | in its name. Leave it out.';
      else { out.labels.push(m[1]); out.values.push(m[3].replace(/,/g, '')); }
    });
    return out;
  }
  function picture(el, id) {
    var set = PICTURES[id], data = first && first.data;
    if (!set || !data || !data.series || !data.series[set.series]) return;
    var names = data.categories || data.x || [], values = data.series[set.series].values;
    var box = document.createElement('details'); box.className = 'own pic';
    box.innerHTML = '<summary>Get it as a picture with its own address</summary>' +
      '<p>For an email, a link preview or a page that cannot run a chart. Everything is written in the address, so anyone who has it can read the figures. Leave private ones out.</p>' +
      '<form novalidate><label>Title<input name="title" maxlength="90" autocomplete="off"></label>' +
      '<label>Names and figures, one on each line<textarea name="rows" spellcheck="false"></textarea></label>' +
      '<div class="pic-pair"><label>Unit, if any<input name="unit" maxlength="10" autocomplete="off" placeholder="$, % or kg"></label>' +
      '<label>Colours<select name="theme"><option value="dark">Dark</option><option value="light">Light</option></select></label></div>' +
      '<label>Where the figures come from, if you want to say<input name="source" maxlength="90" autocomplete="off"></label>' +
      '<div class="row"><button type="submit" class="btn primary">Make the picture</button><button type="button" class="btn" data-reset>Back to the example</button></div></form>' +
      '<p role="status"></p><div class="pic-out" hidden><img alt=""><pre tabindex="0" aria-label="Address of the picture"></pre><div class="row"><button type="button" class="btn primary" data-copy>Copy the address</button><a class="btn" target="_blank" rel="noopener">Open the picture</a></div></div>';
    var form = box.querySelector('form'), f = form.elements, note = box.querySelector('[role="status"]'), out = box.querySelector('.pic-out'), img = out.querySelector('img'), pre = out.querySelector('pre'), turn = 0, shown = '';
    function say(text, bad) { note.textContent = text; note.className = bad ? 'bad' : ''; }
    function hide() { turn++; out.hidden = true; img.removeAttribute('src'); if (shown) URL.revokeObjectURL(shown); shown = ''; }
    function example() {
      f.title.value = set.title; f.unit.value = set.unit; f.source.value = set.source; f.theme.value = 'dark';
      f.rows.value = names.map(function (n, i) { return n + ', ' + values[i]; }).join('\n');
    }
    function stale() { var was = !out.hidden || note.textContent; hide(); say(was ? 'Changed. Press Make the picture to see it.' : ''); }
    function make(event) {
      event.preventDefault(); hide();
      var rows = readLines(f.rows.value), title = f.title.value.trim();
      if (!title) { say('Give the picture a title, so people know what the figures are.', true); f.title.focus(); return; }
      if (!rows.wrong && !rows.labels.length) rows.wrong = 'Write at least one name and figure, such as Monday, 12.';
      if (!rows.wrong && rows.labels.length > set.most) rows.wrong = 'This picture takes up to ' + set.most + ' lines. There are ' + rows.labels.length + '.';
      if (rows.wrong) { say(rows.wrong, true); f.rows.focus(); return; }
      var parts = { type: set.type, title: title, labels: rows.labels.join('|'), values: rows.values.join('|'), unit: f.unit.value.trim(), source: f.source.value.trim(), theme: f.theme.value };
      // A single name with a comma in it would be read as two.
      if (rows.labels.length === 1 && /,/.test(parts.labels)) { say('With one line only, leave commas out of the name.', true); f.rows.focus(); return; }
      var address = location.origin + '/api/v1/chart.png?' + Object.keys(parts).filter(function (k) { return parts[k]; }).map(function (k) { return k + '=' + encodeURIComponent(parts[k]).replace(/%20/g, '+').replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29'); }).join('&');
      var mine = turn, stop = typeof AbortController === 'function' ? new AbortController() : null;
      var late = setTimeout(function () { if (stop) stop.abort(); }, 25000);
      say('Making the picture\u2026');
      fetch(address, stop ? { signal: stop.signal } : {}).then(function (r) {
        if (r.ok && /^image\/png/.test(r.headers.get('Content-Type') || '')) return r.blob().then(function (b) { return { blob: b }; });
        if (r.status === 400 || r.status === 414) return r.text().then(function (t) { return { why: t.trim() }; });
        return { why: 'The picture could not be made just now. Try again in a minute.' };
      }).then(function (a) {
        if (mine !== turn) return;
        if (a.why) { say(a.why, true); return; }
        shown = URL.createObjectURL(a.blob); img.src = shown; img.alt = title + ': ' + (set.type === 'bar' ? 'bar' : 'line') + ' chart';
        pre.textContent = address; out.querySelector('a').href = address; out.hidden = false; say('Ready. The address below always shows this picture.');
      }).catch(function () { if (mine === turn) say('The picture maker did not answer. Check your connection and press again.', true); })
        .then(function () { clearTimeout(late); });
    }
    form.addEventListener('submit', make);
    form.addEventListener('input', function (e) {
      // The example's source is not where the reader's own figures come from.
      if (e.target === f.rows && f.source.value === set.source) f.source.value = '';
      stale();
    });
    box.querySelector('[data-reset]').addEventListener('click', function () { example(); hide(); say(''); });
    box.querySelector('[data-copy]').addEventListener('click', function (e) { copy(pre.textContent, e.currentTarget); });
    example(); el.prepend(box);
  }

  window.DIDemo = {
    codeTabs: codeTabs,
    listen: listen,
    usePanel: function (el, id) {
      if (!first) listen(id);
      return fetch('/catalog.json').then(function (r) { return r.json(); }).then(function (cat) {
        var t = cat.templates.find(function (x) { return x.id === id; });
        var host = location.origin;
        el.innerHTML =
          '<h2>Use it in an app</h2>' +
          '<div class="code"></div>' +
          '<h3>Data shape</h3><pre>' + esc(t.dataShape) + '</pre>' +
          '<h3>Events</h3><p>' + t.events.map(function (e) { return '<code>' + esc(e) + '</code>'; }).join(' · ') + '</p>' +
          '<p>Direct file: <code>' + esc(host + cat.base + t.file) + '</code> (global <code>' + esc(t.global) + '</code>). Colours come from the shared <code>--di-*</code> tokens.</p>';
        codeTabs(el.querySelector('.code'), id, t.events[0]);
        picture(el, id);
        ownNumbers(el, t.name);
      });
    },
    tips: function () {
      // tap toggles the hover tip on touch screens
      document.querySelectorAll('.tip[data-tip]').forEach(function (b) {
        b.addEventListener('click', function () { b.classList.toggle('show'); });
        b.addEventListener('blur', function () { b.classList.remove('show'); });
      });
    }
  };
})();
