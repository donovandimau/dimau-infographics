// DimauMotion: storyboard in, animated preview, MP4 or GIF out. Everything stays in the browser.
import { bootstrap, Logger, MetaFile, ObjectMetaField, Player, Renderer, RendererResult, Stage, Vector2 } from '@motion-canvas/core';
import { Img } from '@motion-canvas/2d';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { LIMITS, SIZES, THEMES, TYPES, lengthOf, parseNumber, parseRows, validate } from './story.js';
import { makeStoryScene } from './scene.js';

/** Motion Canvas measures text in a hidden frame. Made here first, so it can never widen the page. */
function measuringFrame() {
  if (document.getElementById('motion-canvas-2d-frame')) return;
  const el = document.createElement('div');
  el.id = 'motion-canvas-2d-frame';
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, { position: 'absolute', top: '0', left: '0', width: '0', height: '0', overflow: 'hidden', opacity: '0', pointerEvents: 'none' });
  document.body.prepend(el);
}
async function loadFonts(font) {
  if (!document.fonts?.load) return;
  const wait = Promise.all([500, 700].map(w => document.fonts.load(`${w} 40px ${font}`))).catch(() => {});
  await Promise.race([wait, new Promise(done => setTimeout(done, 3000))]);
}
/**
 * Load every picture before drawing, and hand the loaded ones to Motion Canvas. Left to itself it adds a query
 * to each address, which breaks photos chosen from the device, and one failed picture then blocks every later video.
 */
async function loadImages(story) {
  await Promise.all(story.cards.map((c, i) => c.image && new Promise((ok, no) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { Img.pool[c.image] = img; ok(); };
    img.onerror = () => no(Error(`Card ${i + 1}: the picture could not be opened.`));
    img.src = c.image;
  })));
}
function build(story, exporter) {
  measuringFrame();
  const logger = new Logger(), errors = [];
  logger.onLogged.subscribe(e => { if (e.level === 'error') errors.push(e.message); });
  const scene = makeStoryScene(story);
  scene.name = 'story';
  scene.onReplaced = { current: scene, subscribe: () => () => {} };
  const plugins = exporter ? [{ name: 'dimau-export', exporters: () => [exporter] }] : [];
  const project = bootstrap('dimau-motion', { core: '3.17.2', two: '3.17.2', ui: null, vitePlugin: null }, plugins, { scenes: [scene], logger }, new MetaFile('project', false), new MetaFile('settings', false));
  return { project, errors };
}

const CODECS = [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['vp09.00.40.08', 'vp9'], ['av01.0.08M.08', 'av1']];
async function chooseCodec(width, height, fps) {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const [codec, box] of CODECS) {
    const config = { codec, width, height, framerate: fps, bitrate: 8e6, ...(box === 'avc' ? { avc: { format: 'avc' } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, box }; } catch { /* try the next one */ }
  }
  return null;
}
export async function supports(format, size = 'wide') {
  return format === 'gif' || Boolean(await chooseCodec(...SIZES[size], 30));
}

async function mp4Sink(width, height, fps) {
  const chosen = await chooseCodec(width, height, fps);
  if (!chosen) throw Error('This browser cannot make MP4 files. Save a GIF, or use a current Chrome, Edge or Safari.');
  const target = new ArrayBufferTarget(), muxer = new Muxer({ target, video: { codec: chosen.box, width, height, frameRate: fps }, fastStart: 'in-memory' });
  let failed = null, n = 0;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failed = e; } });
  encoder.configure(chosen.config);
  return {
    async add(canvas) {
      if (failed) throw failed;
      const frame = new VideoFrame(canvas, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: n % (fps * 2) === 0 });
      frame.close();
      n++;
      while (encoder.encodeQueueSize > 4 && !failed) await new Promise(done => setTimeout(done, 4));
    },
    async finish() {
      await encoder.flush();
      if (failed) throw failed;
      muxer.finalize();
      return new Blob([target.buffer], { type: 'video/mp4' });
    },
    close() { if (encoder.state !== 'closed') encoder.close(); },
  };
}

function gifSink(width, height, fps) {
  const gif = GIFEncoder(), small = document.createElement('canvas'), ctx = small.getContext('2d', { willReadFrequently: true }), delay = 1000 / fps;
  small.width = width;
  small.height = height;
  let last = null, held = 0;
  const write = () => {
    if (!last) return;
    const palette = quantize(last, 256);
    gif.writeFrame(applyPalette(last, palette), width, height, { palette, delay: held * delay, repeat: 0 });
  };
  const same = (a, b) => {
    const x = new Uint32Array(a.buffer), y = new Uint32Array(b.buffer);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  };
  return {
    async add(canvas) {
      ctx.drawImage(canvas, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height).data;
      // A still moment becomes one long frame, which keeps the file small.
      if (last && same(last, data)) { held++; return; }
      write();
      last = data;
      held = 1;
    },
    async finish() { write(); gif.finish(); return new Blob([gif.bytes()], { type: 'image/gif' }); },
    close() {},
  };
}

let busy = false;
/** Resolves to the finished file as a Blob. Rejects with name "AbortError" when cancelled. */
export async function exportVideo(input, { format = 'mp4', fps, onProgress, signal } = {}) {
  if (!['mp4', 'gif'].includes(format)) throw Error('Choose MP4 or GIF.');
  if (busy) throw Error('A video is already being made.');
  const story = validate(input), cancelled = () => Object.assign(Error('Cancelled.'), { name: 'AbortError' });
  if (signal?.aborted) throw cancelled();
  busy = true;
  let sink = null, stop = null, stopWaiting = null;
  try {
    // A picture that never arrives must not hold up Cancel.
    const cancel = new Promise((_, no) => { stopWaiting = () => no(cancelled()); signal?.addEventListener('abort', stopWaiting); });
    await Promise.race([cancel, Promise.all([loadFonts(story.font), loadImages(story)])]);
    const [W, H] = SIZES[story.size], gif = format === 'gif', rate = gif ? 12.5 : Math.min(60, Math.max(10, Math.round(fps || 30)));
    const scale = gif ? 640 / Math.max(W, H) : 1, w = Math.round(W * scale), h = Math.round(H * scale), frames = Math.ceil(lengthOf(story) * rate);
    sink = gif ? gifSink(w, h, rate) : await mp4Sink(w, h, rate);
    let done = 0, problem = null, result = null;
    class Sink {
      static id = 'dimau-sink';
      static displayName = 'Dimau';
      static meta() { return new ObjectMetaField('Dimau', {}); }
      static async create() { return new Sink(); }
      async handleFrame(canvas) {
        try { await sink.add(canvas); } catch (e) { problem ??= e; throw e; }
        onProgress?.(Math.min(1, ++done / frames));
      }
    }
    const { project, errors } = build(story, Sink), renderer = new Renderer(project);
    stop = () => renderer.abort();
    signal?.addEventListener('abort', stop);
    renderer.onFinished.subscribe(r => { result = r; });
    if (signal?.aborted) throw cancelled();
    await renderer.render({ name: 'dimau-motion', range: [0, Infinity], fps: rate, size: new Vector2(W, H), resolutionScale: gif ? 0.5 : 1, colorSpace: 'srgb', background: story.theme.bg, exporter: { name: 'dimau-sink', options: {} } });
    if (signal?.aborted || result === RendererResult.Aborted) throw cancelled();
    if (problem) throw problem;
    if (result !== RendererResult.Success || errors.length) throw Error(errors[0] || 'The video could not be drawn.');
    return await sink.finish();
  } finally {
    signal?.removeEventListener('abort', stopWaiting);
    if (stop) signal?.removeEventListener('abort', stop);
    sink?.close();
    busy = false;
  }
}

/** Mount a preview. It never plays by itself: it opens on the finished first card, or `at` seconds in. */
export async function preview(host, input, { onTime, onState, at } = {}) {
  const story = validate(input);
  await Promise.all([loadFonts(story.font), loadImages(story)]);
  const fps = 30, size = new Vector2(...SIZES[story.size]), { project, errors } = build(story), length = lengthOf(story);
  // Opening at the right moment, not seeking there afterwards, keeps the first card from flashing up in between.
  const chosen = Number.isFinite(at), poster = chosen ? Math.round(Math.min(Math.max(at, 0), length) * fps) : Math.floor((story.cards[0].seconds - 0.5) * fps);
  const player = new Player(project, { size, fps, resolutionScale: 0.5 }, { loop: false }, poster), stage = new Stage();
  stage.configure({ size, resolutionScale: 0.5, background: story.theme.bg });
  let fresh = !chosen;
  try {
    await new Promise((ok, no) => {
      const timer = setTimeout(() => no(Error(errors[0] || 'The preview could not be drawn.')), 15000);
      player.onRender.subscribe(async () => {
        await stage.render(player.playback.currentScene, player.playback.previousScene);
        clearTimeout(timer);
        ok();
      });
    });
  } catch (e) { player.deactivate(); throw e; }
  player.onFrameChanged.subscribe(f => onTime?.(f / fps, length), false);
  player.onStateChanged.subscribe(s => onState?.(!s.paused), false);
  const canvas = stage.finalBuffer;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', story.cards.map(c => c.title).filter(Boolean).join('. ') || 'Chart video preview');
  host.replaceChildren(canvas);
  return {
    canvas,
    length,
    play() { if (fresh) player.requestSeek(0); fresh = false; player.togglePlayback(true); },
    pause() { player.togglePlayback(false); },
    seek(seconds) { fresh = false; player.requestSeek(Math.round(seconds * fps)); },
    destroy() { player.togglePlayback(false); player.deactivate(); canvas.remove(); },
  };
}
export { LIMITS, SIZES, THEMES, TYPES, lengthOf, parseNumber, parseRows, validate };
