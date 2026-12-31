/* Ninth & Glory: offline support for the Home Screen app.
   The game's own files are always checked with GitHub first (a quick "has it changed?" request),
   so updates arrive as soon as you're online; the saved copy is used offline. */
const CACHE = 'ninth-glory-v1';
const CORE = ['./', 'index.html', 'js/data.js', 'js/career.js', 'js/state.js', 'js/modes.js', 'js/engine.js', 'js/ui.js', 'js/play.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // the football game shares this site, so only clear this game's own old copies
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ninth-glory-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const own = new URL(r.url).origin === self.location.origin;
  e.respondWith(
    fetch(r, own ? {cache: 'no-cache'} : undefined).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match(r, {ignoreSearch: true})).then(m => m || (r.mode === 'navigate' ? caches.open(CACHE).then(c => c.match('index.html')) : undefined)))
  );
});
