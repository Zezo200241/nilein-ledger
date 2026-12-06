/* ============================================================
   NILEIN — بريف الأسبوع (v35)
   - يعرض آخر بريف منشور من جدول briefs (لو موجود).
   - ولو ما في بريف منشور، يبني تقريراً تلقائياً من بيانات المكتبة
     المحمّلة أصلاً (بدون أي نداء ذكاء اصطناعي ولا حمل إضافي).
   - لا يعطّل الصفحة: أي خطأ يترك التقرير الآلي كما هو.
   ============================================================ */
(() => {
  "use strict";

  const section = document.getElementById("weekly");
  if (!section) return;

  const titleEl = document.getElementById("briefTitle");
  const bodyEl = document.getElementById("briefBody");
  const statsEl = document.getElementById("briefStats");
  const dateEl = document.getElementById("briefDate");
  const sourceEl = document.getElementById("briefSource");
  const moreBtn = document.getElementById("briefMore");
  const sourcesEl = document.getElementById("briefSources");

  let fullBody = "";
  let db = null;
  try {
    if (window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
    }
  } catch (_) { db = null; }

  const num = (n) => Number(n || 0).toLocaleString("en-US");
  const arDate = (value) => {
    const d = value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return "";
    try {
      return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
    } catch (_) {
      return d.toISOString().slice(0, 10);
    }
  };

  function libraryData() {
    const bag = window.nileinData || {};
    const resources = Array.isArray(bag.resources) ? bag.resources : (window.resources || []);
    const counts = bag.downloadCounts || window.downloadCounts || {};
    return { resources, counts };
  }

  function computeStats() {
    const { resources, counts } = libraryData();
    if (!Array.isArray(resources) || resources.length === 0) return null;

    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let addedThisWeek = 0;
    let totalDownloads = 0;
    let topTitle = "";
    let topDownloads = 0;
    const bySubject = new Map();

    resources.forEach((r) => {
      const created = Date.parse(r.created_at || "");
      if (Number.isFinite(created) && created >= weekAgo) addedThisWeek += 1;

      const dl = Number(counts[r.id] || 0);
      totalDownloads += dl;
      if (dl > topDownloads) { topDownloads = dl; topTitle = r.title || ""; }

      const subject = r.subject_name || "غير مصنّف";
      bySubject.set(subject, (bySubject.get(subject) || 0) + dl);
    });

    let topSubject = "";
    let topSubjectValue = -1;
    bySubject.forEach((value, key) => {
      if (value > topSubjectValue) { topSubjectValue = value; topSubject = key; }
    });

    const subjects = new Set(resources.map((r) => r.subject_name).filter(Boolean));

    return {
      total: resources.length,
      addedThisWeek,
      totalDownloads,
      topTitle,
      topDownloads,
      topSubject,
      topSubjectDownloads: Math.max(0, topSubjectValue),
      subjectsCount: subjects.size
    };
  }

  function autoReport(stats) {
    const bits = [];
    if (stats.addedThisWeek > 0) {
      bits.push("أُضيف هذا الأسبوع " + num(stats.addedThisWeek) + " ملفاً جديداً ليصبح إجمالي المكتبة " + num(stats.total) + " ملفاً.");
    } else {
      bits.push("لم تُضف ملفات جديدة هذا الأسبوع، والمكتبة تضم " + num(stats.total) + " ملفاً جاهزاً للمراجعة.");
    }
    if (stats.totalDownloads > 0) {
      bits.push("سجّلت المنصة " + num(stats.totalDownloads) + " تنزيلاً.");
      if (stats.topTitle && stats.topDownloads > 0) {
        bits.push("والملف الأكثر تنزيلاً هو «" + stats.topTitle + "» بـ" + num(stats.topDownloads) + " تنزيل.");
      }
      if (stats.topSubject && stats.topSubjectDownloads > 0) {
        bits.push("وأكثر المواد نشاطاً: «" + stats.topSubject + "».");
      }
    }
    return bits.join(" ");
  }

  function renderStats(stats) {
    if (!statsEl) return;
    if (!stats) { statsEl.innerHTML = ""; return; }
    const chips = [
      { label: "ملف في المكتبة", value: num(stats.total) },
      { label: "جديد هذا الأسبوع", value: num(stats.addedThisWeek) },
      { label: "إجمالي التنزيلات", value: num(stats.totalDownloads) },
      { label: "مادة نشطة", value: num(stats.subjectsCount) }
    ];
    statsEl.innerHTML = chips
      .map((c) => '<div class="nx-brief-chip"><strong>' + c.value + "</strong><span>" + c.label + "</span></div>")
      .join("");
  }

  function setBody(text) {
    fullBody = String(text || "").trim();
    if (!bodyEl) return;
    bodyEl.textContent = fullBody;
    bodyEl.classList.remove("is-open");
    if (moreBtn) {
      moreBtn.hidden = true;
      moreBtn.setAttribute("aria-expanded", "false");
      moreBtn.textContent = "اقرأ المزيد";
    }
    requestAnimationFrame(() => {
      if (!moreBtn || !bodyEl) return;
      if (bodyEl.scrollHeight - bodyEl.clientHeight > 24) moreBtn.hidden = false;
    });
  }

  function applyStatsReport() {
    const stats = computeStats();
    renderStats(stats);
    if (!stats) return;
    /* لا نطمس نصاً منشوراً من الإدارة */
    if (section.dataset.hasPublished === "1") return;
    setBody(autoReport(stats));
    if (sourceEl) sourceEl.textContent = "تقرير آلي من بيانات المنصة · " + arDate();
  }

  moreBtn?.addEventListener("click", () => {
    if (!bodyEl) return;
    const open = bodyEl.classList.toggle("is-open");
    moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
    moreBtn.textContent = open ? "أقل" : "اقرأ المزيد";
  });

  function renderSources(list) {
    if (!sourcesEl) return;
    if (!Array.isArray(list) || list.length === 0) { sourcesEl.hidden = true; sourcesEl.innerHTML = ""; return; }
    sourcesEl.innerHTML = list.slice(0, 4).map((s) => {
      const url = String((s && s.url) || "");
      const name = String((s && s.name) || "مصدر");
      const title = String((s && s.title) || "");
      if (!/^https?:\/\//i.test(url)) return "";
      const label = (name + (title ? " · " + title : "")).replace(/[<>"]/g, "");
      return '<a href="' + url.replace(/"/g, "%22") + '" target="_blank" rel="noopener nofollow"><span>' + label + "</span></a>";
    }).join("");
    sourcesEl.hidden = sourcesEl.innerHTML.trim() === "";
  }

  async function loadPublishedBrief() {
    if (!db) return;
    try {
      const { data, error } = await db
        .from("briefs")
        .select("title,body,week_start,published_at,created_at,stats")
        .eq("status", "published")
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) return; /* الجدول غير موجود أو لا صلاحية: نكمل بالتقرير الآلي */
      const brief = Array.isArray(data) ? data[0] : null;
      if (!brief) return;

      section.dataset.hasPublished = "1";
      renderSources(brief.stats && brief.stats.sources);
      if (titleEl && brief.title) titleEl.textContent = brief.title;
      setBody(brief.body || "");
      if (dateEl) dateEl.textContent = arDate(brief.week_start || brief.published_at || brief.created_at);
      if (sourceEl) sourceEl.textContent = "بريف منشور من مشرفي المنصة";
    } catch (_) { /* صامت */ }
  }

  function boot() {
    /* انتظر تحميل بيانات المكتبة إن لم تكن جاهزة */
    if (window.nileinData && Array.isArray(window.nileinData.resources) && window.nileinData.resources.length) {
      applyStatsReport();
    }
    loadPublishedBrief();
  }

  document.addEventListener("nilein:sections-updated", () => {
    applyStatsReport();
    if (dateEl && !dateEl.textContent) dateEl.textContent = arDate();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
