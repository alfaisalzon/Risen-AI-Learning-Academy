
const CACHE_NAME = "risen-academy-v4";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./books.js",
  "./script.js",
  "./manifest.json"
];

/* ایپ انسٹال اور فائلیں محفوظ کریں */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(FILES_TO_CACHE);
    })
  );

  self.skipWaiting();
});

/* پرانا کیش ختم کریں */
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => caches.delete(name))
      );
    })
  );

  self.clients.claim();
});

/* انٹرنیٹ اور آف لائن فائلوں کا نظام */
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const requestURL = new URL(request.url);

  /* جیمنی اے آئی کی درخواست کیش نہیں ہوگی */
  if (
    requestURL.hostname.includes("googleapis.com")
  ) {
    return;
  }

  /* دوسری ویب سائٹس کی فائلوں کو نیٹ ورک سے حاصل کریں */
  if (requestURL.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const responseCopy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, responseCopy);
          });
        }

        return response;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        if (request.mode === "navigate") {
          return caches.match("./index.html");
        }

        return new Response("فائل دستیاب نہیں ہے۔", {
          status: 404,
          headers: {
            "Content-Type": "text/plain; charset=utf-8"
          }
        });
      })
  );
});
