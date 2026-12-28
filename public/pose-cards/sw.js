/* 婚禮姿勢牌離線快取：有網路先拿新版（最多等 4 秒），沒網路用上次的。只管 /pose-cards/ 這一頁。 */
const CACHE = "pose-cards-v1";
const FILES = ["./", "./manifest.webmanifest", "./icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("pose-cards-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function fresh(request, cache) {
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") {
    await cache.put(request, response.clone());
  }
  return response;
}

async function pageFirst(event) {
  const cache = await caches.open(CACHE);
  const update = fresh(event.request, cache);
  event.waitUntil(update.catch(() => {}));
  const saved = await cache.match(event.request, { ignoreSearch: true });
  if (!saved) return update;
  const slow = new Promise((resolve) => setTimeout(resolve, 4000, saved));
  const latest = update.then(
    (response) => (response.ok ? response : saved),
    () => saved,
  );
  return Promise.race([latest, slow]);
}

async function savedFirst(event) {
  const cache = await caches.open(CACHE);
  return (await cache.match(event.request)) || fresh(event.request, cache);
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const { hostname } = new URL(event.request.url);
  const font = /(^|\.)(googleapis|gstatic)\.com$/.test(hostname);
  if (!font && hostname !== self.location.hostname) return;
  event.respondWith(font ? savedFirst(event) : pageFirst(event));
});
