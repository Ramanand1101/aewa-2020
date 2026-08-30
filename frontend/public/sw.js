/* AEWA service worker — retired.
   The site is no longer an installable PWA (the auto-generated WebAPK was
   being flagged by Google Play Protect). This stub unregisters itself and
   clears old caches for anyone who still has the previous worker installed. */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll();
      clients.forEach((c) => c.navigate(c.url));
    })()
  );
});
