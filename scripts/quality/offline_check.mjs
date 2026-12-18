#!/usr/bin/env node
// Neelain offline/cache probe driven by Chromium CDP (no external deps).
// Usage: node offline_check.mjs --root /tmp/nilein [--chromium chromium]
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf("--" + name);
  return i !== -1 && argv[i + 1] ? argv[i + 1] : fallback;
}
const root = path.resolve(arg("root", "/tmp/nilein"));
const chromium = arg("chromium", "chromium");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".xml": "application/xml",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json"
};
const PROBE = "<!doctype html><html><head><meta charset='utf-8'><title>probe</title></head><body><pre id='out'>PENDING</pre></body></html>";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function createServer() {
  return http.createServer((req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/_reliability_probe.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(PROBE);
      return;
    }
    let rel = decodeURIComponent(u.pathname);
    if (rel === "/") rel = "/index.html";
    const file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep) && file !== root) {
      res.writeHead(403); res.end("forbidden"); return;
    }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end("not found"); return; }
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      if (req.method === "HEAD") { res.end(); return; }
      fs.createReadStream(file).pipe(res);
    });
  });
}

function makeCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const pending = new Map();
    const waiters = [];
    const events = [];
    const api = {
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const id = ++seq;
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      waitEvent(name, timeout = 8000) {
        const hit = events.find((e) => e.method === name && !e.used);
        if (hit) { hit.used = true; return Promise.resolve(hit.params); }
        return new Promise((res) => {
          const w = { name, res };
          waiters.push(w);
          setTimeout(() => {
            const i = waiters.indexOf(w);
            if (i !== -1) { waiters.splice(i, 1); res(null); }
          }, timeout);
        });
      },
      close() { try { ws.close(); } catch (_) {} },
      clearEvents() { events.length = 0; }
    };
    ws.onopen = () => resolve(api);
    ws.onerror = (e) => reject(new Error("websocket error: " + (e.message || "unknown")));
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else p.res(msg.result);
        return;
      }
      if (msg.method) {
        events.push({ method: msg.method, params: msg.params, used: false });
        if (events.length > 200) events.splice(0, 100);
        for (let i = waiters.length - 1; i >= 0; i--) {
          if (waiters[i].name === msg.method) {
            const w = waiters.splice(i, 1)[0];
            w.res(msg.params);
          }
        }
      }
    };
  });
}

async function evaluate(cdp, expression, timeout = 25000) {
  const p = cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  const timer = new Promise((_, rej) => setTimeout(() => rej(new Error("evaluate timeout")), timeout));
  const r = await Promise.race([p, timer]);
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || "evaluate exception");
  }
  return r.result?.value;
}

let server, child, cdp, profile;
const out = { ok: false, probe: null, directEntry: null, offline: [], error: null };

try {
  server = createServer();
  await new Promise((res, rej) => { server.once("error", rej); server.listen(0, "127.0.0.1", res); });
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  profile = fs.mkdtempSync(path.join(os.tmpdir(), "nilein-rel-"));
  child = spawn(chromium, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    "--disable-component-update", "--disable-sync", "--disable-extensions",
    "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${profile}`, "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let chromeErr = "";
  child.stderr.on("data", (d) => { chromeErr = (chromeErr + d.toString()).slice(-4000); });

  const activePortFile = path.join(profile, "DevToolsActivePort");
  let dbgPort = null;
  for (let i = 0; i < 180; i++) {
    if (fs.existsSync(activePortFile)) {
      const lines = fs.readFileSync(activePortFile, "utf8").split(/\r?\n/);
      if (lines[0] && Number(lines[0])) { dbgPort = Number(lines[0]); break; }
    }
    if (child.exitCode !== null) break;
    await sleep(100);
  }
  if (!dbgPort) throw new Error("Chromium DevTools port not ready: " + chromeErr.slice(-300));

  let target = null;
  for (let i = 0; i < 50 && !target; i++) {
    const list = await (await fetch(`http://127.0.0.1:${dbgPort}/json/list`)).json();
    target = list.find((t) => t.type === "page") || null;
    if (!target) await sleep(100);
  }
  if (!target) throw new Error("no page target in Chromium");

  cdp = await makeCdp(target.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  // 1) Direct entry to library.html: does the page register a service worker by itself?
  await cdp.send("Page.navigate", { url: base + "/library.html" });
  await sleep(1800);
  let regs = [];
  try {
    regs = await evaluate(cdp, `navigator.serviceWorker.getRegistrations().then(rs => rs.map(r => (r.active || r.installing || r.waiting || {}).scriptURL || ""))`, 5000);
  } catch (_) { regs = []; }
  out.directEntry = { page: "library.html", registrations: Array.isArray(regs) ? regs.length : 0, scripts: regs };

  // 2) Probe page: register SW, wait ready, wait until cache is populated.
  await cdp.send("Page.navigate", { url: base + "/_reliability_probe.html" });
  await sleep(600);
  const probeExpr = `(async () => {
    try {
      if (!("serviceWorker" in navigator)) return { ok: false, error: "serviceWorker unsupported" };
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const deadline = Date.now() + 15000;
      let name = "", keys = [];
      while (Date.now() < deadline) {
        const names = await caches.keys();
        name = names.find(n => n.indexOf("nilein-shell-") === 0) || "";
        if (name) {
          const c = await caches.open(name);
          keys = (await c.keys()).map(r => new URL(r.url).pathname);
          if (keys.length) break;
        }
        await new Promise(r => setTimeout(r, 150));
      }
      return { ok: true, cacheName: name, count: keys.length, keys };
    } catch (e) { return { ok: false, error: String((e && e.stack) || e) }; }
  })()`;
  out.probe = await evaluate(cdp, probeExpr, 26000);

  // 3) Stop server entirely, then navigate offline in the same browser profile.
  await new Promise((res) => {
    try { server.closeAllConnections?.(); } catch (_) {}
    server.close(() => res());
    setTimeout(res, 1200);
  });
  server = null;
  await sleep(250);

  async function offlineGoto(page) {
    cdp.clearEvents();
    const loaded = cdp.waitEvent("Page.loadEventFired", 6000);
    const nav = await cdp.send("Page.navigate", { url: base + "/" + page }).catch((e) => ({ errorText: String(e.message || e) }));
    await loaded;
    await sleep(350);
    let info = { title: "", h1: "", ready: "", href: "" };
    try {
      info = await evaluate(cdp, `({
        title: document.title || "",
        h1: ((document.querySelector("h1") || {}).textContent || "").trim(),
        ready: document.readyState || "",
        href: location.href || ""
      })`, 6000);
    } catch (e) { info = { title: "", h1: "", ready: "", href: "", evalError: String(e.message || e) }; }
    return { page, navError: nav?.errorText || null, ...info };
  }
  out.offline.push(await offlineGoto("index.html"));
  out.offline.push(await offlineGoto("library.html"));

  out.ok = true;
} catch (e) {
  out.error = String((e && e.stack) || e);
} finally {
  try { cdp?.close(); } catch (_) {}
  try { if (child && child.exitCode === null) child.kill("SIGKILL"); } catch (_) {}
  try { if (server) await new Promise((res) => { server.closeAllConnections?.(); server.close(() => res()); setTimeout(res, 500); }); } catch (_) {}
  await sleep(150);
  try { if (profile) fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch (_) {}
  console.log("RESULT_JSON:" + JSON.stringify(out));
}
