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
    plot.before(tools);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',plotTools);
  else plotTools();
  // phones: the nav is one sideways-scrolling row; bring the current page's link into view
  var nav = document.querySelector('.site-nav'), cur = nav && nav.querySelector('[aria-current="page"]');
  if (nav && cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2);
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // The finder in the header (Search, Help me pick) comes with this file, so every chart page has it.
  if (!document.querySelector('link[href^="/find.css"]')) {
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/find.css?v=1'; document.head.appendChild(css);
  }
  if (!window.DimauFind && !document.querySelector('script[src^="/find.js"]')) {
    var find = document.createElement('script'); find.src = '/find.js?v=1'; document.head.appendChild(find);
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
          '<p><b>Best for:</b> ' + esc(t.bestFor) + '</p>' +
          '<div class="code"></div>' +
          '<h3>Data shape</h3><pre>' + esc(t.dataShape) + '</pre>' +
          '<h3>Events</h3><p>' + t.events.map(function (e) { return '<code>' + esc(e) + '</code>'; }).join(' · ') + '</p>' +
          '<p>Direct file: <code>' + esc(host + cat.base + t.file) + '</code> (global <code>' + esc(t.global) + '</code>). Colours come from the shared <code>--di-*</code> tokens.</p>';
        codeTabs(el.querySelector('.code'), id, t.events[0]);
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
