'use strict';
/* A person's own colours and font for the Chart video page. The codes, the warning and the repair come from the Story
   studio (/stories/look.js); this adds a set of slice colours for rings and what the video maker needs.
   No page in it, so tests/video-colours.test.mjs can check it on its own. */
const VideoColours = (Look => {
  if (!Look) return null;
  const fonts = Object.freeze({
    standard: { name: 'Standard', family: 'Manrope, system-ui, sans-serif' },
    plain: { name: 'Plain', family: Look.fonts.plain.family },
    book: { name: 'Book', family: Look.fonts.book.family },
    typewriter: { name: 'Typewriter', family: Look.fonts.typewriter.family }
  });
  /** Colours kept with a video. Any wrong part refuses them all, so half a set is never used. */
  function read(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const bar = Look.code(v.bar), bg = Look.code(v.bg), ink = Look.code(v.ink);
    return bar && bg && ink && typeof v.font === 'string' && Object.hasOwn(fonts, v.font) ? { bar, bg, ink, font: v.font } : null;
  }
  /** The colours chosen in the Story studio. A video's headings are always bold, so its Bold font is Plain here. */
  function fromStory(v) {
    const l = Look.read(v);
    return l && { bar: l.bar, bg: l.bg, ink: l.ink, font: l.font === 'bold' ? 'plain' : l.font };
  }

  // OKLab: a space where the distance between two colours is close to how different they look.
  const line = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const curve = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  function lab(hex) {
    const [r, g, b] = [1, 3, 5].map(i => line(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function hexOf(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (rgb.some(v => v < -0.0005 || v > 1.0005)) return null; // no screen can show it
    return '#' + rgb.map(v => Math.round(curve(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('');
  }
  const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const choices = [];
  for (let L = 0.2; L < 0.97; L += 0.05) for (const C of [0, 0.07, 0.12, 0.17]) for (let h = 0; h < (C ? 360 : 1); h += 15) {
    const hex = hexOf(L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180));
    if (hex) choices.push({ hex, lab: lab(hex) });
  }
  const difference = (a, b) => apart(lab(a), lab(b));
  /** Eight slice colours: the bar colour first, then whichever is most unlike those before it and can be seen on the background. */
  function slices(l) {
    const out = [l.bar], left = choices.filter(c => Look.contrast(c.hex, l.bg) >= 3).map(c => ({ ...c, near: difference(c.hex, l.bar) }));
    while (out.length < 8) {
      const next = left.reduce((a, b) => (b.near > a.near ? b : a));
      out.push(next.hex);
      for (const c of left) c.near = Math.min(c.near, apart(c.lab, next.lab));
    }
    return out;
  }
  function theme(l) {
    const s = Look.shades(l);
    return { base: 'light', bg: l.bg, ink: l.ink, muted: s.soft, rule: s.rule, series: slices(l) };
  }
  return { fonts, read, fromStory, slices, theme, difference };
})(typeof module !== 'undefined' ? require('../stories/look.js') : typeof Look === 'undefined' ? null : Look);
if (typeof module !== 'undefined') module.exports = VideoColours;
