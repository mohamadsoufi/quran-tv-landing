/* Web copy only: the reader opens and reads offline for whatever it has read.
   The shell is precached; each QCF face is kept the first time a page that needs
   it is drawn, so precaching all 48 faces (~36 MB) is not forced on anyone.
   Translation packs get their own cache, so a new build never wipes a pack the
   reader downloaded. Bump CACHE whenever index.html or data.js changes. */
const CACHE = 'qtv-v174';
const PACKS = 'qtv-packs-v1';
const ROOT = new URL('./', self.location).pathname;
const PAGE = new URL('./index.html', self.location).href;
const CATALOGUE = new URL('./translations/index.json', self.location).pathname;
const HADITH_CATALOGUE = new URL('./hadith/index.json', self.location).pathname;
const SHELL = ['./index.html', './data.js', './mutashabihat.js', './recitation.js?v=14e9852e617e260f', './NOTICE.txt',
               './prayer-mode.js?v=0f22499c6b336e13', './prayer-follow.js?v=0f22499c6b336e13',
               './prayer-mode.css?v=0f22499c6b336e13',
               './manifest.json', './wake.webm', './wake.mp4', './translations/index.json', './hadith/index.json',
               './icons/lg-book-192.png', './icons/lg-book-512.png', './icons/lg-book-180.png',
                './icons/lg-book-maskable-192.png', './icons/lg-book-maskable-512.png',
                './icons/quran-launch.png', './icons/quran-launch-maskable-192.png',
                './icons/quran-launch-maskable-512.png']
  .map(u => new URL(u, self.location).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(url => new Request(url, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // the pack cache does not start with qtv-v, so a new build keeps every download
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

/* faces, data, icons and the downloaded packs: cache-first, filled on first use */
async function kept(req) {
  const url = new URL(req.url);
  const pack = url.pathname !== CATALOGUE && url.pathname !== HADITH_CATALOGUE && /\/(translations|words|hadith)\//.test(url.pathname);
  const c = await caches.open(pack ? PACKS : CACHE);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') await c.put(req, res.clone());
  return res;
}
