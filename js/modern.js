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
  const isHome = !!document.getElementById("home") || !!document.getElementById("resourceGrid");

  /* ---------- 1) شريط التنقل السفلي ---------- */
  const ICONS = {
    years: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5Z"/><path d="M8 9.5h8M8 13h8M8 16.5h4.5"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.8 20v-5.4h4.4V20"/></svg>',
    library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19"/><path d="M8 7h7"/></svg>',
    exams: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/></svg>',
    contributions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/></svg>'
  };

  const path = String(location.pathname || "");
  const onYears = /(?:^|\/)years\.html$/.test(path);
  const onContribute = /(?:^|\/)contribute\.html$/.test(path);
  const onAbout = /(?:^|\/)about\.html$/.test(path);
  const ITEMS = [
    { id: "home", label: "الرئيسية", icon: ICONS.home, href: isHome ? "#home" : "index.html" },
    { id: "years", label: "السنوات", icon: ICONS.years, href: onYears ? "#years" : "years.html" },
    { id: "library", label: "المكتبة", icon: ICONS.library, href: "library.html" },
    { id: "exams", label: "الامتحانات", icon: ICONS.exams, href: "library.html#exams" },
    { id: "contributions", label: "ساهم", icon: ICONS.contributions, href: onContribute ? "#contributions" : "contribute.html" }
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

  function go(id) {
    if (id === "home") {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      setActive("home");
      return;
    }

    const btn = isHome ? topTabButton(id) : null;
    if (btn) {
      btn.click();
      setActive(id);
      return;
    }

    const item = ITEMS.find((x) => x.id === id);
    if (item && item.href && item.href.charAt(0) !== "#") {
      const targetPath = item.href.split("#")[0];
      if (targetPath && path.endsWith("/" + targetPath)) {
        if (item.href.indexOf("#") !== -1) {
          window.location.href = item.href;
        } else {
          window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
          setActive(id);
        }
        return;
      }
      window.location.href = item.href;
      return;
    }

    const target = document.getElementById(id);
    if (target) {
      target.removeAttribute("hidden");
      target.style.display = "";
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }
    setActive(id);
  }

  function setActive(id) {
    document.querySelectorAll("#nxBottomNav [data-nx-nav]").forEach((b) => {
      b.classList.toggle("active", b.dataset.nxNav === id);
    });
  }

  function syncActiveFromTabs() {
    if (!isHome) { setActive(onAbout ? "" : onYears ? "years" : onContribute ? "contributions" : "home"); return; }
    if (window.scrollY < 220) { setActive("home"); return; }
    const active = document.querySelector("#topSectionTabs .top-tab-btn.active");
    setActive(active ? active.dataset.topTab : "library");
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

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { syncActiveFromTabs(); ticking = false; });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    /* مزامنة عند تبديل التبويبات أو تغيير الهدفة */
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-top-tab]")) setTimeout(syncActiveFromTabs, 30);
    });
    window.addEventListener("hashchange", () => setTimeout(syncActiveFromTabs, 60));

    syncActiveFromTabs();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
