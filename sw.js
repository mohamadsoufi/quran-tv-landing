/* Web copy only: the reader opens and reads offline for whatever it has read.
   The shell is precached; each QCF face is kept the first time a page that needs
   it is drawn, so precaching all 48 faces (~36 MB) is not forced on anyone.
   Translation packs get their own cache, so a new build never wipes a pack the
   reader downloaded. Bump CACHE whenever index.html or data.js changes. */
const CACHE = 'qtv-v348';
const PACKS = 'qtv-packs-v1';
const PREVIOUS = 'qtv-previous-shell-v1';
const PAGE_FACE = /\/fonts\/qcf\//;   // one per page of the mushaf, never changed under its name
const ROOT = new URL('./', self.location).pathname;
const PAGE = new URL('./index.html', self.location).href;
const DAILY = new URL('./daily.html', self.location).href;
const CATALOGUE = new URL('./translations/index.json', self.location).pathname;
const HADITH_CATALOGUE = new URL('./hadith/index.json', self.location).pathname;
const SHELL = ['./index.html', './daily.html', './athkar.js?v=qtv-v348', './sync.js?v=qtv-v348', './qr-lib.js', './explore.js?v=bc0e19fd68af5b52', './tools/ayah-card.js?v=bc0e19fd68af5b52', './tools/catch-up-plan.js?v=bc0e19fd68af5b52', './tools/fasting-calendar-data.js?v=bc0e19fd68af5b52', './tools/fasting-calendar.js?v=bc0e19fd68af5b52', './tools/friday-page.js?v=bc0e19fd68af5b52', './tools/lock-screen-controls.js?v=bc0e19fd68af5b52', './tools/night-prayer.js?v=bc0e19fd68af5b52', './tools/tawaf-counter.js?v=bc0e19fd68af5b52', './tools/zakat.js?v=bc0e19fd68af5b52', './data.js?v=qtv-v348', './search.js?v=qtv-v348', './mutashabihat.js?v=qtv-v348', './recitation.js?v=9bfc0f3487d5114c', './NOTICE.txt',
               './prayer-mode.js?v=1f0ef32a27cf5fca', './prayer-follow.js?v=1f0ef32a27cf5fca',
               './prayer-mode.css?v=1f0ef32a27cf5fca', './quran-listener.js?v=1f0ef32a27cf5fca',
               './tilawa-tasmee.js?v=1f0ef32a27cf5fca', './quranlab-judge.js?v=1f0ef32a27cf5fca', './tajweed-engine.js?v=1f0ef32a27cf5fca',
               './adhan-lib.js?v=ea611b7901cfa4ce', './adhan.js?v=ea611b7901cfa4ce', './adhan.css?v=ea611b7901cfa4ce', './adhan-makkah.mp3',
               './adhan-plex-light.woff2', './adhan-plex-medium.woff2', './adhan-mosques.js?v=ea611b7901cfa4ce', './adhan-cities.js?v=ea611b7901cfa4ce',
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
  if (/^((app|about|assets|surah)(\/|$)|privacy\.html|consent\.js|quranlab-key\.js|flags\.json)/.test(path)) return;  // the site shares the reader's folder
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
    return new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
}

const OFFLINE_PAGE = `<!doctype html>
<html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title></title>
<style>
body { margin:0; display:grid; min-height:100vh; place-items:center; background:#faf6ec; color:#183e35; font:1.2rem/1.6 system-ui }
main { max-width:25em; padding:1.5em; text-align:center }
button { font:inherit; background:#185a49; color:white; padding:.5em 1.4em; border:0; border-radius:.6em; cursor:pointer }
</style>
<main><p></p><button type="button"></button></main>
<script>
let lang;
try { lang = localStorage.getItem('qtv.lang'); } catch (err) {}
const index = Math.max(0, ['ar','en','tr'].indexOf(lang));
document.documentElement.lang = ['ar','en','tr'][index];
document.documentElement.dir = index ? 'ltr' : 'rtl';
document.title = document.querySelector('p').textContent = ['هذه الصفحة غير محفوظة على جهازك. سنعيد المحاولة عند عودة الاتصال بالإنترنت.', 'This page isn’t saved on this device. We’ll try again when you’re back online.', 'Bu sayfa cihazınızda kayıtlı değil. İnternet bağlantınız geri geldiğinde yeniden deneyeceğiz.'][index];
document.querySelector('button').textContent = ['حاول مرة أخرى', 'Try again', 'Tekrar dene'][index];
function retry() { location.reload(); }
document.querySelector('button').onclick = retry;
// The browser may announce connectivity before the network can serve the page.
// HEAD bypasses the worker's GET cache and keeps the retry button available.
let reconnecting = false;
window.addEventListener('online', async () => {
  if (reconnecting) return;
  reconnecting = true;
  for (const delay of [300, 800, 2000]) {
    await new Promise(resolve => setTimeout(resolve, delay));
    if (!navigator.onLine) break;
    try {
      await fetch(location.href, { method: 'HEAD', cache: 'no-store' });
      retry();
      return;
    } catch (err) { /* allow the connection to settle */ }
  }
  reconnecting = false;
});
</script></html>`;

/* Storage can become unavailable after installation. Treat read failures as misses. */
async function openCache(name) {
  try { return await caches.open(name); }
  catch (err) { return null; }
}

async function lookup(cache, key) {
  if (!cache) return;
  try { return await cache.match(key, { ignoreVary: true }); }
  catch (err) { return; }
}

/* an adhan: kept whole the first time it is played, and handed out in the byte ranges
   a media element asks for (iPhones play nothing without a 206) */
async function sound(req, c) {
  let full = await lookup(c, req.url);
  if (!full) {
    full = await fetch(req.url);
    if (full.status !== 200) return full;
    if (c) await c.put(req.url, full.clone()).catch(() => {});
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
  const c = await openCache(CACHE), packs = await openCache(PACKS);
  const recent = await lookup(c, req);
  if (recent) return recent;
  const saved = await lookup(packs, req);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.status === 200) {
      if (c) await c.put(req, res.clone()).catch(() => {});
      if (packs) await packs.put(req, res.clone()).catch(() => {});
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
  const c = await openCache(isPack(url.pathname) || PAGE_FACE.test(url.pathname) ? PACKS : CACHE);
  if (/\/adhan-[a-z]+\.mp3$/.test(url.pathname)) return sound(req, c);
  const hit = await lookup(c, req);
  if (hit) return hit;
  if (versionedAsset(url)) {
    const previous = await lookup(await openCache(PREVIOUS), req);
    if (previous) return previous;
  }
  const res = await fetch(req);
  if (c && res.status === 200 && res.type === 'basic') await c.put(req, res.clone()).catch(() => {});
  return res;
}
