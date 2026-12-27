/* Web copy only: the reader opens and reads offline for whatever it has read.
   The shell is precached; each QCF face is kept the first time a page that needs
   it is drawn, so precaching all 48 faces (~36 MB) is not forced on anyone.
   Translation packs get their own cache, so a new build never wipes a pack the
   reader downloaded. Bump CACHE whenever index.html or data.js changes. */
const CACHE = 'qtv-v291';
const PACKS = 'qtv-packs-v1';
const PAGE_FACE = /\/fonts\/qcf\//;   // one per page of the mushaf, never changed under its name
const ROOT = new URL('./', self.location).pathname;
const PAGE = new URL('./index.html', self.location).href;
const CATALOGUE = new URL('./translations/index.json', self.location).pathname;
const HADITH_CATALOGUE = new URL('./hadith/index.json', self.location).pathname;
const SHELL = ['./index.html', './daily.html', './athkar.js', './data.js', './mutashabihat.js', './recitation.js?v=843eb89fb11988b7', './NOTICE.txt',
               './prayer-mode.js?v=a67b48e8958d9bce', './prayer-follow.js?v=a67b48e8958d9bce',
               './prayer-mode.css?v=a67b48e8958d9bce', './quran-listener.js?v=a67b48e8958d9bce',
               './tilawa-tasmee.js?v=a67b48e8958d9bce', './quranlab-judge.js?v=a67b48e8958d9bce', './tajweed-engine.js?v=a67b48e8958d9bce',
               './adhan-lib.js?v=2cb95fb5505ad128', './adhan.js?v=2cb95fb5505ad128', './adhan.css?v=2cb95fb5505ad128', './adhan-makkah.mp3',
               './adhan-plex-light.woff2', './adhan-plex-medium.woff2', './adhan-mosques.js?v=2cb95fb5505ad128', './adhan-cities.js?v=2cb95fb5505ad128',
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
    .then(keys => Promise.all(keys.filter(k => k.startsWith('qtv-v') && k !== CACHE).map(retire)))
    .then(() => self.clients.claim()));
});

/* an older build's cache goes, but the page faces it downloaded move to the cache that stays */
async function retire(name) {
  const old = await caches.open(name), packs = await caches.open(PACKS);
  for (const req of await old.keys())
    if (PAGE_FACE.test(req.url)) await packs.put(req, await old.match(req));
  await caches.delete(name);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // visit counts stay online-only
  if (!url.pathname.startsWith(ROOT)) return;           // the reader only, never the site
  const path = url.pathname.slice(ROOT.length);
  if (/^((app|about|assets)(\/|$)|privacy\.html|consent\.js|quranlab-key\.js)/.test(path)) return;  // the site shares the reader's folder
  if (req.mode !== 'navigate') e.respondWith(kept(req));
  else if (path === '' || path === 'index.html') e.respondWith(page(req));
});

/* a page: the network copy when online (it becomes the offline copy), else the kept one */
async function page(req) {
  const c = await caches.open(CACHE);
  try {
    const fresh = await fetch(req, { cache: 'no-store' });
    if (fresh.status === 200) try {
      const body = await fresh.clone().blob();   // one entry for every page link, no Vary
      await c.put(PAGE, new Response(body, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    }
    catch (err) { /* A failed offline write must still leave the online page usable. */ }
    return fresh;
  } catch (err) {
    return (await c.match(PAGE, { ignoreVary: true })) ||
      new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

/* an adhan: kept whole the first time it is played, and handed out in the byte ranges
   a media element asks for (iPhones play nothing without a 206) */
async function sound(req, c) {
  let full = await c.match(req.url, { ignoreVary: true });
  if (!full) {
    full = await fetch(req.url);
    if (full.status !== 200) return full;
    await c.put(req.url, full.clone()).catch(() => {});
  }
  const range = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.get('range') || '');
  if (!range || !(range[1] || range[2])) return full;
  const body = await full.blob();
  const from = range[1] ? +range[1] : Math.max(0, body.size - Number(range[2]));
  const to = range[1] && range[2] ? Math.min(+range[2], body.size - 1) : body.size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + body.size } });
  return new Response(body.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1),
    'Content-Range': 'bytes ' + from + '-' + to + '/' + body.size } });
}

/* faces, data, icons and the downloaded packs: cache-first, filled on first use */
async function kept(req) {
  const url = new URL(req.url);
  const pack = url.pathname !== CATALOGUE && url.pathname !== HADITH_CATALOGUE && /\/(translations|words|hadith)\//.test(url.pathname);
  const c = await caches.open(pack || PAGE_FACE.test(url.pathname) ? PACKS : CACHE);
  if (/\/adhan-[a-z]+\.mp3$/.test(url.pathname)) return sound(req, c);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.status === 200 && res.type === 'basic') await c.put(req, res.clone()).catch(() => {});
  return res;
}
