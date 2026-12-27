// Draws a simple bar or line chart as a PNG, with no packages: it reads the shapes of the letters from the
// site's own Inter font files, fills them into a small palette image and packs that as a PNG.
// Used by cloudflare/worker.js for /api/v1/chart.png. Runs the same in Workers and in Node (tests).

export const WIDTH = 1200, HEIGHT = 630;
export const LIMITS = { address: 3000, bars: 12, points: 60, title: 90, label: 32, unit: 10, source: 90, digits: 15, decimals: 6 };

/** A problem in the address, said in words the person who wrote it can act on. */
export class ChartError extends Error {}

const THEMES = {
  dark: { bg: '#0b1f33', ink: '#f2f9ff', soft: '#a9c3d8', rule: '#28445e', up: '#38bdf8', down: '#ff8a66' },
  light: { bg: '#ffffff', ink: '#0b2239', soft: '#4a6277', rule: '#d5e1ea', up: '#0277bd', down: '#c8431b' }
};

/* ---------- 1. Reading the address ---------- */

const KNOWN = ['type', 'title', 'labels', 'values', 'unit', 'source', 'theme'];
// Control, direction and joining marks have no shape of their own.
const clean = s => String(s).normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\ufe0e\ufe0f]/gu, ' ').replace(/\s+/g, ' ').trim();
const length = s => Array.from(s).length;
const split = s => s.split(s.includes('|') ? '|' : ',').map(clean);

function words(sp, name, most) {
  const text = clean(sp.get(name) || '');
  if (length(text) > most) throw new ChartError(`"${name}" is too long: ${length(text)} letters, and ${most} is the most.`);
  return text;
}

/** "1,200.50" becomes { value: 1200.5, text: "1,200.50" }: shown as it was written, never rounded. */
function figure(raw) {
  const m = /^([-+\u2212]?)(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d+))?$/.exec(raw);
  if (!m || (!m[2] && !m[3])) return null;
  const whole = (m[2] || '0').replace(/,/g, '').replace(/^0+(?=\d)/, ''), part = m[3] || '';
  const size = Number(whole + '.' + (part || '0'));
  const minus = size !== 0 && (m[1] === '-' || m[1] === '\u2212');
  return { value: minus ? -size : size, minus, digits: whole.length + part.length, decimals: part.length, text: whole.replace(/\B(?=(\d{3})+$)/g, ',') + (part ? '.' + part : '') };
}
// $, £, FJ$ go in front of the figure; %, kg and the rest behind it.
function withUnit(f, unit) {
  const sign = f.minus ? '\u2212' : '';
  if (!unit) return sign + f.text;
  if (/\p{Sc}$/u.test(unit)) return sign + unit + f.text;
  return sign + f.text + (/^[%°]/.test(unit) ? '' : ' ') + unit;
}

export function readChart(sp) {
  for (const key of new Set(sp.keys())) {
    if (!KNOWN.includes(key)) throw new ChartError(`"${clean(key).slice(0, 40)}" is not known here. Use ${KNOWN.join(', ')}.`);
    if (sp.getAll(key).length > 1) throw new ChartError(`"${key}" is there twice. Give it once. An & inside your words must be written %26.`);
  }
  const type = sp.get('type') || 'bar', theme = sp.get('theme') || 'dark';
  if (type !== 'bar' && type !== 'line') throw new ChartError('"type" must be bar or line.');
  if (theme !== 'dark' && theme !== 'light') throw new ChartError('"theme" must be dark or light.');
  const title = words(sp, 'title', LIMITS.title), unit = words(sp, 'unit', LIMITS.unit), source = words(sp, 'source', LIMITS.source);
  if (!title) throw new ChartError('Give the chart a "title", so people know what the figures are.');
  if (!(sp.get('labels') || '').trim() || !(sp.get('values') || '').trim()) throw new ChartError('Give "labels" and "values", such as labels=Mon|Tue|Wed&values=12|18|9.');
  const labels = split(sp.get('labels')), raws = split(sp.get('values'));
  if (labels.length !== raws.length) throw new ChartError(`There are ${labels.length} labels and ${raws.length} values. Each label needs one value. If a label or value has a comma in it, put | between them all.`);
  const most = type === 'bar' ? LIMITS.bars : LIMITS.points;
  if (labels.length > most) throw new ChartError(`A ${type} chart takes up to ${most} values. This has ${labels.length}.`);
  if (type === 'line' && labels.length < 2) throw new ChartError('A line chart needs at least two values.');
  const points = labels.map((label, i) => {
    if (!label) throw new ChartError(`Label ${i + 1} is empty.`);
    if (length(label) > LIMITS.label) throw new ChartError(`Label ${i + 1} is too long: ${LIMITS.label} letters is the most.`);
    const f = figure(raws[i]);
    if (f && (f.digits > LIMITS.digits || f.decimals > LIMITS.decimals)) throw new ChartError(`"${raws[i].slice(0, 40)}" has too many digits. ${LIMITS.digits} in all, ${LIMITS.decimals} after the point, is the most.`);
    if (!f) throw new ChartError(raws[i] ? `"${raws[i].slice(0, 40)}" is not a plain number. Put $, % or kg in "unit".` : `The value for "${label}" is empty.`);
    return { label, value: f.value, text: withUnit(f, unit) };
  });
  return { type, theme, title, unit, source, points };
}

/* ---------- 2. Letters: the outlines in a TrueType font ---------- */

export function readFont(buffer) {
  const d = new DataView(buffer), at = {};
  for (let i = 0, n = d.getUint16(4); i < n; i++) {
    const o = 12 + i * 16;
    at[String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3))] = d.getUint32(o + 8);
  }
  for (const t of ['head', 'hhea', 'hmtx', 'cmap', 'loca', 'glyf']) if (!at[t]) throw new Error('font without ' + t);
  const units = d.getUint16(at.head + 18), long = d.getInt16(at.head + 50) === 1, wide = d.getUint16(at.hhea + 34);
  let cmap = 0;
  for (let i = 0, n = d.getUint16(at.cmap + 2); i < n; i++) {
    const o = at.cmap + d.getUint32(at.cmap + 8 + i * 8);
    if (d.getUint16(o) === 12) { cmap = o; break; }
    if (d.getUint16(o) === 4 && !cmap) cmap = o;
  }
  const glyphs = new Map(), outlines = new Map();

  function find(code) {
    if (d.getUint16(cmap) === 12) {
      let lo = 0, hi = d.getUint32(cmap + 12) - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1, o = cmap + 16 + mid * 12;
        if (code < d.getUint32(o)) hi = mid - 1;
        else if (code > d.getUint32(o + 4)) lo = mid + 1;
        else return d.getUint32(o + 8) + code - d.getUint32(o);
      }
      return 0;
    }
    if (code > 0xffff) return 0;
    const seg = d.getUint16(cmap + 6), ends = cmap + 14, starts = ends + seg + 2, deltas = starts + seg, offs = deltas + seg;
    for (let i = 0; i < seg; i += 2) {
      if (code > d.getUint16(ends + i)) continue;
      if (code < d.getUint16(starts + i)) return 0;
      const off = d.getUint16(offs + i), delta = d.getUint16(deltas + i);
      if (!off) return (code + delta) & 0xffff;
      const g = d.getUint16(offs + i + off + (code - d.getUint16(starts + i)) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  }
  function glyph(ch) {
    let g = glyphs.get(ch);
    if (g === undefined) {
      g = find(ch.codePointAt(0));
      if (glyphs.size > 2000) glyphs.clear();
      glyphs.set(ch, g);
    }
    return g;
  }
  const advance = g => d.getUint16(at.hmtx + Math.min(g, wide - 1) * 4) / units;

  /** Closed contours of straight edges, in font units, y up. */
  function outline(g, depth = 0) {
    if (outlines.has(g)) return outlines.get(g);
    const from = long ? d.getUint32(at.loca + g * 4) : d.getUint16(at.loca + g * 2) * 2;
    const to = long ? d.getUint32(at.loca + g * 4 + 4) : d.getUint16(at.loca + g * 2 + 2) * 2;
    const out = [];
    if (to > from && depth < 6) {
      let p = at.glyf + from;
      const count = d.getInt16(p); p += 10;
      if (count >= 0) simple(p, count, out); else composite(p, depth, out);
    }
    if (outlines.size > 600) outlines.clear();
    outlines.set(g, out);
    return out;
  }
  function simple(p, count, out) {
    const ends = [];
    for (let i = 0; i < count; i++, p += 2) ends.push(d.getUint16(p));
    const n = count ? ends[count - 1] + 1 : 0, flags = [], xs = [], ys = [];
    p += 2 + d.getUint16(p);
    while (flags.length < n) {
      const f = d.getUint8(p++); flags.push(f);
      if (f & 8) for (let r = d.getUint8(p++); r > 0; r--) flags.push(f);
    }
    for (const [list, short, same] of [[xs, 2, 16], [ys, 4, 32]]) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        if (flags[i] & short) { const by = d.getUint8(p++); v += flags[i] & same ? by : -by; }
        else if (!(flags[i] & same)) { v += d.getInt16(p); p += 2; }
        list.push(v);
      }
    }
    let start = 0;
    for (const end of ends) {
      const pts = [];
      for (let i = start; i <= end; i++) {
        const next = i === end ? start : i + 1, on = flags[i] & 1;
        pts.push([xs[i], ys[i], on]);
        if (!on && !(flags[next] & 1)) pts.push([(xs[i] + xs[next]) / 2, (ys[i] + ys[next]) / 2, 1]);
      }
      start = end + 1;
      const first = pts.findIndex(q => q[2]);
      if (first < 0 || pts.length < 3) continue;
      const ring = [...pts.slice(first), ...pts.slice(0, first + 1)], line = [[ring[0][0], ring[0][1]]];
      for (let i = 1; i < ring.length; i++) {
        if (ring[i][2]) { line.push([ring[i][0], ring[i][1]]); continue; }
        const a = ring[i - 1], c = ring[i], b = ring[i + 1];
        for (let s = 1; s <= 6; s++) {
          const t = s / 6, u = 1 - t;
          line.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
        }
        i++;
      }
      out.push(line);
    }
  }
  function composite(p, depth, out) {
    for (let more = true; more;) {
      const f = d.getUint16(p), g = d.getUint16(p + 2); p += 4;
      let dx, dy, a = 1, b = 0, c = 0, e = 1;
      if (f & 1) { dx = d.getInt16(p); dy = d.getInt16(p + 2); p += 4; } else { dx = d.getInt8(p); dy = d.getInt8(p + 1); p += 2; }
      if (!(f & 2)) dx = dy = 0;
      const f2 = () => { const v = d.getInt16(p) / 16384; p += 2; return v; };
      if (f & 8) a = e = f2(); else if (f & 64) { a = f2(); e = f2(); } else if (f & 128) { a = f2(); b = f2(); c = f2(); e = f2(); }
      for (const line of outline(g, depth + 1)) out.push(line.map(([x, y]) => [a * x + c * y + dx, b * x + e * y + dy]));
      more = !!(f & 32);
    }
  }
  return { units, glyph, advance, outline, width: (text, size) => { let w = 0; for (const ch of text) w += advance(glyph(ch)); return w * size; } };
}

/* ---------- 3. The picture: one byte a dot, edges softened in 15 steps ---------- */

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

class Picture {
  constructor(w, h, bg) {
    this.w = w; this.h = h; this.dots = new Uint8Array(w * h);
    this.palette = [rgb(bg)]; this.index = new Map([[bg, 0]]); this.mixes = new Map();
  }
  colour(hex) {
    if (!this.index.has(hex)) this.index.set(hex, this.add(rgb(hex)));
    return this.index.get(hex);
  }
  add(c) {
    if (this.palette.length < 256) return this.palette.push(c) - 1;
    let best = 0, near = Infinity;
    this.palette.forEach((q, i) => { const e = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (e < near) { near = e; best = i; } });
    return best;
  }
  mix(under, over, step) {
    const key = (under << 12) | (over << 4) | step;
    let i = this.mixes.get(key);
    if (i === undefined) {
      const a = this.palette[under], b = this.palette[over];
      i = this.add(a.map((v, k) => Math.round(v + (b[k] - v) * step / 15)));
      this.mixes.set(key, i);
    }
    return i;
  }
  rect(x, y, w, h, hex) {
    const c = this.colour(hex), x0 = Math.max(0, Math.round(x)), x1 = Math.min(this.w, Math.round(x + w));
    for (let r = Math.max(0, Math.round(y)), end = Math.min(this.h, Math.round(y + h)); r < end; r++) if (x1 > x0) this.dots.fill(c, r * this.w + x0, r * this.w + x1);
  }
  /** Fills closed contours (y down). Each edge adds the area to its right; adding along the row gives the cover. */
  fill(lines, hex) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const line of lines) for (const [x, y] of line) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    l = Math.max(0, Math.floor(l)); t = Math.max(0, Math.floor(t)); r = Math.min(this.w, Math.ceil(r)); b = Math.min(this.h, Math.ceil(b));
    const w = r - l, h = b - t;
    if (!(w > 0 && h > 0)) return;
    const over = this.colour(hex), row = w + 2, cover = new Float32Array(row * h), inside = x => Math.min(Math.max(x - l, 0), w);
    for (const line of lines) for (let i = 1; i < line.length; i++) {
      let [x0, y0] = line[i - 1], [x1, y1] = line[i], way = 1;
      if (y0 === y1) continue;
      if (y0 > y1) { [x0, y0, x1, y1] = [x1, y1, x0, y0]; way = -1; }
      const slope = (x1 - x0) / (y1 - y0);
      for (let y = Math.max(0, Math.floor(y0 - t)), last = Math.min(h, Math.ceil(y1 - t)); y < last; y++) {
        const ya = Math.max(y0, t + y), yb = Math.min(y1, t + y + 1), part = (yb - ya) * way;
        if (yb <= ya) continue;
        let a = inside(x0 + (ya - y0) * slope), z = inside(x0 + (yb - y0) * slope);
        if (a > z) [a, z] = [z, a];
        const base = y * row, first = Math.floor(a), end = Math.ceil(z);
        if (end <= first + 1) { const mid = (a + z) / 2 - first; cover[base + first] += part * (1 - mid); cover[base + first + 1] += part * mid; continue; }
        // The edge crosses several dots in this row: share its height between them.
        const step = part / (z - a);
        for (let x = first; x < end; x++) {
          const from = Math.max(a, x), to = Math.min(z, x + 1), here = (to - from) * step, mid = (from + to) / 2 - x;
          cover[base + x] += here * (1 - mid); cover[base + x + 1] += here * mid;
        }
      }
    }
    for (let y = 0; y < h; y++) {
      let sum = 0, o = (t + y) * this.w + l;
      for (let x = 0, c = y * row; x < w; x++, c++, o++) {
        sum += cover[c];
        const step = Math.round(Math.min(1, Math.abs(sum)) * 15);
        if (step === 15) this.dots[o] = over; else if (step) this.dots[o] = this.mix(this.dots[o], over, step);
      }
    }
  }
  text(font, text, x, y, size, hex, side = 'left') {
    if (side !== 'left') x -= font.width(text, size) / (side === 'right' ? 1 : 2);
    const k = size / font.units, lines = [];
    for (const ch of text) {
      const g = font.glyph(ch);
      for (const line of font.outline(g)) lines.push(line.map(([px, py]) => [x + px * k, y - py * k]));
      x += font.advance(g) * size;
    }
    this.fill(lines, hex);
  }
  dot(x, y, r, hex) {
    const ring = [];
    for (let i = 0; i <= 24; i++) ring.push([x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12)]);
    this.fill([ring], hex);
  }
  line(points, thick, hex) {
    const shapes = [], half = thick / 2;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len * half, ny = (bx - ax) / len * half;
      // Same way round as the joints below, so that where they overlap they add up instead of cancelling out.
      shapes.push([[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny], [ax - nx, ay - ny]]);
    }
    for (const [x, y] of points) { const ring = []; for (let i = 0; i <= 12; i++) ring.push([x + half * Math.cos(i * Math.PI / 6), y + half * Math.sin(i * Math.PI / 6)]); shapes.push(ring); }
    this.fill(shapes, hex);
  }
  bar(x, y, w, h, hex, toLeft) {
    const r = Math.min(8, h / 2, w), ring = [], end = toLeft ? x : x + w, base = toLeft ? x + w : x, s = toLeft ? -1 : 1;
    ring.push([base, y]);
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 12; ring.push([end - s * r + s * r * Math.cos(a), y + r + r * Math.sin(a)]); }
    for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 12; ring.push([end - s * r + s * r * Math.cos(a), y + h - r + r * Math.sin(a)]); }
    ring.push([base, y + h], [base, y]);
    this.fill([ring], hex);
  }
  async png() {
    const rows = new Uint8Array((this.w + 1) * this.h);
    for (let y = 0; y < this.h; y++) rows.set(this.dots.subarray(y * this.w, (y + 1) * this.w), y * (this.w + 1) + 1);
    const packed = new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const head = new Uint8Array(13), v = new DataView(head.buffer);
    v.setUint32(0, this.w); v.setUint32(4, this.h); head.set([8, 3, 0, 0, 0], 8);
    const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', head), chunk('PLTE', Uint8Array.from(this.palette.flat())), chunk('IDAT', packed), chunk('IEND', new Uint8Array(0))];
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
function chunk(name, data) {
  const out = new Uint8Array(data.length + 12), v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  v.setUint32(data.length + 8, ~c >>> 0);
  return out;
}

/* ---------- 4. The layout ---------- */

const EDGE = 56;

/** The words in up to two lines at the largest size that fits; a very long word is broken. */
function twoLines(font, text, room, sizes) {
  for (const size of sizes) {
    const lines = [''];
    for (const word of text.split(' ')) {
      const now = lines[lines.length - 1], next = now ? now + ' ' + word : word;
      if (font.width(next, size) <= room) { lines[lines.length - 1] = next; continue; }
      if (font.width(word, size) <= room) { if (now) lines.push(word); else lines[lines.length - 1] = word; continue; }
      if (now) lines.push('');
      for (const ch of word) { if (font.width(lines[lines.length - 1] + ch, size) > room) lines.push(''); lines[lines.length - 1] += ch; }
    }
    if (lines.length <= 2 || size === sizes[sizes.length - 1]) return { size, lines };
  }
}
/** The largest size, down to `least`, at which every text fits the room; longer ones then end in three dots. */
function fit(font, texts, room, size, least) {
  const widest = Math.max(...texts.map(t => font.width(t, 1)));
  size = Math.max(least, Math.min(size, room / widest));
  return { size, texts: texts.map(t => {
    if (font.width(t, size) <= room + 0.01) return t;
    const letters = Array.from(t);
    while (letters.length > 1 && font.width(letters.join('').trimEnd() + '…', size) > room) letters.pop();
    return letters.join('').trimEnd() + '…';
  }) };
}

function bars(pic, c, fonts, points, top, bottom) {
  const n = points.length, room = WIDTH - EDGE * 2, row = Math.min(96, (bottom - top) / n), start = top + (bottom - top - row * n) / 2;
  const names = fit(fonts.regular, points.map(p => p.label), 380, Math.min(32, row * 0.62), 17);
  const nameWidth = Math.max(...names.texts.map(t => fonts.regular.width(t, names.size))), left = EDGE + nameWidth + 20;
  const low = Math.min(0, ...points.map(p => p.value)), high = Math.max(0, ...points.map(p => p.value)), span = high - low || 1;
  // Figures stand at the end of their bars, so both sides keep room for the longest one.
  const widest = list => list.length ? Math.max(...list.map(p => fonts.bold.width(p.text, 1))) : 0;
  const after = widest(points.filter(p => p.value >= 0)), before = widest(points.filter(p => p.value < 0));
  const size = Math.max(12, Math.min(32, row * 0.62, (EDGE + room - left - 260) / Math.max(after + before, 0.001)));
  const x0 = left + (before ? before * size + 12 : 0), x1 = EDGE + room - (after ? after * size + 12 : 0), scale = (x1 - x0) / span, zero = x0 - low * scale;
  points.forEach((p, i) => {
    const mid = start + row * (i + 0.5), h = Math.min(56, row * 0.66), wide = p.value ? Math.max(3, Math.abs(p.value) * scale) : 0;
    pic.text(fonts.regular, names.texts[i], left - 20, mid + names.size * 0.36, names.size, c.ink, 'right');
    if (wide) pic.bar(p.value < 0 ? zero - wide : zero, mid - h / 2, wide, h, p.value < 0 ? c.down : c.up, p.value < 0);
    pic.text(fonts.bold, p.text, p.value < 0 ? zero - wide - 10 : zero + wide + 10, mid + size * 0.36, size, c.ink, p.value < 0 ? 'right' : 'left');
  });
  pic.rect(zero - 1, start, 2, row * n, c.soft);
}

/** Round steps that take in every value: 0, 5, 10… */
export function ticks(low, high) {
  if (low === high) { const by = Math.abs(low) * 0.1 || 1; low = low > 0 ? Math.max(0, low - by) : low - by; high += by; }
  const rough = (high - low) / 4, power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= rough * 0.999) || 10 * power;
  const from = Math.floor(low / step + 1e-9), to = Math.ceil(high / step - 1e-9), out = [];
  const decimals = Math.max(0, Math.min(12, -Math.floor(Math.log10(step) + 1e-9) + (Math.abs(step / power - 2.5) < 1e-6 ? 1 : 0)));
  for (let i = from; i <= to && out.length < 12; i++) out.push(Number((i * step).toFixed(decimals)));
  return { list: out, decimals };
}

function line(pic, c, fonts, unit, points, top, bottom) {
  const values = points.map(p => p.value), scale = ticks(Math.min(...values), Math.max(...values)), n = points.length;
  const marks = scale.list.map(v => withUnit({ ...figure(Math.abs(v).toFixed(scale.decimals)), minus: v < 0 }, unit));
  const axis = fit(fonts.regular, marks, 250, 26, 14), left = EDGE + Math.max(...axis.texts.map(t => fonts.regular.width(t, axis.size))) + 20;
  const low = scale.list[0], high = scale.list[scale.list.length - 1], lastText = points[n - 1].text;
  let size = 28;
  // Every figure is written above its point when there is room; otherwise only the last one, beside the line's end.
  const step0 = (WIDTH - EDGE - left - 14 - Math.max(...points.map(p => fonts.bold.width(p.text, size)))) / (n - 1), all = n <= 12 && Math.max(...points.map(p => fonts.bold.width(p.text, size))) + 14 <= step0;
  if (!all) size = Math.max(14, Math.min(size, 260 / fonts.bold.width(lastText, 1)));
  const endWidth = fonts.bold.width(lastText, size), firstWidth = fonts.bold.width(points[0].text, size);
  const x0 = left + (all ? firstWidth / 2 + 14 : 14), x1 = WIDTH - EDGE - (all ? endWidth / 2 : endWidth + 18);
  const y0 = bottom - (all ? 88 : 50), y1 = top + (all ? 42 : 14), X = i => x0 + (x1 - x0) * i / (n - 1), Y = v => y0 - (y0 - y1) * (v - low) / (high - low);
  scale.list.forEach((v, i) => {
    pic.rect(left, Y(v) - 1, WIDTH - EDGE - left - (all ? 0 : endWidth + 8), 2, v === 0 ? c.soft : c.rule);
    pic.text(fonts.regular, axis.texts[i], left - 14, Y(v) + axis.size * 0.36, axis.size, c.soft, 'right');
  });
  // Names under the line: the first and the last always, others where they do not touch.
  const names = fit(fonts.regular, points.map(p => p.label), 300, 26, 18), taken = [];
  const place = i => {
    const w = fonts.regular.width(names.texts[i], names.size), x = Math.max(EDGE, Math.min(X(i) - w / 2, WIDTH - EDGE - w));
    if (taken.some(([a, b]) => x < b + 18 && x + w > a - 18)) return false;
    taken.push([x, x + w]); pic.text(fonts.regular, names.texts[i], x, bottom - 6, names.size, c.soft);
    if (!all) pic.rect(X(i) - 1, y0, 2, 8, c.soft);
    return true;
  };
  place(0); place(n - 1);
  const wide = Math.max(...names.texts.map(t => fonts.regular.width(t, names.size))) + 18, every = Math.max(1, Math.ceil(wide / ((x1 - x0) / (n - 1))));
  for (let i = every; i < n - 1; i += every) place(i);
  const at = points.map((p, i) => [X(i), Y(p.value)]);
  // In a dip the line rises on both sides, so its figure goes below; on a steep climb or fall it stands to the free side.
  const figures = !all ? [] : points.map((p, i) => {
    const [x, y] = at[i], before = i ? at[i - 1][1] - y : NaN, after = i < n - 1 ? at[i + 1][1] - y : NaN, w = fonts.bold.width(p.text, size);
    const dip = !(before >= 0) && !(after >= 0), slope = 28 * step0 / w; // how far the line may move across half the figure
    const side = dip || !i || i === n - 1 ? 0 : after < -slope ? -1 : before < -slope ? 1 : 0;
    return { text: p.text, x: x - w / 2 + side * w / 2, y: y + (dip ? size + 14 : -20), w };
  });
  for (const f of figures) pic.rect(f.x - 6, f.y - size * 0.86, f.w + 12, size * 1.1, c.bg); // the rules stop beside a figure
  pic.line(at, 6, c.up);
  if (n <= 24) for (const [x, y] of at) { pic.dot(x, y, 10, c.bg); pic.dot(x, y, 7, c.up); } else pic.dot(...at[n - 1], 8, c.up);
  if (!all) pic.text(fonts.bold, lastText, x1 + 18, at[n - 1][1] + size * 0.36, size, c.ink);
  for (const f of figures) pic.text(fonts.bold, f.text, f.x, f.y, size, c.ink);
}

/** Draws what readChart() returned. fonts = { regular, bold } from readFont(). Gives the bytes of a PNG. */
export async function drawChart(chart, fonts) {
  const { type, theme, title, unit, source, points } = chart, c = THEMES[theme], missing = new Set();
  for (const text of [title, unit, source, ...points.map(p => p.label)]) for (const ch of text) if (ch !== ' ' && !(fonts.regular.glyph(ch) && fonts.bold.glyph(ch))) missing.add(ch);
  if (missing.size) throw new ChartError(`These cannot be drawn: ${[...missing].slice(0, 8).join(' ')}. Emoji and some alphabets are not in the font. Leave them out.`);
  const pic = new Picture(WIDTH, HEIGHT, c.bg);
  pic.rect(0, 0, WIDTH, 10, c.up);
  const head = twoLines(fonts.bold, title, WIDTH - EDGE * 2, [52, 46, 40, 36, 32, 28, 25, 22]);
  let y = 42;
  for (const text of head.lines) { y += head.size; pic.text(fonts.bold, text, EDGE, y, head.size, c.ink); y += head.size * 0.18; }
  let bottom = HEIGHT - 36;
  if (source) {
    const foot = fit(fonts.regular, ['Source: ' + source], WIDTH - EDGE * 2, 22, 13);
    pic.text(fonts.regular, foot.texts[0], EDGE, HEIGHT - 26, foot.size, c.soft);
    bottom = HEIGHT - 66;
  }
  if (type === 'bar') bars(pic, c, fonts, points, y + 22, bottom); else line(pic, c, fonts, unit, points, y + 22, bottom);
  return pic.png();
}
