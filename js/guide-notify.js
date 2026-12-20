/* ============================================================
   NILEIN — إشعارات وتنبيهات دليل الطالب (v70)
   - اشتراك عبر Notification API + Service Worker
   - فحص guide-alerts.json دورياً أثناء فتح الصفحة
   - دعم Periodic Background Sync عند توفره + دعم push المستقبلي
   - يعتمد كلياً على DOM API (textContent) بلا HTML ديناميكي.
   ============================================================ */
(() => {
  "use strict";

  const ALERTS_URL = "/guide-alerts.json";
  const STORAGE_FLAG = "nilein-guide-notify";
  const STORAGE_STATE = "nilein-guide-alerts-state";
  const STORAGE_CACHE = "nilein-guide-alerts-cache";
  const PERIODIC_TAG = "nilein-guide-alerts";
  const POLL_MS = 60000;
  const ICON = "/assets/icon-192.png";

  const supported = typeof window !== "undefined" && "Notification" in window;
  const roots = [];
  let alertsData = null;
  let pollTimer = null;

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

  function effectiveState() {
    const p = permission();
    if (p === "unsupported") return "unsupported";
    if (wantsNotifications() && p === "granted") return "on";
    if (p === "denied") return "denied";
    return "off";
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
      new Promise((resolve) => setTimeout(() => resolve(null), timeout || 2500))
    ]);
  }

  async function showNotification(title, options) {
    const opts = Object.assign(
      { icon: ICON, badge: ICON, dir: "rtl", lang: "ar", data: { url: "/guide.html" } },
      options || {}
    );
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
    on: "ستصلك تنبيهات فورية عند أي تغيير في دليل الطالب: المواعيد والجداول والرسوم والخدمات والتنبيهات المهمة.",
    off: "فعّل الإشعارات ليصلك تنبيه فوري عند كل تغيير في هذا القسم، ويمكنك إيقافها في أي وقت.",
    denied: "الإشعارات محظورة من إعدادات المتصفح. افتح إعدادات الموقع واسمح بالإشعارات ثم أعد المحاولة.",
    unsupported: "هذا المتصفح لا يدعم إشعارات الويب. تابع آخر تحديثات الدليل من القائمة أدناه."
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
    on: "تعمل الإشعارات أثناء فتح الموقع، ومع تطبيق مثبّت قد يفحص المتصفح التحديثات دورياً في الخلفية عند دعم الجهاز.",
    off: "لا نطلب الإذن إلا عند ضغطك على زر التفعيل، ويمكنك إلغاء الاشتراك في أي وقت.",
    denied: "بعد السماح بالإشعارات من إعدادات الموقع في المتصفح، اضغط «إعادة المحاولة».",
    unsupported: "يمكنك متابعة آخر تحديثات الدليل من القائمة أدناه أو من صفحة التحديثات."
  };

  function updateRoot(root) {
    const state = effectiveState();
    const compact = root.dataset.guideNotify === "compact";
    root.dataset.notifyState = state;
    const status = root.querySelector("[data-notify-status]");
    if (status) status.textContent = STATUS_LABEL[state] || "";
    const desc = root.querySelector("[data-notify-desc]");
    if (desc) desc.textContent = DESCRIPTION[state] || "";
    const toggle = root.querySelector("[data-notify-toggle]");
    if (toggle) {
      const labels = compact ? ACTION_LABEL_COMPACT : ACTION_LABEL;
      toggle.textContent = labels[state] || "";
      toggle.disabled = state === "unsupported";
      toggle.setAttribute("aria-pressed", String(state === "on"));
    }
    const test = root.querySelector("[data-notify-test]");
    if (test) test.hidden = state !== "on";
    const note = root.querySelector("[data-notify-note]");
    if (note) note.textContent = NOTE_TEXT[state] || "";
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
        append(body, el("strong", null, item.title || ""), el("p", null, item.body || ""));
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

  function buildFull(root) {
    const card = el("div", "ng-notify");
    const main = el("div", "ng-notify-main");
    const ico = el("span", "ng-notify-ico", "🔔");
    ico.setAttribute("aria-hidden", "true");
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

    const note = el("p", "ng-notify-note", "");
    note.dataset.notifyNote = "";

    const alerts = el("div", "ng-alerts");
    const list = el("ul", "ng-alert-list");
    list.dataset.alertList = "";
    list.setAttribute("aria-live", "polite");
    append(alerts, el("h4", null, "آخر تحديثات الدليل"), list);

    append(card, main, actions, note, alerts);
    root.replaceChildren(card);
  }

  function buildCompact(root) {
    const bar = el("div", "ng-notify-bar");
    const ico = el("span", "ng-notify-bar-ico", "🔔");
    ico.setAttribute("aria-hidden", "true");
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

  async function subscribe() {
    const current = permission();
    if (current === "unsupported") {
      toast("هذا المتصفح لا يدعم الإشعارات");
      return;
    }
    let result = current;
    if (current !== "granted") {
      try {
        result = await Notification.requestPermission();
      } catch (_) {
        result = permission();
      }
    }
    if (result !== "granted") {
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
    updateAll();
    registerPeriodicSync();
    const shown = await showNotification("تم تفعيل إشعارات دليل الطالب", {
      body: "سنرسل لك تنبيهاً فور كل تغيير في المواعيد والجداول والخدمات.",
      tag: "nilein-guide-welcome",
      data: { url: "/guide.html#notify" }
    });
    toast(shown ? "تم تفعيل إشعارات دليل الطالب ✓" : "تم التفعيل؛ ستظهر التنبيهات داخل الصفحة");
  }

  async function unsubscribe() {
    storageRemove(STORAGE_FLAG);
    await unregisterPeriodicSync();
    updateAll();
    toast("تم إيقاف إشعارات دليل الطالب");
  }

  async function sendTest() {
    if (effectiveState() !== "on") {
      toast("فعّل الإشعارات أولاً");
      return;
    }
    const shown = await showNotification("تنبيه تجريبي — دليل الطالب", {
      body: "هكذا سيصلك تنبيه عند أي تغيير في المواعيد أو الجداول أو الخدمات.",
      tag: "nilein-guide-test",
      data: { url: "/guide.html" }
    });
    toast(shown ? "أُرسل التنبيه التجريبي" : "تعذّر عرض التنبيه على هذا الجهاز");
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
      for (const item of fresh.slice(0, 3)) {
        await showNotification(String(item.title || "تحديث في دليل الطالب"), {
          body: String(item.body || ""),
          tag: String(item.id),
          data: { url: safeAlertUrl(item.url) || "/guide.html" }
        });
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
    version: "70",
    refresh: () => checkForUpdates(true),
    getState: effectiveState,
    getAlerts: () => alertsData
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
