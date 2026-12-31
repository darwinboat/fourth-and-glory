/* Fourth & Glory: offline support for the Home Screen app.
   The game's own files are always checked with GitHub first (a quick "has it changed?" request),
   so updates arrive as soon as you're online; the saved copy is used offline. */
const CACHE = 'fourth-glory-v11';
const CORE = ['./', 'index.html', 'js/data.js', 'js/career.js', 'js/state.js', 'js/modes.js', 'js/engine.js', 'js/ui.js', 'js/play.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    const fromFirst = ks.includes('fourth-glory-v1');
    await Promise.all(ks.filter(k => k.startsWith('fourth-glory-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    // pages opened by the very first version can't reload themselves, so reload them from here.
    // Not awaited: the reload's own request has to wait until this worker has finished activating.
    if (fromFirst) (await self.clients.matchAll({type: 'window'})).forEach(c => { try { c.navigate(c.url).catch(() => {}); } catch (er) {} });
  })());
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const own = new URL(r.url).origin === self.location.origin;
  e.respondWith(
    fetch(r, own ? {cache: 'no-cache'} : undefined).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
