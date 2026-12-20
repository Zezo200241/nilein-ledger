/* ============================================================
   NILEIN — الهيكل المشترك للصفحات
   الثيم (فاتح/داكن)، قائمة الجوال، سنة التذييل، شريط التقدم،
   التوست، تفعيل رابط الصفحة الحالية، وتذييل موحّد للصفحات التي
   لا تحتوي تذييلاً (الأخيرة: college.html لها تذييل مطابق).

   مستقل تمامًا عن app.js ومنطق المكتبة/الجولة. يُحمَّل في نهاية
   <body> في كل الصفحات العامة، ويعمل مرة واحدة بأمان (idempotent).
   ============================================================ */
(function () {
  "use strict";

  var KEY = "neelain-theme";
  var root = document.documentElement;
  var systemDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function metaEl() { return document.querySelector('meta[name="theme-color"]'); }
  function savedTheme() { try { return localStorage.getItem(KEY); } catch (_) { return null; } }

  function applyTheme(theme, persist) {
    var t = theme === "dark" ? "dark" : "light";
    root.dataset.theme = t;
    root.style.colorScheme = t;
    if (persist) { try { localStorage.setItem(KEY, t); } catch (_) {} }
    var btn = document.getElementById("themeToggle");
    if (btn) {
      btn.setAttribute("aria-pressed", String(t === "dark"));
      btn.setAttribute("aria-label", t === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي");
      btn.setAttribute("title", t === "dark" ? "الوضع النهاري" : "الوضع الليلي");
    }
    var meta = metaEl();
    if (meta) meta.setAttribute("content", t === "dark" ? "#071426" : "#f6f8fb");
  }

  function initTheme() {
    var btn = document.getElementById("themeToggle");
    if (btn && btn.dataset.nileinThemeBound === "1") return;
    var initial = root.dataset.theme || savedTheme() || (systemDark && systemDark.matches ? "dark" : "light");
    applyTheme(initial, false);
    if (!btn) return;
    btn.dataset.nileinThemeBound = "1";
    btn.addEventListener("click", function () {
      var next = root.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next, true);
      try { document.dispatchEvent(new CustomEvent("nilein:themechange", { detail: { theme: next } })); } catch (_) {}
    });
    systemDark?.addEventListener?.("change", function (e) {
      if (!savedTheme()) applyTheme(e.matches ? "dark" : "light", false);
    });
  }

  function initThemeSync() {
    window.addEventListener("pageshow", function (e) {
      if (!e.persisted) return;
      var t = savedTheme() || (systemDark && systemDark.matches ? "dark" : "light");
      applyTheme(t, false);
    });
    window.addEventListener("storage", function (e) {
      if (e.key !== KEY) return;
      applyTheme(e.newValue === "dark" ? "dark" : "light", false);
    });
  }

  function initMenu() {
    var btn = document.getElementById("menuToggle");
    var nav = document.getElementById("navLinks");
    if (!btn || !nav || btn.dataset.nileinMenuBound === "1") return;
    btn.dataset.nileinMenuBound = "1";
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(!!open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
        btn.focus();
      }
    });
  }

  function initYear() {
    var y = document.getElementById("yearNow");
    if (y) y.textContent = String(new Date().getFullYear());
  }

  function initScrollProgress() {
    var prog = document.getElementById("scrollProgress");
    if (!prog || prog.dataset.nileinProgBound === "1") return;
    prog.dataset.nileinProgBound = "1";
    var onScroll = function () {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      prog.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function initActiveNav() {
    var nav = document.getElementById("navLinks");
    if (!nav) return;
    var here = location.pathname.replace(/\/index\.html$/, "/").replace(/\/+$/, "") || "/";
    Array.prototype.forEach.call(nav.querySelectorAll("a[href]"), function (a) {
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || /^https?:/i.test(href)) return;
      var path = href.split("#")[0].split("?")[0].replace(/^\.\//, "").replace(/^\/+/, "");
      var target = "/" + path;
      if (target === "/index.html") target = "/";
      var current = target === here;
      a.classList.toggle("active", current);
      if (current) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.classList.remove("show"); }, 2500);
  }

  /* التذييل الموحّد: نفس تذييل college.html، ويُحقن في الصفحات التي لا تذييل لها */
  var FOOTER_HTML =
    '<footer class="site-footer" id="footer">' +
      '<div class="container footer-inner footer-inner-balanced">' +
        '<a class="brand footer-brand" href="index.html#home"><span class="brand-copy"><strong>محاسبة النيلين</strong><small>الدفعة 33</small></span></a>' +
        '<div class="footer-center-stack"><p class="footer-tagline">صُنع بحب لطلاب محاسبة النيلين – الدفعة 33</p></div>' +
        '<div class="footer-meta"><a class="back-home" href="updates.html">التحديثات والأسئلة</a><a class="back-home" href="admin.html">الإدارة</a></div>' +
      '</div>' +
      '<div class="container footer-bottom"><span>© <span id="yearNow">2026</span> محاسبة النيلين</span><span>معاً نحو التميز</span></div>' +
    '</footer>';

  function mountFooter() {
    var holder = document.querySelector("[data-shell-footer]");
    if (holder) {
      if (!holder.querySelector(".site-footer")) holder.innerHTML = FOOTER_HTML;
      return;
    }
    if (document.querySelector(".site-footer")) return;
    var main = document.querySelector("main") || document.body;
    var wrap = document.createElement("div");
    wrap.innerHTML = FOOTER_HTML;
    var footer = wrap.firstChild;
    if (main && main.parentNode) main.parentNode.insertBefore(footer, main.nextSibling);
    else (document.body || document.documentElement).appendChild(footer);
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(
      function () { console.info("NILEIN_SW_REGISTERED"); },
      function (err) { console.warn("NILEIN_SW_FAIL", err); }
    );
  }

  function init() {
    initTheme();
    initThemeSync();
    initMenu();
    initYear();
    initScrollProgress();
    initActiveNav();
    mountFooter();
    registerServiceWorker();
  }

  window.NileinShell = {
    applyTheme: applyTheme,
    toast: toast,
    init: init,
    mountFooter: mountFooter
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
