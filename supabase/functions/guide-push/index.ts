/* ============================================================
   NILEIN — Guide Web Push Edge Function (Supabase / Deno)
   ------------------------------------------------------------
   Actions (POST JSON):
     { "action": "test", "endpoint": "https://..." }
         يرسل تنبيهاً تجريبياً لاشتراك محفوظ (بحد أقصى كل 30 ثانية).
     { "action": "sync" }  + ترويسة x-guide-push-secret
         يقرأ guide-alerts.json، يقارن مع الحالة المحفوظة، ويرسل
         الجديد فقط إلى المشتركين حسب المواضيع.
     { "action": "status" } + ترويسة x-guide-push-secret
         ملخص سريع للعدّادات وآخر مزامنة.
   Secrets المطلوبة على الدالة:
     GUIDE_VAPID_PUBLIC_KEY, GUIDE_VAPID_PRIVATE_KEY,
     GUIDE_VAPID_SUBJECT (اختياري), GUIDE_PUSH_SECRET
   ============================================================ */

import { sendWebPush } from "./webpush-core.mjs";

const SITE_ORIGIN = "https://acc-batch33.onrender.com";
const ALERTS_URL = Deno.env.get("GUIDE_ALERTS_URL") || `${SITE_ORIGIN}/guide-alerts.json`;
const TOPICS = ["schedules", "results", "services"];
const SEND_CONCURRENCY = 8;
const MAX_NEW_PER_SYNC = 8;
const TEST_COOLDOWN_MS = 30 * 1000;
const MAX_FAILURES = 8;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-guide-push-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400"
};

function env(name, fallback = "") {
  try { return Deno.env.get(name) || fallback; } catch (_) { return fallback; }
}

const SUPABASE_URL = (env("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE_KEY = env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY") || "";
const VAPID = {
  publicKey: env("GUIDE_VAPID_PUBLIC_KEY"),
  privateKey: env("GUIDE_VAPID_PRIVATE_KEY"),
  subject: env("GUIDE_VAPID_SUBJECT", SITE_ORIGIN)
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS
    }
  });
}

function safeEqual(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  let diff = left.length ^ right.length;
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i++) {
    diff |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function hasSecret(req) {
  const expected = env("GUIDE_PUSH_SECRET");
  if (!expected) return false;
  return safeEqual(req.headers.get("x-guide-push-secret") || "", expected);
}

async function rest(path, options = {}) {
  if (!SUPABASE_URL || !SERVICE_KEY) throw new Error("supabase_not_configured");
  const headers = {
    "apikey": SERVICE_KEY,
    "Authorization": `Bearer ${SERVICE_KEY}`,
    "Accept": "application/json"
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.prefer) headers["Prefer"] = options.prefer;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`rest_${response.status}:${text.slice(0, 160)}`);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch (_) { return null; }
}

function inferTopic(item) {
  const explicit = String((item && item.topic) || "").toLowerCase();
  if (TOPICS.includes(explicit)) return explicit;
  const url = String((item && item.url) || "").toLowerCase();
  if (url.includes("#results") || url.includes("results")) return "results";
  if (url.includes("#schedules") || url.includes("#status") || url.includes("schedule") || url.includes("exam")) return "schedules";
  return "services";
}

function subscriptionFrom(row) {
  return { endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth };
}

async function sendToRow(row, payload, options = {}) {
  const result = await sendWebPush(subscriptionFrom(row), payload, VAPID, options);
  const patch = {};
  if (result.ok) {
    patch.failures = 0;
    patch.last_success_at = new Date().toISOString();
  } else if (result.gone) {
    patch.active = false;
    patch.failures = (Number(row.failures) || 0) + 1;
  } else {
    const failures = (Number(row.failures) || 0) + 1;
    patch.failures = failures;
    if (failures >= MAX_FAILURES) patch.active = false;
  }
  return { result, patch };
}

async function patchSubscription(id, patch) {
  if (!id || !patch || !Object.keys(patch).length) return;
  try {
    await rest(`guide_push_subscriptions?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { ...patch, updated_at: new Date().toISOString() },
      prefer: "return=minimal"
    });
  } catch (_) { /* لا نُفشل الإرسال بسبب تحديث العدّاد */ }
}

async function applyOutcomes(outcomes) {
  const merged = new Map();
  for (const outcome of outcomes) {
    if (!outcome || !outcome.id) continue;
    const current = merged.get(outcome.id) || { active: true, failures: 0, last_success_at: null, touched: false };
    const patch = outcome.patch || {};
    if (patch.last_success_at) {
      current.last_success_at = patch.last_success_at;
      current.failures = 0;
    }
    if (patch.active === false) current.active = false;
    if (typeof patch.failures === "number") current.failures = Math.max(current.failures, patch.failures);
    current.touched = true;
    merged.set(outcome.id, current);
  }
  for (const [id, state] of merged) {
    if (!state.touched) continue;
    const patch = {};
    if (state.last_success_at) {
      patch.last_success_at = state.last_success_at;
      patch.failures = state.failures;
    } else {
      patch.failures = state.failures;
      if (state.active === false) patch.active = false;
    }
    await patchSubscription(id, patch);
  }
}

async function runInChunks(items, size, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += size) {
    const chunk = items.slice(i, i + size);
    const settled = await Promise.all(chunk.map((item) => fn(item).catch((error) => ({ error }))));
    results.push(...settled);
  }
  return results;
}

async function handleTest(body) {
  const endpoint = String((body && body.endpoint) || "").trim();
  if (!endpoint || endpoint.length < 20 || endpoint.length > 2048 || !endpoint.startsWith("https://")) {
    return jsonResponse({ ok: false, error: "invalid_endpoint" }, 400);
  }
  if (!VAPID.publicKey || !VAPID.privateKey) {
    return jsonResponse({ ok: false, error: "push_not_configured" }, 503);
  }
  let rows;
  try {
    rows = await rest(
      `guide_push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}` +
      "&select=id,endpoint,p256dh,auth,topics,failures,active,last_test_at&limit=1"
    );
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error && error.message || error).slice(0, 120) }, 500);
  }
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row || row.active === false) {
    return jsonResponse({ ok: false, error: "not_subscribed" }, 404);
  }
  if (row.last_test_at) {
    const elapsed = Date.now() - Date.parse(row.last_test_at);
    if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < TEST_COOLDOWN_MS) {
      return jsonResponse({ ok: false, error: "rate_limited", retryAfterMs: TEST_COOLDOWN_MS - elapsed }, 429);
    }
  }
  const payload = {
    title: "تنبيه تجريبي — دليل الطالب",
    body: "هكذا سيصلك تنبيه فوري عند أي تغيير في المواعيد أو الجداول أو الخدمات، حتى لو كان الموقع مغلقاً.",
    url: "/guide.html#notify",
    tag: "nilein-guide-test",
    type: "test",
    topic: "test",
    timestamp: Date.now()
  };
  const { result, patch } = await sendToRow(row, payload, { ttl: 300, urgency: "high" });
  const now = new Date().toISOString();
  await patchSubscription(row.id, { ...patch, last_test_at: now });
  if (!result.ok) {
    return jsonResponse({ ok: false, error: result.error || "push_failed", status: result.status || 0 }, 502);
  }
  return jsonResponse({ ok: true, sent: 1, status: result.status });
}

async function fetchAlerts() {
  const url = new URL(ALERTS_URL);
  url.searchParams.set("_", String(Date.now()));
  const response = await fetch(url.toString(), {
    cache: "no-store",
    headers: { "Cache-Control": "no-cache" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`alerts_http_${response.status}`);
  const data = await response.json();
  if (!data || !Array.isArray(data.items)) throw new Error("alerts_invalid_shape");
  return data;
}

async function readState() {
  const rows = await rest("guide_push_state?id=eq.1&select=*&limit=1");
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

async function writeState(state) {
  await rest("guide_push_state?on_conflict=id", {
    method: "POST",
    body: [{
      id: 1,
      alerts_version: String(state.alerts_version || ""),
      seen_ids: Array.isArray(state.seen_ids) ? state.seen_ids.slice(-120) : [],
      last_sync_at: state.last_sync_at || new Date().toISOString(),
      last_result: state.last_result || {},
      updated_at: new Date().toISOString()
    }],
    prefer: "resolution=merge-duplicates,return=minimal"
  });
}

function normalizeItem(item) {
  const id = String((item && item.id) || "").trim().slice(0, 120);
  if (!id) return null;
  const rawUrl = String((item && item.url) || "/guide.html").trim();
  const url = rawUrl.startsWith("/") && !rawUrl.startsWith("//") ? rawUrl : "/guide.html";
  return {
    id,
    date: String((item && item.date) || "").slice(0, 40),
    title: String((item && item.title) || "تحديث في دليل الطالب").slice(0, 180),
    body: String((item && item.body) || "").slice(0, 600),
    url,
    urgent: Boolean(item && item.urgent),
    topic: inferTopic(item)
  };
}

function pushTopic(id) {
  const cleaned = String(id || "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 32);
  return cleaned.length ? cleaned : undefined;
}

async function handleSync() {
  if (!VAPID.publicKey || !VAPID.privateKey) {
    return jsonResponse({ ok: false, error: "push_not_configured" }, 503);
  }
  let data;
  try {
    data = await fetchAlerts();
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error && error.message || error).slice(0, 120) }, 502);
  }
  const items = data.items.map(normalizeItem).filter(Boolean);
  const currentIds = items.map((item) => item.id);
  const version = String(data.version || "");
  const now = new Date().toISOString();

  let state;
  try {
    state = await readState();
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error && error.message || error).slice(0, 120) }, 500);
  }

  if (!state) {
    const initial = {
      alerts_version: version,
      seen_ids: currentIds,
      last_sync_at: now,
      last_result: { initialized: true, version, newCount: 0, sent: 0, failed: 0, removed: 0 }
    };
    await writeState(initial);
    return jsonResponse({ ok: true, initialized: true, version, newCount: 0, sent: 0, failed: 0, removed: 0 });
  }

  const seen = new Set(Array.isArray(state.seen_ids) ? state.seen_ids : []);
  const freshAll = items.filter((item) => !seen.has(item.id));
  const fresh = freshAll.slice(0, MAX_NEW_PER_SYNC);
  const pendingIds = new Set(freshAll.slice(MAX_NEW_PER_SYNC).map((item) => item.id));

  const summary = { newCount: fresh.length, sent: 0, failed: 0, gone: 0, skipped: 0, version };
  if (fresh.length) {
    let subs = [];
    try {
      subs = await rest(
        "guide_push_subscriptions?active=eq.true&select=id,endpoint,p256dh,auth,topics,failures&limit=2000"
      ) || [];
    } catch (error) {
      return jsonResponse({ ok: false, error: String(error && error.message || error).slice(0, 120) }, 500);
    }

    const outcomes = [];
    for (const item of fresh) {
      const recipients = subs.filter((sub) => {
        const topics = Array.isArray(sub.topics) ? sub.topics : [];
        return !topics.length || topics.includes("all") || topics.includes(item.topic);
      });
      const payload = {
        id: item.id,
        title: item.title,
        body: item.body,
        url: item.url,
        tag: item.id,
        topic: item.topic,
        date: item.date,
        urgent: item.urgent,
        version,
        timestamp: Date.now()
      };
      const options = {
        ttl: item.urgent ? 86400 * 3 : 86400,
        urgency: item.urgent ? "high" : "normal",
        topic: pushTopic(item.id)
      };
      const results = await runInChunks(recipients, SEND_CONCURRENCY, async (sub) => {
        const outcome = await sendToRow(sub, payload, options);
        outcomes.push({ id: sub.id, patch: outcome.patch });
        return outcome.result;
      });
      for (const res of results) {
        if (res && res.ok) summary.sent += 1;
        else if (res && res.gone) { summary.failed += 1; summary.gone += 1; }
        else summary.failed += 1;
      }
    }
    await applyOutcomes(outcomes);
  }

  const nextSeen = Array.from(new Set(
    currentIds.filter((id) => !pendingIds.has(id)).concat(Array.from(seen))
  )).slice(-120);
  await writeState({
    alerts_version: version,
    seen_ids: nextSeen,
    last_sync_at: now,
    last_result: summary
  });
  return jsonResponse({ ok: true, ...summary });
}

async function handleStatus() {
  const subs = await rest("guide_push_subscriptions?select=active,topics&limit=5000") || [];
  let state = null;
  try { state = await readState(); } catch (_) { state = null; }
  const counts = { total: subs.length, active: 0, inactive: 0, byTopic: {} };
  for (const topic of TOPICS) counts.byTopic[topic] = 0;
  for (const sub of subs) {
    if (sub.active === false) counts.inactive += 1;
    else {
      counts.active += 1;
      const topics = Array.isArray(sub.topics) ? sub.topics : [];
      for (const topic of TOPICS) if (!topics.length || topics.includes(topic)) counts.byTopic[topic] += 1;
    }
  }
  return jsonResponse({
    ok: true,
    version: 1,
    alertsUrl: ALERTS_URL,
    pushConfigured: Boolean(VAPID.publicKey && VAPID.privateKey),
    counts,
    state: state ? {
      alertsVersion: state.alerts_version,
      seenCount: Array.isArray(state.seen_ids) ? state.seen_ids.length : 0,
      lastSyncAt: state.last_sync_at,
      lastResult: state.last_result
    } : null
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method === "GET") {
    return jsonResponse({ ok: true, service: "guide-push", version: 1 });
  }
  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
  }
  let body = null;
  try {
    const raw = await req.text();
    if (raw.length > 16384) return jsonResponse({ ok: false, error: "payload_too_large" }, 413);
    body = raw ? JSON.parse(raw) : {};
  } catch (_) {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }
  const action = String((body && body.action) || "").toLowerCase();
  try {
    if (action === "test") return await handleTest(body);
    if (action === "sync") {
      if (!hasSecret(req)) return jsonResponse({ ok: false, error: "unauthorized" }, 401);
      return await handleSync();
    }
    if (action === "status") {
      if (!hasSecret(req)) return jsonResponse({ ok: false, error: "unauthorized" }, 401);
      return await handleStatus();
    }
    return jsonResponse({ ok: false, error: "unknown_action" }, 400);
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error && error.message || error).slice(0, 160) }, 500);
  }
});
