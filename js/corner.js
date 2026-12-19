/* ============================================================
   NILEIN — سلوك صفحات ركن الطلاب (v1)
   المظهر الليلي/النهاري، قائمة الجوال، وسنة التذييل.
   الصفحات هنا لا تُحمّل app.js، فهذا الملف يكفيها.
   ============================================================ */
(() => {
  "use strict";

  const THEME_KEY = "neelain-theme";
  const themeToggle = document.getElementById("themeToggle");
  const meta = document.querySelector('meta[name="theme-color"]');
  const systemDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function paint(theme, persist) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
    if (persist) { try { localStorage.setItem(THEME_KEY, t); } catch (_) {} }
    if (meta) meta.setAttribute("content", t === "dark" ? "#071426" : "#f6f8fb");
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(t === "dark"));
      themeToggle.setAttribute("aria-label", t === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي");
      themeToggle.setAttribute("title", t === "dark" ? "الوضع النهاري" : "الوضع الليلي");
    }
  }

  paint(document.documentElement.dataset.theme || (systemDark && systemDark.matches ? "dark" : "light"), false);

  themeToggle?.addEventListener("click", () => {
    paint(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true);
  });

  systemDark?.addEventListener?.("change", (e) => {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
    if (!saved) paint(e.matches ? "dark" : "light", false);
  });

  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
    paint(saved || (systemDark && systemDark.matches ? "dark" : "light"), false);
  });

  window.addEventListener("storage", (e) => {
    if (e.key === THEME_KEY) paint(e.newValue === "dark" ? "dark" : "light", false);
  });

  const menuBtn = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  menuBtn?.addEventListener("click", () => {
    const open = navLinks?.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(!!open));
  });
  navLinks?.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      navLinks.classList.remove("open");
      menuBtn?.setAttribute("aria-expanded", "false");
    }
  });

  const yearEl = document.getElementById("yearNow");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
