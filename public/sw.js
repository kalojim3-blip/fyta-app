const CACHE_NAME = "fyta-shell-v4";
const MEDIA_CACHE = "fyta-media-v1";
const MAX_MEDIA_ENTRIES = 80;
const STATIC_ASSETS = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== MEDIA_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function putInMediaCache(request, response) {
  if (!response || !response.ok || response.status !== 200) return;
  try {
    const cache = await caches.open(MEDIA_CACHE);
    await cache.put(request, response);
    const keys = await cache.keys();
    if (keys.length > MAX_MEDIA_ENTRIES) {
      const excess = keys.length - MAX_MEDIA_ENTRIES;
      await Promise.all(keys.slice(0, excess).map((k) => cache.delete(k)));
    }
  } catch {
    // Αγνοούμε σφάλματα cache
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname === "/api/plants/photo" ||
    (url.pathname.startsWith("/luffy/rig/") && url.pathname.endsWith(".webp"))
  ) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const networkRes = await fetch(request);
        if (networkRes.ok && networkRes.status === 200) {
          event.waitUntil(putInMediaCache(request, networkRes.clone()));
        }
        return networkRes;
      })
    );
    return;
  }

  // Never cache other API calls or Next.js dynamic routes
  if (url.pathname.startsWith("/api/")) return;

  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});

self.addEventListener("push", (event) => {
  let title = "Τα Φυτά μου";
  let body = "Έχεις φυτά που χρειάζονται έλεγχο ποτίσματος σήμερα.";
  let url = "/";
  let tag = "fyta-daily-reminder";

  if (event.data) {
    try {
      const payload = event.data.json();
      if (payload && typeof payload.title === "string" && payload.title.trim()) {
        title = payload.title.trim();
      }
      if (payload && typeof payload.body === "string" && payload.body.trim()) {
        body = payload.body.trim();
      }
      if (payload && typeof payload.url === "string" && payload.url.trim()) {
        url = payload.url.trim();
      }
      if (payload && typeof payload.tag === "string" && payload.tag.trim()) {
        tag = payload.tag.trim();
      }
    } catch {
      const text = event.data.text();
      if (text && text.trim()) {
        body = text.trim();
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag,
      renotify: true,
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath =
    event.notification.data && typeof event.notification.data.url === "string"
      ? event.notification.data.url
      : "/";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            if ("navigate" in client && client.url !== targetUrl) {
              return client.navigate(targetUrl).then((navigated) =>
                navigated ? navigated.focus() : client.focus()
              );
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
