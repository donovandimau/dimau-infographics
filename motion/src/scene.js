// Draws a checked storyboard as one Motion Canvas scene.
import { all, chain, createSignal, delay, easeInOutCubic, easeOutCubic, linear, sequence, waitFor } from '@motion-canvas/core';
import { Circle, Img, Line, Node, Rect, Txt, makeScene2D } from '@motion-canvas/2d';
import { SIZES, format } from './story.js';

const ruler = document.createElement('canvas').getContext('2d');
const measure = (text, size, font, weight) => { ruler.font = `${weight} ${size}px ${font}`; return ruler.measureText(text).width; };

/** Wrap to the given lines, shrinking first; only an extreme string is ever shortened. */
function fit(text, { width, size, min, lines, font, weight = 500 }) {
  const wrap = s => {
    const out = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (line && measure(next, s, font, weight) > width) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
    return out;
  };
  for (let s = size; s >= min; s -= Math.max(1, size * 0.05)) {
    const out = wrap(s);
    if (out.length <= lines && out.every(l => measure(l, s, font, weight) <= width)) return { size: s, lines: out };
  }
  const every = wrap(min);
  return { size: min, lines: every.slice(0, lines).map((l, i) => {
    const lost = i === lines - 1 && every.length > lines;
    if (!lost && measure(l, min, font, weight) <= width) return l;
    let cut = l;
    while (cut && measure(cut + '…', min, font, weight) > width) cut = cut.slice(0, -1);
    return cut + '…';
  }) };
}

function niceTicks(min, max) {
  const span = max - min || Math.abs(max) || 1, raw = span / 4, power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= raw * 0.999), from = Math.floor(min / step) * step, out = [];
  for (let i = 0; i < 12; i++) { const v = Number((from + i * step).toPrecision(12)); out.push(v); if (v >= max && i) break; }
  return out;
}
const tickDecimals = ticks => Math.max(...ticks.map(v => Math.min(4, (String(v).split('.')[1] || '').length)));

export function makeStoryScene(story) {
  const [W, H] = SIZES[story.size], u = Math.min(W, H) / 1080, t = story.theme, font = story.font;
  const pad = 84 * u, left = -W / 2 + pad, right = W / 2 - pad, inner = W - pad * 2;

  const put = (parent, text, x, y, { size, colour = t.ink, weight = 500, align = -1, opacity = 1, shadow = false }) => {
    const node = new Txt({ text, x, y, offset: [align, 0], fontFamily: font, fontSize: size, fontWeight: weight, fill: colour, lineHeight: size * 1.2, textWrap: false, opacity,
      ...(shadow ? { shadowColor: 'rgba(0,0,0,0.75)', shadowBlur: size * 0.35, shadowOffsetY: size * 0.04 } : {}) });
    parent.add(node);
    return node;
  };
  const block = (parent, text, x, top, width, opts) => {
    if (!text) return { nodes: [], bottom: top };
    const f = fit(text, { width, font, ...opts });
    const nodes = f.lines.map((l, i) => put(parent, l, x, top + f.size * 1.2 * (i + 0.5), { ...opts, size: f.size, opacity: 0 }));
    return { nodes, bottom: top + f.size * 1.2 * f.lines.length };
  };
  const show = nodes => sequence(0.08, ...nodes.map(n => n.opacity(1, 0.45, easeOutCubic)));
  const source = (group, card) => {
    if (!card.source) return [];
    const f = fit(card.source, { width: inner, size: 26 * u, min: 22 * u, lines: 1, font });
    return [put(group, f.lines[0], left, H / 2 - pad * 0.62, { size: f.size, colour: t.muted, opacity: 0 })];
  };

  function head(group, card) {
    const title = block(group, card.title, left, -H / 2 + pad * 0.85, inner, { size: 66 * u, min: 38 * u, lines: 2, weight: 700 });
    const note = block(group, card.note, left, title.bottom + (card.title ? 8 * u : 0), inner, { size: 34 * u, min: 26 * u, lines: 2, colour: t.muted });
    return { nodes: [...title.nodes, ...note.nodes, ...source(group, card)], top: note.bottom + 40 * u, bottom: H / 2 - (card.source ? pad * 1.15 : pad * 0.8) };
  }

  function* bar(group, card) {
    const h = head(group, card), n = card.points.length, row = Math.min((h.bottom - h.top) / n, 150 * u);
    const y0 = h.top + (h.bottom - h.top - row * n) / 2, stacked = story.size !== 'wide', size = Math.min(34 * u, row * (stacked ? 0.3 : 0.42));
    const say = v => format(v, card.decimals, card.prefix, card.suffix);
    const valueWidth = Math.max(...card.points.map(p => measure(say(p.value), size, font, 700))) + 18 * u;
    const labelWidth = stacked ? 0 : Math.min(inner * 0.34, Math.max(...card.points.map(p => measure(p.label, size, font, 500))) + 24 * u);
    const min = Math.min(0, ...card.points.map(p => p.value)), max = Math.max(0, ...card.points.map(p => p.value)), span = max - min || 1;
    const room = inner - labelWidth - valueWidth * (min < 0 ? 2 : 1), x0 = left + labelWidth + (min < 0 ? valueWidth : 0), zero = x0 + (-min / span) * room;
    const moves = card.points.map((p, i) => {
      const y = y0 + row * (i + 0.5), up = p.value >= 0, grow = createSignal(0), length = () => grow() * Math.abs(p.value) / span * room;
      const barY = stacked ? y + row * 0.17 : y, barH = stacked ? row * 0.36 : row * 0.62;
      const f = fit(p.label || ' ', { width: stacked ? inner : labelWidth - 24 * u, size, min: size * 0.72, lines: 1, font });
      const name = put(group, f.lines[0], left, stacked ? y - row * 0.23 : y, { size: f.size, opacity: 0 });
      group.add(new Rect({ x: zero, y: barY, height: barH, offset: [up ? -1 : 1, 0], width: length, fill: t.series[0], radius: Math.min(6 * u, barH / 4) }));
      const value = put(group, () => say(p.value * grow()), () => zero + (up ? 1 : -1) * (length() + 12 * u), barY, { size, weight: 700, align: up ? -1 : 1, opacity: 0 });
      return all(name.opacity(1, 0.35), value.opacity(1, 0.35), grow(1, 0.9, easeOutCubic));
    });
    // With names above the bars, the zero line is drawn beside each bar only, so it never crosses a name.
    if (min < 0) for (const i of stacked ? card.points.keys() : [0]) {
      const from = stacked ? y0 + row * (i + 0.45) : y0;
      group.add(new Line({ points: [[zero, from], [zero, stacked ? from + row * 0.44 : y0 + row * n]], stroke: t.muted, lineWidth: 2 * u }));
    }
    yield* all(show(h.nodes), delay(0.2, sequence(Math.min(0.1, 0.5 / n), ...moves)));
  }

  function* line(group, card) {
    const h = head(group, card), size = 28 * u, pts = card.points, last = pts.at(-1), filled = card.type === 'area';
    const say = v => format(v, card.decimals, card.prefix, card.suffix), values = pts.map(p => p.value);
    // A filled area must start at zero; a line may start nearer the data, and its axis says so.
    const ticks = niceTicks(Math.min(...values, ...(filled ? [0] : [])), Math.max(...values, ...(filled ? [0] : [])));
    const lo = ticks[0], hi = ticks.at(-1), places = tickDecimals(ticks), tick = v => format(v, places, card.prefix, card.suffix);
    const axis = Math.max(...ticks.map(v => measure(tick(v), size, font, 500))) + 22 * u;
    const x0 = left + axis, x1 = right - measure(say(last.value), 38 * u, font, 700) - 30 * u, y0 = h.bottom - 60 * u, y1 = h.top + 20 * u;
    const sx = v => x0 + (v - pts[0].x) / (last.x - pts[0].x || 1) * (x1 - x0), sy = v => y0 - (v - lo) / (hi - lo || 1) * (y0 - y1);
    const frame = new Node({ opacity: 0 });
    group.add(frame);
    for (const v of ticks) {
      frame.add(new Line({ points: [[x0, sy(v)], [x1, sy(v)]], stroke: t.rule, lineWidth: 2 * u }));
      put(frame, tick(v), x0 - 16 * u, sy(v), { size, colour: t.muted, align: 1 });
    }
    const named = [pts[0], pts[Math.floor((pts.length - 1) / 2)], last].filter((p, i, a) => a.indexOf(p) === i);
    named.forEach((p, i) => {
      const f = fit(p.label || ' ', { width: (x1 - x0) / named.length - 16 * u, size, min: size * 0.75, lines: 1, font });
      put(frame, f.lines[0], sx(p.x), y0 + 38 * u, { size: f.size, colour: t.muted, align: p === last ? 1 : i === 0 ? -1 : 0 });
    });
    const path = pts.map(p => [sx(p.x), sy(p.value)]), reveal = createSignal(0), edge = 12 * u, full = x1 - x0 + edge * 2, floor = sy(Math.max(lo, 0));
    const pane = new Rect({ x: x0 - edge, y: (y0 + y1) / 2, offset: [-1, 0], width: () => reveal() * full, height: y0 - y1 + edge * 4, clip: true });
    // The pane's own centre moves as it widens, so its contents move back by the same amount.
    const still = new Node({ x: () => -(x0 - edge + reveal() * full / 2), y: -(y0 + y1) / 2 });
    if (filled) still.add(new Line({ points: [[path[0][0], floor], ...path, [path.at(-1)[0], floor]], closed: true, fill: t.series[0] + '38' }));
    still.add(new Line({ points: path, stroke: t.series[0], lineWidth: 7 * u, lineJoin: 'round', lineCap: 'round' }));
    pane.add(still);
    group.add(pane);
    const dot = new Circle({ x: sx(last.x), y: sy(last.value), size: 0, fill: t.series[0] });
    group.add(dot);
    const end = put(group, say(last.value), sx(last.x) + 22 * u, sy(last.value), { size: 38 * u, weight: 700, opacity: 0 });
    yield* all(show(h.nodes), frame.opacity(1, 0.4), delay(0.2, chain(reveal(1, 1.1, easeInOutCubic), all(dot.size(24 * u, 0.2, easeOutCubic), end.opacity(1, 0.2)))));
  }

  function* donut(group, card) {
    const h = head(group, card), total = card.points.reduce((s, p) => s + p.value, 0), side = story.size === 'wide', n = card.points.length;
    const box = h.bottom - h.top, size = side ? Math.min(box, inner * 0.42) : Math.min(inner * 0.72, box * 0.52);
    const cx = side ? left + size / 2 + 40 * u : 0, cy = side ? (h.top + h.bottom) / 2 : h.top + size / 2;
    const thick = size * 0.2, turn = createSignal(0), say = v => format(v, card.decimals, card.prefix, card.suffix);
    const lx = side ? cx + size / 2 + 90 * u : left, ly = side ? h.top : h.top + size + 40 * u, lh = h.bottom - ly, row = Math.min(lh / n, 92 * u);
    const ls = Math.min(34 * u, row * 0.5), y0 = ly + (side ? (lh - row * n) / 2 : 0);
    let from = 0;
    const legend = card.points.map((p, i) => {
      const a = from / total, b = (from + p.value) / total, fill = t.series[i % t.series.length], share = p.value / total * 100;
      from += p.value;
      if (p.value > 0) group.add(new Circle({ x: cx, y: cy, size: size - thick, stroke: fill, lineWidth: thick, startAngle: -90 + a * 360, endAngle: () => -90 + Math.max(a, Math.min(b, turn())) * 360, opacity: () => (turn() > a ? 1 : 0) }));
      const y = y0 + row * (i + 0.5), item = new Node({ opacity: 0 }), value = `${say(p.value)} · ${share > 0 && share < 1 ? '<1' : Math.round(share)}%`;
      group.add(item);
      item.add(new Rect({ x: lx + ls * 0.4, y, size: ls * 0.8, radius: 4 * u, fill }));
      put(item, value, right, y, { size: ls, weight: 700, align: 1 });
      const f = fit(p.label || ' ', { width: right - lx - ls * 1.3 - measure(value, ls, font, 700) - 24 * u, size: ls, min: ls * 0.72, lines: 1, font });
      put(item, f.lines[0], lx + ls * 1.3, y, { size: f.size });
      return item.opacity(1, 0.35);
    });
    const mid = fit(say(total), { width: (size - thick * 2) * 0.82, size: size * 0.13, min: 16 * u, lines: 1, font, weight: 700 });
    const sum = put(group, () => say(total * turn()), cx, cy, { size: mid.size, weight: 700, align: 0, opacity: 0 });
    yield* all(show(h.nodes), delay(0.2, all(turn(1, 1.2, easeInOutCubic), sum.opacity(1, 0.4), sequence(0.8 / n, ...legend))));
  }

  function* number(group, card) {
    const count = createSignal(0), say = v => format(v, card.decimals, card.prefix, card.suffix);
    const f = fit(say(card.value), { width: inner, size: 260 * u, min: 60 * u, lines: 1, font, weight: 700 });
    const big = put(group, () => say(card.value * count()), left, -90 * u, { size: f.size, weight: 700, colour: t.series[0], opacity: 0 });
    const title = block(group, card.title, left, -90 * u + f.size * 0.6, inner, { size: 62 * u, min: 36 * u, lines: 3, weight: 700 });
    const note = block(group, card.note, left, title.bottom + 10 * u, inner, { size: 34 * u, min: 26 * u, lines: 3, colour: t.muted });
    yield* all(big.opacity(1, 0.3), count(1, 1.2, easeOutCubic), delay(0.3, show([...title.nodes, ...note.nodes, ...source(group, card)])));
  }

  /** The whole picture is always shown; words sit straight on it with a soft shadow, never in a box. */
  function* picture(group, card) {
    const words = card.type === 'title', top = words ? null : head(group, card), nodes = top ? top.nodes : [];
    let img = null;
    if (card.image) {
      img = new Img({ src: card.image, opacity: 0 });
      group.add(img);
      yield img.toPromise();
      const natural = img.naturalSize(), k = Math.min((words ? W : inner) / natural.x, (words ? H : top.bottom - top.top) / natural.y), pw = natural.x * k, ph = natural.y * k;
      img.size([pw, ph]);
      img.position([0, words ? 0 : (top.top + top.bottom) / 2]);
      if (words) {
        const width = pw - pad * 1.6, x = -pw / 2 + pad * 0.8;
        const a = fit(card.title, { width, size: 104 * u, min: 44 * u, lines: 3, font, weight: 700 });
        const b = card.note ? fit(card.note, { width, size: 44 * u, min: 28 * u, lines: 2, font }) : { lines: [], size: 0 };
        let y = ph / 2 - pad * 0.7 - a.lines.length * a.size * 1.15 - b.lines.length * b.size * 1.25;
        for (const [f, weight, step] of [[a, 700, 1.15], [b, 500, 1.25]]) for (const l of f.lines) {
          nodes.push(put(group, l, x, y + f.size * step / 2, { size: f.size, weight, colour: '#ffffff', shadow: true, opacity: 0 }));
          y += f.size * step;
        }
      }
    } else {
      const a = fit(card.title, { width: inner, size: 120 * u, min: 48 * u, lines: 4, font, weight: 700 }), height = a.lines.length * a.size * 1.12;
      a.lines.forEach((l, i) => nodes.push(put(group, l, left, -height / 2 + a.size * 1.12 * (i + 0.5), { size: a.size, weight: 700, opacity: 0 })));
      nodes.push(...block(group, card.note, left, height / 2 + 24 * u, inner, { size: 44 * u, min: 28 * u, lines: 3, colour: t.muted }).nodes);
    }
    yield* all(...(img ? [img.opacity(1, 0.6)] : []), delay(img ? 0.35 : 0, show(nodes)));
  }

  const draw = { title: picture, picture, number, bar, line, area: line, donut };
  return makeScene2D(function* (view) {
    view.fill(t.bg);
    let ends = 0;
    for (const card of story.cards) {
      const group = new Node({}), last = card === story.cards.at(-1), fade = last ? 0 : 0.3;
      ends += card.seconds;
      view.add(group);
      yield* draw[card.type](group, card);
      yield* waitFor(Math.max(0, ends - fade - view.globalTime()));
      if (!last) { yield* group.opacity(0, fade, linear); group.remove(); }
    }
  });
}
