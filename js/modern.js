/* ============================================================
   NILEIN MODERN (v34) — سلوك الطبقة العصرية
   - شريط تنقل سفلي للجوال (يُبنى تلقائياً)
   - ظهور تدريجي للعناصر عند التمرير
   - عدّاد أرقام لطيف + ميل بسيط لبطاقة الهيرو
   لا يغيّر أي منطق قائم في app.js.
   ============================================================ */
(() => {
  "use strict";

  window.__NILEIN_MODERN__ = true;

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const path = String(location.pathname || "");
  const page = (path.split("/").pop() || "index.html").toLowerCase();
  const isHome = page === "" || page === "index.html";
  const onYears = page === "years.html";
  const onLibrary = page === "library.html";
  const onContribute = page === "contribute.html";
  let filterTouched = false;

  /* ---------- 1) شريط التنقل السفلي ---------- */
  const ICONS = {
    years: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5Z"/><path d="M8 9.5h8M8 13h8M8 16.5h4.5"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.8 20v-5.4h4.4V20"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19"/><path d="M8 7h7"/></svg>',
    exams: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/></svg>',
    contributions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/></svg>',
    guide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10 4.8 7.6 4.2 4 4.4v13.8c3.6-.2 6 .4 8 2.1 2-1.7 4.4-2.3 8-2.1V4.4c-3.6-.2-6 .4-8 2.1Z"/><path d="M12 6.5v13.8"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>'
  };

  const ITEMS = [
    { id: "home", label: "الرئيسية", icon: ICONS.home, href: isHome ? "#home" : "index.html" },
    { id: "years", label: "السنوات", icon: ICONS.years, href: onYears ? "#years" : "years.html" },
    { id: "library", label: "المكتبة", icon: ICONS.library, href: "library.html" },
    { id: "guide", label: "الدليل", icon: ICONS.guide, href: "guide.html" },
    { id: "more", label: "المزيد", icon: ICONS.more, href: "#menu" }
  ];

  function buildBottomNav() {
    const nav = document.createElement("nav");
    nav.id = "nxBottomNav";
    nav.className = "nx-bottom-nav";
    nav.setAttribute("aria-label", "تنقل سريع");

    ITEMS.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.nxNav = item.id;
      btn.innerHTML = item.icon + "<span>" + item.label + "</span>";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        go(item.id);
      });
      nav.appendChild(btn);
    });

    document.body.appendChild(nav);
  }

  function topTabButton(id) {
    return document.querySelector('#topSectionTabs .top-tab-btn[data-top-tab="' + id + '"]');
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function go(id) {
    if (id === "more") {
      const toggle = document.getElementById("menuToggle");
      if (toggle) toggle.click();
      return;
    }
    if (id === "home" && isHome) {
      scrollTop();
      setActive("home");
      return;
    }

    if (onLibrary && id === "library") {
      filterTouched = true;
      window.__NILEIN_LIBRARY__?.setFilter("الكل");
      if (location.hash) {
        try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
      }
      scrollTop();
      setActive("library");
      return;
    }

    if (onLibrary && id === "exams") {
      filterTouched = true;
      window.__NILEIN_LIBRARY__?.setFilter("امتحانات");
      if (String(location.hash || "").toLowerCase() !== "#exams") {
        try { history.replaceState(null, "", location.pathname + location.search + "#exams"); } catch (_) {}
      }
      const librarySection = document.getElementById("library");
      if (librarySection) librarySection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      setActive("exams");
      return;
    }

    if (onYears && id === "years") {
      const yearsSection = document.getElementById("years");
      if (yearsSection) yearsSection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      else scrollTop();
      setActive("years");
      return;
    }

    if (onContribute && id === "contributions") {
      const contributionsSection = document.getElementById("contributions");
      if (contributionsSection) contributionsSection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      else scrollTop();
      setActive("contributions");
      return;
    }

    if (isHome) {
      const btn = topTabButton(id);
      if (btn) {
        btn.click();
        setActive(id);
        return;
      }
    }

    const item = ITEMS.find((x) => x.id === id);
    if (item && item.href) {
      if (item.href.charAt(0) === "#") {
        const target = document.getElementById(item.href.slice(1));
        if (target) {
          target.removeAttribute("hidden");
          target.style.display = "";
          target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        } else {
          scrollTop();
        }
        setActive(id);
        return;
      }
      window.location.href = item.href;
    }
  }

  function setActive(id) {
    document.querySelectorAll("#nxBottomNav [data-nx-nav]").forEach((b) => {
      const on = b.dataset.nxNav === id;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }

  function activeForPage() {
    if (isHome) return "home";
    if (onYears) return "years";
    if (onContribute) return "contributions";
    if (onLibrary) {
      const examsChip = document.querySelector('.filter-chip[data-filter="امتحانات"]');
      if (examsChip && examsChip.classList.contains("active")) return "exams";
      if (!filterTouched && String(location.hash || "").toLowerCase() === "#exams") return "exams";
      return "library";
    }
    return "";
  }

  function syncActiveFromTabs() {
    setActive(activeForPage());
  }

  /* ---------- 2) ربط بطاقات Bento بالتبويبات ---------- */
  function bindBentoCards() {
    document.querySelectorAll("[data-nx-goto]").forEach((el) => {
      el.addEventListener("click", (e) => {
        const id = el.dataset.nxGoto;
        if (!isHome) return;
        const btn = topTabButton(id);
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        btn.click();
        setActive(id);
      });
    });
  }

  /* ---------- 3) ظهور تدريجي عند التمرير ---------- */
  function setupReveal() {
    const els = [...document.querySelectorAll(".nx-reveal")];
    if (!els.length) return;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("nx-in"));
      return;
    }

    els.forEach((el, i) => {
      el.style.setProperty("--stagger", (i % 4) * 70 + "ms");
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
        el.classList.add("nx-in");
      }
    });

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("nx-in");
        io.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });

    els.forEach((el) => {
      if (!el.classList.contains("nx-in")) io.observe(el);
    });

    /* أمان: لا يبقى شيء مخفياً إن لم يعمل المراقب */
    setTimeout(() => els.forEach((el) => el.classList.add("nx-in")), 4000);
  }

  /* ---------- 4) عدّاد أرقام ---------- */
  function animateNumber(el) {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target) || target <= 0) return;
    const dur = 1100;
    const start = performance.now();
    el.textContent = "0";
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = String(target);
    };
    requestAnimationFrame(tick);
  }

  function setupCounters() {
    const els = [...document.querySelectorAll(".panel-stats strong[data-count]")];
    if (!els.length || reduceMotion) return;

    if (!("IntersectionObserver" in window)) return;

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        animateNumber(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.5 });

    els.forEach((el) => io.observe(el));
  }

  /* ---------- 5) ميل بسيط لبطاقة الهيرو ---------- */
  function setupTilt() {
    const panel = document.querySelector(".hero-panel");
    if (!panel || reduceMotion) return;
    if (!window.matchMedia || !window.matchMedia("(hover: hover)").matches) return;

    panel.addEventListener("pointermove", (e) => {
      const r = panel.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      panel.style.transform =
        "perspective(950px) rotateX(" + ((0.5 - py) * 4.2).toFixed(2) + "deg) rotateY(" +
        ((px - 0.5) * 5).toFixed(2) + "deg) translateY(-2px)";
    });

    panel.addEventListener("pointerleave", () => { panel.style.transform = ""; });
  }

  /* ---------- تشغيل ---------- */
  function autoTagReveal() {
    document
      .querySelectorAll(".official-card, .college-block, .college-hero-figure")
      .forEach((el) => el.classList.add("nx-reveal"));
  }

  function init() {
    autoTagReveal();
    buildBottomNav();
    bindBentoCards();
    setupReveal();
    setupCounters();
    setupTilt();

    /* مزامنة الحالة النشطة عند تبديل الفلاتر/التبويبات أو تغيير الهدفة */
    document.addEventListener("click", (e) => {
      const chip = e.target.closest(".filter-chip");
      const reset = e.target.closest("#resetSearch");
      if (chip || reset) {
        filterTouched = true;
        if (onLibrary) {
          const filter = chip ? chip.dataset.filter || "" : "الكل";
          const hash = String(location.hash || "").toLowerCase();
          if (filter === "امتحانات" && hash !== "#exams") {
            try { history.replaceState(null, "", location.pathname + location.search + "#exams"); } catch (_) {}
          } else if (filter !== "امتحانات" && hash === "#exams") {
            try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
          }
        }
        setTimeout(syncActiveFromTabs, 0);
      } else if (e.target.closest("[data-top-tab]")) {
        setTimeout(syncActiveFromTabs, 30);
      }
    });
    document.addEventListener("nilein:sections-updated", () => syncActiveFromTabs());
    window.addEventListener("hashchange", () => {
      filterTouched = false;
      setTimeout(syncActiveFromTabs, 60);
    });

    syncActiveFromTabs();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
