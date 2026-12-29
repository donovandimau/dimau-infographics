/* Dimau service worker (Workbox 7), copied from the shared Dimau PWA kit. Change APP and PRECACHE only.
   Pages are network-first so a new release reaches returning visitors on the next open; everything
   else is served from cache while refreshing in the background. The /v1/ template files are NOT
   precached here: apps load them directly and must always get the current release. */
// Our own copy of Workbox 7.4.1, never a public library site: the page rules in _headers refuse code from those.
importScripts('/vendor/workbox-7.4.1/workbox-sw.js');

const APP = 'dimau-infographics';
const VERSION = '2026-12-29-examples';              // bump on every release
// Never list a page or an untagged stylesheet here: this list is served before the network, so visitors would keep the old one.
const PRECACHE = ['/manifest.webmanifest', '/dimau-pwa.js', '/icons/icon.svg', '/dimau-deck.js?v=20261223-deck33', '/discover-deck.js?v=20261223-story1'];

workbox.setConfig({ debug: false, modulePathPrefix: '/vendor/workbox-7.4.1/' });
workbox.core.setCacheNameDetails({ prefix: APP, suffix: VERSION });
workbox.precaching.precacheAndRoute(PRECACHE.map(url => ({ url, revision: VERSION })));
workbox.precaching.cleanupOutdatedCaches();

// Save the home page and its styles on the first visit, so the site still opens offline.
self.addEventListener('install', e => e.waitUntil(Promise.all([
  caches.open(APP + '-pages').then(c => c.addAll(['/', '/stories/'].map(path => new Request(path, { cache: 'reload' })))),
  // Cache the optional layout separately. A missed download must leave the editor available.
  caches.open(APP + '-code').then(c => c.add(new Request('/stories/first-story.js?v=1', { cache: 'reload' }))).catch(() => {}),
  caches.open(APP + '-code').then(c => c.addAll(['site-entry.js?v=coast1','inside.js?v=3','practice.js?v=1','explore-model.js?v=1','studio.css?v=111a','profiles.js?v=inside2','look.js?v=105a','words.js?v=111e','studio.js?v=111b','workbook.js','atlas.js','questions.js?v=111a','scenarios.js?v=111a','review.js?v=104b','documents.js?v=117b','film.js?v=111c'].map(file => new Request('/stories/'+file, { cache: 'reload' })))),
  caches.open(APP + '-library').then(c => c.addAll(['/stories/provinces.json','/stories/indicators.json','/templates/barchart/sample-data.js','/templates/tilemap/sample-data.js','/templates/riverline/sample-data.js','/templates/demo.js?v=4','/catalog.json'].map(path => new Request(path, { cache: 'reload' })))),
  caches.open(APP + '-code').then(c => Promise.all(['/site.css', '/premium.css?v=1', '/find.css?v=3', '/find.js?v=2', '/old-phones.js?v=20261225a'].map(path => c.add(new Request(path, { cache: 'reload' })))))
]).catch(() => {})));

workbox.routing.registerRoute(
  ({ request }) => request.mode === 'navigate',
  new workbox.strategies.NetworkFirst({ cacheName: APP + '-pages', networkTimeoutSeconds: 4 })
);
workbox.routing.registerRoute(
  ({ url }) => url.origin === self.location.origin && (url.pathname.startsWith('/video/') || url.pathname.startsWith('/v1/') || url.pathname.startsWith('/stories/vendor/') || url.pathname.startsWith('/templates/') || url.pathname === '/examples/examples.json' || url.pathname === '/catalog.json' || url.pathname.startsWith('/stories/') && url.pathname.endsWith('.json')),
  new workbox.strategies.NetworkFirst({ cacheName: APP + '-library', networkTimeoutSeconds: 4 })
);
// The site's own scripts and styles: network first, saved copy when offline.
workbox.routing.registerRoute(
  ({ url, request }) => url.origin === self.location.origin && (request.destination === 'script' || request.destination === 'style'),
  new workbox.strategies.NetworkFirst({
    cacheName: APP + '-code',
    networkTimeoutSeconds: 4,
    plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 80 }), new workbox.cacheableResponse.CacheableResponsePlugin({ statuses: [200] })]
  })
);
workbox.routing.registerRoute(
  ({ url }) => /volau\.dimau-fintech\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname),
  new workbox.strategies.StaleWhileRevalidate({
    cacheName: APP + '-libs',
    plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 30 * 24 * 3600 }), new workbox.cacheableResponse.CacheableResponsePlugin({ statuses: [0, 200] })]
  })
);
workbox.routing.registerRoute(
  ({ request }) => request.destination === 'image' || request.destination === 'font',
  new workbox.strategies.CacheFirst({
    cacheName: APP + '-assets',
    plugins: [new workbox.expiration.ExpirationPlugin({ maxEntries: 260, maxAgeSeconds: 60 * 24 * 3600 }), new workbox.cacheableResponse.CacheableResponsePlugin({ statuses: [0, 200] })]
  })
);
workbox.routing.registerRoute(({ url }) => /supabase\.co|stripe\.com/.test(url.hostname), new workbox.strategies.NetworkOnly());
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
workbox.core.clientsClaim();
