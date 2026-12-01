/* nilein-viewer.js — معاينة مدمجة قابلة للتصغير + معاينة كاملة الشاشة.
   ملفات PDF تُعرض بـ PDF.js (يُحمَّل عند الضغط فقط)، لأن متصفحات الجوال لا تعرض PDF داخل iframe.
   عند أي فشل: رابط «فتح في تبويب جديد». لا يغيّر منطق app.js، ولا يراقب إلا عنصراً واحداً صغيراً. */
(function () {
  "use strict";
  var PDFJS_VER = "3.11.174";
  var BASE = "https://cdn.jsdelivr.net/npm/pdfjs-dist@" + PDFJS_VER + "/build/";
  var ZOOMS = [100, 125, 150, 200, 300];
  var libPromise = null, full = null, token = 0, zoomIdx = 0, pdfDoc = null, io = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = BASE + "pdf.min.js"; s.async = true;
      s.onload = function () {
        if (window.pdfjsLib) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + "pdf.worker.min.js"; res(window.pdfjsLib); }
        else { libPromise = null; rej(new Error("pdfjs missing")); }
      };
      s.onerror = function () { libPromise = null; rej(new Error("pdfjs load failed")); };
      document.head.appendChild(s);
    });
    return libPromise;
  }

  /* ---------- المعاينة المدمجة: شريط علوي + تصغير ---------- */
  function setCollapsed(viewer, c) {
    viewer.classList.toggle("nl-collapsed", c);
    var b = viewer.querySelector('[data-nl="toggle"]');
    if (b) { b.textContent = c ? "عرض المعاينة المصغّرة" : "تصغير المعاينة"; b.setAttribute("aria-expanded", String(!c)); }
  }
  function initInline() {
    var viewer = $("inlineFileViewer");
    if (!viewer || viewer.dataset.nlInit) return;
    viewer.dataset.nlInit = "1";
    var head = document.createElement("div");
    head.className = "nl-viewer-head";
    head.innerHTML =
      '<strong>معاينة الملف</strong>' +
      '<div class="nl-viewer-actions">' +
      '<button type="button" class="inline-viewer-btn" data-nl="toggle" aria-expanded="false">عرض المعاينة المصغّرة</button>' +
      '<button type="button" class="inline-viewer-btn nl-primary" data-nl="full">⤢ معاينة بالحجم الكامل</button>' +
      '</div>';
    viewer.insertBefore(head, viewer.firstChild);
    var small = window.matchMedia && window.matchMedia("(max-width: 680px)").matches;
    setCollapsed(viewer, !!small); // على الجوال: مصغّرة افتراضياً
    head.addEventListener("click", function (e) {
      var b = e.target.closest("[data-nl]"); if (!b) return;
      if (b.dataset.nl === "toggle") setCollapsed(viewer, !viewer.classList.contains("nl-collapsed"));
      if (b.dataset.nl === "full") openFull();
    });
  }

  /* ---------- قراءة الملف الحالي من العارض الموجود (دون تعديل app.js) ---------- */
  function currentFile() {
    var c = $("inlineViewerCanvas"); if (!c) return null;
    var img = c.querySelector("img.inline-viewer-img");
    if (img && img.src) return { kind: "image", url: img.src };
    var fr = c.querySelector("iframe.inline-viewer-pdf");
    if (fr && fr.src) {
      var it = window.__CURRENT_PREVIEW_ITEM__ || {};
      var name = String(it.file_name || it.file_path || "") + " " + fr.src;
      return { kind: /\.pdf(\?|#|\s|$)/i.test(name) ? "pdf" : "frame", url: fr.src };
    }
    return null;
  }
  async function waitForFile(ms) {
    var t0 = Date.now();
    while (Date.now() - t0 < ms) { var f = currentFile(); if (f) return f; await sleep(150); }
    return null;
  }

  /* ---------- نافذة الحجم الكامل ---------- */
  function updateZoom() {
    if (!full) return;
    var z = ZOOMS[zoomIdx];
    full.style.setProperty("--nl-zoom", String(z));
    var l = full.querySelector(".nl-zoom-label"); if (l) l.textContent = z + "%";
  }
  function cleanup() {
    token++;
    if (io) { try { io.disconnect(); } catch (_) {} io = null; }
    if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) {} pdfDoc = null; }
    if (full) { var b = full.querySelector(".nl-full-body"); if (b) b.innerHTML = ""; var p = full.querySelector(".nl-pageind"); if (p) p.textContent = ""; }
  }
  function buildFull() {
    if (full) return full;
    full = document.createElement("dialog");
    full.className = "nl-full";
    full.setAttribute("aria-label", "معاينة الملف بالحجم الكامل");
    full.innerHTML =
      '<div class="nl-full-bar">' +
      '<button type="button" class="nl-btn" data-nl="close" aria-label="إغلاق المعاينة">×</button>' +
      '<span class="nl-title"></span>' +
      '<div class="nl-zoom">' +
      '<button type="button" class="nl-btn" data-nl="zout" aria-label="تصغير">−</button>' +
      '<span class="nl-zoom-label">100%</span>' +
      '<button type="button" class="nl-btn" data-nl="zin" aria-label="تكبير">+</button>' +
      '</div></div>' +
      '<div class="nl-full-body" tabindex="0"></div>' +
      '<div class="nl-full-foot"><span class="nl-pageind"></span><a class="nl-open" target="_blank" rel="noopener">فتح في تبويب جديد</a></div>';
    document.body.appendChild(full);
    full.addEventListener("click", function (e) {
      var b = e.target.closest("[data-nl]"); if (!b) return;
      var a = b.dataset.nl;
      if (a === "close") full.close();
      else if (a === "zin" && zoomIdx < ZOOMS.length - 1) { zoomIdx++; updateZoom(); }
      else if (a === "zout" && zoomIdx > 0) { zoomIdx--; updateZoom(); }
    });
    full.addEventListener("close", cleanup);
    return full;
  }
  function message(body, text) { body.innerHTML = '<div class="nl-msg">' + esc(text) + "</div>"; }

  async function renderPdf(body, url, my) {
    var lib = await loadPdfJs();
    var pdf = await lib.getDocument({ url: url }).promise;
    if (my !== token) { try { pdf.destroy(); } catch (_) {} return; }
    pdfDoc = pdf;
    body.innerHTML = "";
    var wrap = document.createElement("div"); wrap.className = "nl-pages"; body.appendChild(wrap);
    var first = await pdf.getPage(1), v1 = first.getViewport({ scale: 1 });
    var pages = [];
    for (var i = 1; i <= pdf.numPages; i++) {
      var ph = document.createElement("div");
      ph.className = "nl-page"; ph.dataset.n = String(i);
      ph.style.aspectRatio = v1.width + " / " + v1.height;
      wrap.appendChild(ph); pages.push(ph);
    }
    async function renderPage(el) {
      try {
        var page = await pdf.getPage(Number(el.dataset.n));
        if (my !== token) return;
        var base = page.getViewport({ scale: 1 });
        var cssW = Math.max(280, body.clientWidth - 16);
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var scale = Math.min((cssW / base.width) * dpr * 1.5, 3200 / base.width);
        var vp = page.getViewport({ scale: scale });
        var cv = document.createElement("canvas");
        cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
        el.style.aspectRatio = base.width + " / " + base.height;
        el.appendChild(cv);
        await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
      } catch (e) { if (my === token) console.error("pdf page failed", e); }
    }
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); renderPage(en.target); } });
    }, { root: body, rootMargin: "900px 0px" });
    pages.forEach(function (p) { io.observe(p); });
    var ind = full.querySelector(".nl-pageind"), ticking = false;
    function upd() {
      ticking = false;
      var line = body.scrollTop + body.clientHeight / 3, n = 1;
      for (var k = 0; k < pages.length; k++) { if (pages[k].offsetTop <= line) n = k + 1; else break; }
      if (ind) ind.textContent = "صفحة " + n + " / " + pages.length;
    }
    body.onscroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } };
    upd();
  }

  async function openFull() {
    var d = buildFull(), body = d.querySelector(".nl-full-body");
    var my = ++token;
    zoomIdx = 0; updateZoom();
    d.querySelector(".nl-title").textContent = ($("previewTitle") && $("previewTitle").textContent.trim()) || "معاينة الملف";
    message(body, "جارٍ تجهيز المعاينة…");
    if (!d.open) d.showModal();
    var f = await waitForFile(3500);
    if (my !== token) return;
    if (!f) { message(body, "هذا النوع من الملفات لا يدعم المعاينة هنا. استخدم زر «تنزيل الملف» لفتحه على جهازك."); return; }
    d.querySelector(".nl-open").href = f.url;
    try {
      if (f.kind === "image") {
        body.innerHTML = '<img class="nl-img" alt="" src="' + esc(f.url) + '">';
      } else if (f.kind === "pdf") {
        await renderPdf(body, f.url, my);
      } else {
        body.innerHTML = '<iframe class="nl-frame" title="معاينة" src="' + esc(f.url) + '"></iframe>';
      }
    } catch (e) {
      console.error("full preview failed", e);
      if (my === token) message(body, "تعذّر عرض المعاينة داخل الموقع. استخدم «فتح في تبويب جديد» أدناه.");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initInline);
  else initInline();
})();
