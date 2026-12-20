/* ============================================================
   NILEIN — إشعارات وتنبيهات دليل الطالب (v71)
   - Web Push حقيقي عبر PushManager + Service Worker + VAPID
   - حفظ الاشتراك في Supabase عبر دالة RPC محمية (guide_push_subscribe)
   - تنبيهات فورية حتى لو كان الموقع مغلقاً، مع موضوعات قابلة للاختيار
   - فحص guide-alerts.json دورياً كبديل محلي أثناء فتح الصفحة
   - يعتمد كلياً على DOM API (textContent) بلا HTML ديناميكي.
   ============================================================ */
(() => {
  "use strict";

  const ALERTS_URL = "/guide-alerts.json";
  const CONFIG_URL = "/push-config.json";
  const STORAGE_FLAG = "nilein-guide-notify";
  const STORAGE_STATE = "nilein-guide-alerts-state";
  const STORAGE_CACHE = "nilein-guide-alerts-cache";
  const STORAGE_TOPICS = "nilein-guide-notify-topics";
  const PERIODIC_TAG = "nilein-guide-alerts";
  const POLL_MS = 60000;
  const ICON = "/assets/icon-192.png";
  const BADGE = "/assets/notify-badge.png";
  const DEFAULT_TOPICS = ["schedules", "results", "services"];

  const supported = typeof window !== "undefined" && "Notification" in window;
  const roots = [];
  let alertsData = null;
  let pollTimer = null;
  let pushConfig = null;
  let pushState = "off";
  let pushEndpoint = "";
  let busy = false;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function append(parent, ...children) {
    children.forEach((child) => {
      if (child === undefined || child === null || child === false) return;
      if (Array.isArray(child)) {
        child.forEach((c) => append(parent, c));
        return;
      }
      parent.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return parent;
  }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) { /* التخزين غير متاح */ }
  }
  function storageRemove(key) {
    try { window.localStorage.removeItem(key); } catch (_) { /* التخزين غير متاح */ }
  }

  function toast(message) {
    if (window.NILEIN_TOAST && typeof window.NILEIN_TOAST === "function") {
      window.NILEIN_TOAST(message);
      return;
    }
    const shell = window.NileinShell;
    if (shell && typeof shell.toast === "function") {
      shell.toast(message);
      return;
    }
    const existing = document.getElementById("toast");
    if (existing) {
      existing.textContent = message;
      existing.classList.add("show");
      clearTimeout(toast.t);
      toast.t = setTimeout(() => existing.classList.remove("show"), 2400);
    }
  }

  function wantsNotifications() {
    return storageGet(STORAGE_FLAG) === "1";
  }

  function permission() {
    if (!supported) return "unsupported";
    try { return Notification.permission || "default"; } catch (_) { return "default"; }
  }

  function pushSupported() {
    return supported && typeof navigator !== "undefined" &&
      "serviceWorker" in navigator && "PushManager" in window;
  }

  function pushEnabled() {
    return Boolean(pushConfig && pushConfig.enabled && pushConfig.vapidPublicKey &&
      pushConfig.functionUrl && pushConfig.supabaseUrl && pushConfig.supabaseKey);
  }

  function effectiveState() {
    const p = permission();
    if (p === "unsupported") return "unsupported";
    if (wantsNotifications() && p === "granted") return "on";
    if (p === "denied") return "denied";
    return "off";
  }

  function getTopics() {
    const raw = storageGet(STORAGE_TOPICS);
    if (!raw) return DEFAULT_TOPICS.slice();
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean = parsed.filter((t) => DEFAULT_TOPICS.includes(t));
        if (clean.length) return Array.from(new Set(clean));
        if (parsed.length === 0) return [];
      }
    } catch (_) { /* تجاهل */ }
    return DEFAULT_TOPICS.slice();
  }

  function setTopics(topics) {
    const clean = Array.from(new Set((topics || []).filter((t) => DEFAULT_TOPICS.includes(t))));
    storageSet(STORAGE_TOPICS, JSON.stringify(clean));
    return clean;
  }

  function readAlertsState() {
    const raw = storageGet(STORAGE_STATE);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return {
        version: String(parsed.version || ""),
        ids: Array.isArray(parsed.ids) ? parsed.ids.filter((v) => typeof v === "string") : []
      };
    } catch (_) {
      return null;
    }
  }

  function writeAlertsState(state) {
    storageSet(STORAGE_STATE, JSON.stringify({
      version: String((state && state.version) || ""),
      ids: Array.isArray(state && state.ids) ? state.ids.slice(-60) : []
    }));
  }

  function safeAlertUrl(raw) {
    const value = String(raw || "").trim();
    if (value === "/" || /^\/[^/]/.test(value)) return value;
    if (/^https:\/\//i.test(value)) return value;
    return "";
  }

  function b64urlToUint8Array(value) {
    const s = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
    const bin = atob(s + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function loadPushConfig() {
    if (pushConfig) return pushConfig;
    try {
      const response = await fetch(CONFIG_URL, { cache: "no-store" });
      if (!response.ok) return null;
      const data = await response.json();
      if (data && typeof data === "object") pushConfig = data;
    } catch (_) { /* الإعداد غير متاح */ }
    return pushConfig;
  }

  async function fetchAlerts() {
    try {
      const response = await fetch(ALERTS_URL, { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        if (data && Array.isArray(data.items)) {
          alertsData = data;
          storageSet(STORAGE_CACHE, JSON.stringify(data));
          return data;
        }
      }
    } catch (_) { /* نجرب النسخة المحفوظة */ }
    if (alertsData) return alertsData;
    const cached = storageGet(STORAGE_CACHE);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.items)) {
          alertsData = parsed;
          return parsed;
        }
      } catch (_) { /* تجاهل */ }
    }
    return null;
  }

  function swReady(timeout) {
    if (!("serviceWorker" in navigator)) return Promise.resolve(null);
    return Promise.race([
      navigator.serviceWorker.ready.catch(() => null),
      new Promise((resolve) => setTimeout(() => resolve(null), timeout || 3000))
    ]);
  }

  async function supabaseRpc(name, payload) {
    const config = pushConfig;
    if (!config || !config.supabaseUrl || !config.supabaseKey) throw new Error("push_config_missing");
    const base = String(config.supabaseUrl).replace(/\/+$/, "");
    const key = String(config.supabaseKey);
    const response = await fetch(`${base}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": key,
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify(payload || {})
    });
    if (!response.ok) throw new Error(`rpc_${response.status}`);
    try { return await response.json(); } catch (_) { return null; }
  }

  async function getPushSubscription() {
    if (!pushSupported()) return null;
    const ready = await swReady(3000);
    if (!ready || !ready.pushManager) return null;
    try { return await ready.pushManager.getSubscription(); } catch (_) { return null; }
  }

  function subscriptionPayload(sub) {
    const json = sub && typeof sub.toJSON === "function" ? sub.toJSON() : {};
    const keys = (json && json.keys) || {};
    if (!json || !json.endpoint || !keys.p256dh || !keys.auth) return null;
    return { endpoint: json.endpoint, p256dh: keys.p256dh, auth: keys.auth };
  }

  async function saveSubscriptionToBackend(sub) {
    const data = subscriptionPayload(sub);
    if (!data) throw new Error("invalid_subscription");
    await supabaseRpc("guide_push_subscribe", {
      p_endpoint: data.endpoint,
      p_p256dh: data.p256dh,
      p_auth: data.auth,
      p_topics: getTopics(),
      p_user_agent: String(navigator.userAgent || "").slice(0, 280)
    });
    return data.endpoint;
  }

  async function removeSubscriptionFromBackend(endpoint) {
    if (!endpoint || !pushEnabled()) return;
    try { await supabaseRpc("guide_push_unsubscribe", { p_endpoint: endpoint }); } catch (_) { /* سيزيله الخادم لاحقاً */ }
  }

  async function ensurePushSubscription() {
    if (!pushEnabled() || !pushSupported()) return { ok: false, reason: "unsupported" };
    const ready = await swReady(4000);
    if (!ready || !ready.pushManager) return { ok: false, reason: "unsupported" };
    let sub = null;
    try { sub = await ready.pushManager.getSubscription(); } catch (_) { sub = null; }
    if (!sub) {
      try {
        sub = await ready.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64urlToUint8Array(pushConfig.vapidPublicKey)
        });
      } catch (error) {
        const name = String(error && error.name || "");
        return { ok: false, reason: name === "NotAllowedError" ? "denied" : "subscribe_failed" };
      }
    }
    pushEndpoint = sub.endpoint;
    try {
      await saveSubscriptionToBackend(sub);
      pushState = "subscribed";
      return { ok: true, sub };
    } catch (_) {
      pushState = "local";
      return { ok: false, reason: "backend", sub };
    }
  }

  async function refreshPushState() {
    const current = effectiveState();
    if (current === "unsupported") { pushState = "unsupported"; return; }
    if (current === "denied") { pushState = "denied"; return; }
    if (current !== "on") { pushState = "off"; return; }
    if (!pushEnabled() || !pushSupported()) { pushState = "local"; return; }
    const existing = await getPushSubscription();
    if (existing) {
      pushEndpoint = existing.endpoint;
      pushState = "subscribed";
    } else {
      pushState = "local";
    }
  }

  function notificationOptions(options) {
    const opts = Object.assign(
      {
        icon: ICON,
        badge: BADGE,
        dir: "rtl",
        lang: "ar",
        data: { url: "/guide.html#notify" },
        actions: [
          { action: "open", title: "عرض التفاصيل" },
          { action: "dismiss", title: "لاحقاً" }
        ]
      },
      options || {}
    );
    return opts;
  }

  async function showNotification(title, options) {
    const opts = notificationOptions(options);
    const ready = await swReady(2500);
    if (ready && typeof ready.showNotification === "function") {
      try {
        await ready.showNotification(title, opts);
        return true;
      } catch (_) { /* نجرب Notification مباشرة */ }
    }
    try {
      if (supported && Notification.permission === "granted") {
        new Notification(title, opts);
        return true;
      }
    } catch (_) { /* غير مدعوم */ }
    return false;
  }

  function syncStateToSW(data, state) {
    if (!("serviceWorker" in navigator)) return;
    const payload = state || {
      version: String((data && data.version) || ""),
      seen: ((data && data.items) || []).map((item) => item && item.id).filter(Boolean)
    };
    swReady(2500).then((reg) => {
      const worker = reg && (reg.active || reg.waiting || reg.installing);
      if (worker) worker.postMessage({ type: "NILEIN_GUIDE_SYNC_STATE", state: payload });
    }).catch(() => {});
  }

  async function registerPeriodicSync() {
    try {
      const reg = await swReady(2000);
      if (!reg || !reg.periodicSync) return;
      if (navigator.permissions && navigator.permissions.query) {
        try {
          const status = await navigator.permissions.query({ name: "periodic-background-sync" });
          if (status && status.state && status.state !== "granted") return;
        } catch (_) { /* بعض المتصفحات لا تدعم الاستعلام */ }
      }
      await reg.periodicSync.register(PERIODIC_TAG, { minInterval: 15 * 60 * 1000 });
    } catch (_) { /* الفحص الدوري غير متاح */ }
  }

  async function unregisterPeriodicSync() {
    try {
      const reg = await swReady(1500);
      if (reg && reg.periodicSync && typeof reg.periodicSync.unregister === "function") {
        await reg.periodicSync.unregister(PERIODIC_TAG);
      }
    } catch (_) { /* تجاهل */ }
  }

  const STATUS_LABEL = {
    on: "مفعّلة ✓",
    off: "غير مفعّلة",
    denied: "الإذن مرفوض",
    unsupported: "غير مدعوم"
  };
  const DESCRIPTION = {
    on: "ستصلك تنبيهات فورية عند أي تغيير في دليل الطالب: المواعيد والجداول والنتائج والخدمات، حتى لو كان الموقع مغلقاً.",
    off: "فعّل الإشعارات ليصلك تنبيه فوري عند كل تغيير في هذا القسم، ويمكنك اختيار أنواع التنبيهات وإيقافها في أي وقت.",
    denied: "الإشعارات محظورة من إعدادات المتصفح. افتح إعدادات الموقع واسمح بالإشعارات ثم أعد المحاولة.",
    unsupported: "هذا المتصفح لا يدعم إشعارات الويب. تابع آخر تحديثات الدليل من القائمة أدناه."
  };
  const COMPACT_DESC = {
    onPush: "إشعارات فورية مفعّلة (Web Push) — تصلك حتى مع إغلاق الموقع",
    onLocal: "مفعّلة أثناء فتح الموقع — الإشعارات الفورية غير متاحة حالياً",
    onPending: "جارٍ تفعيل الإشعارات الفورية…",
    off: "تنبيه فوري عند كل تغيير في الدليل",
    denied: "الإشعارات محظورة من إعدادات المتصفح",
    unsupported: "هذا المتصفح لا يدعم الإشعارات"
  };
  const PUSH_LINE = {
    subscribed: "الإشعارات الفورية (Web Push) مفعّلة: تصلك التنبيهات حتى لو كان الموقع مغلقاً، حسب الأنواع المختارة أدناه.",
    local: "الإشعارات المحلية مفعّلة فقط: تصلك أثناء فتح الموقع أو التطبيق. الإشعارات الفورية غير متاحة على هذا الجهاز أو المتصفح.",
    pending: "جارٍ تفعيل الإشعارات الفورية مع خدمة Push المشفّرة…",
    unsupported: "هذا المتصفح لا يدعم الإشعارات الفورية في الخلفية. يمكنك متابعة التنبيهات أثناء فتح الصفحة.",
    denied: "الإشعارات محظورة من إعدادات المتصفح؛ اسمح بها ثم أعد المحاولة.",
    off: "عند التفعيل تُرسل التنبيهات عبر خدمة Push آمنة ومشفّرة، ولا نحفظ سوى بيانات اشتراك المتصفح.",
    backend: "تعذّر حفظ الاشتراك على الخادم حالياً؛ ستصلك التنبيهات أثناء فتح الموقع فقط، وسنعيد المحاولة تلقائياً."
  };
  const ACTION_LABEL = {
    on: "إيقاف الإشعارات",
    off: "فعّل إشعارات الدليل",
    denied: "إعادة المحاولة",
    unsupported: "الإشعارات غير مدعومة"
  };
  const ACTION_LABEL_COMPACT = {
    on: "مفعّل ✓",
    off: "فعّل الإشعارات",
    denied: "محظورة",
    unsupported: "غير مدعوم"
  };
  const NOTE_TEXT = {
    on: "يمكنك اختيار أنواع التنبيهات وإيقافها في أي وقت من هذه الصفحة، والتنبيه الفوري يعمل حتى لو كان الموقع مغلقاً (Web Push).",
    off: "لا نطلب الإذن إلا عند ضغطك على زر التفعيل، ويمكنك إلغاء الاشتراك في أي وقت.",
    denied: "بعد السماح بالإشعارات من إعدادات الموقع في المتصفح، اضغط «إعادة المحاولة».",
    unsupported: "يمكنك متابعة آخر تحديثات الدليل من القائمة أدناه أو من صفحة التحديثات."
  };

  function compactDescription(state) {
    if (state !== "on") return COMPACT_DESC[state] || "";
    if (pushState === "subscribed") return COMPACT_DESC.onPush;
    if (pushState === "pending") return COMPACT_DESC.onPending;
    return COMPACT_DESC.onLocal;
  }

  function updateRoot(root) {
    const state = effectiveState();
    const compact = root.dataset.guideNotify === "compact";
    root.dataset.notifyState = state;
    root.dataset.pushState = pushState;
    const status = root.querySelector("[data-notify-status]");
    if (status) status.textContent = STATUS_LABEL[state] || "";
    const desc = root.querySelector("[data-notify-desc]");
    if (desc) desc.textContent = compact ? compactDescription(state) : (DESCRIPTION[state] || "");
    const toggle = root.querySelector("[data-notify-toggle]");
    if (toggle) {
      const labels = compact ? ACTION_LABEL_COMPACT : ACTION_LABEL;
      toggle.textContent = busy ? "جارٍ التفعيل…" : (labels[state] || "");
      toggle.disabled = busy || state === "unsupported";
      toggle.setAttribute("aria-pressed", String(state === "on"));
    }
    const test = root.querySelector("[data-notify-test]");
    if (test) {
      test.hidden = state !== "on";
      test.disabled = busy;
    }
    const note = root.querySelector("[data-notify-note]");
    if (note) note.textContent = NOTE_TEXT[state] || "";
    const pushLine = root.querySelector("[data-notify-push]");
    if (pushLine) {
      const key = state === "on" && pushState === "off" ? "pending" : pushState;
      pushLine.textContent = PUSH_LINE[key] || PUSH_LINE.off;
    }
    const topics = root.querySelectorAll("input[data-notify-topic]");
    if (topics.length) {
      const selected = getTopics();
      topics.forEach((box) => {
        box.checked = selected.includes(box.value);
        box.disabled = state === "unsupported" || state === "denied" || busy;
      });
    }
  }

  function updateAll() {
    roots.forEach(updateRoot);
  }

  function renderAlerts(data) {
    const items = data && Array.isArray(data.items) ? data.items : [];
    roots.forEach((root) => {
      const list = root.querySelector("[data-alert-list]");
      if (!list) return;
      if (!items.length) {
        list.replaceChildren(el("li", "ng-alert-empty", "لا توجد تحديثات منشورة بعد."));
        return;
      }
      const frag = document.createDocumentFragment();
      items.slice(0, 4).forEach((item) => {
        if (!item) return;
        const li = el("li", "ng-alert-item");
        const date = el("span", "ng-alert-date", item.date || "");
        const body = el("div", "ng-alert-body");
        const title = el("strong", null, item.title || "");
        if (item.urgent === true) {
          const urgent = el("span", "ng-alert-urgent", "مهم");
          append(title, " ", urgent);
        }
        append(body, title, el("p", null, item.body || ""));
        const url = safeAlertUrl(item.url);
        if (url) {
          const link = el("a", "ng-alert-link", "عرض ←");
          link.href = url;
          if (/^https?:/i.test(url)) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
          }
          body.appendChild(link);
        }
        append(li, date, body);
        frag.appendChild(li);
      });
      list.replaceChildren(frag);
    });
  }

  function buildTopics() {
    const fieldset = el("fieldset", "ng-topics");
    fieldset.appendChild(el("legend", "ng-topics-title", "أنواع التنبيهات التي تصلك"));
    const wrap = el("div", "ng-topics-grid");
    const labels = {
      schedules: "المواعيد والجداول",
      results: "النتائج",
      services: "الخدمات والإجراءات"
    };
    DEFAULT_TOPICS.forEach((topic) => {
      const label = el("label", "ng-topic");
      const box = el("input");
      box.type = "checkbox";
      box.value = topic;
      box.dataset.notifyTopic = topic;
      box.checked = getTopics().includes(topic);
      append(label, box, el("span", "ng-topic-label", labels[topic] || topic));
      wrap.appendChild(label);
    });
    fieldset.appendChild(wrap);
    fieldset.appendChild(el("p", "ng-topics-hint", "اختر ما يهمك؛ تُطبَّق هذه الأنواع على الإشعارات الفورية (Web Push)."));
    return fieldset;
  }

  function buildFull(root) {
    const card = el("div", "ng-notify");
    const main = el("div", "ng-notify-main");
    const ico = el("span", "ng-notify-ico", "🔔");
    ico.setAttribute("aria-hidden", "true");
    const img = el("img");
    img.src = ICON;
    img.alt = "";
    img.width = 30;
    img.height = 30;
    img.loading = "lazy";
    img.decoding = "async";
    ico.replaceChildren(img);
    const copy = el("div", "ng-notify-copy");
    const head = el("div", "ng-notify-head");
    const status = el("span", "ng-notify-status", "");
    status.dataset.notifyStatus = "";
    append(head, el("h3", null, "تنبيهات التغييرات في الدليل"), status);
    const desc = el("p", "ng-notify-desc", "");
    desc.dataset.notifyDesc = "";
    append(copy, head, desc);
    append(main, ico, copy);

    const actions = el("div", "ng-notify-actions");
    const toggle = el("button", "button button-primary button-sm ng-notify-toggle", "");
    toggle.type = "button";
    toggle.dataset.notifyToggle = "";
    const test = el("button", "ng-notify-test", "إرسال تنبيه تجريبي");
    test.type = "button";
    test.dataset.notifyTest = "";
    test.hidden = true;
    append(actions, toggle, test);

    const pushLine = el("p", "ng-push-line", "");
    pushLine.dataset.notifyPush = "";
    pushLine.setAttribute("aria-live", "polite");
    const note = el("p", "ng-notify-note", "");
    note.dataset.notifyNote = "";

    const alerts = el("div", "ng-alerts");
    const list = el("ul", "ng-alert-list");
    list.dataset.alertList = "";
    list.setAttribute("aria-live", "polite");
    append(alerts, el("h4", null, "آخر تحديثات الدليل"), list);

    append(card, main, actions, pushLine, buildTopics(), note, alerts);
    root.replaceChildren(card);
  }

  function buildCompact(root) {
    const bar = el("div", "ng-notify-bar");
    const ico = el("span", "ng-notify-bar-ico", "");
    ico.setAttribute("aria-hidden", "true");
    const img = el("img");
    img.src = ICON;
    img.alt = "";
    img.width = 26;
    img.height = 26;
    img.loading = "lazy";
    img.decoding = "async";
    ico.replaceChildren(img);
    const copy = el("div", "ng-notify-bar-copy");
    const desc = el("small", null, "");
    desc.dataset.notifyDesc = "";
    append(copy, el("strong", null, "إشعارات دليل الطالب"), desc);
    const toggle = el("button", "ng-notify-toggle ng-notify-toggle--sm", "");
    toggle.type = "button";
    toggle.dataset.notifyToggle = "";
    const more = el("a", "ng-inline-link ng-notify-more", "التفاصيل ←");
    more.href = "guide.html#notify";
    append(bar, ico, copy, toggle, more);
    root.replaceChildren(bar);
  }

  async function syncSubscriptionInBackground() {
    if (!pushEnabled() || !pushSupported()) return;
    if (effectiveState() !== "on") return;
    try {
      const result = await ensurePushSubscription();
      if (!result.ok) pushState = result.reason === "unsupported" ? "local" : (result.reason === "backend" ? "backend" : pushState);
    } catch (_) {
      pushState = "local";
    }
    updateAll();
  }

  async function subscribe() {
    if (busy) return;
    const current = permission();
    if (current === "unsupported") {
      toast("هذا المتصفح لا يدعم الإشعارات");
      return;
    }
    busy = true;
    updateAll();
    let result = current;
    if (current !== "granted") {
      try {
        result = await Notification.requestPermission();
      } catch (_) {
        result = permission();
      }
    }
    if (result !== "granted") {
      busy = false;
      await refreshPushState();
      updateAll();
      toast(result === "denied" ? "الإشعارات محظورة من إعدادات المتصفح" : "لم يتم السماح بالإشعارات");
      return;
    }
    storageSet(STORAGE_FLAG, "1");
    const data = await fetchAlerts();
    if (data) {
      alertsData = data;
      const state = {
        version: String(data.version || ""),
        ids: (data.items || []).map((item) => item && item.id).filter(Boolean)
      };
      writeAlertsState(state);
      syncStateToSW(data, { version: state.version, seen: state.ids });
      renderAlerts(data);
    }

    let pushResult = { ok: false, reason: "unsupported" };
    if (pushEnabled() && pushSupported()) {
      pushState = "pending";
      updateAll();
      await loadPushConfig();
      pushResult = await ensurePushSubscription();
      if (!pushResult.ok) {
        pushState = pushResult.reason === "denied" ? "denied" : (pushResult.reason === "backend" ? "backend" : "local");
      } else {
        pushState = "subscribed";
      }
    } else {
      pushState = "local";
    }
    busy = false;
    updateAll();
    registerPeriodicSync();

    const title = "تم تفعيل إشعارات دليل الطالب";
    const body = pushResult.ok
      ? "ستصلك تنبيهات فورية (Web Push) عند كل تغيير في المواعيد والجداول والنتائج والخدمات، حتى لو كان الموقع مغلقاً."
      : "ستصلك التنبيهات أثناء فتح الموقع أو التطبيق. لتفعيل الإشعارات الفورية تأكد من السماح بها وتثبيت التطبيق.";
    const shown = await showNotification(title, {
      body,
      tag: "nilein-guide-welcome",
      data: { url: "/guide.html#notify" }
    });
    if (pushResult.ok) toast("تم تفعيل الإشعارات الفورية ✓");
    else if (pushResult.reason === "backend") toast("تم التفعيل محلياً؛ تعذّر حفظ الاشتراك على الخادم حالياً");
    else toast(shown ? "تم تفعيل إشعارات دليل الطالب ✓" : "تم التفعيل؛ ستظهر التنبيهات داخل الصفحة");
  }

  async function unsubscribe() {
    if (busy) return;
    busy = true;
    updateAll();
    try {
      const existing = await getPushSubscription();
      if (existing) {
        const endpoint = existing.endpoint;
        try { await existing.unsubscribe(); } catch (_) { /* تجاهل */ }
        await removeSubscriptionFromBackend(endpoint);
      }
    } catch (_) { /* تجاهل */ }
    pushEndpoint = "";
    pushState = "off";
    storageRemove(STORAGE_FLAG);
    await unregisterPeriodicSync();
    busy = false;
    updateAll();
    toast("تم إيقاف إشعارات دليل الطالب");
  }

  async function requestTestPush() {
    const config = pushConfig;
    if (!config || !config.functionUrl || !pushEndpoint) return { ok: false };
    try {
      const response = await fetch(config.functionUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", endpoint: pushEndpoint })
      });
      let data = null;
      try { data = await response.json(); } catch (_) { data = null; }
      if (response.ok && data && data.ok) return { ok: true };
      return { ok: false, error: (data && data.error) || `http_${response.status}` };
    } catch (_) {
      return { ok: false, error: "network" };
    }
  }

  async function sendTest() {
    if (effectiveState() !== "on") {
      toast("فعّل الإشعارات أولاً");
      return;
    }
    if (pushState === "subscribed" && pushEndpoint && pushEnabled()) {
      toast("جارٍ إرسال التنبيه التجريبي…");
      let result = await requestTestPush();
      if (!result.ok && result.error === "not_subscribed") {
        const resync = await ensurePushSubscription();
        if (resync.ok) result = await requestTestPush();
      }
      if (result.ok) {
        toast("أُرسل تنبيه تجريبي عبر الإشعارات الفورية — تفقّد شريط الإشعارات");
        return;
      }
      if (result.error === "rate_limited") {
        toast("أُرسل تنبيه تجريبي قبل قليل؛ انتظر نصف دقيقة ثم أعد المحاولة");
        return;
      }
      /* نجرب التنبيه المحلي كبديل */
    }
    const shown = await showNotification("تنبيه تجريبي — دليل الطالب", {
      body: "هكذا سيصلك تنبيه عند أي تغيير في المواعيد أو الجداول أو الخدمات.",
      tag: "nilein-guide-test",
      data: { url: "/guide.html#notify" }
    });
    toast(shown ? "أُرسل التنبيه التجريبي" : "تعذّر عرض التنبيه على هذا الجهاز");
  }

  async function onTopicsChanged(root, changedBox) {
    const boxes = Array.from(root.querySelectorAll("input[data-notify-topic]"));
    if (!boxes.length) return;
    let selected = boxes.filter((box) => box.checked).map((box) => box.value);
    if (!selected.length) {
      if (changedBox) changedBox.checked = true;
      selected = boxes.filter((box) => box.checked).map((box) => box.value);
      toast("اختر نوعاً واحداً على الأقل من التنبيهات");
      return;
    }
    setTopics(selected);
    if (effectiveState() === "on" && pushSupported() && pushEnabled()) {
      const existing = await getPushSubscription();
      if (existing) {
        try {
          await saveSubscriptionToBackend(existing);
          pushState = "subscribed";
          pushEndpoint = existing.endpoint;
          toast("تم حفظ أنواع التنبيهات");
        } catch (_) {
          pushState = "local";
          toast("تم الحفظ محلياً؛ سيتحدث الاشتراك عند أول اتصال");
        }
      }
    }
    updateAll();
  }

  async function checkForUpdates(notify) {
    const data = await fetchAlerts();
    if (!data) return;
    alertsData = data;
    renderAlerts(data);
    const version = String(data.version || "");
    const items = Array.isArray(data.items) ? data.items : [];
    const state = readAlertsState();
    if (!state) {
      const initial = { version: version, ids: items.map((item) => item && item.id).filter(Boolean) };
      writeAlertsState(initial);
      if (wantsNotifications()) syncStateToSW(data, { version: version, seen: initial.ids });
      return;
    }
    if (state.version === version) return;
    const seen = new Set(Array.isArray(state.ids) ? state.ids : []);
    const fresh = items.filter((item) => item && item.id && !seen.has(item.id));
    if (notify && effectiveState() === "on" && fresh.length) {
      if (pushState !== "subscribed") {
        for (const item of fresh.slice(0, 3)) {
          await showNotification(String(item.title || "تحديث في دليل الطالب"), {
            body: String(item.body || ""),
            tag: String(item.id),
            data: { url: safeAlertUrl(item.url) || "/guide.html" },
            vibrate: item.urgent === true ? [120, 60, 120, 60, 120] : [80, 50, 80]
          });
        }
      }
      toast("جديد في دليل الطالب: " + String(fresh[0].title || ""));
      const latest = document.querySelector("[data-guide-updated]");
      if (latest && data.updatedLabel) latest.textContent = String(data.updatedLabel);
    }
    const nextIds = Array.from(new Set((state.ids || []).concat(items.map((item) => item && item.id).filter(Boolean)))).slice(-60);
    writeAlertsState({ version: version, ids: nextIds });
    syncStateToSW(data, { version: version, seen: nextIds });
  }

  function bindRoot(root) {
    root.addEventListener("click", (event) => {
      const target = event.target && event.target.closest ? event.target.closest("[data-notify-toggle],[data-notify-test]") : null;
      if (!target) return;
      if (target.hasAttribute("data-notify-toggle")) {
        if (effectiveState() === "on") unsubscribe();
        else subscribe();
      } else if (target.hasAttribute("data-notify-test")) {
        sendTest();
      }
    });
    root.addEventListener("change", (event) => {
      const target = event.target;
      if (!target || !target.matches || !target.matches("input[data-notify-topic]")) return;
      onTopicsChanged(root, target);
    });
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") checkForUpdates(true);
    }, POLL_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkForUpdates(true);
    });
    window.addEventListener("online", () => checkForUpdates(true));
  }

  function listenServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.addEventListener("message", (event) => {
      const data = event.data || {};
      if (data.type !== "NILEIN_GUIDE_OPEN" || typeof data.url !== "string") return;
      const hashIndex = data.url.indexOf("#");
      const hash = hashIndex !== -1 ? data.url.slice(hashIndex) : "";
      if (hash && hash.length > 1) {
        try {
          const target = document.querySelector(hash);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
          else location.hash = hash.slice(1);
        } catch (_) { /* تجاهل الهاش غير الصالح */ }
      } else {
        try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (_) { /* تجاهل */ }
      }
      checkForUpdates(true);
    });
  }

  function init() {
    document.querySelectorAll("[data-guide-notify]").forEach((root) => {
      const compact = root.dataset.guideNotify === "compact";
      if (compact) buildCompact(root);
      else buildFull(root);
      roots.push(root);
      bindRoot(root);
      updateRoot(root);
    });
    listenServiceWorker();
    loadPushConfig().then(() => refreshPushState()).then(() => {
      updateAll();
      if (effectiveState() === "on") syncSubscriptionInBackground();
    }).catch(() => {});
    fetchAlerts().then((data) => {
      if (data) {
        alertsData = data;
        renderAlerts(data);
      }
      checkForUpdates(true);
    });
    startPolling();
  }

  window.NileinGuideNotify = {
    version: "71",
    refresh: () => checkForUpdates(true),
    getState: effectiveState,
    getPushState: () => pushState,
    getAlerts: () => alertsData,
    getTopics: () => getTopics()
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
