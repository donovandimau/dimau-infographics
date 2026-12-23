// The storyboard format: plain data in, checked and tidied before anything is drawn.
export const SIZES = { wide: [1920, 1080], square: [1080, 1080], tall: [1080, 1920] };
export const TYPES = ['title', 'number', 'bar', 'line', 'area', 'donut', 'picture'];
export const LIMITS = { cards: 16, bar: 12, donut: 8, line: 400, seconds: [2, 12] };
export const THEMES = {
  light: { bg: '#fffdf7', ink: '#183542', muted: '#4f6670', rule: '#d5dfdf', series: ['#08756e', '#c2472b', '#2b5fa8', '#9a6a00', '#7a3f8f', '#3d7a2e', '#a8326b', '#45606b'] },
  dark: { bg: '#07090e', ink: '#f8fafc', muted: '#a9b8c6', rule: '#263241', series: ['#00e5ff', '#ff5a36', '#f5b041', '#7ee081', '#c79bff', '#ff8fb8', '#8fb7ff', '#b8c4cf'] },
};
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const colour = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : fallback);
const number = v => (v === '' || v === null || v === undefined ? NaN : Number(v));

export function format(value, decimals = 0, prefix = '', suffix = '') {
  const n = Math.abs(value).toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const negative = value < 0 && Number(Math.abs(value).toFixed(decimals)) !== 0;
  return (negative ? '−' : '') + prefix + n + suffix;
}
export function decimalsOf(values) {
  let most = 0;
  for (const v of values) {
    const s = String(v);
    if (/e-/i.test(s)) return 2;
    most = Math.max(most, (s.split('.')[1] || '').length);
  }
  return Math.min(2, most);
}

function card(input, index) {
  const at = `Card ${index + 1}: `;
  if (!input || typeof input !== 'object') throw Error(at + 'is empty.');
  if (!TYPES.includes(input.type)) throw Error(at + `"${text(input.type, 40)}" is not a card type.`);
  const seconds = Number(input.seconds ?? 5);
  if (!Number.isFinite(seconds)) throw Error(at + 'seconds must be a number.');
  const out = {
    type: input.type,
    title: text(input.title, 160),
    note: text(input.note, 240),
    source: text(input.source, 200),
    prefix: String(input.prefix ?? '').slice(0, 8),
    suffix: String(input.suffix ?? '').slice(0, 16),
    seconds: Math.min(LIMITS.seconds[1], Math.max(LIMITS.seconds[0], seconds)),
    image: typeof input.image === 'string' && /^(blob:|data:image\/|https:\/\/|\/)/.test(input.image) ? input.image : '',
    points: [],
  };
  if (input.type === 'title' && !out.title) throw Error(at + 'needs a title.');
  if (input.type === 'picture' && !out.image) throw Error(at + 'needs a picture.');
  if (input.type === 'number') {
    out.value = number(input.value);
    if (!Number.isFinite(out.value)) throw Error(at + 'needs a number.');
    if (Math.abs(out.value) > Number.MAX_SAFE_INTEGER) throw Error(at + 'that number is too long to show exactly.');
    out.decimals = decimalsOf([out.value]);
  }
  if (['bar', 'line', 'area', 'donut'].includes(input.type)) {
    if (!Array.isArray(input.points)) throw Error(at + 'needs data.');
    const line = input.type === 'line' || input.type === 'area';
    const max = line ? LIMITS.line : LIMITS[input.type];
    // Never drop rows silently: a ring that loses a slice, or a line that loses its end, would be wrong.
    if (input.points.length > max) throw Error(at + `${input.points.length} rows is too many for this chart. The limit is ${max}.`);
    if (input.points.length < (line ? 2 : 1)) throw Error(at + (line ? 'a line needs at least two rows.' : 'needs at least one row.'));
    const points = input.points.map((p, i) => {
      const value = number(p?.value), x = p?.x === undefined || p?.x === null ? i : Number(p.x);
      if (!Number.isFinite(value)) throw Error(at + `row ${i + 1} needs a number.`);
      if (Math.abs(value) > Number.MAX_SAFE_INTEGER) throw Error(at + `row ${i + 1}: that number is too long to show exactly.`);
      if (!Number.isFinite(x)) throw Error(at + `row ${i + 1} has a bad position.`);
      return { label: text(p.label, 80), value, x };
    });
    if (input.type === 'donut') {
      if (points.some(p => p.value < 0)) throw Error(at + 'a ring cannot show negative numbers. Use bars.');
      if (!points.some(p => p.value > 0)) throw Error(at + 'a ring needs at least one number above zero.');
    }
    if (line) points.sort((a, b) => a.x - b.x);
    out.points = points;
    out.decimals = decimalsOf(points.map(p => p.value));
  }
  if (out.decimals === 1 && /[$£€]/.test(out.prefix)) out.decimals = 2; // money reads $7.50, not $7.5
  return out;
}

export function validate(input) {
  if (!input || typeof input !== 'object') throw Error('The storyboard is empty.');
  if (!Array.isArray(input.cards) || !input.cards.length) throw Error('Add at least one card.');
  if (input.cards.length > LIMITS.cards) throw Error(`A video can have up to ${LIMITS.cards} cards.`);
  const own = typeof input.theme === 'object' && input.theme ? input.theme : {};
  const base = THEMES[own.base || input.theme] || THEMES.light;
  return {
    size: Object.hasOwn(SIZES, input.size) ? input.size : 'wide',
    font: text(input.font, 120) || 'system-ui, sans-serif',
    theme: {
      bg: colour(own.bg, base.bg), ink: colour(own.ink, base.ink), muted: colour(own.muted, base.muted), rule: colour(own.rule, base.rule),
      series: Array.isArray(own.series) && own.series.length ? own.series.map((c, i) => colour(c, base.series[i % base.series.length])) : base.series,
    },
    cards: input.cards.map(card),
  };
}
export const lengthOf = story => story.cards.reduce((s, c) => s + c.seconds, 0);

// A number with an optional sign, currency mark and unit: 1,250  -3.5  $42  FJ$1,000  18%
const AMOUNT = '(?:[^\\d\\s,;:.+\\-−]{0,5}\\s?[+\\-−]?|[+\\-−]?\\s?[^\\d\\s,;:.+\\-−]{0,5})\\s?(?:\\d{1,3}(?:,\\d{3})+|\\d+)?(?:\\.\\d+)?\\s*[^\\d,;:]{0,16}';
const ROW = new RegExp(`^(.*?)\\s*[,;:\\t]\\s*(${AMOUNT})$`);

// What is left in the name when a row held a second number: "Suva, 12" from "Suva, 12,5" (a decimal comma) or
// from "Suva, 12, 5" (two columns). Drawing the last part alone would show a wrong figure. A year is allowed: "1 May, 2026, 40".
// A colon counts too, except inside a time or ratio such as 10:30.
const LEFTOVER = /(?:[,;\t]|[^\d\s:]\s*:)\s*[^\p{L}\d"]{0,3}(?!(?:19|20)\d\d$)\d[\d.,\s]*%?$/u;
// "5m" may be five million or five metres, so it is refused as well.
const SHORT = /\d\s*(?:k|m|b|t|mn|mil|bn|tn|hundred|thousand|lakh|crore|million|billion|trillion)s?(?![\p{L}\p{N}])/iu;
// A small raised or lowered figure after a letter belongs to the word: km², CO₂.
const IN_WORD = /(\p{L})[\u00b2\u00b3\u00b9\u2070-\u209f]+/gu;

/** One row per line: a name, then a comma or tab, then a number. Names may contain commas. */
export function parseRows(input) {
  const rows = [];
  String(input ?? '').split(/\r\n?|\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const found = ROW.exec(line), digits = found ? found[2].replace(/−/g, '-').replace(/,/g, '').replace(/[^\d.\-]/g, '') : '';
    // Signs we can't read safely: 5½, other scripts' digits, or a bracket that is opened but not closed.
    const oddDigit = /(?!\d)\p{N}/u.test((found ? found[2] : line).replace(IN_WORD, '$1'));
    const unclear = oddDigit || found && (found[2].includes('(') !== found[2].includes(')'));
    if (unclear || !/^-?(\d+\.?\d*|\.\d+)$/.test(digits)) {
      if (i === 0 && !oddDigit && !/\d/.test(line)) return; // a heading row such as "Town, People"
      throw Error(`Line ${i + 1}: write a name, a comma, then a number.`);
    }
    const said = found[2].trim();
    if (LEFTOVER.test(found[1].trim())) throw Error(`Line ${i + 1}: there is more than one number. Write one, like 1,250 or 12.5.`);
    if (SHORT.test(said)) throw Error(`Line ${i + 1}: write the number in full, like 5,000. Put units such as metres in the heading.`);
    // (500) in accounts means minus 500, and so does "minus 500" in words.
    const minus = (/^\D*\([^()]*\)\D*$/.test(said) || /^\W*(?:minus|neg)/i.test(said)) && !said.includes('+') && !digits.startsWith('-') ? -1 : 1;
    rows.push({ label: found[1].trim().replace(/^"|"$/g, ''), value: minus * Number(digits) });
  });
  if (!rows.length) throw Error('Type at least one row: a name, a comma, then a number.');
  return rows;
}
