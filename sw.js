/* ── Sona Shop — Service Worker ── */
/* Update CACHE_VERSION whenever you deploy changes to force a cache refresh */
const CACHE_VERSION = "sona-shop-v1";

const APP_SHELL = [
    "./index.html",
    "./css/main.css",
    "./js/app.js",
    "./js/cart.js",
    "./js/admin.js",
    "./js/products.js",
    "./js/api.js",
    "./manifest.json",
    "./assets/icons/icon.svg",
    "./assets/icons/icon-maskable.svg"
];

/* ── Install: pre-cache app shell ── */
self.addEventListener("install", e => {
    e.waitUntil(
        caches.open(CACHE_VERSION)
            .then(cache => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
    );
});

/* ── Activate: remove stale caches ── */
self.addEventListener("activate", e => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

/* ── Fetch: routing strategy ── */
self.addEventListener("fetch", e => {
    const { request } = e;
    if (request.method !== "GET") return;

    const url = new URL(request.url);

    // 1. Google Sheets API — always go to network, never cache dynamic data
    if (url.hostname === "script.google.com") return;

    // 2. Product images (Google CDN) — serve from cache, refresh in background
    if (url.hostname.includes("googleusercontent.com") ||
        url.hostname.includes("drive.google.com")) {
        e.respondWith(
            caches.open(CACHE_VERSION).then(cache =>
                cache.match(request).then(cached => {
                    const networkFetch = fetch(request).then(response => {
                        if (response.ok) cache.put(request, response.clone());
                        return response;
                    }).catch(() => cached);          // fall back to cached copy if offline
                    return cached || networkFetch;   // serve cache instantly if available
                })
            )
        );
        return;
    }

    // 3. App shell & local assets — cache-first, network fallback
    e.respondWith(
        caches.match(request).then(cached => {
            if (cached) return cached;

            return fetch(request).then(response => {
                // Cache successful same-origin responses
                if (response.ok && url.origin === self.location.origin) {
                    caches.open(CACHE_VERSION).then(c => c.put(request, response.clone()));
                }
                return response;
            }).catch(() => {
                // Offline fallback for page navigations
                if (request.mode === "navigate") {
                    return caches.match("./index.html");
                }
            });
        })
    );
});
