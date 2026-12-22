/* The reader moved from /app/ to /. This replaces the old worker and removes it.
   Caches stay: the new worker shares them, downloads included. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.registration.unregister()));
