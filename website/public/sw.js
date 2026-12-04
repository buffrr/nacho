// Minimal service worker for the nacho web app (PWA). Scope: whole origin, but
// it only ever touches SAME-ORIGIN GET requests — cross-origin fabric/relay
// traffic passes straight through untouched. Gives an installable, offline-
// resilient app shell without getting in the way of the live network client.

const CACHE = "nacho-app-v3";

// On localhost/dev this worker is a liability: it caches static chunks
// cache-first, so source edits are masked until the SW is torn down. Since the
// browser re-fetches sw.js on every navigation (the update check bypasses the
// SW itself), shipping a self-destructing worker here cleanly removes any SW a
// previous build registered — clear all caches, unregister, and reload open
// pages so they come straight from the dev server. Production is unaffected.
const IS_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname) ||
  /\.(?:local|localhost)$/.test(self.location.hostname);

if (IS_LOCAL) {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) => {
    e.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        await self.registration.unregister();
        const clients = await self.clients.matchAll({ type: "window" });
        clients.forEach((c) => c.navigate(c.url));
      })(),
    );
  });
  // No fetch handler: every request goes straight to the network.
} else {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) => {
    e.waitUntil(
      (async () => {
        // Drop old caches, then take control of open pages.
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
        await self.clients.claim();
      })(),
    );
  });

  const put = async (req, res) => {
    if (res && res.ok && res.type === "basic") {
      const c = await caches.open(CACHE);
      await c.put(req, res);
    }
  };

  self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;
    const url = new URL(req.url);
    // Only handle our own origin — relay/WASM cross-origin calls are left alone.
    if (url.origin !== self.location.origin) return;

    // Fresh app shell when online; fall back to the cached /app offline.
    if (req.mode === "navigate") {
      event.respondWith(
        fetch(req)
          .then((res) => {
            put(req, res.clone());
            return res;
          })
          .catch(async () => (await caches.match(req)) || (await caches.match("/app")) || Response.error()),
      );
      return;
    }

    // Static assets: cache-first (immutable _next/static, icons, fonts, wasm).
    if (
      url.pathname.startsWith("/_next/static") ||
      /\.(?:png|svg|woff2?|css|js|wasm|webmanifest)$/.test(url.pathname)
    ) {
      event.respondWith(
        caches.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              put(req, res.clone());
              return res;
            }),
        ),
      );
    }
  });
}
