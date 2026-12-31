const CACHE_NAME = "life-ledger-pwa-2.3.10";

const HAIRLINE_ASSETS = [
  "./assets/hairline/backup-restore.svg",
  "./assets/hairline/backup-success.svg",
  "./assets/hairline/calendar-empty-month.svg",
  "./assets/hairline/calendar-perfect-day.svg",
  "./assets/hairline/empty-first-run.svg",
  "./assets/hairline/empty-habits.svg",
  "./assets/hairline/empty-insights.svg",
  "./assets/hairline/empty-journal.svg",
  "./assets/hairline/empty-photos.svg",
  "./assets/hairline/empty-today-done.svg",
  "./assets/hairline/empty-week-goals.svg",
  "./assets/hairline/empty-week.svg",
  "./assets/hairline/focus-break.svg",
  "./assets/hairline/focus-cancelled.svg",
  "./assets/hairline/focus-complete.svg",
  "./assets/hairline/focus-idle.svg",
  "./assets/hairline/focus-paused.svg",
  "./assets/hairline/focus-streak.svg",
  "./assets/hairline/horizon-phase-empty.svg",
  "./assets/hairline/horizon-plans-quiet.svg",
  "./assets/hairline/insights-first-week.svg",
  "./assets/hairline/journal-calendar-empty.svg",
  "./assets/hairline/journal-no-reflection.svg",
  "./assets/hairline/launcher-cloud.svg",
  "./assets/hairline/launcher-local.svg",
  "./assets/hairline/layout-edit-hint.svg",
  "./assets/hairline/ledger-month-empty.svg",
  "./assets/hairline/today-quick-ledger.svg",
  "./assets/hairline/ledger-recurring-empty.svg",
  "./assets/hairline/ledger-subscriptions-empty.svg",
  "./assets/hairline/habits-library-quiet.svg",
  "./assets/hairline/journal-section-quiet.svg",
  "./assets/hairline/review-section-quiet.svg",
  "./assets/hairline/offline-local.svg",
  "./assets/hairline/photos-day-empty.svg",
  "./assets/hairline/search-empty.svg",
  "./assets/hairline/sync-offline.svg",
  "./assets/hairline/today-all-scheduled-later.svg",
  "./assets/hairline/today-evening.svg",
  "./assets/hairline/today-morning.svg",
  "./assets/hairline/today-not-today.svg",
  "./assets/hairline/today-open.svg",
  "./assets/hairline/week-all-done.svg",
  "./assets/hairline/week-insights-empty.svg",
  "./assets/hairline/week-review-done.svg",
  "./assets/hairline/week-review-empty.svg",
];

const DEMO_MEMORY_ASSETS = [
  "./assets/demo-memories/analyst-desk.jpg",
  "./assets/demo-memories/run-park.jpg",
  "./assets/demo-memories/team-whiteboard.jpg",
  "./assets/demo-memories/dashboard-screen.jpg",
  "./assets/demo-memories/spree-sunset.jpg",
  "./assets/demo-memories/meetup-talk.jpg",
  "./assets/demo-memories/gym-weights.jpg",
  "./assets/demo-memories/cafe-reading.jpg",
  "./assets/demo-memories/weekend-hike.jpg",
  "./assets/demo-memories/dinner-friends.jpg",
  "./assets/demo-memories/meditation-corner.jpg",
  "./assets/demo-memories/notebook-plan.jpg",
  "./assets/demo-memories/ai-conference.jpg",
  "./assets/demo-memories/hackathon-night.jpg",
  "./assets/demo-memories/halfmarathon-medal.jpg",
  "./assets/demo-memories/team-offsite-lake.jpg",
  "./assets/demo-memories/museum-sunday.jpg",
  "./assets/demo-memories/market-haul.jpg",
  "./assets/demo-memories/birthday-dinner.jpg",
];

const APP_SHELL = [
  "./",
  "./index.html",
  "./tokens.css?v=2.3.10",
  "./styles.css?v=2.3.10",
  "./core.js?v=2.3.10",
  "./ui/index.js?v=2.3.10",
  "./demo-workspace.js?v=demo10",
  "./demo-persona.js?v=10",
  "./demo-life.js?v=10",
  "./vendor/widget-ui.js?v=2.3.10",
  "./vendor/widget-ui.css?v=2.3.10",
  "./today-cards.css?v=2.3.10",
  "./v202.css?v=2.3.10",
  "./pages-polish.css?v=2.3.10",
  "./v210.css?v=2.3.10",
  "./pages-858.css?v=2.3.10",
  "./insights.css?v=2.3.10",
  "./bank-import.js?v=2.3.10",
  "./brand-logos.js?v=2.3.10",
  "./money.css?v=2.3.10",
  "./vendor/echarts.lite.js?v=2.3.10",
  "./vendor/sortable.min.js",
  "./state-store.js?v=2.3.10",
  "./deployment-mode.js?v=2.3.10",
  "./cloudbase-sync.js?v=2.3.10",
  "./vendor/cloudbase-sdk.js",
  "./_init_tcb-env.js?v=2.3.10",
  "./vendor/heic2any.min.js?v=0.0.4",
  "./manifest.webmanifest",
  "./assets/weekly-minimal-still-life-v2.jpg",
  "./assets/app-icon.svg",
  "./assets/app-icon-192.png",
  "./assets/app-icon-512.png",
  "./assets/apple-touch-icon.png",
  ...HAIRLINE_ASSETS,
  ...DEMO_MEMORY_ASSETS,
];

const NETWORK_FIRST_SUFFIXES = [
  "/core.js",
  "/ui/index.js",
  "/state-store.js",
  "/demo-workspace.js",
  "/demo-persona.js",
  "/demo-life.js",
  "/today-cards.css",
  "/v202.css",
  "/pages-polish.css",
  "/v210.css",
  "/pages-858.css",
  "/styles.css",
  "/deployment-mode.js",
  "/cloudbase-sync.js",
  "/_init_tcb-env.js",
  "/insights.css",
  "/bank-import.js",
  "/brand-logos.js",
];

function shouldBypassFetch(url, request) {
  if (request.method !== "GET") return true;
  if (url.origin !== self.location.origin) return true;
  if (url.pathname.includes("/api/")) return true;
  if (url.pathname.startsWith("/cdn-cgi/")) return true;
  return false;
}

// Everything precached is managed, so a file added to APP_SHELL can never be missed offline.
// Pages stay on the navigation path above (never stale-while-revalidate).
const PRECACHED_PATHS = new Set([...HAIRLINE_ASSETS, ...DEMO_MEMORY_ASSETS, ...APP_SHELL]
  .map(entry => entry.replace(/^\./, "").split("?")[0]).filter(path => path !== "/" && !path.endsWith(".html")));

function isManagedStaticAsset(pathname) {
  if ([...PRECACHED_PATHS].some(path => pathname.endsWith(path))) return true;
  if (NETWORK_FIRST_SUFFIXES.some(suffix => pathname.endsWith(suffix))) return true;
  if (pathname.includes("/vendor/")) return true;
  if (pathname.includes("/assets/hairline/")) return true;
  if (pathname.includes("/assets/demo-memories/")) return true;
  return [
    "/manifest.webmanifest",
    "/assets/weekly-minimal-still-life-v2.jpg",
    "/assets/app-icon.svg",
    "/assets/app-icon-192.png",
    "/assets/app-icon-512.png",
    "/assets/apple-touch-icon.png",
  ].some(path => pathname.endsWith(path));
}

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(key => key.startsWith("life-ledger-") && key !== CACHE_NAME).map(key => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

// Copies a good response into the cache. The copy is taken before the page reads the body, and the write is
// kept alive until it lands, so the offline copy is never silently skipped (M2-30). A login page served in
// place of a script or style (a redirect, or HTML where code was asked for) is never stored as app code (M2-28).
function keepCopy(event, key, response, { html = false } = {}) {
  const type = response.headers.get("content-type") || "";
  if (!response.ok || response.redirected || type.includes("text/html") !== html) return;
  const copy = response.clone();
  const write = caches.open(CACHE_NAME).then(cache => cache.put(key, copy)).catch(() => {});
  try { event.waitUntil?.(write); } catch {}
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (shouldBypassFetch(url, request)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Only the app's own start page becomes the offline start page; the privacy page is not the app (M2-29).
          const scope = new URL(self.registration?.scope || self.location.origin + "/").pathname;
          if (url.pathname === scope || url.pathname === `${scope}index.html`) keepCopy(event, "./index.html", response, { html: true });
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("./index.html")) || caches.match("./"))
    );
    return;
  }

  if (!isManagedStaticAsset(url.pathname)) return;

  // App code (.js/.css) is always network-first so a new deploy is never hidden behind a cached old file; cache is the offline fallback.
  const networkFirst = /\.(?:js|css)$/.test(url.pathname) || NETWORK_FIRST_SUFFIXES.some(path => url.pathname.endsWith(path));
  if (networkFirst) {
    event.respondWith(
      fetch(request)
        .then(response => {
          keepCopy(event, request, response);
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // The background refresh is registered while the event is still alive, so a cache hit that answers at once
  // does not cut off the network copy being stored (M2-30).
  const fresh = fetch(request).then(response => {
    keepCopy(event, request, response);
    return response;
  });
  event.waitUntil?.(fresh.catch(() => {}));
  event.respondWith(caches.match(request).then(cached => cached || fresh));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(openClients => {
      const existing = openClients.find(client => new URL(client.url).origin === self.location.origin);
      if (existing) return existing.focus();
      return clients.openWindow("./?source=notification&view=today");
    })
  );
});
