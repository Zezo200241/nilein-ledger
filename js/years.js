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

  var MY_SEM_KEY = "neelain-my-semester";
  function mySemester() {
    try {
      var v = JSON.parse(localStorage.getItem(MY_SEM_KEY) || "null");
      if (!v) return null;
      var y = Number(v.year), sn = Number(v.semester);
      if (!(y >= 1 && y <= 4)) return null;
      return { year: y, semester: sn >= 1 && sn <= 8 ? sn : null };
    } catch (_) { return null; }
  }

  function render() {
    var current = savedYear();
    var mine = mySemester();
    grid.innerHTML = YEAR_NAMES.map(function (name, i) {
      var y = i + 1;
      var isCurrent = current === y;
      var isMine = !!(mine && mine.year === y);
      var cls = "year-card nx-reveal" + (isCurrent ? " is-current" : "") + (isMine ? " is-saved" : "");
      return '<button type="button" class="' + cls + '" data-year="' + y + '"' + (isCurrent ? ' aria-current="true"' : "") + '>' +
        '<span class="year-index">YEAR 0' + y + '</span>' +
        '<h3>' + esc(name) + '</h3>' +
        '<p>السمستر ' + (y * 2 - 1) + ' و' + (y * 2) + '</p>' +
        '<span class="year-stats" data-year-stats="' + y + '"></span>' +
        (isMine && mine.semester ? '<span class="year-saved">سمسترك المحفوظ: السمستر ' + esc(String(mine.semester)) + '</span>' : '') +
        '<div class="year-bottom"><span>' + (isMine ? "سمستر محفوظ" : isCurrent ? "اختيارك الأخير" : "سمستران دراسيان") + '</span><span class="year-arrow">←</span></div>' +
      '</button>';
    }).join("");
    loadCounts();
  }

  /* أعداد حقيقية من قاعدة البيانات: المقررات والملفات المتاحة لكل سنة */
  function loadCounts() {
    var sb = window.supabaseClient || window._supabase;
    if (!sb && window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      try {
        sb = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
        window.supabaseClient = sb;
      } catch (_) { sb = null; }
    }
    if (!sb) return;
    Promise.all([
      sb.from("semesters").select("id,semester_no,academic_years(level_no)").eq("is_active", true),
      sb.from("subjects").select("id,semester_id").eq("is_active", true),
      sb.from("resources").select("id,subject_id").eq("status", "published")
    ]).then(function (rs) {
      var sem = rs[0] && !rs[0].error && Array.isArray(rs[0].data) ? rs[0].data : null;
      var sub = rs[1] && !rs[1].error && Array.isArray(rs[1].data) ? rs[1].data : null;
      var res = rs[2] && !rs[2].error && Array.isArray(rs[2].data) ? rs[2].data : null;
      if (!sem || !sub || !res) return;
      var semLevel = {}, subLevel = {}, subjectsByYear = { 1: 0, 2: 0, 3: 0, 4: 0 }, filesByYear = { 1: 0, 2: 0, 3: 0, 4: 0 };
      sem.forEach(function (x) {
        var lv = Number(x.academic_years && x.academic_years.level_no) || 1;
        semLevel[String(x.id)] = lv;
      });
      sub.forEach(function (x) {
        var lv = semLevel[String(x.semester_id)];
        if (!lv) return;
        subLevel[String(x.id)] = lv;
        subjectsByYear[lv] += 1;
      });
      res.forEach(function (x) {
        var lv = subLevel[String(x.subject_id)];
        if (lv) filesByYear[lv] += 1;
      });
      grid.querySelectorAll("[data-year-stats]").forEach(function (el) {
        var y = Number(el.dataset.yearStats);
        el.textContent = subjectsByYear[y] + " مقرر · " + filesByYear[y] + " ملف متاح";
        el.classList.add("has-data");
      });
    }).catch(function () { /* تبقى البطاقات تعمل بلا أعداد */ });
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
