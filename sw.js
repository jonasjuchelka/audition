// Offline support for demos on bad Wi-Fi.
// App files: network first (always fresh when online), cache as fallback.
// vendor/ (model + WebAssembly, versioned): cache first, stored on first use.
const CACHE = "audition-v6";
const VENDOR_CACHE = "audition-vendor-v1"; // kept across app versions, so the model is not downloaded again
const CORE = [
  "./", "index.html", "assets/app.css", "assets/favicon.svg", "assets/logo-mark.svg", "assets/qr.svg",
  "assets/fonts/archivo-latin-standard-normal.woff2", "assets/fonts/archivo-latin-ext-standard-normal.woff2",
  "assets/fonts/ibm-plex-mono-latin-400-normal.woff2", "assets/fonts/ibm-plex-mono-latin-500-normal.woff2", "assets/fonts/ibm-plex-mono-latin-600-normal.woff2",
  "js/main.js", "js/brand.js", "js/ui.js", "js/store.js", "js/voice.js", "js/recorder.js", "js/media-store.js",
  "js/views/home.js", "js/views/setup.js", "js/views/room.js", "js/views/report.js",
  "js/gaze/logic.js", "js/gaze/engines.js", "js/gaze/monitor.js", "js/gaze/synthetic.js", "js/gaze/mesh.js",
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== VENDOR_CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000));
    // Revalidate with the server (ETag), so a fresh deploy never mixes with 10-minute-old cached modules.
    const fresh = request.mode === "navigate" ? request : new Request(request, { cache: "no-cache" });
    const response = await Promise.race([fetch(fresh), timeout]);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VENDOR_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(url.pathname.includes("/vendor/") ? cacheFirst(event.request) : networkFirst(event.request));
});
