/* NILEIN PWA service worker — static shell cache, network-first for navigations + JS/CSS, guide alerts */
const VERSION = "nilein-shell-v44";
const CACHE = "nilein-shell-" + VERSION;
const GUIDE_ALERTS_URL = "/guide-alerts.json";
const GUIDE_STATE_CACHE = "nilein-guide-notify-state";
const GUIDE_STATE_KEY = "/__nilein_guide_alert_state__";
const GUIDE_ICON = "/assets/icon-192.png";

const SHELL = ["/", "/index.html", "/college.html", "/guide.html", "/guide-alerts.json", "/css/styles.css", "/css/polish.css", "/css/modern.css", "/css/guide.css", "/js/modern.js", "/js/analytics.js", "/js/brief.js", "/js/challenge.js", "/js/wall.js", "/js/corner.js", "/js/shell.js", "/js/updates.js", "/js/faqs-defaults.js", "/js/guide-data.js", "/js/guide.js", "/js/guide-notify.js", "/js/years.js", "/students.html", "/challenge.html", "/wall.html", "/updates.html", "/library.html", "/years.html", "/contribute.html", "/about.html", "/manifest.json", "/assets/icon-512.png", "/assets/favicon.svg", "/assets/college-commerce.jpg", "/css/design-v2.css", "/css/admin.css", "/css/reset.css", "/js/design-v3.js", "/js/app.js", "/js/footer-ui.js", "/js/leaderboard.js", "/js/challenge-bank.js", "/js/admin-placement.js", "/js/admin-tools.js", "/js/auth-recovery-guard.js", "/js/nilein-contrib.js", "/js/nilein-viewer.js", "/js/supabase-config.js", "/assets/icon-192.png", "/assets/icon-maskable.png", "/fonts/tajawal-400-arabic.woff2", "/fonts/tajawal-700-arabic.woff2", "/fonts/tajawal-800-arabic.woff2", "/fonts/tajawal-400-latin.woff2", "/fonts/tajawal-500-arabic.woff2", "/fonts/tajawal-500-latin.woff2", "/fonts/tajawal-700-latin.woff2", "/fonts/tajawal-800-latin.woff2", "/fonts/plex-400-arabic.woff2", "/fonts/plex-400-latin.woff2", "/fonts/plex-500-arabic.woff2", "/fonts/plex-500-latin.woff2", "/fonts/plex-600-arabic.woff2", "/fonts/plex-600-latin.woff2", "/fonts/plex-700-arabic.woff2", "/fonts/plex-700-latin.woff2", "/fonts/cairo-var-arabic.woff2", "/fonts/cairo-var-latin.woff2", "/fonts/manrope-var-latin.woff2"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== GUIDE_STATE_CACHE).map((k) => caches.delete(k))))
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

/* ---------- إشعارات دليل الطالب ---------- */
function guideAlertUrl(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (value.charAt(0) === "/" && value.charAt(1) !== "/") return value;
  return "/guide.html";
}

async function readGuideState() {
  try {
    const cache = await caches.open(GUIDE_STATE_CACHE);
    const response = await cache.match(GUIDE_STATE_KEY);
    if (!response) return null;
    const data = await response.json();
    return data && typeof data === "object" ? data : null;
  } catch (_) {
    return null;
  }
}

async function writeGuideState(state) {
  try {
    const cache = await caches.open(GUIDE_STATE_CACHE);
    const payload = JSON.stringify({
      version: String((state && state.version) || ""),
      seen: Array.isArray(state && state.seen) ? state.seen.slice(-80) : []
    });
    await cache.put(GUIDE_STATE_KEY, new Response(payload, {
      headers: { "Content-Type": "application/json; charset=utf-8" }
    }));
  } catch (_) { /* التخزين غير متاح */ }
}

async function checkGuideAlerts() {
  let data = null;
  try {
    const response = await fetch(GUIDE_ALERTS_URL, { cache: "no-store" });
    if (!response.ok) return;
    data = await response.json();
  } catch (_) {
    return;
  }
  if (!data || !Array.isArray(data.items)) return;

  const previous = await readGuideState();
  const seen = new Set(previous && Array.isArray(previous.seen) ? previous.seen : []);
  const version = String(data.version || "");
  if (previous && version && version !== String(previous.version || "")) {
    const fresh = data.items.filter((item) => item && item.id && !seen.has(String(item.id)));
    for (const item of fresh.slice(0, 4)) {
      try {
        await self.registration.showNotification(String(item.title || "تحديث في دليل الطالب"), {
          body: String(item.body || ""),
          icon: GUIDE_ICON,
          badge: GUIDE_ICON,
          tag: String(item.id),
          dir: "rtl",
          lang: "ar",
          data: { url: guideAlertUrl(item.url) }
        });
      } catch (_) { /* الإشعارات غير مسموحة */ }
      seen.add(String(item.id));
    }
  }
  data.items.forEach((item) => {
    if (item && item.id) seen.add(String(item.id));
  });
  await writeGuideState({ version: version, seen: Array.from(seen) });
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "NILEIN_GUIDE_SYNC_STATE" && data.state && typeof data.state === "object") {
    const seen = Array.isArray(data.state.seen) ? data.state.seen.filter((v) => typeof v === "string") : [];
    event.waitUntil(writeGuideState({ version: String(data.state.version || ""), seen: seen }));
  } else if (data.type === "NILEIN_GUIDE_CHECK") {
    event.waitUntil(checkGuideAlerts());
  }
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "nilein-guide-alerts") event.waitUntil(checkGuideAlerts());
});

self.addEventListener("sync", (event) => {
  if (event.tag === "nilein-guide-alerts") event.waitUntil(checkGuideAlerts());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { title: "تحديث في دليل الطالب", body: event.data ? event.data.text() : "" };
  }
  const title = String((payload && payload.title) || "تحديث في دليل الطالب");
  const options = {
    body: String((payload && payload.body) || ""),
    icon: GUIDE_ICON,
    badge: GUIDE_ICON,
    tag: String((payload && payload.tag) || "nilein-guide-push"),
    dir: "rtl",
    lang: "ar",
    data: { url: guideAlertUrl(payload && payload.url) }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  if (notification) notification.close();
  let target = guideAlertUrl(notification && notification.data && notification.data.url);
  try {
    const parsed = new URL(target, self.location.origin);
    target = parsed.origin === self.location.origin ? parsed.pathname + parsed.search + parsed.hash : "/guide.html";
  } catch (_) {
    target = "/guide.html";
  }
  const full = self.location.origin + target;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      try {
        const url = new URL(client.url);
        if (url.origin === self.location.origin && url.pathname === "/guide.html") {
          await client.focus();
          client.postMessage({ type: "NILEIN_GUIDE_OPEN", url: target });
          return;
        }
      } catch (_) { /* تجاهل */ }
    }
    if (self.clients.openWindow) await self.clients.openWindow(full);
  })());
});
