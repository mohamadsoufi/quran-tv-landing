/* Web copy only: the reader opens and reads offline for whatever it has read.
   The shell is precached; each QCF face is kept the first time a page that needs
   it is drawn, so precaching all 48 faces (~36 MB) is not forced on anyone.
   Translation packs get their own cache, so a new build never wipes a pack the
   reader downloaded. Bump CACHE whenever index.html or data.js changes. */
const CACHE = 'qtv-v310';
const PACKS = 'qtv-packs-v1';
const PREVIOUS = 'qtv-previous-shell-v1';
const PAGE_FACE = /\/fonts\/qcf\//;   // one per page of the mushaf, never changed under its name
const ROOT = new URL('./', self.location).pathname;
const PAGE = new URL('./index.html', self.location).href;
const DAILY = new URL('./daily.html', self.location).href;
const CATALOGUE = new URL('./translations/index.json', self.location).pathname;
const HADITH_CATALOGUE = new URL('./hadith/index.json', self.location).pathname;
const SHELL = ['./index.html', './daily.html', './athkar.js?v=qtv-v310', './sync.js?v=qtv-v310', './qr-lib.js', './explore.js?v=fcf9a9310bef48f2', './tools/ayah-card.js?v=fcf9a9310bef48f2', './tools/catch-up-plan.js?v=fcf9a9310bef48f2', './tools/fasting-calendar-data.js?v=fcf9a9310bef48f2', './tools/fasting-calendar.js?v=fcf9a9310bef48f2', './tools/friday-page.js?v=fcf9a9310bef48f2', './tools/lock-screen-controls.js?v=fcf9a9310bef48f2', './tools/night-prayer.js?v=fcf9a9310bef48f2', './tools/tawaf-counter.js?v=fcf9a9310bef48f2', './tools/zakat.js?v=fcf9a9310bef48f2', './data.js?v=qtv-v310', './mutashabihat.js?v=qtv-v310', './recitation.js?v=11879d1f8c0a2fde', './NOTICE.txt',
               './prayer-mode.js?v=f9f17bcdfb54c9db', './prayer-follow.js?v=f9f17bcdfb54c9db',
               './prayer-mode.css?v=f9f17bcdfb54c9db', './quran-listener.js?v=f9f17bcdfb54c9db',
               './tilawa-tasmee.js?v=f9f17bcdfb54c9db', './quranlab-judge.js?v=f9f17bcdfb54c9db', './tajweed-engine.js?v=f9f17bcdfb54c9db',
               './adhan-lib.js?v=298915ae799ae638', './adhan.js?v=298915ae799ae638', './adhan.css?v=298915ae799ae638', './adhan-makkah.mp3',
               './adhan-plex-light.woff2', './adhan-plex-medium.woff2', './adhan-mosques.js?v=298915ae799ae638', './adhan-cities.js?v=298915ae799ae638',
               './manifest.json', './wake.webm', './wake.mp4', './translations/index.json', './hadith/index.json',
               './icons/lg-book-192.png', './icons/lg-book-512.png', './icons/lg-book-180.png',
                './icons/lg-book-maskable-192.png', './icons/lg-book-maskable-512.png',
                './icons/quran-launch.png', './icons/quran-launch-maskable-192.png',
                './icons/quran-launch-maskable-512.png']
  .map(u => new URL(u, self.location).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(url => new Request(url, {cache: 'reload'}))))
    .then(() => self.skipWaiting())
    .catch(err => {
      // A partial shell is not a usable release. Keep the old worker active.
      console.warn('Could not precache offline reader shell', err);
      throw err;
    }));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(async keys => {
    // Migrate saved commentary and faces from newest to oldest, leaving already
    // saved entries alone. Keep the immediately previous hashed scripts/CSS for a
    // still-open tab while it waits for the update banner's reload.
    const old = keys.filter(k => k.startsWith('qtv-v') && k !== CACHE)
      .sort((a, b) => Number(b.slice(5)) - Number(a.slice(5)));
    if (old.length) {
      await caches.delete(PREVIOUS);
      for (let i = 0; i < old.length; i++) await retire(old[i], i === 0);
    }
    await self.clients.claim();
  }));
});

function isPack(pathname) {
  return pathname !== CATALOGUE && pathname !== HADITH_CATALOGUE && /\/(translations|words|hadith|tafsir)\//.test(pathname);
}
function versionedAsset(url) {
  return url.searchParams.has('v') && /\.(js|css)$/.test(url.pathname);
}

/* Retire an older shell without deleting the user's previously loaded commentary. */
async function retire(name, keepScripts) {
  const old = await caches.open(name), packs = await caches.open(PACKS);
  const previous = keepScripts ? await caches.open(PREVIOUS) : null;
  let migrated = true;
  for (const req of await old.keys()) {
    const url = new URL(req.url);
    try {
      if (PAGE_FACE.test(req.url) || isPack(url.pathname)) {
        if (!(await packs.match(req, { ignoreVary: true }))) await packs.put(req, await old.match(req));
      } else if (previous && versionedAsset(url)) {
        await previous.put(req, await old.match(req));
      }
    } catch (err) {
      // On low storage, don't discard what could not be migrated.
      migrated = false;
      console.warn('Could not migrate offline reader asset', err);
    }
  }
  if (migrated) await caches.delete(name);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // visit counts stay online-only
  if (!url.pathname.startsWith(ROOT)) return;           // the reader only, never the site
  const path = url.pathname.slice(ROOT.length);
  if (/^((app|about|assets)(\/|$)|privacy\.html|consent\.js|quranlab-key\.js|flags\.json)/.test(path)) return;  // the site shares the reader's folder
  if (req.mode !== 'navigate') e.respondWith(kept(req));
  else if (path === '' || path === 'index.html') e.respondWith(page(req, PAGE));
  else if (path === 'daily.html') e.respondWith(page(req, DAILY));
});

/* The installed worker serves its own precached HTML and scripts as one build.
   Query and hash choose views on the client; both daily and reader have separate
   canonical cache entries. If the shell was evicted, still let an online user in. */
async function page(req, shell = PAGE) {
  try {
    const c = await caches.open(CACHE);
    const cached = await c.match(shell, { ignoreVary: true });
    if (cached) return cached;
  } catch (err) { /* storage unavailable: fall through to the online page */ }
  try {
    return await fetch(req, { cache: 'no-store' });
  } catch (err) {
    return new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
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

/* The first lookup of commentary in each release checks the publisher's new
   copy. Prior offline commentary is the fallback, not an indefinite stale source. */
async function commentary(req) {
  const c = await caches.open(CACHE), packs = await caches.open(PACKS);
  const recent = await c.match(req, { ignoreVary: true });
  if (recent) return recent;
  const saved = await packs.match(req, { ignoreVary: true });
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.status === 200) {
      await c.put(req, res.clone()).catch(() => {});
      await packs.put(req, res.clone()).catch(() => {});
      return res;
    }
    return saved || res;
  } catch (err) {
    if (saved) return saved;
    throw err;
  }
}

/* faces, data, icons and the downloaded packs: cache-first, filled on first use */
async function kept(req) {
  const url = new URL(req.url);
  if (/\/tafsir\//.test(url.pathname)) return commentary(req);
  const c = await caches.open(isPack(url.pathname) || PAGE_FACE.test(url.pathname) ? PACKS : CACHE);
  if (/\/adhan-[a-z]+\.mp3$/.test(url.pathname)) return sound(req, c);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  if (versionedAsset(url)) {
    const previous = await (await caches.open(PREVIOUS)).match(req, { ignoreVary: true });
    if (previous) return previous;
  }
  const res = await fetch(req);
  if (res.status === 200 && res.type === 'basic') await c.put(req, res.clone()).catch(() => {});
  return res;
}
