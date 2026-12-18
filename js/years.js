/* صفحة السنوات الدراسية: بطاقات السنوات والانتقال إلى المكتبة مع حفظ الاختيار */
(function () {
  "use strict";
  var YEAR_NAMES = ["السنة الأولى", "السنة الثانية", "السنة الثالثة", "السنة الرابعة"];
  var LAST_SEL_KEY = "neelain-last-selection";
  var grid = document.getElementById("yearsGrid");
  if (!grid) return;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function savedYear() {
    try {
      var sel = JSON.parse(localStorage.getItem(LAST_SEL_KEY) || "null");
      var y = Number(sel && sel.year);
      return y >= 1 && y <= 4 ? y : null;
    } catch (_) { return null; }
  }

  function render() {
    var current = savedYear();
    grid.innerHTML = YEAR_NAMES.map(function (name, i) {
      var y = i + 1;
      var isCurrent = current === y;
      return '<button type="button" class="year-card nx-reveal' + (isCurrent ? " is-current" : "") + '" data-year="' + y + '"' + (isCurrent ? ' aria-current="true"' : "") + '>' +
        '<span class="year-index">YEAR 0' + y + '</span>' +
        '<h3>' + esc(name) + '</h3>' +
        '<p>السمستر ' + (y * 2 - 1) + ' و' + (y * 2) + '</p>' +
        '<div class="year-bottom"><span>' + (isCurrent ? "اختيارك الأخير" : "سمستران دراسيان") + '</span><span class="year-arrow">←</span></div>' +
      '</button>';
    }).join("");
  }

  grid.addEventListener("click", function (e) {
    var card = e.target.closest("[data-year]");
    if (!card) return;
    var y = Number(card.dataset.year);
    if (!(y >= 1 && y <= 4)) return;
    try {
      localStorage.setItem(LAST_SEL_KEY, JSON.stringify({ year: y, semester: null, filter: "الكل" }));
    } catch (_) {}
    window.location.href = "library.html";
  });

  render();
})();
