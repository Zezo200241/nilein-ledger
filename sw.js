/* NILEIN PWA service worker — static shell cache, network-first for navigations + JS/CSS */
const VERSION = "nilein-shell-v43";
const CACHE = "nilein-shell-" + VERSION;

const SHELL = ["/", "/index.html", "/college.html", "/guide.html", "/css/styles.css", "/css/polish.css", "/css/modern.css", "/css/guide.css", "/js/modern.js", "/js/analytics.js", "/js/brief.js", "/js/challenge.js", "/js/wall.js", "/js/corner.js", "/js/shell.js", "/js/updates.js", "/js/faqs-defaults.js", "/js/guide-data.js", "/js/guide.js", "/js/years.js", "/students.html", "/challenge.html", "/wall.html", "/updates.html", "/library.html", "/years.html", "/contribute.html", "/about.html", "/manifest.json", "/assets/icon-512.png", "/assets/favicon.svg", "/assets/college-commerce.jpg", "/css/design-v2.css", "/css/admin.css", "/css/reset.css", "/js/design-v3.js", "/js/app.js", "/js/footer-ui.js", "/js/leaderboard.js", "/js/challenge-bank.js", "/js/admin-placement.js", "/js/admin-tools.js", "/js/auth-recovery-guard.js", "/js/nilein-contrib.js", "/js/nilein-viewer.js", "/js/supabase-config.js", "/assets/icon-192.png", "/assets/icon-maskable.png", "/fonts/tajawal-400-arabic.woff2", "/fonts/tajawal-700-arabic.woff2", "/fonts/tajawal-800-arabic.woff2", "/fonts/tajawal-400-latin.woff2", "/fonts/tajawal-500-arabic.woff2", "/fonts/tajawal-500-latin.woff2", "/fonts/tajawal-700-latin.woff2", "/fonts/tajawal-800-latin.woff2", "/fonts/plex-400-arabic.woff2", "/fonts/plex-400-latin.woff2", "/fonts/plex-500-arabic.woff2", "/fonts/plex-500-latin.woff2", "/fonts/plex-600-arabic.woff2", "/fonts/plex-600-latin.woff2", "/fonts/plex-700-arabic.woff2", "/fonts/plex-700-latin.woff2", "/fonts/cairo-var-arabic.woff2", "/fonts/cairo-var-latin.woff2", "/fonts/manrope-var-latin.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // cross-origin (fonts / supabase) -> network
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
          return response;
        })
        .catch(() => caches.match(request) || caches.match("/index.html"))
    );
    return;
  }

  // Network-first for JS/CSS with cache fallback (offline safe)
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((c) => c.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request))
  );
});
