const CACHE_ADI = "optik-okuyucu-v1";

const ONBELLEK_DOSYALARI = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",
  "./image-processing.js",
  "./form.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE_ADI).then(function(cache) {
      return cache.addAll(ONBELLEK_DOSYALARI);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(anahtarlar) {
      return Promise.all(
        anahtarlar
          .filter(function(anahtar) { return anahtar !== CACHE_ADI; })
          .map(function(anahtar) { return caches.delete(anahtar); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function(event) {
  event.respondWith(
    caches.match(event.request).then(function(cevap) {
      return cevap || fetch(event.request);
    })
  );
});