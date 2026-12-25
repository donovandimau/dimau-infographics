/* Chart video page: edits a storyboard, previews it and saves it with DimauMotion (/v1/motion.js). Nothing is uploaded. */
(function () {
  'use strict';
  var M = window.DimauMotion, $ = function (id) { return document.getElementById(id); }, KEY = 'dimau-chart-video-v1';
  if (!M) { $('stage').textContent = 'The video maker did not load. Check your connection and open this page again.'; return; }
  var NAMES = { title: 'Title', number: 'Big number', bar: 'Bars', line: 'Line', area: 'Filled line', donut: 'Ring', picture: 'Picture' };
  var CHARTS = ['bar', 'line', 'area', 'donut'], FONT = 'Manrope, system-ui, sans-serif';

  // The example uses the library's own real figures.
  function starter() {
    var bars = window.BARCHART_DATA, days = window.LINECHART_DATA;
    // The figures come in two small files. If either is missing the page still works, with a blank start.
    if (!bars || !days) return { size: 'wide', theme: 'light', cards: [{ type: 'title', title: 'My chart', seconds: 4 }, { type: 'bar', title: 'New chart', rows: 'First, 10\nSecond, 20\nThird, 15', seconds: 5 }] };
    var courses = bars.series[0].values, suva = days.series[0].values;
    return { size: 'wide', theme: 'light', cards: [
      { type: 'title', title: 'What’s on FijiLearn?', note: courses.reduce(function (a, b) { return a + b; }, 0) + ' courses in ' + courses.length + ' subjects', image: '/infographics-photo-20261202-1536.webp', seconds: 4 },
      { type: 'bar', title: 'Courses in each subject', rows: bars.categories.map(function (c, i) { return c + ', ' + courses[i]; }).join('\n'), source: 'FijiLearn catalogue · 11 November 2026', seconds: 5 },
      { type: 'line', title: 'Hours of daylight in Suva', rows: days.x.map(function (d, i) { return d + ', ' + suva[i]; }).join('\n'), suffix: ' h', source: 'Worked out from the sun’s position, 2026', seconds: 5 }
    ] };
  }
  function restore() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && Array.isArray(saved.cards) && saved.cards.length && saved.cards.length <= M.LIMITS.cards && saved.cards.every(function (c) { return c && Object.prototype.hasOwnProperty.call(NAMES, c.type); })) return saved;
    } catch (e) { /* no saved copy, or storage is off */ }
    return null;
  }
  // Photos chosen from the device live only in this tab, so they are left out of the saved copy.
  function keep() {
    try { localStorage.setItem(KEY, JSON.stringify(story, function (k, v) { return k === 'image' && /^blob:/.test(v) ? undefined : v; })); } catch (e) { /* storage is off or full */ }
  }

  var story = restore() || starter(), at = 0, shown = null, turn = 0, timer = 0, job = null, playing = false;

  function toMotion() {
    return { size: story.size, theme: story.theme, font: FONT, cards: story.cards.map(function (c, i) {
      var out = Object.assign({}, c);
      if (CHARTS.indexOf(c.type) >= 0) {
        try { out.points = M.parseRows(c.rows); } catch (e) { throw Error('Card ' + (i + 1) + ': ' + e.message); }
      }
      if (c.type === 'number') {
        try { out.value = M.parseNumber(c.value); } catch (e) { throw Error('Card ' + (i + 1) + ': ' + e.message); }
      }
      return out;
    }) };
  }
  var clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  // The same 2 to 12 seconds the video uses, so the slider stays right when 30 is typed.
  var secondsOf = function (c) { return Math.min(M.LIMITS.seconds[1], Math.max(M.LIMITS.seconds[0], Number(c.seconds) || 5)); };
  var startOf = function (i) { return story.cards.slice(0, i).reduce(function (s, c) { return s + secondsOf(c); }, 0); };

  function list() {
    var box = $('cards');
    box.replaceChildren();
    story.cards.forEach(function (c, i) {
      var li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span');
      b.type = 'button';
      n.textContent = (i + 1) + ' · ' + NAMES[c.type];
      t.textContent = c.title || 'No heading';
      b.append(n, t);
      if (i === at) b.setAttribute('aria-current', 'true');
      b.onclick = function () { at = i; list(); fill(); if (shown) { shown.pause(); shown.seek(startOf(i) + secondsOf(c) - 0.5); } };
      li.append(b);
      box.append(li);
    });
    if (story.cards.length < M.LIMITS.cards) {
      var li = document.createElement('li'), add = document.createElement('button');
      add.type = 'button';
      add.className = 'add';
      add.textContent = '+ Add card';
      add.onclick = function () { story.cards.splice(at + 1, 0, { type: 'bar', title: 'New chart', rows: 'First, 10\nSecond, 20\nThird, 15', seconds: 5 }); at++; changed(true); $('title').focus(); $('title').select(); };
      li.append(add);
      box.append(li);
    }
  }
  function fill() {
    var c = story.cards[at];
    $('which').textContent = 'Card ' + (at + 1);
    $('type').value = c.type;
    ['title', 'note', 'value', 'rows', 'prefix', 'suffix', 'source'].forEach(function (k) { $(k).value = c[k] == null ? '' : c[k]; });
    $('seconds').value = c.seconds || 5;
    $('photo').value = '';
    document.querySelectorAll('[data-for]').forEach(function (el) { el.hidden = el.dataset.for.split(' ').indexOf(c.type) < 0; });
    if (!c.image) $('nophoto').hidden = true;
    $('earlier').disabled = at === 0;
    $('later').disabled = at === story.cards.length - 1;
    $('remove').disabled = story.cards.length === 1;
    document.querySelectorAll('[name=size]').forEach(function (r) { r.checked = r.value === story.size; });
    document.querySelectorAll('[name=theme]').forEach(function (r) { r.checked = r.value === story.theme; });
  }
  function changed(refill) {
    list();
    if (refill) fill();
    keep();
    clearTimeout(timer);
    timer = setTimeout(draw, refill ? 0 : 450);
  }
  function setPlaying(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; }

  async function draw() {
    var mine = ++turn, next, index = at, rest = startOf(index) + secondsOf(story.cards[index]) - 0.5;
    try {
      var host = document.createElement('div');
      next = await M.preview(host, toMotion(), {
        // Open on the finished card being edited. Seeking there afterwards showed the first card for a moment.
        at: index ? rest : undefined,
        onTime: function (s, length) { if (mine !== turn) return; $('seek').value = s; $('time').textContent = clock(s) + ' / ' + clock(length); },
        onState: function (on) { if (mine === turn) setPlaying(on); }
      });
    } catch (e) {
      // The example photo is ours, so if it can't load, show the card without it.
      var bad = /^Card (\d+): the picture could not be opened/.exec(e.message), card = bad && story.cards[bad[1] - 1];
      if (mine === turn && card && card.type === 'title' && /^\/[^/]/.test(card.image || '')) { delete card.image; fill(); return draw(); }
      if (mine === turn) { $('error').textContent = e.message; if (!shown) $('stage').textContent = e.message; }
      return;
    }
    if (mine !== turn) { next.destroy(); return; }
    // Another card was picked while this was being drawn: draw that one, don't jump back.
    if (index !== at) { next.destroy(); return draw(); }
    if (shown) shown.destroy();
    shown = next;
    $('error').textContent = '';
    $('stage').dataset.size = story.size;
    $('stage').replaceChildren(next.canvas);
    $('seek').max = next.length;
    $('seek').disabled = $('play').disabled = false;
    setPlaying(false);
    $('seek').value = rest;
    $('time').textContent = clock(rest) + ' / ' + clock(next.length);
  }

  ['title', 'note', 'value', 'rows', 'prefix', 'suffix', 'source', 'seconds'].forEach(function (k) {
    $(k).addEventListener('input', function () { story.cards[at][k] = k === 'seconds' ? Number($(k).value) || 5 : $(k).value; changed(); });
  });
  $('type').onchange = function () {
    var c = story.cards[at];
    c.type = $('type').value;
    if (CHARTS.indexOf(c.type) >= 0 && !c.rows) c.rows = 'First, 10\nSecond, 20\nThird, 15';
    if (c.type === 'number' && !c.value) c.value = '100';
    changed(true);
  };
  // Let go of a chosen photo once no card uses it, so swapping photos doesn't fill up memory.
  // A video being made may still need it, so then it waits until that video is finished.
  var unused = [];
  function dropPhoto(c) { if (/^blob:/.test(c.image || '')) unused.push(c.image); delete c.image; letGo(); }
  function letGo() { if (!job) unused.splice(0).forEach(function (u) { URL.revokeObjectURL(u); }); }
  $('photo').onchange = function () {
    var f = $('photo').files[0];
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 25e6) { $('error').textContent = 'Choose a JPG, PNG or WebP picture under 25 MB.'; return; }
    dropPhoto(story.cards[at]);
    story.cards[at].image = URL.createObjectURL(f);
    changed(true);
  };
  $('nophoto').onclick = function () { dropPhoto(story.cards[at]); changed(true); };
  document.querySelectorAll('[name=size],[name=theme]').forEach(function (r) { r.onchange = function () { story[r.name] = r.value; changed(true); }; });
  var move = function (by) { var c = story.cards.splice(at, 1)[0]; at += by; story.cards.splice(at, 0, c); changed(true); };
  $('earlier').onclick = function () { move(-1); };
  $('later').onclick = function () { move(1); };
  $('remove').onclick = function () { dropPhoto(story.cards.splice(at, 1)[0]); at = Math.min(at, story.cards.length - 1); changed(true); };
  $('edit').onsubmit = function (e) { e.preventDefault(); };
  $('play').onclick = function () { if (shown) { if (playing) shown.pause(); else shown.play(); } };
  $('seek').oninput = function () { if (shown) { shown.pause(); shown.seek(Number($('seek').value)); } };

  async function save(format) {
    if (job) return;
    var file, name = (story.cards[0].title || 'chart video').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'chart-video';
    $('error').textContent = '';
    if (shown) shown.pause();
    job = new AbortController();
    $('mp4').disabled = $('gif').disabled = true;
    $('cancel').hidden = $('progress').hidden = false;
    $('progress').value = 0;
    $('status').textContent = 'Making your ' + format.toUpperCase() + '. Keep this page open.';
    try {
      file = await M.exportVideo(toMotion(), { format: format, signal: job.signal, onProgress: function (p) { $('progress').value = p; } });
      var a = document.createElement('a'), url = URL.createObjectURL(file);
      a.href = url;
      a.download = name + '.' + format;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      $('status').textContent = 'Saved ' + name + '.' + format + ' (' + (file.size / 1048576).toFixed(1) + ' MB).';
    } catch (e) {
      $('status').textContent = e.name === 'AbortError' ? 'Cancelled.' : e.message;
    } finally {
      job = null;
      letGo();
      $('mp4').disabled = $('gif').disabled = false;
      $('cancel').hidden = $('progress').hidden = true;
    }
  }
  $('mp4').onclick = function () { save('mp4'); };
  $('gif').onclick = function () { save('gif'); };
  $('cancel').onclick = function () { if (job) job.abort(); };
  window.addEventListener('beforeunload', function (e) { if (job) e.preventDefault(); });

  list();
  fill();
  draw();
})();
