/* ============================================================
   NILEIN — بريف الأسبوع (v36)
   يعرض آخر بريف منشور من جدول briefs (أخبار المهنة والاقتصاد).
   لا يحسب أي إحصائيات هنا: أرقام المكتبة مكانها قسم المكتبة.
   لا يظهر القسم إطلاقاً قبل أول بريف ينشره المشرف.
   ============================================================ */
(() => {
  "use strict";

  const section = document.getElementById("weekly");
  if (!section) return;

  const titleEl = document.getElementById("briefTitle");
  const bodyEl = document.getElementById("briefBody");
  const dateEl = document.getElementById("briefDate");
  const sourceEl = document.getElementById("briefSource");
  const moreBtn = document.getElementById("briefMore");
  const sourcesEl = document.getElementById("briefSources");

  let fullBody = "";
  let db = window.supabaseClient || window._supabase || null;
  try {
    if (!db && window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
      window.supabaseClient = window._supabase = db;
    }
  } catch (_) { db = null; }

  const arDate = (value) => {
    const d = value ? new Date(value) : new Date();
    if (Number.isNaN(d.getTime())) return "";
    try {
      return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
    } catch (_) {
      return d.toISOString().slice(0, 10);
    }
  };

  /* تقطيع نص البريف الطويل إلى فقرات مقروءة (بلا تغيير في الكلمات) */
  function splitParagraphs(text) {
    const raw = String(text || "").replace(/\r/g, "").trim();
    if (!raw) return [];
    let parts = raw.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === 1) parts = raw.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    const out = [];
    parts.forEach((part) => {
      if (part.length <= 300) { out.push(part); return; }
      const sentences = part.match(/[^.؟!]+[.؟!]+["»”]?|[^.؟!]+$/g) || [part];
      let buf = "";
      sentences.forEach((piece) => {
        const sentence = piece.trim();
        if (!sentence) return;
        if (buf && (buf + " " + sentence).length > 300) { out.push(buf); buf = sentence; }
        else buf = buf ? buf + " " + sentence : sentence;
      });
      if (buf) out.push(buf);
    });
    return out;
  }

  function setBody(text) {
    fullBody = String(text || "").trim();
    if (!bodyEl) return;
    const parts = splitParagraphs(fullBody);
    bodyEl.textContent = "";
    parts.forEach((part) => {
      const p = document.createElement("p");
      p.textContent = part;
      bodyEl.appendChild(p);
    });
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

  /* أسماء عربية للمصادر الأجنبية حتى لا يظهر نص إنجليزي على الواجهة */
  const SOURCE_AR = {
    "AccountingWEB": "أكونتينغ ويب",
    "BBC Business": "بي بي سي للأعمال",
    "CNBC": "سي إن بي سي",
    "Reuters": "رويترز",
    "Dabanga Radio TV Online": "راديو دبنقا",
    "Al Jazeera": "الجزيرة نت"
  };
  const arabicName = (name) => {
    const key = String(name || "").trim();
    if (SOURCE_AR[key]) return SOURCE_AR[key];
    if (/[\u0600-\u06FF]/.test(key)) return key;
    return "مصدر";
  };

  function renderSources(list) {
    if (!sourcesEl) return;
    if (!Array.isArray(list) || list.length === 0) {
      sourcesEl.hidden = true;
      sourcesEl.innerHTML = "";
      return;
    }
    const seen = new Set();
    const chips = [];
    list.forEach((s) => {
      const url = String((s && s.url) || "");
      if (!/^https?:\/\//i.test(url)) return;
      const label = arabicName(s && s.name);
      if (seen.has(label)) return;
      seen.add(label);
      chips.push('<a href="' + url.replace(/"/g, "%22") + '" target="_blank" rel="noopener nofollow"><span>' + label + "</span></a>");
    });
    sourcesEl.innerHTML = chips.slice(0, 4).join("");
    sourcesEl.hidden = sourcesEl.innerHTML.trim() === "";
  }

  moreBtn?.addEventListener("click", () => {
    if (!bodyEl) return;
    const open = bodyEl.classList.toggle("is-open");
    moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
    moreBtn.textContent = open ? "أقل" : "اقرأ المزيد";
    if (open && window.NXTrack) window.NXTrack("brief-expand");
  });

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
      if (error) return;
      const brief = Array.isArray(data) ? data[0] : null;
      if (!brief || !String(brief.body || "").trim()) return;

      if (titleEl && brief.title) titleEl.textContent = brief.title;
      setBody(brief.body);
      renderSources(brief.stats && brief.stats.sources);
      if (dateEl) dateEl.textContent = arDate(brief.week_start || brief.published_at || brief.created_at);
      if (sourceEl) sourceEl.textContent = "بريف منشور من مشرفي المنصة";
      section.hidden = false;
      if (window.NXTrack) window.NXTrack("brief-open");
    } catch (_) { /* صامت: يبقى القسم مخفياً */ }
  }

  loadPublishedBrief();
})();
