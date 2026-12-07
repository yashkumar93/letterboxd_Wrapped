const cacheName = "credits-shell-v4";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const page = await fetch("/");
      if (!page.ok) throw new Error("Could not cache Credits");
      const html = await page.clone().text();
      const chunks = [
        ...new Set(
          Array.from(
            html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g),
            (match) => match[1],
          ),
        ),
      ];
      await cache.put("/", page);
      await cache.addAll(chunks);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter(
            (name) => name.startsWith("credits-shell-") && name !== cacheName,
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin)
    return;
  const navigation = event.request.mode === "navigate" && url.pathname === "/";
  const asset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/film-index/") ||
    url.pathname === "/poster-atlas.jpg";
  if (!navigation && !asset) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(event.request);
        if (response.ok && !navigation)
          await cache.put(event.request, response.clone());
        return response;
      } catch {
        return (
          (await cache.match(navigation ? "/" : event.request)) ||
          Response.error()
        );
      }
    })(),
  );
});
