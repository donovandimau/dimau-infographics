/*! Pullapart 1.0 · Dimau Infographics
 *  A place taken to pieces: its layers (sea, land, roads, buildings …) float one above the other in real 3D.
 *  Turn it, slide it apart or together, tap a layer to see it alone. No library: the browser's own WebGL, and
 *  the same layers flat from above where there is none.
 *
 *  const p = new Pullapart(el, {
 *    title, size: [width, height] (any unit; x runs right and y runs down from the top left corner), credit?, gap? (share of the width, .2),
 *    layers: [{ id, label, text, color,                       // from the bottom up
 *      heights?: { cols, rows, values },                      // ground heights in the same unit, left to right, top row first
 *      src?,                                                  // a picture covering the whole size; see-through parts stay open
 *      soil?: { depth, color },                               // cut sides under a layer with heights
 *      lines?: [{ w, p: [x, y, x, y …] }],                    // w: width in the same unit
 *      blocks?: [{ h, p: [x, y …] }],                         // outlines raised to a height
 *      places?: [{ x, y, text }] }]                           // names, shown when this layer is alone or all is together
 *  }, { spread: 100, turn: 62, tilt: 30, intro: true });
 *  aside: true on a layer keeps it out of the way when all is together: it fades in as the layers part, or when it is picked.
 *  A layer without heights lies on the first one that has them, or flat when `flat: true`.
 *
 *  p.on('select' {id|null} | 'change' {spread, turn} | 'statechange', fn) · p.off · p.getState() · p.setState({ spread, turn, layer }) · p.destroy()
 *  Theme: --di-fg --di-muted --di-surface --di-line --di-accent --di-font. Colours of layers come from the data.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pullapart = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rgb = c => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')), n = parseInt(m ? m[1] : '7f93a3', 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  const STYLE = `
.pa{font-family:var(--di-font,system-ui,sans-serif);color:var(--di-fg,#13263a)}
.pa-frame{position:relative;overflow:hidden;border-radius:14px;background:radial-gradient(120% 90% at 50% 20%,#1f5f86,#0b2a44 62%,#071c30);aspect-ratio:4/3}
.pa canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:pan-y;cursor:grab;display:block}
.pa canvas:active{cursor:grabbing}
.pa canvas:focus-visible{outline:3px solid #fff;outline-offset:-5px}
.pa :focus-visible{outline:2px solid var(--di-accent,#0b6fa4);outline-offset:2px}
.pa-tag,.pa-place{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font-weight:800;color:#fff;text-shadow:0 1px 3px rgba(3,16,28,.9),0 0 2px rgba(3,16,28,.9)}
.pa-tag{display:flex;align-items:center;gap:7px;font-size:15px}
.pa-tag i{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;color:#08192a;border:2px solid #fff;text-shadow:none;box-sizing:border-box}
.pa-tag.dim{opacity:.45}
.pa-place{font-size:14px;padding-bottom:16px}
.pa-place::after{content:"";position:absolute;left:50%;bottom:0;width:2px;height:15px;margin-left:-1px;background:#fff}
.pa-tag[hidden],.pa-place[hidden]{display:none}
.pa-layers{list-style:none;margin:12px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pa button{font:inherit;color:inherit}
.pa-layers button,.pa-bar button{width:100%;min-height:48px;padding:8px 12px;font-size:16px;font-weight:700;cursor:pointer;border:1px solid var(--di-line,#c9dce8);border-radius:10px;background:var(--di-surface,#fff)}
.pa-layers button{display:flex;align-items:center;gap:9px;text-align:left}
.pa-layers button i{flex:none;width:16px;height:16px;border-radius:5px;border:1px solid rgba(8,25,42,.35)}
.pa-layers button[aria-pressed="true"],.pa-bar .primary{background:var(--di-accent,#0b6fa4);border-color:var(--di-accent,#0b6fa4);color:var(--di-surface,#fff)}
.pa-bar{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.pa-bar .primary{grid-column:1/-1}
.pa-pull{display:flex;align-items:center;gap:10px;margin-top:6px;font-size:14px;font-weight:700}
.pa-slide{flex:1;min-width:0;height:48px;margin:0;accent-color:var(--di-accent,#0b6fa4);cursor:pointer}
.pa-note{font-size:15px;line-height:1.55;margin:10px 0 0;min-height:4.6em}
.pa-small{font-size:12.5px;line-height:1.5;color:var(--di-muted,#4f6578);margin:6px 0 0}
.pa-flat .pa-bar,.pa-flat .pa-pull{display:none}
.pa-flat canvas{cursor:pointer}
.pa-wide{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:0 20px;align-items:start}
.pa-wide .pa-frame{aspect-ratio:8/5}
.pa-wide .pa-layers{margin-top:0;grid-template-columns:1fr}
.pa-narrow .pa-frame{aspect-ratio:1/1}
.pa-narrow .pa-tag b{display:none}
.pa-narrow .pa-place{font-size:13px}
.pa-narrow .pa-note{min-height:0}
`;
  function injectStyle() {
    if (document.getElementById('pa-style')) return;
    const s = document.createElement('style'); s.id = 'pa-style'; s.textContent = STYLE; document.head.appendChild(s);
  }

  /* ---------- shapes: ten numbers a corner: place, facing, picture, sideways (for lines) ---------- */
  const SIZE = 10;
  function heightsOf(h, w, d) {
    const { cols, rows, values: v } = h;
    return (x, y) => {
      const c = clamp(x / w * (cols - 1), 0, cols - 1.0001), r = clamp(y / d * (rows - 1), 0, rows - 1.0001), i = Math.floor(c), j = Math.floor(r), a = c - i, b = r - j;
      return (v[j * cols + i] * (1 - a) + v[j * cols + i + 1] * a) * (1 - b) + (v[(j + 1) * cols + i] * (1 - a) + v[(j + 1) * cols + i + 1] * a) * b;
    };
  }
  /** Ears cut off one by one; enough for the outline of a building. */
  function triangles(p) {
    const n = p.length / 2, idx = []; let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
    for (let i = 0; i < n; i++) idx.push(area > 0 ? i : n - 1 - i);
    const out = [], side = (a, b, c) => (p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[b * 2 + 1] - p[a * 2 + 1]) * (p[c * 2] - p[a * 2]);
    let guard = n * n + 9;
    while (idx.length > 3 && guard-- > 0) {
      let cut = -1;
      for (let i = 0; i < idx.length && cut < 0; i++) { const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]; if (side(a, b, c) > 0 && !idx.some(q => q !== a && q !== b && q !== c && side(a, b, q) >= 0 && side(b, c, q) >= 0 && side(c, a, q) >= 0)) cut = i; }
      if (cut < 0) cut = 0;
      out.push(idx[(cut + idx.length - 1) % idx.length], idx[cut], idx[(cut + 1) % idx.length]); idx.splice(cut, 1);
    }
    if (idx.length === 3) out.push(...idx); return out;
  }
  function shapeOf(layer, size, ground) {
    const [w, d] = size, out = [], soil = [], X = x => x - w / 2, Y = y => d / 2 - y;
    const put = (to, x, y, z, n, u, v, ox, oy) => to.push(X(x), Y(y), z, n[0], n[1], n[2], u, v, ox || 0, oy || 0);
    if (layer.src || layer.heights) {
      const own = layer.flat ? null : layer.heights ? heightsOf(layer.heights, w, d) : ground && ground.at, g = layer.heights || ground && ground.grid, cols = own ? g.cols : 2, rows = own ? g.rows : 2, at = own || (() => 0);
      const sx = w / (cols - 1), sy = d / (rows - 1), facing = (x, y) => { if (!own) return [0, 0, 1]; const a = (at(x + sx, y) - at(x - sx, y)) / (2 * sx), b = (at(x, y + sy) - at(x, y - sy)) / (2 * sy), l = Math.hypot(a, b, 1); return [-a / l, b / l, 1 / l]; };
      const corner = (i, j) => { const x = i * sx, y = j * sy; return [x, y, at(x, y), facing(x, y), i / (cols - 1), j / (rows - 1)]; };
      let above = Array.from({ length: cols }, (_, i) => corner(i, 0));
      for (let j = 1; j < rows; j++) { const row = Array.from({ length: cols }, (_, i) => corner(i, j)); for (let i = 1; i < cols; i++) for (const c of [above[i - 1], row[i - 1], row[i], above[i - 1], row[i], above[i]]) put(out, ...c); above = row; }
      if (layer.soil && own) {
        const deep = -layer.soil.depth, wall = (x1, y1, x2, y2, n) => { const a = at(x1, y1), b = at(x2, y2); if (a <= 0.5 && b <= 0.5) return; for (const [x, y, z] of [[x1, y1, a], [x1, y1, deep], [x2, y2, deep], [x1, y1, a], [x2, y2, deep], [x2, y2, b]]) put(soil, x, y, z, n, 0, 0); };
        for (let i = 1; i < cols; i++) { wall((i - 1) * sx, 0, i * sx, 0, [0, 1, 0]); wall((i - 1) * sx, d, i * sx, d, [0, -1, 0]); }
        for (let j = 1; j < rows; j++) { wall(0, (j - 1) * sy, 0, j * sy, [-1, 0, 0]); wall(w, (j - 1) * sy, w, j * sy, [1, 0, 0]); }
      }
    }
    const at = ground && !layer.flat ? ground.at : () => 0;
    for (const l of layer.lines || []) {
      const pts = [], step = Math.max(w, d) / 90;
      for (let i = 0; i + 3 < l.p.length; i += 2) { const [a, b, c, e] = l.p.slice(i, i + 4), n = Math.max(1, Math.ceil(Math.hypot(c - a, e - b) / step)); for (let k = 0; k < n; k++) pts.push([a + (c - a) * k / n, b + (e - b) * k / n]); }
      pts.push(l.p.slice(-2)); if (pts.length < 2) continue;
      const edge = pts.map(([x, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x, y, at(x, y) + w / 500, (b[1] - a[1]) / q * l.w / 2, (b[0] - a[0]) / q * l.w / 2]; });
      for (let i = 1; i < edge.length; i++) { const a = edge[i - 1], b = edge[i]; for (const [c, s] of [[a, 1], [a, -1], [b, -1], [a, 1], [b, -1], [b, 1]]) put(out, c[0], c[1], c[2], [0, 0, 1], 0, 0, c[3] * s, c[4] * s); }
    }
    for (const b of layer.blocks || []) {
      const n = b.p.length / 2; let low = Infinity, high = -Infinity; for (let i = 0; i < n; i++) { const z = at(b.p[i * 2], b.p[i * 2 + 1]); low = Math.min(low, z); high = Math.max(high, z); } high += b.h;
      for (const i of triangles(b.p)) put(out, b.p[i * 2], b.p[i * 2 + 1], high, [0, 0, 1], 0, 0);
      let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += b.p[i * 2] * b.p[j * 2 + 1] - b.p[j * 2] * b.p[i * 2 + 1]; }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, x1 = b.p[i * 2], y1 = b.p[i * 2 + 1], x2 = b.p[j * 2], y2 = b.p[j * 2 + 1], q = (Math.hypot(x2 - x1, y2 - y1) || 1) * (area > 0 ? 1 : -1), f = [(y2 - y1) / q, (x2 - x1) / q, 0]; for (const [x, y, z] of [[x1, y1, high], [x1, y1, low], [x2, y2, low], [x1, y1, high], [x2, y2, low], [x2, y2, high]]) put(out, x, y, z, f, 0, 0); }
    }
    return { body: new Float32Array(out), soil: new Float32Array(soil) };
  }

  const VERT = 'attribute vec3 p;attribute vec3 n;attribute vec2 t;attribute vec2 o;uniform vec2 turn,tilt,scale,shift;uniform float lift,wide,far;varying vec2 uv;varying float lit;' +
    'void main(){vec3 q=vec3(p.xy+o*wide,p.z+lift);float x=q.x*turn.x+q.y*turn.y,a=-q.x*turn.y+q.y*turn.x;gl_Position=vec4((vec2(x,a*tilt.x+q.z*tilt.y)+shift)*scale,(a*tilt.y-q.z*tilt.x)/far,1.);uv=t;' +
    'float nx=n.x*turn.x+n.y*turn.y,na=-n.x*turn.y+n.y*turn.x;lit=clamp(dot(normalize(vec3(nx,na,n.z)),normalize(vec3(-.45,-.35,.82))),0.,1.);}';
  const FRAG = 'precision mediump float;uniform vec4 color;uniform sampler2D pic;uniform float has,shade,id;varying vec2 uv;varying float lit;' +
    'void main(){vec4 c=vec4(color.rgb,1.);if(has>.5){c=texture2D(pic,uv);if(c.a<.06)discard;c.rgb/=max(c.a,.001);}if(id>0.){gl_FragColor=vec4(id/255.,0.,0.,1.);return;}' +
    'c.rgb*=mix(1.,.52+.62*lit,shade);float a=c.a*color.a;gl_FragColor=vec4(c.rgb*a,a);}';

  class Pullapart {
    constructor(el, data, opts) {
      injectStyle();
      this.el = el; this.data = data || {}; this.o = Object.assign({ spread: 100, turn: 62, tilt: 30, intro: true }, opts || {}); this._ev = {};
      this.layers = this.data.layers || []; this.size = this.data.size || [100, 100]; this.sel = null; this.draws = 0; this.ready = false;
      this.turn = +this.o.turn; this.spread = this.goal = clamp(+this.o.spread, 0, 100);
      const L = this.layers;
      el.innerHTML = '<div class="pa"><div class="pa-frame"><canvas tabindex="0" role="img"></canvas>' + L.map((l, i) => '<span class="pa-tag" aria-hidden="true" hidden><i>' + (i + 1) + '</i><b>' + esc(l.label) + '</b></span>').join('') +
        L.map((l, i) => (l.places || []).map((q, k) => '<span class="pa-place" data-l="' + i + '" data-k="' + k + '" hidden>' + esc(q.text) + '</span>').join('')).join('') + '</div><div class="pa-side">' +
        '<ul class="pa-layers" aria-label="Layers, from the top down">' + L.map((l, i) => '<li><button type="button" data-i="' + i + '" aria-pressed="false"><i></i>' + (i + 1) + '. ' + esc(l.label) + '</button></li>').reverse().join('') + '</ul>' +
        '<label class="pa-pull"><span>Together</span><input class="pa-slide" type="range" min="0" max="100" step="1" aria-label="How far apart"><span>Apart</span></label>' +
        '<div class="pa-bar"><button type="button" class="primary" data-pull></button><button type="button" data-turn="-1">↺ Turn</button><button type="button" data-turn="1">Turn ↻</button></div>' +
        '<p class="pa-note" aria-live="polite"></p>' + (this.data.credit ? '<p class="pa-small">' + esc(this.data.credit) + '</p>' : '') + '</div></div>';
      this.$r = el.firstChild; this.$f = el.querySelector('.pa-frame'); this.$c = el.querySelector('canvas'); this.$tags = [...el.querySelectorAll('.pa-tag')]; this.$places = [...el.querySelectorAll('.pa-place')]; this.$slide = el.querySelector('.pa-slide'); this.$pull = el.querySelector('[data-pull]'); this.$note = el.querySelector('.pa-note');
      this.$tags.forEach((t, i) => { t.firstChild.style.background = L[i].color; }); el.querySelectorAll('.pa-layers button').forEach(b => { b.firstChild.style.background = L[+b.dataset.i].color; b.onclick = () => this.select(this.sel === +b.dataset.i ? null : +b.dataset.i); });
      this.$pull.onclick = () => this._go({ spread: this.goal > 0 ? 0 : 100 }); el.querySelectorAll('[data-turn]').forEach(b => b.onclick = () => this._go({ turn: Math.round(this._turnGoal == null ? this.turn : this._turnGoal) + 45 * +b.dataset.turn }));
      this.$slide.oninput = () => { this._hold(true, false); this.spread = this.goal = +this.$slide.value; this._changed(); }; this.$slide.onchange = () => this._tell();
      this._hand();
      const base = L.find(l => l.heights); this.ground = base ? { grid: base.heights, at: heightsOf(base.heights, this.size[0], this.size[1]) } : null; this.top = base ? Math.max(0, ...base.heights.values) : 0;
      this.gap = (this.data.gap || 0.2) * this.size[0]; this.deep = Math.max(0, ...L.map(l => l.soil ? l.soil.depth : 0));
      this.shapes = null; this._start3d();
      this._ro = new ResizeObserver(() => { const w = el.clientWidth; if (w !== this._w) { this._w = w; this._fit(); } }); this._ro.observe(el);
      const pics = L.map(l => l.src ? new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = l.src; }) : null);
      if (this.o.intro && !reduced() && this.mode === '3d' && this.spread > 0 && typeof IntersectionObserver === 'function') { this._want = this.spread; this.spread = 0; }
      Promise.all(pics).then(got => { if (this._dead) return; this.pics = got; if (this.gl) this._pictures(); this.ready = true; this._fit(); if (this._want != null) { this._io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { this._io.disconnect(); if (!this._used) this._go({ spread: this._want }, 1500, true); } }, { threshold: 0.35 }); this._io.observe(this.$f); } });
      this._words(); this._fit();
    }
    on(t, fn) { (this._ev[t] = this._ev[t] || []).push(fn); return this; }
    off(t, fn) { this._ev[t] = (this._ev[t] || []).filter(f => f !== fn); return this; }
    _emit(t, p) { (this._ev[t] || []).slice().forEach(fn => { try { fn(p); } catch (e) { console.error(e); } }); }
    _tell() { this._emit('change', { spread: Math.round(this.goal), turn: this.getState().turn }); this._emit('statechange', this.getState()); }
    destroy() { this._dead = true; this._stop(); cancelAnimationFrame(this._raf); this._ro.disconnect(); this._io && this._io.disconnect(); if (this.gl) { const x = this.gl.getExtension('WEBGL_lose_context'); this.gl = null; x && x.loseContext(); } this.el.innerHTML = ''; }

    /* ---------- the hand ---------- */
    _hand() {
      const c = this.$c; let from = null;
      c.addEventListener('pointerdown', e => { if (e.isPrimary) from = { x: e.clientX, y: e.clientY, turn: this.turn, moved: false }; });
      c.addEventListener('pointermove', e => { if (!from || this.mode !== '3d') return; const dx = e.clientX - from.x; if (!from.moved && Math.abs(dx) < 6) return; if (!from.moved) { from.moved = true; from.x = e.clientX; from.turn = this.turn; this._hold(false, true); try { c.setPointerCapture(e.pointerId); } catch (_) { /* the finger has gone */ } return; } this.turn = from.turn - (e.clientX - from.x) * 0.4; this._changed(true); });
      c.addEventListener('pointerup', e => { const f = from; from = null; if (!f) return; if (f.moved) return this._tell(); if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > 8) return; const r = c.getBoundingClientRect(), i = this.layerAt(e.clientX - r.left, e.clientY - r.top); if (i != null) this.select(i === this.sel ? null : i); });
      c.addEventListener('pointercancel', () => { from = null; });
      c.addEventListener('keydown', e => { if (this.mode !== '3d') return; const k = { ArrowLeft: { turn: this.turn - 15 }, ArrowRight: { turn: this.turn + 15 }, ArrowUp: { spread: clamp(this.goal + 10, 0, 100) }, ArrowDown: { spread: clamp(this.goal - 10, 0, 100) } }[e.key]; if (k) { e.preventDefault(); this._go(k, 200); } });
    }
    select(i) { this.sel = i != null && this.layers[i] ? i : null; this._words(); this._draw(); this._emit('select', { id: this.sel == null ? null : this.layers[this.sel].id }); if (!this._dead) this._emit('statechange', this.getState()); }
    getState() { return { v: 1, spread: Math.round(this.goal), turn: ((Math.round(this._turnGoal == null ? this.turn : this._turnGoal) % 360) + 360) % 360, layer: this.sel == null ? null : this.layers[this.sel].id }; }
    setState(s) {
      if (!s) return; const num = v => typeof v === 'number' && isFinite(v); this._hold(num(s.spread), num(s.turn));
      if (num(s.spread)) { this._used = true; this.spread = this.goal = clamp(s.spread, 0, 100); } if (num(s.turn)) this.turn = s.turn;
      if ('layer' in s) { const i = this.layers.findIndex(l => l.id === s.layer); this.sel = i < 0 ? null : i; } this._words(); this._changed(true);
    }
    _stop() { if (this._anim) { cancelAnimationFrame(this._anim); this._anim = 0; this.spread = this.goal; } if (this._turnGoal != null) { this.turn = this._turnGoal; this._turnGoal = null; } }
    /** Takes the spread, the turn or both out of a movement under way; what is left goes on. */
    _hold(spread, turn) { if (spread) this._sliding = false; if (turn) this._turnGoal = null; if (this._anim && !this._sliding && this._turnGoal == null) { cancelAnimationFrame(this._anim); this._anim = 0; } }
    /** Moves there smoothly, or at once for people who ask for less motion. */
    _go(to, ms, quiet) {
      if (!quiet) this._used = true; const s0 = this.spread, t0 = this.turn, aim = this._turnGoal == null ? t0 : this._turnGoal; this._stop();
      const s1 = to.spread == null ? this.goal : to.spread, t1 = to.turn == null ? aim : to.turn, at = performance.now(); this.goal = s1; this._turnGoal = to.turn == null && aim === t0 ? null : t1; this._sliding = true;
      const long = reduced() || document.hidden ? 0 : ms || 650, step = now => { if (this._dead) return; const k = long ? clamp((now - at) / long, 0, 1) : 1, q = k < 1 ? 1 - Math.pow(1 - k, 3) : 1; if (this._sliding) this.spread = s0 + (s1 - s0) * q; if (this._turnGoal != null) this.turn = t0 + (t1 - t0) * q; if (k < 1) this._anim = requestAnimationFrame(step); else { this._anim = 0; this._turnGoal = null; this._sliding = false; } this._changed(k < 1); if (k >= 1 && !quiet) this._tell(); };
      step(at); if (!this._dead) this._buttons();
    }
    _changed(moving) { this._used = this._used || !moving; this._buttons(); this._draw(); }
    _buttons() { const g = Math.round(this.goal); this.$pull.textContent = g > 0 ? 'Put together' : 'Pull apart'; this.$slide.value = Math.round(this.spread); this.$slide.setAttribute('aria-valuetext', g === 0 ? 'Together' : g + '% apart'); }
    _words() {
      const L = this.layers, l = this.sel == null ? null : L[this.sel]; this._buttons();
      this.el.querySelectorAll('.pa-layers button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === this.sel)));
      this.$note.innerHTML = l ? '<b>' + (this.sel + 1) + '. ' + esc(l.label) + '.</b> ' + esc(l.text || '') : '<b>' + L.length + ' layers.</b> Tap one to see it alone.' + (this.mode === '3d' ? ' Drag sideways to turn.' : '');
      this.$c.setAttribute('aria-label', (this.data.title ? this.data.title + '. ' : '') + (l ? 'Showing: ' + l.label : 'Layers from the bottom: ' + L.map(x => x.label).join(', ')) + '.');
    }

    /* ---------- the drawing ---------- */
    _start3d() {
      const c = this.$c, o = { alpha: true, antialias: true, premultipliedAlpha: true, depth: true }; let gl = null; try { gl = c.getContext('webgl', o) || c.getContext('experimental-webgl', o); } catch (_) { /* none */ }
      if (gl) { try { this._build(gl); } catch (e) { console.warn('Pullapart: ' + e.message); gl = null; const n = c.cloneNode(false); c.replaceWith(n); this.$c = n; this._hand(); } }
      this.gl = gl; this.mode = gl ? '3d' : 'flat'; this.$r.dataset.mode = this.mode; this.$r.classList.toggle('pa-flat', !gl);
      if (gl) { c.addEventListener('webglcontextlost', e => { e.preventDefault(); this._gone = true; }); c.addEventListener('webglcontextrestored', () => { if (this._dead) return; this._gone = false; this._build(this.gl); if (this.pics) this._pictures(); this._draw(); }); }
    }
    _build(gl) {
      const make = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); return h; }, g = gl.createProgram();
      gl.attachShader(g, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(g, make(gl.FRAGMENT_SHADER, FRAG)); ['p', 'n', 't', 'o'].forEach((a, i) => gl.bindAttribLocation(g, i, a)); gl.linkProgram(g); if (!gl.getProgramParameter(g, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('could not start 3D');
      gl.useProgram(g); this.u = {}; ['turn', 'tilt', 'scale', 'shift', 'lift', 'wide', 'far', 'color', 'pic', 'has', 'shade', 'id'].forEach(k => { this.u[k] = gl.getUniformLocation(g, k); });
      this.shapes = this.shapes || this.layers.map(l => shapeOf(l, this.size, this.ground));
      const [w, d] = this.size, sheet = new Float32Array([[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]].flatMap(([a, b]) => [(a - 0.5) * w, (0.5 - b) * d, 0, 0, 0, 1, a, b, 0, 0]));
      const load = a => { if (!a.length) return null; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return { b, n: a.length / SIZE }; };
      this.parts = this.shapes.map(s => ({ body: load(s.body), soil: load(s.soil), pic: null })); this.sheet = load(sheet);
      for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    }
    _pictures() {
      const gl = this.gl, most = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 1024), power = n => { let p = 256; while (p < n && p < most) p *= 2; return p; };
      this.pics.forEach((im, i) => { if (!im) return; const c = document.createElement('canvas'); c.width = power(im.naturalWidth * 0.75); c.height = power(im.naturalHeight * 0.75); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); this.parts[i].pic = t; });
    }
    _fit() {
      const w = this.el.clientWidth; this.$r.classList.toggle('pa-wide', w >= 860); this.$r.classList.toggle('pa-narrow', w < 560);
      const cw = this.$f.clientWidth, ch = this.$f.clientHeight, r = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1); if (!cw || !ch) return;
      this.cw = cw; this.ch = ch; this.dpr = r; this.$c.width = Math.round(cw * r); this.$c.height = Math.round(ch * r); this._paint();
    }
    _draw() { if (this._raf || this._dead) return; this._raf = requestAnimationFrame(() => { this._raf = 0; if (!this._dead) this._paint(); }); }
    /** Where things land: everything turned about the middle, tilted, and scaled to stay inside the frame. */
    _view() {
      const [w, d] = this.size, a = this.turn * RAD, t = this.o.tilt * RAD, half = Math.hypot(w, d) / 2, lift = this.gap * this.spread / 100, n = this.layers.length, names = this.cw >= 560 && this.spread > 0 ? 130 : 26;
      const cs = Math.cos(a), sn = Math.sin(a), st = Math.sin(t), ct = Math.cos(t), across = w * Math.abs(cs) + d * Math.abs(sn), back = w * Math.abs(sn) + d * Math.abs(cs);
      const up = lift * (n - 1) + this.top, low = -back / 2 * st - this.deep * ct, high = back / 2 * st + up * ct, k = Math.min((this.cw - 24 - names) / across, (this.ch - 24) / (high - low)), ox = (this.cw - names + 26) / 2, oy = this.ch / 2 + (high + low) / 2 * k;
      return { lift, k, cs, sn, st, ct, ox, oy, at: (x, y, z) => { const X = x - w / 2, Y = d / 2 - y; return [ox + (X * cs + Y * sn) * k, oy - ((-X * sn + Y * cs) * st + z * ct) * k]; }, far: half + (up + this.deep) * 1.2 + 1 };
    }
    _paint(ids) {
      if (!this.cw || this._gone) return; this.draws++;
      if (this.mode === 'flat') return this._flat();
      const gl = this.gl, u = this.u, v = this._view(), W = this.cw, H = this.ch; gl.viewport(0, 0, this.$c.width, this.$c.height); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (ids) gl.disable(gl.BLEND); else gl.enable(gl.BLEND);
      gl.uniform2f(u.turn, v.cs, v.sn); gl.uniform2f(u.tilt, v.st, v.ct); gl.uniform2f(u.scale, 2 * v.k / W, 2 * v.k / H); gl.uniform2f(u.shift, (v.ox - W / 2) / v.k, (H / 2 - v.oy) / v.k); gl.uniform1f(u.far, v.far); gl.uniform1i(u.pic, 0);
      const draw = (part, color, alpha, o) => { if (!part) return; gl.bindBuffer(gl.ARRAY_BUFFER, part.b); [[3, 0], [3, 12], [2, 24], [2, 32]].forEach(([n, at], i) => gl.vertexAttribPointer(i, n, gl.FLOAT, false, SIZE * 4, at)); const c = rgb(color); gl.uniform4f(u.color, c[0], c[1], c[2], alpha); gl.uniform1f(u.has, o.pic ? 1 : 0); gl.uniform1f(u.shade, o.shade); gl.uniform1f(u.lift, o.lift); gl.uniform1f(u.id, ids ? o.id : 0); if (o.pic) gl.bindTexture(gl.TEXTURE_2D, o.pic); gl.drawArrays(gl.TRIANGLES, 0, part.n); };
      this.layers.forEach((l, i) => {
        const part = this.parts[i], on = this.sel == null || this.sel === i, alpha = (on ? 1 : 0.16) * (l.aside && this.sel !== i ? Math.min(1, this.spread / 30) : 1), z = v.lift * i + i * this.size[0] / 1500, line = l.lines && !l.src;
        if (alpha < 0.01) return;
        gl.uniform1f(u.wide, line ? Math.max(1, 2.2 / (v.k * 9)) : 1);
        // a faint sheet, so a layer of thin things still reads as a layer
        if (!l.src && !l.heights || l.sheet) { const s = Math.min(1, this.spread / 25); if (s > 0) { gl.depthMask(false); draw(this.sheet, '#cfeaff', (on ? 0.15 : 0.05) * s, { shade: 0, lift: z, id: i + 1 }); gl.depthMask(true); } }
        const one = (p, color, o) => { if (alpha < 1 && !ids) { gl.colorMask(false, false, false, false); draw(p, color, 1, o); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); } draw(p, color, alpha, o); gl.depthFunc(gl.LESS); };
        one(part.body, l.color, { pic: part.pic, shade: part.pic ? 0.35 : line ? 0 : 1, lift: z, id: i + 1 }); if (part.soil) one(part.soil, l.soil.color, { shade: 1, lift: z, id: i + 1 });
      });
      if (!ids) this._names(v);
    }
    /** Numbers beside the layers, and the names of places when there is room to read them. */
    _names(v) {
      const [w, d] = this.size, W = this.cw, corners = [[0, 0], [w, 0], [w, d], [0, d]], put = (n, x, y) => { n.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; };
      const apart = v.lift * v.ct * v.k; this.$tags.forEach((t, i) => { t.hidden = apart < 24; if (t.hidden) return; t.classList.toggle('dim', this.sel != null && this.sel !== i); const right = corners.map(c => v.at(c[0], c[1], v.lift * i)).sort((a, b) => b[0] - a[0])[0]; put(t, Math.min(right[0] + 4, W - t.offsetWidth - 6), clamp(right[1] - 12, 4, this.ch - 28)); });
      const kept = []; this.$places.forEach(n => {
        const i = +n.dataset.l, q = this.layers[i].places[+n.dataset.k]; n.hidden = !(this.sel === i || this.sel == null && this.spread < 8); if (n.hidden) return;
        const z = v.lift * i + (this.ground && !this.layers[i].flat ? this.ground.at(q.x, q.y) : 0) + w / 160, p = v.at(q.x, q.y, z), nw = n.offsetWidth, nh = n.offsetHeight, x = p[0] - nw / 2, y = p[1] - nh, box = [x - 4, y - 2, x + nw + 4, y + nh + 2];
        if (x < 6 || x + nw > W - 6 || y < 6 || kept.some(b => box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3])) { n.hidden = true; return; } kept.push(box); put(n, x, y);
      });
    }
    /** The same layers from straight above, for a browser without 3D. */
    _flat() {
      const c = this.$c.getContext('2d'), [w, d] = this.size, k = Math.min(this.$c.width / w, this.$c.height / d), ox = (this.$c.width - w * k) / 2, oy = (this.$c.height - d * k) / 2; if (!c) return;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.$c.width, this.$c.height); c.setTransform(k, 0, 0, k, ox, oy);
      this.layers.forEach((l, i) => {
        c.globalAlpha = this.sel === i ? 1 : l.aside ? 0 : this.sel == null ? 1 : 0.22; const im = this.pics && this.pics[i]; if (im) c.drawImage(im, 0, 0, w, d); c.strokeStyle = c.fillStyle = l.color; c.lineCap = c.lineJoin = 'round';
        const path = (p, close) => { c.beginPath(); for (let j = 0; j < p.length; j += 2) c[j ? 'lineTo' : 'moveTo'](p[j], p[j + 1]); if (close) c.closePath(); };
        for (const q of l.lines || []) { c.lineWidth = Math.max(q.w, 2 * this.dpr / k); path(q.p); c.stroke(); } for (const q of l.blocks || []) { path(q.p, true); c.fill(); }
      }); c.globalAlpha = 1;
    }
    /** Which layer is at this spot of the picture (CSS pixels), or null. */
    layerAt(x, y) {
      if (this.mode !== '3d' || this._gone || !this.cw) return null; const gl = this.gl, px = new Uint8Array(4); this._paint(true); this.draws--;
      gl.readPixels(Math.round(x * this.dpr), this.$c.height - 1 - Math.round(y * this.dpr), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); this._paint(); this.draws--; return px[3] === 255 && px[0] > 0 && px[0] <= this.layers.length ? px[0] - 1 : null;
    }
    /** For tests: how much of the picture is drawn on, and in how many different colours. */
    sample() {
      const W = this.$c.width, H = this.$c.height; let b; this._paint();
      if (this.mode === '3d') { b = new Uint8Array(W * H * 4); this.gl.readPixels(0, 0, W, H, this.gl.RGBA, this.gl.UNSIGNED_BYTE, b); } else b = this.$c.getContext('2d').getImageData(0, 0, W, H).data;
      let on = 0; const seen = new Set(); for (let i = 0; i < b.length; i += 44) if (b[i + 3] > 200) { on++; seen.add((b[i] >> 4) << 8 | (b[i + 1] >> 4) << 4 | b[i + 2] >> 4); } return { share: on / (b.length / 44), colours: seen.size };
    }
  }
  return Pullapart;
});
