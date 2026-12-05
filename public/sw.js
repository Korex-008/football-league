/* University Football League — Service Worker (v1.0.0)
 * Dedicated to the Mechatronics Department | Powered by Aurenix Technology
 *
 * Caching Policy:
 *  - Cache-first: versioned static assets (/_next/static/, /icons/, /images/, fonts)
 *  - Network-first (cache fallback): safe public pages and /api/public/* GET responses
 *  - NEVER cache: private portals, /auth, /setup, /account, /api/admin|coach|official|newsroom|manager|auth|uploads|notifications,
 *                 SSE streams (/stream), non-GET methods, or any response with private/no-store Cache-Control.
 */

const SW_VERSION = "ufl-v1.0.0";
const STATIC_CACHE = `${SW_VERSION}-static`;
const PAGE_CACHE = `${SW_VERSION}-pages`;
const API_CACHE = `${SW_VERSION}-api`;

const ALLOWED_CACHES = new Set([STATIC_CACHE, PAGE_CACHE, API_CACHE]);

const PRECACHE_URLS = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/images/hero-stadium.jpg",
];

const PRIVATE_PREFIXES = [
  "/admin",
  "/coach",
  "/official",
  "/newsroom",
  "/manager",
  "/account",
  "/auth",
  "/setup",
  "/api/admin",
  "/api/coach",
  "/api/official",
  "/api/newsroom",
  "/api/manager",
  "/api/auth",
  "/api/uploads",
  "/api/notifications",
  "/api/exports/admin",
];

const PUBLIC_PAGE_PREFIXES = [
  "/",
  "/fixtures",
  "/standings",
  "/teams",
  "/players",
  "/matches",
  "/statistics",
  "/news",
  "/archives",
  "/supporters",
  "/offline",
];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/images/") ||
    pathname === "/manifest.webmanifest" ||
    /\.(?:woff2?|ttf|otf|png|jpe?g|webp|svg|ico|css|js)$/i.test(pathname)
  );
}

function isSafePublicPage(pathname) {
  if (isPrivatePath(pathname)) return false;
  if (pathname === "/") return true;
  return PUBLIC_PAGE_PREFIXES.some(
    (prefix) =>
      prefix !== "/" &&
      (pathname === prefix || pathname.startsWith(`${prefix}/`))
  );
}

function isCacheableResponse(response) {
  if (!response || !response.ok || response.status !== 200) return false;
  const cc = (response.headers.get("Cache-Control") || "").toLowerCase();
  if (cc.includes("no-store") || cc.includes("private")) return false;
  if (response.headers.get("Set-Cookie")) return false;
  return true;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: "reload" }))
        )
      )
    )
  );
  // Intentionally wait for explicit SKIP_WAITING message so active sessions are not corrupted mid-edit.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ALLOWED_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (data.type === "CLEAR_PRIVATE_CHECK") {
    // Purge any accidental private routes and reply with cached public page URLs
    event.waitUntil(
      caches.open(PAGE_CACHE).then(async (cache) => {
        const requests = await cache.keys();
        for (const req of requests) {
          const url = new URL(req.url);
          if (isPrivatePath(url.pathname)) {
            await cache.delete(req);
          }
        }
      })
    );
  }

  if (data.type === "GET_CACHED_PAGES" && event.ports && event.ports[0]) {
    event.waitUntil(
      caches.open(PAGE_CACHE).then(async (cache) => {
        const requests = await cache.keys();
        const urls = requests
          .map((r) => new URL(r.url).pathname)
          .filter((p) => p !== "/offline" && !isPrivatePath(p));
        event.ports[0].postMessage({ urls: Array.from(new Set(urls)) });
      })
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept SSE streams or health checks or private routes
  if (
    url.pathname.endsWith("/stream") ||
    url.pathname === "/api/health" ||
    isPrivatePath(url.pathname) ||
    request.headers.get("accept")?.includes("text/event-stream")
  ) {
    return;
  }

  // 1. Static versioned assets — Cache-first
  if (isStaticAsset(url.pathname) && !url.pathname.startsWith("/api/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkResponse = await fetch(request);
          if (isCacheableResponse(networkResponse)) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response("", { status: 504, statusText: "Offline" });
        }
      })
    );
    return;
  }

  // 2. Public read-only JSON APIs — Network-first with cache fallback
  if (url.pathname.startsWith("/api/public/")) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const networkResponse = await fetch(request);
          if (isCacheableResponse(networkResponse)) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              offline: true,
              error: "You are currently offline and this data has not been cached yet.",
            }),
            {
              status: 503,
              headers: { "Content-Type": "application/json; charset=utf-8" },
            }
          );
        }
      })
    );
    return;
  }

  // 3. Safe public HTML document navigations — Network-first with cache & /offline fallback
  if (request.mode === "navigate" && isSafePublicPage(url.pathname)) {
    event.respondWith(
      caches.open(PAGE_CACHE).then(async (cache) => {
        try {
          const networkResponse = await fetch(request);
          if (isCacheableResponse(networkResponse)) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cachedPage = await cache.match(request);
          if (cachedPage) return cachedPage;
          const offlineFallback = await caches.match("/offline");
          if (offlineFallback) return offlineFallback;
          return new Response(
            "<!doctype html><html><head><meta charset='utf-8'><title>Offline</title></head><body style='font-family:sans-serif;padding:2rem;background:#0b1120;color:#fff'><h1>Offline</h1><p>Reconnect to view the latest competition updates.</p></body></html>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }
      })
    );
  }
});

// Optional push notification display when browser permission is explicitly granted
self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = { title: "University Football League", body: "New competition update", url: "/" };
  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(targetUrl) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
