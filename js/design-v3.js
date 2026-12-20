/* NILEIN — طبقة التفاعل v3 (المرحلة 1)
   شريط تنقل يضيق عند التمرير، ويختفي عند التمرير لأسفل، ويعود عند التمرير لأعلى
   أو فتح قائمة الجوال أو التركيز داخل الهيدر. لا يلمس أي منطق آخر. */
(function () {
  "use strict";
  var header = document.querySelector(".site-header");
  if (!header) return;

  var THRESHOLD = 72;
  var DELTA = 6;
  var nav = document.getElementById("navLinks");
  var toggle = document.getElementById("menuToggle");
  var lastY = window.scrollY || document.documentElement.scrollTop || 0;
  var ticking = false;

  function currentY() {
    return window.scrollY || document.documentElement.scrollTop || 0;
  }

  function menuOpen() {
    return !!(
      (nav && nav.classList.contains("open")) ||
      (toggle && toggle.getAttribute("aria-expanded") === "true")
    );
  }

  function focusInside() {
    try {
      return header.matches(":focus-within");
    } catch (_) {
      return false;
    }
  }

  function reveal() {
    header.classList.remove("is-scroll-hidden");
  }

  function apply() {
    ticking = false;
    var y = currentY();
    header.classList.toggle("is-condensed", y > 40);

    if (y <= THRESHOLD || menuOpen() || focusInside()) {
      reveal();
      lastY = y;
      return;
    }

    var dy = y - lastY;
    if (dy > DELTA) {
      header.classList.add("is-scroll-hidden");
      lastY = y;
    } else if (dy < -DELTA) {
      reveal();
      lastY = y;
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(apply);
  }

  function observeOpenState() {
    if (!window.MutationObserver) return;
    if (nav) {
      new MutationObserver(function () {
        if (menuOpen()) reveal();
      }).observe(nav, { attributes: true, attributeFilter: ["class"] });
    }
    if (toggle) {
      new MutationObserver(function () {
        if (menuOpen()) reveal();
      }).observe(toggle, { attributes: true, attributeFilter: ["aria-expanded"] });
    }
  }

  function revealWhenOpen() {
    if (menuOpen()) reveal();
  }

  header.addEventListener("focusin", reveal);
  header.addEventListener("pointerdown", reveal);
  if (toggle) {
    toggle.addEventListener("click", function () {
      revealWhenOpen();
      setTimeout(revealWhenOpen, 0);
    });
  }
  if (nav) {
    nav.addEventListener("click", function () {
      setTimeout(revealWhenOpen, 0);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  observeOpenState();
  apply();
})();
