/* Web copy only: the reader opens and reads offline for whatever it has read.
   The shell is precached; each QCF face is kept the first time a page that needs
   it is drawn, so precaching all 48 faces (~36 MB) is not forced on anyone.
   Bump CACHE whenever index.html or data.js changes. */
 const CACHE = 'qtv-v83';
const ROOT = new URL('./', self.location).pathname;
const PAGE = new URL('./index.html', self.location).href;
const SHELL = ['./index.html', './data.js', './recitation.js?v=75', './NOTICE.txt', './manifest.json',
               './icons/icon-192.png', './icons/icon-512.png']
  .map(u => new URL(u, self.location).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('qtv-v') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // visit counts stay online-only
  if (!url.pathname.startsWith(ROOT)) return;           // the reader only, never the site
  if (req.mode === 'navigate') e.respondWith(page(req));
  else e.respondWith(kept(req));
});

/* a page: the network copy when online (it becomes the offline copy), else the kept one */
async function page(req) {
  const c = await caches.open(CACHE);
  try {
    const fresh = await fetch(req, { cache: 'no-store' });
    if (fresh.ok) {
      const body = await fresh.clone().blob();   // one entry for every page link, no Vary
      await c.put(PAGE, new Response(body, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    }
    return fresh;
  } catch (err) {
    return (await c.match(PAGE, { ignoreVary: true })) ||
      new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

/* faces, data, icons: cache-first, filled on first use */
async function kept(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') await c.put(req, res.clone());
  return res;
}
