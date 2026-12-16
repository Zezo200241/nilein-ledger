/* NILEIN — طبقة التفاعل v3 (المرحلة 1)
   شريط تنقّل يضيق عند التمرير فقط. لا يلمس أي منطق آخر. */
(function () {
  "use strict";
  var header = document.querySelector(".site-header");
  if (!header) return;

  var ticking = false;

  function apply() {
    ticking = false;
    var y = window.scrollY || document.documentElement.scrollTop || 0;
    header.classList.toggle("is-condensed", y > 40);
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(apply);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  apply();
})();
