/* NILEIN PWA service worker — static shell cache, network-first for navigations + JS/CSS, guide alerts */
const VERSION = "nilein-shell-v46";
const CACHE = "nilein-shell-" + VERSION;
const GUIDE_ALERTS_URL = "/guide-alerts.json";
const GUIDE_STATE_CACHE = "nilein-guide-notify-state";
const GUIDE_STATE_KEY = "/__nilein_guide_alert_state__";
const GUIDE_ICON = "/assets/icon-192.png";
const GUIDE_BADGE = "/assets/notify-badge.png";

const SHELL = ["/", "/index.html", "/college.html", "/guide.html", "/guide-alerts.json", "/css/styles.css", "/css/polish.css", "/css/modern.css", "/css/guide.css", "/css/tokens.css", "/css/layout-2026.css", "/js/layout.js", "/js/modern.js", "/js/analytics.js", "/js/brief.js", "/js/challenge.js", "/js/wall.js", "/js/corner.js", "/js/shell.js", "/js/updates.js", "/js/faqs-defaults.js", "/js/guide-data.js", "/js/guide.js", "/js/guide-notify.js", "/js/years.js", "/students.html", "/challenge.html", "/wall.html", "/updates.html", "/library.html", "/years.html", "/contribute.html", "/about.html", "/manifest.json", "/push-config.json", "/assets/notify-badge.png", "/assets/icon-512.png", "/assets/favicon.svg", "/assets/college-commerce.jpg", "/css/design-v2.css", "/css/admin.css", "/css/reset.css", "/js/design-v3.js", "/js/app.js", "/js/footer-ui.js", "/js/leaderboard.js", "/js/challenge-bank.js", "/js/admin-placement.js", "/js/admin-tools.js", "/js/auth-recovery-guard.js", "/js/nilein-contrib.js", "/js/nilein-viewer.js", "/js/supabase-config.js", "/assets/icon-192.png", "/assets/icon-maskable.png", "/fonts/tajawal-400-arabic.woff2", "/fonts/tajawal-700-arabic.woff2", "/fonts/tajawal-800-arabic.woff2", "/fonts/tajawal-400-latin.woff2", "/fonts/tajawal-500-arabic.woff2", "/fonts/tajawal-500-latin.woff2", "/fonts/tajawal-700-latin.woff2", "/fonts/tajawal-800-latin.woff2", "/fonts/plex-400-arabic.woff2", "/fonts/plex-400-latin.woff2", "/fonts/plex-500-arabic.woff2", "/fonts/plex-500-latin.woff2", "/fonts/plex-600-arabic.woff2", "/fonts/plex-600-latin.woff2", "/fonts/plex-700-arabic.woff2", "/fonts/plex-700-latin.woff2", "/fonts/cairo-var-arabic.woff2", "/fonts/cairo-var-latin.woff2", "/fonts/manrope-var-latin.woff2"];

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

function guideNotificationOptions(payload) {
  const data = payload && typeof payload === "object" ? payload : {};
  const urgent = data.urgent === true || data.type === "urgent";
  const options = {
    body: String(data.body || ""),
    icon: GUIDE_ICON,
    badge: GUIDE_BADGE,
    tag: String(data.tag || data.id || "nilein-guide-push"),
    dir: "rtl",
    lang: "ar",
    data: { url: guideAlertUrl(data.url), topic: String(data.topic || "") },
    actions: [
      { action: "open", title: "عرض التفاصيل" },
      { action: "dismiss", title: "لاحقاً" }
    ],
    vibrate: urgent ? [120, 60, 120, 60, 120] : [80, 50, 80]
  };
  if (urgent) options.requireInteraction = true;
  if (data.timestamp) options.timestamp = Number(data.timestamp) || Date.now();
  return options;
}

function b64urlToUint8Array(value) {
  const s = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function fetchPushConfig() {
  try {
    const response = await fetch("/push-config.json", { cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    return data && typeof data === "object" ? data : null;
  } catch (_) {
    return null;
  }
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
        await self.registration.showNotification(
          String(item.title || "تحديث في دليل الطالب"),
          guideNotificationOptions({
            body: String(item.body || ""),
            tag: String(item.id),
            url: guideAlertUrl(item.url),
            topic: item.topic || "",
            urgent: item.urgent === true,
            timestamp: Date.now()
          })
        );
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
  event.waitUntil((async () => {
    let payload = {};
    try {
      payload = event.data ? event.data.json() : {};
    } catch (_) {
      payload = { title: "تحديث في دليل الطالب", body: event.data ? event.data.text() : "" };
    }
    payload = payload && typeof payload === "object" ? payload : {};
    const title = String(payload.title || "تحديث في دليل الطالب");
    try {
      await self.registration.showNotification(title, guideNotificationOptions(payload));
    } catch (_) { /* الإشعارات غير مسموحة */ }
    if (payload.id && payload.type !== "test") {
      try {
        const previous = await readGuideState();
        const seen = new Set(previous && Array.isArray(previous.seen) ? previous.seen : []);
        seen.add(String(payload.id));
        await writeGuideState({
          version: String(payload.version || (previous && previous.version) || ""),
          seen: Array.from(seen)
        });
      } catch (_) { /* تجاهل */ }
    }
  })());
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    const config = await fetchPushConfig();
    if (!config || !config.enabled || !config.vapidPublicKey || !config.supabaseUrl || !config.supabaseKey) return;
    const oldSub = event.oldSubscription || null;
    let sub = event.newSubscription || null;
    if (!sub) {
      sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64urlToUint8Array(config.vapidPublicKey)
      });
    }
    const json = typeof sub.toJSON === "function" ? sub.toJSON() : {};
    const keys = json.keys || {};
    if (!json.endpoint || !keys.p256dh || !keys.auth) return;
    const base = String(config.supabaseUrl).replace(/\/+$/, "");
    const key = String(config.supabaseKey || "");
    await fetch(`${base}/rest/v1/rpc/guide_push_resubscribe`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": key,
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        p_old_endpoint: oldSub && oldSub.endpoint ? oldSub.endpoint : null,
        p_endpoint: json.endpoint,
        p_p256dh: keys.p256dh,
        p_auth: keys.auth
      })
    });
  })().catch(() => {}));
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  if (notification) notification.close();
  if (event.action === "dismiss") return;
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
