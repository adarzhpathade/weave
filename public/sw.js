/* Weave service worker (hand-written).
   - precache /offline
   - wait on update until the user taps Refresh (no automatic skipWaiting on install)
   - network-only (then /offline) for /admin, /faculty, /onboarding, /login, /tutor
   - network-first with 3 s limit for student pages, refreshing cache even after timeout
   - cache-first (max 200 entries) for /_next/static, fonts, and images */
const VERSION = "weave-v5";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const MAX_ASSET_ENTRIES = 200;
const NETWORK_TIMEOUT_MS = 3000;

// Only /offline is precached: "/" and "/login" redirect depending on the session,
// and a cached redirect breaks navigations (and can make install fail).
const SHELL_URLS = ["/offline"];
// Saved in the background after sign-in, so they open offline even if never visited before.
const CORE_PAGES = ["/home", "/notes", "/assignments"];
const CORE_PAGE_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const NO_CACHE_PREFIXES = ["/admin", "/faculty", "/onboarding", "/login", "/tutor"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const type = event.data?.type;
  if (type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (type === "CLEAR_PAGE_CACHE") {
    event.waitUntil(clearCachedPages());
    return;
  }
  if (type === "SAVE_CORE_PAGES") {
    event.waitUntil(saveCorePages());
  }
});

// Goes up on every clear, so a page still loading at sign-out is not saved afterwards.
let clearCount = 0;

// Pages arrive in pieces, so storing one can take seconds. If the student signed out meanwhile,
// the stored copy is removed again: it must not stay on a shared device.
async function savePage(cache, request, response, startedAt) {
  if (!response.ok || response.redirected || clearCount !== startedAt) return;
  await cache.put(request, response);
  if (clearCount !== startedAt) await cache.delete(request);
}

async function saveCorePages() {
  const startedAt = clearCount;
  const cache = await caches.open(SHELL_CACHE);
  for (const path of CORE_PAGES) {
    const cached = await cache.match(path);
    const savedAt = cached ? Date.parse(cached.headers.get("date") ?? "") : NaN;
    if (Date.now() - savedAt < CORE_PAGE_MAX_AGE_MS) continue;
    try {
      const response = await fetch(path, { headers: { Accept: "text/html" } });
      await savePage(cache, path, response, startedAt);
      if (clearCount !== startedAt) return;
    } catch {
      return; // Offline: the next app start tries again.
    }
  }
}

async function clearCachedPages() {
  clearCount += 1;
  const cache = await caches.open(SHELL_CACHE);
  const requests = await cache.keys();
  await Promise.all(
    requests.map((req) => {
      const pathname = new URL(req.url).pathname;
      if (pathname === "/offline") return Promise.resolve(false);
      return cache.delete(req);
    }),
  );
}

function isNoCachePath(pathname) {
  return NO_CACHE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

async function offlineFallback() {
  const cache = await caches.open(SHELL_CACHE);
  const offline = await cache.match("/offline");
  if (offline) return offline;
  return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
}

async function networkOnlyPage(request, event, pathname) {
  try {
    const response = await fetch(request);
    if ((pathname === "/login" || pathname.startsWith("/login/")) && response.ok && !response.redirected) {
      event.waitUntil(clearCachedPages());
    }
    return response;
  } catch {
    return offlineFallback();
  }
}

function isStaticAsset(url, request) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    request.destination === "font" ||
    request.destination === "image"
  );
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

async function cacheFirstAsset(request, event) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    event.waitUntil(trimCache(ASSET_CACHE, MAX_ASSET_ENTRIES));
  }
  return response;
}

function networkFirstPage(request, event) {
  let timedOut = false;

  const startedAt = clearCount;
  const fetchPromise = fetch(request).then((response) => {
    const copy = response.clone();
    event.waitUntil(
      caches
        .open(SHELL_CACHE)
        .then((cache) => savePage(cache, request, copy, startedAt))
        .catch(() => {}),
    );
    return response;
  });

  const cachedOrOffline = async () => {
    const cache = await caches.open(SHELL_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    return offlineFallback();
  };

  const timeoutPromise = new Promise((resolve) => {
    setTimeout(() => {
      timedOut = true;
      resolve(cachedOrOffline());
    }, NETWORK_TIMEOUT_MS);
  });

  return Promise.race([
    fetchPromise.catch(() => cachedOrOffline()),
    timeoutPromise,
  ]).then((response) => {
    if (timedOut) {
      event.waitUntil(fetchPromise.catch(() => {}));
    }
    return response;
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (isStaticAsset(url, request)) {
    event.respondWith(cacheFirstAsset(request, event));
    return;
  }
  if (request.mode === "navigate") {
    if (isNoCachePath(url.pathname)) {
      event.respondWith(networkOnlyPage(request, event, url.pathname));
      return;
    }
    event.respondWith(networkFirstPage(request, event));
  }
});

/* Push notifications */
self.addEventListener("push", (event) => {
  let payload = { title: "Weave", body: "", url: "/", tag: undefined };

  if (event.data) {
    try {
      const json = event.data.json();
      payload = {
        title: json.title || "Weave",
        body: json.body || "",
        url: json.url || "/",
        tag: json.tag,
      };
    } catch {
      payload = {
        title: "Weave",
        body: event.data.text() || "",
        url: "/",
        tag: undefined,
      };
    }
  }

  const options = {
    body: payload.body,
    tag: payload.tag,
    icon: "/icon/192",
    badge: "/icon/192",
    data: { url: payload.url },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url;
  const targetUrl =
    typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")
      ? rawUrl
      : "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if ("navigate" in client) {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});
