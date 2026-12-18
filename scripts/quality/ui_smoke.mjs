#!/usr/bin/env node
// NILEIN UI smoke test — Chromium CDP, no external dependencies, deterministic (stubs Supabase CDN).
// Usage: node scripts/quality/ui_smoke.mjs [--root .] [--chromium chromium]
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
const root = path.resolve(arg("root", "."));
const chromium = arg("chromium", "chromium");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".xml": "application/xml",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};
const SUPABASE_STUB = `(function(){
  function query(){
    var q = {
      select:function(){return q;}, eq:function(){return q;}, in:function(){return q;},
      order:function(){return q;}, limit:function(){return q;}, gte:function(){return q;},
      maybeSingle:function(){return Promise.resolve({data:null,error:null});},
      then:function(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject);}
    };
    return q;
  }
  function client(){
    return {
      from:function(){return query();},
      rpc:function(name){return Promise.resolve({data:name==="increment_site_visits"?1:[],error:null});},
      auth:{
        getSession:function(){return Promise.resolve({data:{session:null},error:null});},
        onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}};},
        signOut:function(){return Promise.resolve({error:null});}
      },
      storage:{from:function(){return {
        createSignedUrl:function(){return Promise.resolve({data:null,error:new Error("stub")});},
        getPublicUrl:function(){return {data:{publicUrl:""}};}
      };}}
    };
  }
  window.supabase = { createClient: client };
})();`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  let rel = decodeURIComponent(u.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.resolve(root, "." + rel);
  if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); res.end("forbidden"); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    if (req.method === "HEAD") { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
});

const out = { passes: [], fails: [] };
let child, ws, profile;
function pass(m) { out.passes.push(m); console.log("PASS", m); }
function fail(m) { out.fails.push(m); console.log("FAIL", m); }
function check(cond, msg) { if (cond) pass(msg); else fail(msg); }

try {
  await new Promise((res, rej) => { server.once("error", rej); server.listen(0, "127.0.0.1", res); });
  const base = `http://127.0.0.1:${server.address().port}`;
  profile = fs.mkdtempSync(path.join(os.tmpdir(), "nilein-ui-"));
  child = spawn(chromium, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    "--disable-component-update", "--disable-sync", "--disable-extensions",
    "--remote-debugging-port=0", "--remote-allow-origins=*",
    `--user-data-dir=${profile}`, "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let chromeErr = "";
  child.stderr.on("data", (d) => { chromeErr = (chromeErr + d.toString()).slice(-3000); });

  let dbgPort = null;
  const activePortFile = path.join(profile, "DevToolsActivePort");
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

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("websocket error")); });
  let seq = 0;
  const pending = new Map();
  const waiters = [];
  const errors = [];
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      if (msg.error) p.rej(new Error(msg.error.message || JSON.stringify(msg.error))); else p.res(msg.result);
      return;
    }
    if (!msg.method) return;
    if (msg.method === "Fetch.requestPaused") {
      const requestId = msg.params.requestId;
      const url = msg.params.request?.url || "";
      if (url.includes("cdn.jsdelivr.net")) {
        send("Fetch.fulfillRequest", {
          requestId, responseCode: 200,
          responseHeaders: [{ name: "Content-Type", value: "application/javascript; charset=utf-8" }],
          body: Buffer.from(SUPABASE_STUB, "utf8").toString("base64")
        }).catch(() => {});
      } else {
        send("Fetch.continueRequest", { requestId }).catch(() => {});
      }
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails || {};
      errors.push("EXC: " + String(d.exception?.description || d.text || "exception").slice(0, 300));
    } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push("console.error: " + msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 250));
    } else if (msg.method === "Log.entryAdded" && msg.params.entry?.level === "error") {
      const e = msg.params.entry;
      if (!/favicon\.ico/.test(e.url || "")) errors.push("log.error: " + String(e.text || "").slice(0, 250) + " @ " + (e.url || ""));
    }
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].name === msg.method) waiters.splice(i, 1)[0].res(msg.params);
    }
  };
  function send(method, params = {}) {
    return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  }
  function waitEvent(name, timeout = 15000) {
    return new Promise((res) => {
      const w = { name, res };
      waiters.push(w);
      setTimeout(() => { const i = waiters.indexOf(w); if (i !== -1) { waiters.splice(i, 1); res(null); } }, timeout);
    });
  }
  async function evaluate(expression, timeout = 25000) {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || "evaluate exception");
    return r.result?.value;
  }
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: "*cdn.jsdelivr.net*", requestStage: "Request" }] });

  async function goto(page, { wait = 900, mobile = false } = {}) {
    errors.length = 0;
    await send("Emulation.setDeviceMetricsOverride", {
      width: mobile ? 430 : 1280, height: 900, deviceScaleFactor: 1, mobile
    });
    const loaded = waitEvent("Page.loadEventFired", 15000);
    await send("Page.navigate", { url: base + "/" + page });
    await loaded;
    await sleep(wait);
  }
  async function noErrors(label) {
    check(errors.length === 0, `${label}: no runtime/console errors` + (errors.length ? " -> " + errors.slice(0, 2).join(" | ") : ""));
  }

  // index: splash renders, Enter removes it, no horizontal overflow
  await goto("index.html");
  const idx = await evaluate(`(() => {
    const sp = document.getElementById('splash');
    const h1 = document.querySelector('.ga-content h1');
    const r = { splash: !!sp, display: sp ? getComputedStyle(sp).display : null,
      h1Font: h1 ? getComputedStyle(h1).fontFamily : "", h1Size: h1 ? getComputedStyle(h1).fontSize : "" };
    document.getElementById('splashEnter')?.click();
    return r;
  })()`);
  await sleep(650);
  const idxAfter = await evaluate(`({ gone: !document.getElementById('splash'), overflow: document.documentElement.scrollWidth - window.innerWidth })`);
  check(idx.splash && idx.display === "grid", "index: splash is visible initially");
  check(/Tajawal|IBM Plex/.test(idx.h1Font) && idx.h1Size === "46px", "index: Grid Aperture headline keeps design-v2 typography");
  check(idxAfter.gone, "index: splash exits and is removed on enter");
  check(idxAfter.overflow <= 1, "index: no horizontal overflow (desktop)");
  await noErrors("index");

  // contribute: standalone without app.js, feedback dialog + leaderboard bootstrap
  await goto("contribute.html", { wait: 1100 });
  const contrib = await evaluate(`(async () => {
    const scripts = [...document.scripts].map(s => s.src.split('/').pop().split('?')[0]);
    document.querySelector('[data-open-feedback="resource"]')?.click();
    await new Promise(r => setTimeout(r, 100));
    const dlg = document.getElementById('feedbackDialog');
    const flds = document.getElementById('subResourceFields');
    const opened = { open: !!dlg?.open, fieldsDisplay: flds ? getComputedStyle(flds).display : null, type: document.getElementById('subType')?.value };
    document.getElementById('feedbackClose')?.click();
    await new Promise(r => setTimeout(r, 60));
    const closed = !dlg?.open;
    document.querySelector('[data-open-feedback="suggestion"]')?.click();
    await new Promise(r => setTimeout(r, 60));
    const suggestion = { type: document.getElementById('subType')?.value, fieldsHidden: !!flds?.hidden };
    document.getElementById('feedbackClose')?.click();
    return { scripts, opened, closed, suggestion,
      revealOpacity: getComputedStyle(document.querySelector('.reveal')).opacity,
      hasBoard: !!document.getElementById('leaderboardList'), overflow: document.documentElement.scrollWidth - window.innerWidth };
  })()`);
  check(!contrib.scripts.includes("app.js"), "contribute: no longer loads full app.js");
  check(contrib.scripts.includes("leaderboard.js") && contrib.hasBoard, "contribute: standalone leaderboard script + panel present");
  check(contrib.opened.open && contrib.opened.fieldsDisplay === "grid" && contrib.opened.type === "resource", "contribute: resource CTA opens dialog with file fields");
  check(contrib.closed, "contribute: dialog close button works");
  check(contrib.suggestion.type === "suggestion" && contrib.suggestion.fieldsHidden, "contribute: suggestion CTA switches type and hides file fields");
  check(contrib.revealOpacity === "1", "contribute: reveal cards remain visible");
  check(contrib.overflow <= 1, "contribute: no horizontal overflow (desktop)");
  await noErrors("contribute");

  await goto("contribute.html", { wait: 900, mobile: true });
  const contribM = await evaluate(`({ overflow: document.documentElement.scrollWidth - window.innerWidth, nav: document.querySelectorAll('#nxBottomNav button').length })`);
  check(contribM.overflow <= 1, "contribute: no horizontal overflow (430px mobile)");
  check(contribM.nav === 5, "contribute: mobile bottom dock has 5 items");
  await noErrors("contribute mobile");

  // library: modern.js bottom nav + feedback dialog
  await goto("library.html", { wait: 1100 });
  const lib = await evaluate(`(async () => {
    const scripts = [...document.scripts].map(s => s.src.split('/').pop().split('?')[0]);
    document.querySelector('[data-open-feedback]')?.click();
    await new Promise(r => setTimeout(r, 80));
    const dlg = document.getElementById('feedbackDialog');
    const opened = !!dlg?.open;
    document.getElementById('feedbackClose')?.click();
    return { hasModern: scripts.includes('modern.js'), nav: document.querySelectorAll('#nxBottomNav button').length,
      opened, search: !!document.getElementById('searchInput'), overflow: document.documentElement.scrollWidth - window.innerWidth };
  })()`);
  check(lib.hasModern && lib.nav === 5, "library: js/modern.js adds the 5-item bottom dock");
  check(lib.opened && lib.search, "library: feedback dialog and search still work");
  check(lib.overflow <= 1, "library: no horizontal overflow (desktop)");
  await noErrors("library");

  // challenge: question bank extracted, round starts with options
  await goto("challenge.html", { wait: 700 });
  const quiz = await evaluate(`(async () => {
    const bank = Array.isArray(window.NILEIN_CHALLENGE_BANK) ? window.NILEIN_CHALLENGE_BANK.length : -1;
    document.getElementById('quizStartBtn')?.click();
    await new Promise(r => setTimeout(r, 150));
    return { bank, opts: document.querySelectorAll('#quizOptions button').length,
      question: (document.getElementById('quizQuestion')?.textContent || '').trim().length,
      playHidden: !!document.getElementById('quizPlay')?.hidden,
      overflow: document.documentElement.scrollWidth - window.innerWidth };
  })()`);
  check(quiz.bank === 216, `challenge: external bank loaded all questions (${quiz.bank})`);
  check(quiz.opts === 4 && quiz.question > 0 && !quiz.playHidden, "challenge: start button renders a question with 4 options");
  check(quiz.overflow <= 1, "challenge: no horizontal overflow (desktop)");
  await noErrors("challenge");

  // admin: login shell + extracted tools, shared client (no duplicate GoTrue warning)
  await goto("admin.html", { wait: 700 });
  const admin = await evaluate(`({ loginVisible: !document.getElementById('loginPanel')?.classList.contains('hidden'),
    hasTools: [...document.scripts].some(s => s.src.includes('admin-tools.js')),
    hasBackupBtn: !!document.getElementById('exportBackupBtn'), overflow: document.documentElement.scrollWidth - window.innerWidth })`);
  check(admin.loginVisible && admin.hasTools && admin.hasBackupBtn, "admin: login shell and admin-tools load");
  check(admin.overflow <= 1, "admin: no horizontal overflow");
  await noErrors("admin");

  // updates: shared FAQ source + dock
  await goto("updates.html", { wait: 700 });
  const upd = await evaluate(`({ faqs: document.querySelectorAll('#faqList details').length, nav: document.querySelectorAll('#nxBottomNav button').length, overflow: document.documentElement.scrollWidth - window.innerWidth })`);
  check(upd.faqs > 0 && upd.nav === 5, "updates: FAQ list and bottom dock render");
  check(upd.overflow <= 1, "updates: no horizontal overflow");
  await noErrors("updates");
} catch (err) {
  fail("smoke test error: " + String(err?.message || err).slice(0, 400));
} finally {
  try { ws?.close(); } catch {}
  try { if (child && child.exitCode === null) child.kill("SIGKILL"); } catch {}
  await new Promise((res) => { try { server.closeAllConnections?.(); } catch {} server.close(() => res()); setTimeout(res, 500); });
  await sleep(120);
  try { if (profile) fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); } catch {}
}
console.log(`RESULT ${out.fails.length ? "FAIL" : "PASS"} — passes=${out.passes.length} fails=${out.fails.length}`);
process.exit(out.fails.length ? 1 : 0);
