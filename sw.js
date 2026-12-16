const CACHE_NAME = "esamsara-mobile-v5";
const ASSETS = [
  "./",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./logo.png"
];

async function cleanResponse(res) {
  if (!res || !res.redirected) return res;
  const body = await res.clone().arrayBuffer();
  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers
  });
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        ASSETS.map(async (url) => {
          try {
            const res = await fetch(url, { cache: "reload" });
            if (res.ok) {
              await cache.put(url, await cleanResponse(res));
            }
          } catch (err) {}
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;

  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then(async (res) => {
          const clean = await cleanResponse(res);
          const cache = await caches.open(CACHE_NAME);
          cache.put("./", clean.clone());
          return clean;
        })
        .catch(async () => {
          const cached = await caches.match("./");
          return cached ? cleanResponse(cached) : Response.error();
        })
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(async (cached) => {
      if (cached) return cleanResponse(cached);
      const res = await fetch(e.request);
      return cleanResponse(res);
    })
  );
});
