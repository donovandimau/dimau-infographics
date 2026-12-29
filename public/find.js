/* Chart finder: the Search and "Help me pick" pop-ups in the header of the front page and every chart page.
 * Any [data-find] button opens the search, any [data-pick] button opens the question path. Ctrl+K or Cmd+K also searches.
 * It reads catalog.json, so a new chart can be found as soon as it is in the catalogue. */
(function () {
  'use strict';
  if (window.DimauFind) return;
  var charts = null, areas = [], area = '', shown = [], active = 0, finder, picker, input, list, count;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  function plain(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9%$]+/g, ' ').trim(); }

  // Everyday words people type that the charts describe another way
  var ALSO = { loan: 'debt', borrow: 'loan debt', mortgage: 'loan', pie: 'donut ring', graph: 'chart', bar: 'bars', gantt: 'roadmap', calendar: 'monthview', wage: 'pay', salary: 'pay', remittance: 'sendmoney', cyclone: 'storm', survey: 'opinion poll', vote: 'poll', gauge: 'dial', sankey: 'flowbank', treemap: 'mosaic', funnel: 'dropoff', electricity: 'energy appliance', exam: 'quiz', test: 'quiz', process: 'steps' };

  function load() {
    if (charts) return Promise.resolve();
    return fetch('/catalog.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (cat) {
      var names = {};
      (cat.families || []).forEach(function (f) { names[f.id] = f.label; });
      areas = cat.areas || [];
      charts = cat.templates.map(function (t) {
        var fam = t.family || (t.shape === 'card' ? 'cards' : 'explore');
        var use = t.use || { known: '', usedFor: t.bestFor, areas: [], why: '' };
        return { id: t.id, name: t.name, known: use.known, url: t.demo, best: use.usedFor, uses: use.areas, family: names[fam] || fam, n: plain(t.name + ' ' + t.id), k: plain(use.known), b: plain(t.bestFor),
          rest: plain([names[fam], t.shape, t.sample, (t.tags || []).join(' '), (t.mechanics || []).join(' '), use.usedFor, use.areas.map(function (a) { return a.example; }).join(' ')].join(' ')) };
      });
    });
  }
  // Name first, then what the chart is for, then the rest. Names are joined words (Tilemap, Loanpath), so a word may sit
  // anywhere in a name. Everywhere else it counts from its start: "tide" finds "tides", not "bestides".
  function has(text, word) { return (' ' + text).indexOf(' ' + word) >= 0; }
  function one(c, word) {
    if (c.n.indexOf(word) === 0) return 9;
    if (c.n.indexOf(word) > 0) return 7;
    if (has(c.k, word)) return 6; // its everyday name, such as Sankey diagram
    if (has(c.b, word)) return 5;
    if (has(plain(c.family), word)) return 4;
    return has(c.rest, word) ? 2 : 0;
  }
  function score(c, words) {
    var total = 0; // nothing readable was typed: no match
    for (var i = 0; i < words.length; i++) {
      var w = words[i], s = one(c, w);
      if (!s && w.length > 3 && /s$/.test(w)) s = one(c, w.slice(0, -1));
      if (Object.prototype.hasOwnProperty.call(ALSO, w)) ALSO[w].split(' ').forEach(function (x) { s = Math.max(s, one(c, x) - 1); });
      if (s <= 0) return 0;
      total += s;
    }
    return total;
  }
  function mark(i) {
    active = i;
    [].forEach.call(list.children, function (li, k) {
      li.setAttribute('aria-selected', String(k === i));
      if (k === i) li.scrollIntoView({ block: 'nearest' });
    });
    if (shown[i]) input.setAttribute('aria-activedescendant', 'fd-' + i); else input.removeAttribute('aria-activedescendant');
  }
  function search() {
    if (!charts) return;
    var words = plain(input.value).split(' ').filter(Boolean);
    var place = areas.filter(function (a) { return a.id === area; })[0];
    // Opened from an area: only the charts used there, each with what it does in that area
    function there(c) { return c.uses.filter(function (u) { return u.area === area; })[0]; }
    shown = place ? charts.filter(there) : input.value.trim()
      ? charts.map(function (c) { return { c: c, s: score(c, words) }; }).filter(function (x) { return x.s; })
          .sort(function (a, b) { return b.s - a.s || a.c.name.localeCompare(b.c.name); }).map(function (x) { return x.c; })
      : charts.slice();
    list.replaceChildren.apply(list, shown.map(function (c, i) {
      var img = el('img', { src: '/previews/' + c.id + '-light.webp?v=3', alt: '', width: '88', height: '66', loading: 'lazy', decoding: 'async' });
      img.onerror = function () { img.style.visibility = 'hidden'; };
      var li = el('li', { role: 'option', id: 'fd-' + i, 'aria-selected': 'false' }, [
        el('a', { href: c.url, tabindex: '-1' }, [img, el('span', {}, [el('b', { text: c.name }), el('em', { text: c.known }), el('small', { text: place ? there(c).example.charAt(0).toUpperCase() + there(c).example.slice(1) : c.best })]), el('i', { text: c.family })])
      ]);
      return li;
    }));
    count.textContent = shown.length ? shown.length + (shown.length === 1 ? ' chart' : ' charts') + (place ? ' for ' + place.label.toLowerCase() : '') : 'No chart matches. Try another word, or Help me pick.';
    list.scrollTop = 0;
    mark(0);
  }

  function box(label, cls) {
    var d = el('dialog', { 'class': 'fd ' + cls, 'aria-label': label });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    document.body.appendChild(d);
    return d;
  }
  function closer(d) {
    var b = el('button', { type: 'button', 'class': 'fd-x', 'aria-label': 'Close', text: '×' });
    b.onclick = function () { d.close(); };
    return b;
  }
  function openFind(from) {
    area = typeof from === 'string' ? from : '';
    if (!window.HTMLDialogElement) { location.href = '/#browse'; return; }
    if (!finder) {
      finder = box('Search charts', 'fd-find');
      input = el('input', { type: 'search', placeholder: 'Try loan, tide, budget or timeline', 'aria-label': 'Search charts', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'fd-list', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
      list = el('ul', { id: 'fd-list', role: 'listbox', 'aria-label': 'Charts' });
      count = el('p', { 'aria-live': 'polite', text: 'Loading the charts' });
      var pick = el('button', { type: 'button', 'data-pick': '', text: 'Help me pick' });
      finder.append(el('div', { 'class': 'fd-top' }, [input, closer(finder)]), list, el('div', { 'class': 'fd-foot' }, [count, pick]));
      input.addEventListener('input', function () { area = ''; search(); });
      input.addEventListener('keydown', function (e) {
        if (!shown.length) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); mark((active + 1) % shown.length); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); mark((active - 1 + shown.length) % shown.length); }
        else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); location.href = shown[active].url; }
      });
    }
    if (picker && picker.open) picker.close();
    if (!finder.open) finder.showModal();
    input.value = ''; input.focus();
    load().then(function () { search(); if (area) input.placeholder = areas.filter(function (a) { return a.id === area; }).map(function (a) { return a.label; })[0] || ''; else input.placeholder = 'Try loan, tide, budget or timeline'; }, function () { count.textContent = 'The list could not load. Check your connection and open Search again.'; });
  }
  function script(src, ready) {
    if (ready()) return Promise.resolve();
    return new Promise(function (ok, no) { var s = el('script', { src: src }); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function openPick() {
    if (!window.HTMLDialogElement) { location.href = '/templates/pathfinder/'; return; }
    if (finder && finder.open) finder.close();
    if (!picker) {
      picker = box('Help me pick a chart', 'fd-pick');
      var stage = el('div', { 'class': 'fd-stage' });
      picker.append(el('div', { 'class': 'fd-top' }, [el('h2', { text: 'Help me pick' }), closer(picker)]), stage);
      script('/templates/pathfinder/sample-data.js', function () { return window.PATHFINDER_DATA; })
        .then(function () { return script('/v1/dimau-infographics.js', function () { return window.DimauInfographics; }); })
        .then(function () { return window.DimauInfographics.mount(stage, { template: 'pathfinder', data: window.PATHFINDER_DATA, options: { map: false } }); })
        .catch(function () { stage.replaceChildren(el('a', { href: '/templates/pathfinder/', text: 'Open the chart picker' })); });
    }
    if (!picker.open) picker.showModal();
  }

  // Chart pages get the same two buttons without repeating them in 158 files
  var wrap = document.querySelector('.site-head .wrap');
  if (wrap && !wrap.querySelector('[data-find]')) {
    var mk = wrap.querySelector('.mark'), group = el('div', { 'class': 'fd-btns' }, [
      el('button', { type: 'button', 'class': 'fd-open', 'data-find': '', text: 'Search charts' }),
      el('button', { type: 'button', 'class': 'fd-open', 'data-pick': '', text: 'Help me pick' })]);
    if (mk) mk.after(group); else wrap.prepend(group);
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var spot = e.target.closest('[data-area]');
    if (spot) { e.preventDefault(); openFind(spot.getAttribute('data-area')); }
    else if (e.target.closest('[data-find]')) { e.preventDefault(); openFind(); }
    else if (e.target.closest('[data-pick]')) { e.preventDefault(); openPick(); }
  });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      if (finder && finder.open) finder.close(); else openFind();
    }
  });
  window.DimauFind = { search: openFind, pick: openPick };
})();
