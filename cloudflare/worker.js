// The live site is the files in public/. This Worker answers one more address, /api/v1/chart.png:
// a bar or line chart as a picture, from the title and figures written in the address (README, "A chart as a picture").
// Every other address goes to the files, exactly as before.
import { ChartError, LIMITS, drawChart, readChart, readFont } from './chart-picture.js';

const SAFE = {
  'Access-Control-Allow-Origin': '*',
  'Cross-Origin-Resource-Policy': 'cross-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self' https://ops.dimau-fintech.com",
  'X-Robots-Tag': 'noindex'
};
const say = (status, text, more) => new Response(text + '\n', { status, headers: { ...SAFE, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...more } });

let fonts; // kept between requests; asked for again if it failed
function loadFonts(env, url) {
  const get = async file => {
    const r = await env.ASSETS.fetch(new URL('/fonts/' + file, url));
    if (!r.ok) throw new Error('font ' + file + ' answered ' + r.status);
    return readFont(await r.arrayBuffer());
  };
  return fonts ||= Promise.all([get('Inter_400Regular.ttf'), get('Inter_700Bold.ttf')])
    .then(([regular, bold]) => ({ regular, bold }))
    .catch(e => { fonts = undefined; throw e; });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/v1/chart.png') return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return say(405, 'Only GET works here.', { Allow: 'GET, HEAD' });
    if (url.search.length - 1 > LIMITS.address) return say(414, `The address is too long. ${LIMITS.address} signs after the ? is the most, and a space or a special letter counts as up to nine.`);
    const kept = globalThis.caches?.default, key = new Request(url.origin + url.pathname + url.search);
    try {
      const chart = readChart(url.searchParams);
      let answer = await kept?.match(key).catch(() => undefined);
      if (!answer) {
        const png = await drawChart(chart, await loadFonts(env, url));
        answer = new Response(png, { headers: { ...SAFE, 'Content-Type': 'image/png', 'Content-Length': String(png.length), 'Cache-Control': 'public, max-age=86400' } });
        if (kept) ctx.waitUntil(kept.put(key, answer.clone()).catch(() => {}));
      }
      return request.method === 'HEAD' ? new Response(null, answer) : answer;
    } catch (e) {
      if (e instanceof ChartError) return say(400, e.message);
      console.error('chart.png', e);
      return say(500, 'The picture could not be made just now. Try again in a minute.');
    }
  }
};
