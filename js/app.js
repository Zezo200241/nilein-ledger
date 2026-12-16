/* === NILEIN_SAFE_OBSERVER (B7) === */
(function(){
  if (window.__NILEIN_SAFE_OBSERVER__) return; window.__NILEIN_SAFE_OBSERVER__ = true;
  const Native = window.MutationObserver; if (!Native) return;
  window.MutationObserver = function (cb) {
    let busy = false, t = null;
    const inner = new Native(function (m, o) {
      if (busy) return; clearTimeout(t);
      t = setTimeout(function () { busy = true; try { cb(m, o); } finally { setTimeout(function(){ busy = false; }, 50); } }, 120);
    });
    const ob = inner.observe.bind(inner);
    inner.observe = function (target, opts) {
      if (target === document.body || target === document.documentElement || target === document) return;
      return ob(target, opts);
    };
    return inner;
  };
  window.MutationObserver.prototype = Native.prototype;
})();

window.NILEIN_FAQS = [{"q": "ما هي منصة «محاسبة النيلين – الدفعة 33»؟", "a": "هي مساحة أكاديمية تنظيمية صممها ويديرها طلاب الدفعة 33 بكلية التجارة – جامعة النيلين، بهدف تجميع المقررات الدراسية، الشيتات، الملخصات، والامتحانات السابقة في مكان واحد يسهل الوصول إليه دون عناء البحث في القنوات المتفرقة."}, {"q": "كيف أصل إلى مواد وملفات سمستر معين؟", "a": "يمكنك التوجه إلى قسم «السنوات الدراسية» واختيار السنة ثم السمستر المطلوب، أو استخدام شريط البحث السريع في «المكتبة الدراسية» (أو اختصار Ctrl + K) للبحث باسم المقرر أو تصنيف الملف (محاضرات، شيتات، امتحانات، ملخصات)."}, {"q": "كيف تعمل ميزة «محفوظاتي»؟", "a": "تتيح لك ميزة «محفوظاتي» وضع علامة نجمة (★) على المقررات أو الملفات المهمة لديك لتتمكن من الوصول إليها بسرعة لاحقاً دون الحاجة لإعادة البحث عنها في كل مرة."}, {"q": "لديّ شيتات أو ملخصات، كيف أشاركها مع الدفعة؟", "a": "يمكنك المساهمة بسهولة من خلال الضغط على زر «رفع مستند أو مرجع دراسي» في قسم بوابة المشاركة الطلابية، ثم تحديد السنة والسمستر والمقرر وإرفاق الملف (PDF أو صورة). سيصل الملف إلى المشرفين لمراجعته واعتماده في المكتبة."}, {"q": "كم يستغرق ظهور الملف الذي قمت برفعه في المكتبة؟", "a": "تخضع جميع الملفات المرفوعة لمراجعة سريعة من قبل مشرفي المنصة للتأكد من وضوحها وصحة تصنيفها وعدم تكرارها، وتُعتمد وتُنشر في المكتبة عادةً خلال 24 ساعة."}, {"q": "وجدت ملفاً ناقصاً أو خطأً في اسم مقرر، كيف أبلغ عنه؟", "a": "من خلال نافذة «تواصل مع المشرفين»، اختر نوع المساهمة (بلاغ عن ملف ناقص أو خطأ، أو مقترح تحديث جدول)، واكتب التفاصيل وسنقوم بالتعديل فوراً."}, {"q": "هل المنصة رسمية وتابعة لإدارة الكلية؟", "a": "المنصة هي مبادرة طلابية مستقلة لخدمة وتنظيم شؤون طلاب الدفعة 33 وتسهيل دراستهم، ولا تُغني عن متابعة الإعلانات الرسمية الصادرة عن إدارة كلية التجارة أو منصة التعليم الإلكتروني للجامعة."}];
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
  window.supabaseClient = window._supabase = db;
  const yearsGrid = $("#yearsGrid"), resourceGrid = $("#resourceGrid"), searchInput = $("#searchInput"), searchClear = $("#searchClear"), splash = $("#splash");
  const yearNames = ["السنة الأولى", "السنة الثانية", "السنة الثالثة", "السنة الرابعة"];
  let semesters = [], subjects = [], resources = [], downloadCounts = {};
  let savedIds = (() => { try { const v = JSON.parse(localStorage.getItem("neelain-saved-courses") || "[]"); return new Set(Array.isArray(v) ? v.map(String) : []); } catch (_) { return new Set(); } })();
  let activeFilter = "الكل", activeYear = null, activeSemester = null, subjectId = null, currentPreviewItem = null, showAllResources = false;
  const LAST_SEL_KEY = "neelain-last-selection";
  const MY_SEM_KEY = "neelain-my-semester";
  function readJson(key){ try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (_) { return null; } }
  function saveLastSelection(){
    try { localStorage.setItem(LAST_SEL_KEY, JSON.stringify({ year: activeYear, semester: activeSemester, filter: activeFilter })); } catch (_) {}
  }
  function readMySemester(){ const v = readJson(MY_SEM_KEY); if (!v) return null; const y=Number(v.year), s=Number(v.semester); if (!(y>=1&&y<=4) || !(s>=1&&s<=8)) return null; return {year:y, semester:s}; }
  function saveMySemester(){
    if (!activeYear || !activeSemester) { toast("اختر السنة والسمستر أولاً ثم احفظه كسمسترك."); return; }
    try { localStorage.setItem(MY_SEM_KEY, JSON.stringify({ year: activeYear, semester: activeSemester })); } catch (_) {}
    syncMySemesterButtons();
    toast("تم حفظ السمستر كاختيارك.");
  }
  function applySelection(sel){
    if (!sel) return;
    const y = Number(sel.year); const sem = Number(sel.semester);
    if (y>=1 && y<=4) activeYear = y; else activeYear = null;
    if (sem>=1 && sem<=8) activeSemester = sem; else activeSemester = null;
    if (typeof sel.filter === "string" && sel.filter) activeFilter = sel.filter;
  }
  function syncMySemesterButtons(){
    const my = readMySemester();
    const go = document.getElementById("goMySemesterBtn");
    const save = document.getElementById("saveMySemesterBtn");
    if (go) { go.hidden = !my; go.textContent = my ? `سمستري (س${my.year}/ف${my.semester})` : "سمستري"; }
    if (save) save.textContent = (activeYear && activeSemester) ? "حفظ كسمستري" : "حفظ كسمستري";
  }

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const norm = v => String(v || "").toLowerCase().replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[\u064B-\u065F]/g,"").trim();
  const fmtSize = n => !n ? "—" : n < 1024 ? n + " B" : n < 1048576 ? (n/1024).toFixed(1) + " KB" : (n/1048576).toFixed(1) + " MB";
  const fmtDateTime = iso => { try { const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }); } catch (_) { return ""; } };

  /* WAVE2_DESIGN_FIXES: natural lecture order, duplicate collapse, single results counter */
  const AR_ORDINAL_WORDS = [
    ["الحاديه عشره", "11"], ["الثانيه عشره", "12"], ["الثالثه عشره", "13"],
    ["العاشره", "10"], ["التاسعه", "9"], ["الثامنه", "8"], ["السابعه", "7"],
    ["السادسه", "6"], ["الخامسه", "5"], ["الرابعه", "4"], ["الثالثه", "3"],
    ["الثانيه", "2"], ["الاولي", "1"]
  ];
  const toWesternDigits = v => String(v || "").replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

  function resourceOrderNo(r) {
    let t = norm(toWesternDigits(r && r.title));
    for (const [word, num] of AR_ORDINAL_WORDS) t = t.split(word).join(" " + num + " ");
    const m = t.match(/(\d{1,3})/);
    return m ? Number(m[1]) : null;
  }

  function sortByLectureNumber(items) {
    return items
      .map((r, i) => ({ r, i, k: resourceOrderNo(r) }))
      .sort((a, b) => {
        const ak = a.k == null ? Infinity : a.k, bk = b.k == null ? Infinity : b.k;
        if (ak !== bk) return ak - bk;
        return a.i - b.i;
      })
      .map(x => x.r);
  }

  function collapseDuplicateResources(list) {
    const best = new Map();
    list.forEach(r => {
      const key = [r.subject_id, norm(r.title), r.display_type, r.format].join("|");
      const score = (r.file_path || r.external_url ? 2 : 0) + Number(downloadCounts[r.id] || 0) / 1e6;
      const prev = best.get(key);
      if (!prev || score > prev.score) best.set(key, { r, score });
    });
    const keep = new Set([...best.values()].map(x => String(x.r.id)));
    return list.filter(r => keep.has(String(r.id)));
  }

  function updateResultsCount(n) {
    const total = Math.max(0, Number(n) || 0);
    const label = total === 0 ? "لا نتائج" : total === 1 ? "نتيجة واحدة" : total + " نتيجة";
    const pathPill = document.querySelector("#activePath .result-count-pill");
    if (pathPill) pathPill.textContent = label;
    const legacyCount = document.getElementById("stage44ResultCount");
    if (legacyCount) legacyCount.textContent = "النتائج: " + total;
    document.querySelectorAll("[data-results-count]").forEach(el => { el.textContent = label; });
  }

  function toast(msg) {
    const el = $("#toast"); if (!el) return;
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2500);
  }

  function closeSplash() {
    if (!splash) return;
    splash.classList.add("splash-go-up", "swipe-up-exit", "is-leaving");
    splash.style.opacity = "0";
    splash.style.pointerEvents = "none";
    setTimeout(() => splash.parentNode && splash.remove(), 350);
  }
  
  

  window.__NILEIN_SYNC_SAVED__ = ids => { savedIds = new Set((Array.isArray(ids) ? ids : []).map(String)); updateSavedBadge(); refresh(); };

  function updateSavedBadge() {
    const b = $("#savedCountBadge"); if (b) b.textContent = String(savedIds.size);
  }

  function renderYears() {
    if (!yearsGrid) return;
    yearsGrid.innerHTML = yearNames.map((n, i) => `
      <button class="year-card reveal in-view" data-year="${i + 1}" style="opacity:1;transform:none;">
        <span class="year-index">YEAR 0${i + 1}</span>
        <h3>${n}</h3>
        <p>السمستر ${i * 2 + 1} و${i * 2 + 2}</p>
        <div class="year-bottom"><span>سمستران دراسيان</span><span class="year-arrow">←</span></div>
      </button>`).join("");
  }

  /* WAVE2: content_kind (lecture|sheet|exam|summary) with backward-compatible fallback */
  const KIND_BY_DISPLAY_TYPE = {
    "محاضرات": "lecture", lecture: "lecture",
    "شيتات": "sheet", sheet: "sheet",
    "امتحانات": "exam", exam: "exam",
    "ملخصات": "summary", summary: "summary",
    "ملفات": "other", other: "other", file: "file", link: "link", LINK: "link"
  };
  const KIND_FILTER_LABELS = { "محاضرات": "lecture", "شيتات": "sheet", "امتحانات": "exam", "ملخصات": "summary" };

  function kindOf(r) {
    const k = String(r?.content_kind || "").trim().toLowerCase();
    if (["lecture", "sheet", "exam", "summary", "other", "file", "link"].includes(k)) return k;
    const dk = KIND_BY_DISPLAY_TYPE[String(r?.display_type || "").trim()];
    return dk || "other";
  }

  function currentList() {
    const q = typeof norm === "function" ? norm(document.getElementById("searchInput")?.value || "") : String(document.getElementById("searchInput")?.value || "").trim().toLowerCase();
    return resources.filter(r => {
      const sub = subjects.find(s => s.id === r.subject_id);
      const sem = semesters.find(s => s.id === sub?.semester_id);
      const y = sem?.level_no || r.year;
      const sn = sem?.semester_no || r.semester;
      const okYear = !activeYear || y === activeYear;
      const okSem = !activeSemester || sn === activeSemester;
      const activeKind = KIND_FILTER_LABELS[activeFilter] || null;
      const okFilter = activeFilter === "الكل"
        || (activeFilter === "محفوضاتي" && savedIds.has(r.id))
        || (activeKind ? kindOf(r) === activeKind : false);
      const hay = norm([r.title, sub?.name, r.subject_name, r.description, r.display_type, y, sn].join(" "));
      const okSubject = !subjectId || String(r.subject_id) === String(subjectId);
      return okYear && okSem && okSubject && okFilter && (!q || hay.includes(q));
    });
  }

  function renderSemesters() {
    const w = $("#semesterControls"); if (!w) return;
    if (!activeYear) { w.hidden = true; w.innerHTML = ""; return; }
    const list = semesters.filter(s => s.level_no === activeYear).sort((a, b) => a.semester_no - b.semester_no);
    w.hidden = false;
    w.innerHTML = `<button class="semester-chip ${!activeSemester ? "active" : ""}" data-semester="all">الكل</button>` +
      list.map(s => `<button class="semester-chip ${activeSemester === s.semester_no ? "active" : ""}" data-semester="${s.semester_no}">${esc(s.name || "السمستر " + s.semester_no)}</button>`).join("");
  }


  function __sectioned(items, card) {
    const off = items.filter(r => r.content_category === "official");
    const add = items.filter(r => r.content_category !== "official");
    const head = t => `<h4 class="res-section-title">${t}</h4>`;
    const both = off.length > 0 && add.length > 0; /* العنوان الثاني لا يظهر إلا مع وجود قسم رسمي */
    return (off.length ? head("المستندات الرسمية للجامعة") + off.map(card).join("") : "")
         + (add.length ? (both ? head("المراجع والملفات الإضافية") : "") + add.map(card).join("") : "");
  }

  const SUBJECT_HUES = [162, 205, 255, 32, 338, 188, 45, 272];
  function subjectHue(name) {
    const str = String(name || "");
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 33 + str.charCodeAt(i)) >>> 0;
    return SUBJECT_HUES[h % SUBJECT_HUES.length];
  }
  function highlightMatch(text, q) {
    const safe = esc(text);
    const raw = String(q || "").trim();
    if (raw.length < 2) return safe;
    try {
      const re = new RegExp("(" + raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      return safe.replace(re, '<mark class="hit">$1</mark>');
    } catch (_) { return safe; }
  }

  function renderResources() {
    if (!resourceGrid) return;
    const fullList = currentList();
    const q = String(document.getElementById("searchInput")?.value || "").trim();
    const compactHome = !showAllResources && !activeYear && !activeSemester && activeFilter === "الكل" && !q;
    const list = compactHome ? fullList.slice(0, 6) : fullList;
    const showAllWrap = $("#showAllResourcesWrap");
    const showAllBtn = $("#showAllResourcesBtn");
    if (showAllWrap) showAllWrap.hidden = !(compactHome && fullList.length > 6);
    if (showAllBtn) showAllBtn.textContent = `عرض كل الملفات (${fullList.length})`;
    const groups = new Map();
    list.forEach(r => {
      const sub = subjects.find(s => s.id === r.subject_id);
      const key = r.subject_id || "general";
      if (!groups.has(key)) groups.set(key, { name: sub?.name || "موارد عامة", items: [], total: 0 });
      groups.get(key).items.push(r);
      groups.get(key).total += Number(downloadCounts[r.id] || 0);
    });
    resourceGrid.innerHTML = [...groups].map(([, g]) => `
      <section class="subject-group" style="--subj-h:${subjectHue(g.name)}">
        <header class="subject-heading"><div class="subject-title"><span class="subject-dot" aria-hidden="true"></span><h3>${esc(g.name)}</h3><span class="subject-count">${g.items.length} ملف</span></div><span class="badge">↓ ${g.total} تنزيل</span></header>
        <div class="subject-resources">${__sectioned(sortByLectureNumber(g.items), r => `
          <article class="resource-card" data-resource-card data-id="${esc(r.id)}" data-type="${esc(r.display_type)}">
            <div class="file-icon">${esc(r.format)}</div>
            <div class="resource-info">
              <h3>${highlightMatch(r.title, q)}</h3>
              <p class="resource-sub">${esc(r.year_label)} · ${esc(r.semester_label)}</p>
              <div class="resource-meta resource-meta-compact">
                <span class="meta-item"><span>${esc(r.format || r.display_type)}</span><i class="meta-dot">•</i></span>
                <span class="meta-item"><span>${esc(r.size_label)}</span><i class="meta-dot">•</i></span>
                ${r.uploaded_label ? `<span class="meta-item"><span>${esc(r.uploaded_label)}</span><i class="meta-dot">•</i></span>` : ""}
                <span>↓ ${Number(downloadCounts[r.id] || 0)}</span>
              </div>
            </div>
            <div class="card-actions">
              <button class="bookmark-btn ${savedIds.has(r.id) ? "is-saved" : ""}" data-bookmark="${esc(r.id)}" aria-pressed="${savedIds.has(r.id) ? "true" : "false"}" aria-label="${savedIds.has(r.id) ? "إزالة من المحفوظات" : "حفظ" }" title="${savedIds.has(r.id) ? "إزالة من المحفوظات" : "حفظ"}">${savedIds.has(r.id) ? "★" : "☆"}</button>
              <button class="file-download" data-id="${esc(r.id)}" aria-label="تحميل الملف" title="تحميل"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 19h14"/></svg></button>
              <button class="file-print" data-id="${esc(r.id)}" aria-label="طباعة الملف" title="طباعة"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3.5h10V8"/><rect x="4" y="8" width="16" height="8.5" rx="2.2"/><path d="M7 13.5h10V21H7Z"/><path d="M7.6 16.5h8.8"/></svg></button>
              <button class="file-open file-preview" data-id="${esc(r.id)}" aria-label="معاينة الملف" title="معاينة"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.7"/></svg></button>
            </div>
          </article>`)}</div>
      </section>`).join("");

    /* WAVE2_DESIGN_FIXES: remember the natural (lecture-number) order so sorting can restore it */
    [...resourceGrid.querySelectorAll(".resource-card[data-resource-card]")].forEach((card, i) => {
      card.dataset.naturalOrder = String(i);
    });

    const empty = $("#emptyState");
    if (empty && list.length === 0) {
      const none = !resources.length;
      const t = $("#emptyTitle"), d = $("#emptyDesc");
      if (t) t.textContent = none ? "لا توجد مواد مضافة حالياً" : "لا نتائج لهذا الفلتر";
      if (d) d.textContent = none ? "ستظهر المستندات هنا فور اعتمادها من المشرفين." : "جرّب تغيير السنة أو السمستر أو كلمة البحث.";
    }
    if (empty) {
      empty.hidden = list.length > 0;
      resourceGrid.hidden = list.length === 0;
    }

    /* المرحلة 2: عدّاد على شرائح الفلترة */
    const kindCounts = { lecture: 0, sheet: 0, exam: 0, summary: 0 };
    resources.forEach(r => { const k = kindOf(r); if (k in kindCounts) kindCounts[k]++; });
    document.querySelectorAll(".filter-chip").forEach(ch => {
      const f = ch.dataset.filter;
      if (!f || f === "محفوظاتي") return;
      const n = f === "الكل" ? resources.length : (kindCounts[KIND_FILTER_LABELS[f]] || 0);
      ch.dataset.count = String(n);
    });
  }

  const __trackedSearches = new Set();
  function trackSearch() {
    if (!window.NXTrack) return;
    const q = String(document.getElementById("searchInput")?.value || "").trim();
    if (q.length < 2 || __trackedSearches.has(q)) return;
    __trackedSearches.add(q);
    window.NXTrack("library-search");
  }

  function refresh() {
    trackSearch();
    renderSemesters();
    renderResources();
    const list = currentList();
    const pathEl = $("#activePath");
    if (pathEl) {
      const bits = ["المكتبة العامة", activeFilter !== "الكل" ? activeFilter : "", activeYear ? yearNames[activeYear - 1] : "جميع السنوات", activeSemester ? "السمستر " + activeSemester : ""].filter(Boolean);
      pathEl.innerHTML = bits.map((x, i) => (i ? "<span>›</span>" : "") + "<span>" + esc(x) + "</span>").join("") + `<span class="result-count-pill"></span>`;
    }
    updateResultsCount(list.length);
    saveLastSelection();
    syncMySemesterButtons();
  }

  async function downloadResource(r, act) {
    if (!r) return;
    if (act?.dataset?.busy === "1") return;
    const old = act ? act.textContent : "";
    if (act) { act.dataset.busy = "1"; act.disabled = true; act.textContent = "جارٍ تجهيز الملف…"; }
    try {
      const ext = String(r.external_url || "").trim();
      if (ext && !r.file_path) { window.open(/^https?:\/\//i.test(ext) ? ext : "https://" + ext.replace(/^\/+/, ""), "_blank", "noopener,noreferrer"); return; }
      const path = String(r.file_path || "").replace(/^\/+/, ""); if (!path) throw Error("لا يوجد مسار ملف لهذا المورد.");
      const { data, error } = await db.storage.from("academic-resources").createSignedUrl(path, 300, { download: r.file_name || true });
      if (error || !data?.signedUrl) throw Error(error?.message || "تعذر إنشاء رابط آمن للملف الخاص.");
      const a = document.createElement("a"); a.href = data.signedUrl; a.target = "_blank"; a.rel = "noopener noreferrer"; a.download = r.file_name || r.title || "file"; document.body.appendChild(a); a.click(); a.remove();
      if (r.id) {
        const { data: count, error: rpcError } = await db.rpc("register_resource_download", { p_resource_id: r.id });
        if (rpcError) { toast("تم طلب الملف، لكن تعذر تحديث عداد التنزيلات."); console.error(rpcError); }
        else {
          downloadCounts[r.id] = Number(count ?? (Number(downloadCounts[r.id] || 0) + 1));
          const d = $("#previewDetails"); if (d) d.innerHTML = `
              <div class="preview-detail"><b>${esc(r.year_label)}</b><span>السنة</span></div><div class="preview-detail"><b>${esc(r.semester_label)}</b><span>السمستر</span></div>
              <div class="preview-detail"><b>${esc(r.size_label)}</b><span>الحجم</span></div><div class="preview-detail"><b>${downloadCounts[r.id]}</b><span>التنزيلات</span></div><div class="preview-detail"><b>${esc(r.uploaded_label || "—")}</b><span>تاريخ الرفع</span></div>`;
          renderResources();
        }
      }
    } catch (e) { toast("تعذر فتح الملف: " + (e?.message || e)); console.error(e); }
    finally { if (act) { act.dataset.busy = "0"; act.disabled = !r.file_path && !r.external_url; act.textContent = old; } }
  }
  function printResource(r) {
    const ext = String(r.external_url || "").trim();
    const path = String(r.file_path || "").replace(/^\/+/, "");
    const printable = Boolean(r.file_path || r.external_url);
    const actPrint = $("#previewActionPrint");
    if (actPrint) { actPrint.disabled = !printable; }
    if (!printable) { toast("لا يوجد ملف متاح للطباعة حالياً."); return; }
    const finishPrint = (url) => {
      const w = window.open(url, "_blank");
      if (!w) { toast("تعذر فتح نافذة الطباعة. اضغط «تنزيل الملف» ثم اطبع من المتصفح."); return; }
      try { w.opener = null; } catch (_) {}
      try { w.addEventListener("load", () => { setTimeout(() => { try { w.focus(); w.print(); } catch (_) { toast("تعذر تشغيل طباعة الملف."); } }, 700); }); } catch (_) {}
    };
    if (ext && !path) { finishPrint(/^https?:\/\//i.test(ext) ? ext : "https://" + ext.replace(/^\/+/, "")); return; }
    db.storage.from("academic-resources").createSignedUrl(String(path), 300).then(({ data, error }) => {
      if (error || !data?.signedUrl) { toast("تعذر إنشاء رابط الطباعة: " + (error?.message || "خطأ")); return; }
      finishPrint(data.signedUrl);
    }).catch(e => toast("تعذر فتح الملف للطباعة: " + (e?.message || e)));
  }
  function openPreview(r) {
    currentPreviewItem = r;
    window.__CURRENT_PREVIEW_ITEM__ = r;
    $("#previewTitle").textContent = r.title;
    $("#previewSubtitle").textContent = r.display_type + " · " + r.format;
    $("#previewFileMark").textContent = r.format;
    $("#previewDetails").innerHTML = `
      <div class="preview-detail"><b>${esc(r.year_label)}</b><span>السنة</span></div>
      <div class="preview-detail"><b>${esc(r.semester_label)}</b><span>السمستر</span></div>
      <div class="preview-detail"><b>${esc(r.size_label)}</b><span>الحجم</span></div>
      <div class="preview-detail"><b>${Number(downloadCounts[r.id] || 0)}</b><span>التنزيلات</span></div>
      <div class="preview-detail"><b>${esc(r.uploaded_label || "—")}</b><span>تاريخ الرفع</span></div>`;
        const act=$("#previewAction");
    if(act){act.disabled=!r.file_path&&!r.external_url;act.textContent=r.file_path?"تحميل الملف ↓":r.external_url?"فتح الرابط ↗":"غير متاح";
      act.onclick=()=>downloadResource(r, act);
    }
    const actPrint=$("#previewActionPrint");
    if(actPrint){
      actPrint.disabled=!r.file_path&&!r.external_url;
      actPrint.onclick=()=>printResource(r);
    }
    $("#previewDialog")?.showModal();
  }
  async function updateVisits() {
    const el = $("#siteVisitsCount"); if (!el) return;
    let n = Number(localStorage.getItem("neelain-visits") || 0);
    if (!sessionStorage.getItem("neelain-visited")) {
      n = Math.max(1, n + 1);
      sessionStorage.setItem("neelain-visited", "1");
      localStorage.setItem("neelain-visits", String(n));
      try {
        const { data, error } = await db.rpc("increment_site_visits");
        if (!error && data != null && !Number.isNaN(Number(data))) {
          n = Math.max(n, Number(data));
          localStorage.setItem("neelain-visits", String(n));
        }
      } catch (_) {}
    }
    el.textContent = String(Math.max(1, n));
  }
  async function loadData(){
    const loadingEl = $("#libraryLoading");
    const loadingText = $("#libraryLoadingText");
    if (loadingText) loadingText.textContent = "جارٍ تحميل المكتبة...";
    if (loadingEl) loadingEl.hidden = false;
    const emptyWhileLoading = $("#emptyState");
    if (emptyWhileLoading) emptyWhileLoading.hidden = true;
    resourceGrid?.classList.add("is-loading");
    renderYears();const state={semesters:null,subjects:null,resources:null,downloads:null};
    try{
      const [se,sub,cnt]=await Promise.all([
        db.from("semesters").select("id,semester_no,name,academic_years(level_no)").eq("is_active",true).order("semester_no"),
        db.from("subjects").select("id,semester_id,name,description").eq("is_active",true).order("name"),
        db.rpc("get_resource_download_counts")
      ]);
      let res=null;
      try{
        res = await db.from("resources").select("id,subject_id,title,description,resource_type,content_category,content_kind,file_path,external_url,file_name,file_size,created_at").eq("status","published").order("created_at",{ascending:false});
        if (res.error) throw res.error;
      } catch (e) {
        console.warn("NILEIN: content_kind column missing - falling back to legacy resources columns", e && e.message ? e.message : e);
        res = await db.from("resources").select("id,subject_id,title,description,resource_type,content_category,file_path,external_url,file_name,file_size,created_at").eq("status","published").order("created_at",{ascending:false});
      }
      state.semesters=se.error?.message||null;state.subjects=sub.error?.message||null;state.resources=res.error?.message||null;state.downloads=cnt.error?.message||null;
      if(se.error)console.error("semesters fetch:",se.error);if(sub.error)console.error("subjects fetch:",sub.error);if(cnt.error)console.error("download counts:",cnt.error);
      if(!se.error&&se.data)semesters=se.data.map(x=>({id:x.id,semester_no:x.semester_no,name:x.name,level_no:x.academic_years?.level_no||1}));
      if(!sub.error&&sub.data)subjects=sub.data;if(!cnt.error&&cnt.data)downloadCounts=Object.fromEntries(cnt.data.map(x=>[x.resource_id,Number(x.download_count)]));
      if(res.error){resources=[];console.error("resources fetch:",res.error);if($("#emptyTitle"))$("#emptyTitle").textContent="تعذر تحميل المستندات";if($("#emptyDesc"))$("#emptyDesc").textContent="حدث خطأ أثناء الاتصال بمكتبة المستندات. أعد تحميل الصفحة، وإذا استمرت المشكلة أبلغ المشرفين.";if($("#emptyState"))$("#emptyState").hidden=false;toast("تعذر جلب المستندات: "+res.error.message);}
      else{
        resources=(res.data||[]).map(r=>{
          const su=subjects.find(x=>String(x.id)===String(r.subject_id))||r.subjects||null,sm=semesters.find(x=>String(x.id)===String(su?.semester_id))||su?.semesters||null;
          const y=Number(sm?.level_no||sm?.academic_years?.level_no||1)||1,sn=Number(sm?.semester_no||1)||1;
          return {...r,subject_name:(su?.name||""),content_category:(r.content_category||"additional"),content_kind:(r.content_kind||"lect"),year:y,semester:sn,year_label:"السنة "+y,semester_label:sm?.name||("السمستر "+sn),
            ...(()=>{const n=String(r.file_name||r.file_path||r.external_url||"").toLowerCase().split("?")[0].split("#")[0],ext=(n.match(/\.([a-z0-9]{1,10})$/i)||[])[1]?.toLowerCase()||"";
              if(ext==="pdf"||r.resource_type==="pdf")return{display_type:"محاضرات",format:"PDF"};
              if(["png","jpg","jpeg","webp","gif","bmp","svg"].includes(ext)||r.resource_type==="image")return{display_type:"ملخصات",format:"IMG"};
              if(["doc","docx"].includes(ext)||r.resource_type==="document")return{display_type:"شيتات",format:"DOC"};
              if(["xls","xlsx","csv"].includes(ext))return{display_type:"شيتات",format:ext.toUpperCase()};
              if(["ppt","pptx"].includes(ext))return{display_type:"محاضرات",format:ext.toUpperCase()};
              if(ext==="txt")return{display_type:"ملخصات",format:"TXT"};
              if(["zip","rar","7z"].includes(ext))return{display_type:"ملفات",format:ext.toUpperCase()};
              return{display_type:({link:"ملخصات",other:"ملفات"})[r.resource_type]||"ملفات",format:({link:"LINK",other:"FILE"})[r.resource_type]||(ext?ext.toUpperCase():"FILE")};
            })(),size_label:fmtSize(r.file_size),uploaded_label:fmtDateTime(r.created_at),kind:(r.content_kind ? String(r.content_kind) : (KIND_BY_DISPLAY_TYPE[String(r.display_type || "").trim()] || "other"))};
        });
        const beforeDedupe = resources.length;
        resources = collapseDuplicateResources(resources);
        if (resources.length !== beforeDedupe) console.info("NILEIN: hidden duplicate resources:", beforeDedupe - resources.length);
      }
      const sel=$("#subSubject");if(sel)sel.innerHTML='<option value="">غير محدد / عام</option>'+subjects.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
    }catch(e){resources=[];console.error("library load failed:",e);if($("#emptyTitle"))$("#emptyTitle").textContent="تعذر تحميل المكتبة";if($("#emptyDesc"))$("#emptyDesc").textContent="تحقق من الاتصال ثم أعد تحميل الصفحة. تفاصيل الخطأ في سجل المتصفح.";if($("#emptyState"))$("#emptyState").hidden=false;toast("تعذر تحميل المكتبة: "+(e?.message||e));}
    const hasSubjectHash = String(window.location.hash||"").toLowerCase().startsWith("#subject:");
    if (!subjectId && !hasSubjectHash) {
      const my = readMySemester();
      const last = readJson(LAST_SEL_KEY);
      applySelection(my || last);
      const valid = new Set(["الكل","محفوظاتي","محاضرات","شيتات","امتحانات","ملخصات"]);
      if (!valid.has(activeFilter)) activeFilter = "الكل";
      $$(".filter-chip").forEach(x => x.classList.toggle("active", x.dataset.filter === activeFilter));
    }
    const loadingEl2=$("#libraryLoading"); if(loadingEl2) loadingEl2.hidden=true; resourceGrid?.classList.remove("is-loading");
    window.__NILEIN_LOAD_STATE__=state;window.resources=resources;window.downloadCounts=downloadCounts;window.nileinData={resources,downloadCounts};updateSavedBadge();refresh();
    document.dispatchEvent(new CustomEvent("nilein:sections-updated"));
  }
  yearsGrid?.addEventListener("click", e => {
    const b = e.target.closest("[data-year]"); if (!b) return;
    activeYear = Number(b.dataset.year); activeSemester = null; refresh();
    $("#library")?.scrollIntoView({ behavior: "smooth" });
  });
  $("#semesterControls")?.addEventListener("click", e => {
    const b = e.target.closest("[data-semester]"); if (!b) return;
    activeSemester = b.dataset.semester === "all" ? null : Number(b.dataset.semester); refresh();
  });
  resourceGrid?.addEventListener("click", e => {
    const bm = e.target.closest("[data-bookmark]");
    if (bm) {
      const id = bm.dataset.bookmark;
      savedIds.has(id) ? savedIds.delete(id) : savedIds.add(id);
      localStorage.setItem("neelain-saved-courses", JSON.stringify([...savedIds]));
      updateSavedBadge(); refresh(); return;
    }
    const dl = e.target.closest(".file-download");
    if (dl) { const r = resources.find(x => x.id === dl.dataset.id); if (r) { downloadResource(r, dl); } return; }
    const pr = e.target.closest(".file-print");
    if (pr) { const r = resources.find(x => x.id === pr.dataset.id); if (r) { printResource(r); } return; }
    const op = e.target.closest("[data-id]");
    if (op) { const r = resources.find(x => x.id === op.dataset.id); if (r) openPreview(r); }
  });
  /* NILEIN_SEARCH_DEBOUNCE (B4) */
  if (searchInput) { searchInput.disabled = false; searchInput.readOnly = false; }
  let __searchTimer = null;
  searchInput?.addEventListener("input", () => {
    if (searchClear) searchClear.hidden = !searchInput.value;
    clearTimeout(__searchTimer);
    __searchTimer = setTimeout(refresh, 220);
  });
  searchInput?.addEventListener("keydown", e => { if (e.key === "Escape") { searchInput.value = ""; if (searchClear) searchClear.hidden = true; refresh(); } });
  searchClear?.addEventListener("click", () => {
    if (!searchInput) return;
    searchInput.value = ""; if (searchClear) searchClear.hidden = true; refresh(); searchInput.focus();
  });
  $$(".filter-chip").forEach(b => b.addEventListener("click", () => {
    activeFilter = b.dataset.filter;
    $$(".filter-chip").forEach(x => x.classList.toggle("active", x === b));
    refresh();
  }));
  $("#resetSearch")?.addEventListener("click", () => {
    if (searchInput) searchInput.value = ""; if (searchClear) searchClear.hidden = true;
    activeYear = null; activeSemester = null; activeFilter = "الكل"; showAllResources = false;
    $$(".filter-chip").forEach(x => x.classList.toggle("active", x.dataset.filter === "الكل"));
    refresh();
  });
  $("#showAllResourcesBtn")?.addEventListener("click", () => { showAllResources = true; refresh(); document.getElementById("library")?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("#saveMySemesterBtn")?.addEventListener("click", saveMySemester);
  $("#goMySemesterBtn")?.addEventListener("click", () => {
    const my = readMySemester();
    if (!my) { toast("لم تحفظ سمسترك بعد. اختر السنة والسمستر ثم اضغط حفظ كسمستري."); return; }
    activeYear = my.year; activeSemester = my.semester; showAllResources = false;
    refresh();
    document.getElementById("library")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#previewClose")?.addEventListener("click", () => $("#previewDialog")?.close());
  const THEME_KEY = "neelain-theme";
  const themeToggle = $("#themeToggle");
  const systemDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  function applyTheme(theme, persist) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
    if (persist) { try { localStorage.setItem(THEME_KEY, t); } catch (_) {} }
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(t === "dark"));
      themeToggle.setAttribute("aria-label", t === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي");
      themeToggle.setAttribute("title", t === "dark" ? "الوضع النهاري" : "الوضع الليلي");
    }
    if (themeMeta) themeMeta.setAttribute("content", t === "dark" ? "#071426" : "#f6f8fb");
  }
  let storedTheme = null;
  try { storedTheme = localStorage.getItem(THEME_KEY); } catch (_) {}
  applyTheme(storedTheme || (systemDark && systemDark.matches ? "dark" : "light"), false);
  themeToggle?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next, true);
  });
  systemDark?.addEventListener?.("change", (e) => {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
    if (!saved) applyTheme(e.matches ? "dark" : "light", false);
  });
  $("#menuToggle")?.addEventListener("click", () => $("#navLinks")?.classList.toggle("open"));
  const dlg = $("#feedbackDialog"), frm = $("#feedbackForm"), typeSel = $("#subType"), resFields = $("#subResourceFields");
  const syncFields = () => { if (resFields && typeSel) resFields.hidden = typeSel.value !== "resource"; };
  typeSel?.addEventListener("change", syncFields);
  document.addEventListener("click", e => {
    const tr = e.target.closest("[data-open-feedback]"); if (!tr || !dlg) return;
    const p = tr.getAttribute("data-open-feedback"); if (p && typeSel) typeSel.value = p;
    syncFields(); dlg.showModal();
  });
  $("#feedbackClose")?.addEventListener("click", () => dlg?.close());
  // إرسال نموذج المساهمة يديره js/nilein-contrib.js وحده (معالج واحد فقط).
  const banner = $("#memorialBanner");
  if (banner) {
    setTimeout(() => banner.classList.add("is-visible"), 1700);
    setTimeout(() => banner.classList.remove("is-visible"), 8200);
    $("#memorialClose")?.addEventListener("click", () => banner.classList.remove("is-visible"));
  }
  const yrNow = $("#yearNow"); if (yrNow) yrNow.textContent = String(new Date().getFullYear());
  updateVisits();
  loadData();
})();
(() => {
  const sp = document.getElementById("splash");
  const typedEl = document.getElementById("splashTypedText");
  const msg = "أهلاً بك في منصة محاسبة النيلين – الدفعة 33";
  if (sp && typedEl) {
    typedEl.textContent = "";
    let idx = 0;
    const timer = setInterval(() => {
      typedEl.textContent += msg.charAt(idx);
      idx += 1;
      if (idx >= msg.length) clearInterval(timer);
    }, 65);
  }
  if (sp) {
    setTimeout(() => {
      sp.classList.add("is-leaving", "is-done");
      sp.style.pointerEvents = "none";
      setTimeout(() => sp.parentNode && sp.remove(), 450);
    }, 5600);
    setTimeout(() => sp.parentNode && sp.remove(), 6500);
  }
  document.querySelectorAll("[data-count]").forEach(el => {
    const v = Number(el.getAttribute("data-count"));
    if (!Number.isNaN(v) && v > 0) el.textContent = String(v);
  });
})();
(() => {
  const sp = document.getElementById("splash");
  if (!sp) return;
  let target = document.getElementById("splashTypedText");
  if (!target) {
    target = sp.querySelector("p, .splash-tagline, .splash-sub, h2") || document.createElement("p");
    if (!target.parentNode) sp.appendChild(target);
  }
  const fullText = (target.textContent || "").trim() || "منصة محاسبة النيلين – الدفعة 33";
  target.textContent = "";
  let i = 0;
  setTimeout(() => { /* بعد ظهور النص بالحركة، كي تُرى الكتابة كاملة */
    const step = setInterval(() => {
      target.textContent += fullText.charAt(i);
      i += 1;
      if (i >= fullText.length) clearInterval(step);
    }, 60);
  }, 700);
  setTimeout(() => {
    sp.classList.add("splash-go-up", "swipe-up-exit", "is-leaving");
    setTimeout(() => {
      if (sp && sp.parentNode) sp.remove();
    }, 950);
  }, 5300);
  setTimeout(() => {
    if (sp && sp.parentNode) sp.remove();
  }, 6300);
})();
// === PHASE_0_APP_LOGIC ===
(() => {
  // 1. شاشة الترحيب الموحدة (مرة واحدة لكل جلسة + زر تخطَّ + كتابة + سحبة للأعلى)
  const sp = document.getElementById("splash");
  const skipBtn = document.getElementById("splashSkipBtn");
  let splashClosed = false;
  window.triggerSmoothSplashExit = function () {
    if (splashClosed) return;
    splashClosed = true;
    try { sessionStorage.setItem("nilein_splash_seen", "1"); } catch (_) {}
    if (!sp) return;
    sp.classList.remove("is-leaving", "is-swiping-up", "swipe-up-exit", "splash-go-up", "is-done");
    sp.classList.add("splash-exit-smooth");
    setTimeout(() => {
      if (sp && sp.parentNode) sp.remove();
    }, 800);
  };
  if (sp) {
    let alreadySeen = false;
    try { alreadySeen = sessionStorage.getItem("nilein_splash_seen") === "1"; } catch (_) {}
    if (alreadySeen) {
      sp.remove();
    } else {
      if (skipBtn) skipBtn.addEventListener("click", window.triggerSmoothSplashExit);
      sp.addEventListener("click", window.triggerSmoothSplashExit); /* اضغط لتخطي */
      const typedEl = document.getElementById("splashTypedText");
      const text = (typedEl?.textContent || "").trim() || "أهلاً بك في منصة محاسبة النيلين – الدفعة 33";
      let exitDelay = 5200;
      if (typedEl) {
        typedEl.textContent = "";
        let idx = 0;
        const speed = 50;
        exitDelay = Math.min(4400, Math.max(2500, text.length * speed + 850));
        const t = setInterval(() => {
          typedEl.textContent += text.charAt(idx++);
          if (idx >= text.length) clearInterval(t);
        }, speed);
      }
      setTimeout(window.triggerSmoothSplashExit, exitDelay);
    }
  }
  // 2. توحيد إظهار حقول المساهمة + القوائم المتتالية (السنة -> السمستر -> المقرر)
  const typeSel = document.getElementById("contribType") || document.querySelector('#contribForm select[name="type"]');
  const academicGroup = document.getElementById("contribAcademicFields");
  const yearSel = document.getElementById("contribYear");
  const semSel = document.getElementById("contribSemester");
  const courseSel = document.getElementById("contribCourse");
  function syncContribVisibility() {
    if (academicGroup) {
      academicGroup.removeAttribute("hidden");
      academicGroup.setAttribute("data-open", "true");
    }
  }
  if (typeSel) {
    typeSel.addEventListener("change", syncContribVisibility);
    syncContribVisibility();
  }
  const semByYear = {
    "1": [{ v: "1", l: "السمستر الأول" }, { v: "2", l: "السمستر الثاني" }],
    "2": [{ v: "3", l: "السمستر الثالث" }, { v: "4", l: "السمستر الرابع" }],
    "3": [{ v: "5", l: "السمستر الخامس" }, { v: "6", l: "السمستر السادس" }],
    "4": [{ v: "7", l: "السمستر السابع" }, { v: "8", l: "السمستر الثامن" }]
  };
  function collectCoursesForSemester(yearVal, semVal) {
    const out = [];
    if (Array.isArray(window.COURSES)) {
      window.COURSES.forEach(c => {
        if (String(c.semester || c.sem) === String(semVal) || String(c.year) === String(yearVal)) {
          out.push(c.name || c.title || String(c));
        }
      });
    }
    document.querySelectorAll(`[data-semester="${semVal}"] [data-course-name], [data-sem="${semVal}"] .course-title`).forEach(el => {
      const name = (el.getAttribute("data-course-name") || el.textContent || "").trim();
      if (name && !out.includes(name)) out.push(name);
    });
    return out;
  }
  if (yearSel && semSel && courseSel) {
    yearSel.addEventListener("change", () => {
      const y = yearSel.value;
      semSel.innerHTML = '<option value="">اختر السمستر</option>';
      courseSel.innerHTML = '<option value="">اختر المقرر الدراسي</option>';
      courseSel.disabled = true;
      if (!y || !semByYear[y]) {
        semSel.disabled = true;
        return;
      }
      semByYear[y].forEach(s => {
        const opt = document.createElement("option");
        opt.value = s.v;
        opt.textContent = s.l;
        semSel.appendChild(opt);
      });
      semSel.disabled = false;
    });
    semSel.addEventListener("change", () => {
      const y = yearSel.value;
      const s = semSel.value;
      courseSel.innerHTML = '<option value="">اختر المقرر الدراسي</option>';
      if (!s) {
        courseSel.disabled = true;
        return;
      }
      const courses = collectCoursesForSemester(y, s);
      if (courses.length === 0) {
        const opt = document.createElement("option");
        opt.value = "عام - سمستر " + s;
        opt.textContent = "مقرر عام (سمستر " + s + ")";
        courseSel.appendChild(opt);
      } else {
        courses.forEach(name => {
          const opt = document.createElement("option");
          opt.value = name;
          opt.textContent = name;
          courseSel.appendChild(opt);
        });
      }
      courseSel.disabled = false;
    });
  }
  // 4. بحث محلي بسيط وسلس بدون معالجة composition
  const searchInput = document.getElementById("librarySearch") || document.querySelector(".search-input");
  if (searchInput) {
    let searchTimer = null;
    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        const q = (searchInput.value || "").trim().toLowerCase();
        document.querySelectorAll(".material-card, .resource-card, .course-card").forEach(card => {
          const txt = (card.textContent || "").toLowerCase();
          card.style.display = !q || txt.includes(q) ? "" : "none";
        });
      }, 150);
    });
  }
})();
// === CLEAN_PREVIEW_ACTIONS_AND_FILE_FIELD ===
(() => {
  // دعم زر المشاركة داخل نافذة المعاينة
  document.addEventListener("click", async (e) => {
    const shareBtn = e.target.closest("#previewShareBtn, [data-share-preview], .preview-share-btn");
    const candidateBtn = shareBtn || (() => {
      const b = e.target.closest("button, a");
      if (!b || b.id === "previewAction") return null;
      const inDialog = b.closest("#previewDialog, dialog[open]");
      return inDialog && (b.textContent || "").includes("مشاركة") ? b : null;
    })();
    if (!candidateBtn) return;
    e.preventDefault();
    const item = window.__CURRENT_PREVIEW_ITEM__ || null;
    const title = (item?.title || document.getElementById("previewTitle")?.textContent || "مورد دراسي").trim();
    const shareUrl = item?.external_url || window.location.href;
    const text = `${title} — منصة محاسبة النيلين (الدفعة 33)`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url: shareUrl });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      alert("تم نسخ رابط المورد إلى الحافظة.");
    } catch (_) {
      prompt("انسخ رابط المورد:", shareUrl);
    }
  });
})();

// === STAGE1_UNIFIED_DATA_LAYER ===
(() => {
  window.resolveResourceUrl = async function(item, opts = {}) {
    if(!item||typeof item!=="object")return "";
    const external=String(item.external_url||"").trim();
    if(external&&!item.file_path)return /^https?:\/\//i.test(external)?external:"https://"+external.replace(/^\/+/, "");
    const path=String(item.file_path||"").replace(/^\/+/, "");if(!path)return "";
    const client=window.supabaseClient||window._supabase||(typeof db!=="undefined"?db:null);
    if(!client?.storage)return "";
    try{const {data,error}=await client.storage.from("academic-resources").createSignedUrl(path,Number(opts.expiresIn)||300,opts.asDownload===false?undefined:{download:item.file_name||true});if(!error&&data?.signedUrl)return data.signedUrl;console.error("private resource signed URL:",error||"missing URL");}
    catch(e){console.error("private resource signed URL exception:",e);}
    return "";

  };

  window.nileinData = Object.assign(window.nileinData || {}, {
    findResourceByTitle(titleText) {
      const q = String(titleText || "").trim();
      const list = Array.isArray(this.resources) ? this.resources : (typeof resources !== "undefined" ? resources : []);
      if (!q || !Array.isArray(list)) return null;
      return list.find(x => String(x?.title || "").trim() === q)
        || list.find(x => String(x?.title || "").trim() && q.includes(String(x.title).trim()))
        || null;
    }
  });
  const inflightForms = new WeakSet();

  function attachSubmissionGuards(formEl) {
    if (!formEl || formEl.dataset.stage1GuardBound === "true") return;
    formEl.dataset.stage1GuardBound = "true";

    formEl.addEventListener("submit", (e) => {
      if (inflightForms.has(formEl)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      const titleVal = (formEl.querySelector('[name="title"], #contribTitle, #subTitleInput')?.value || "").trim();
      const detailsVal = (formEl.querySelector('[name="details"], [name="notes"], #contribDetails, #subDetails')?.value || "").trim();
      const fileInput = formEl.querySelector('input[type="file"]');
      const hasFile = Boolean(fileInput && fileInput.files && fileInput.files.length > 0);

      if (!titleVal && !detailsVal && !hasFile) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (typeof toast === "function") {
          toast("يرجى إدخال عنوان أو تفاصيل المساهمة أو إرفاق ملف.");
        } else {
          alert("يرجى إدخال عنوان أو تفاصيل المساهمة أو إرفاق ملف.");
        }
        return;
      }

      inflightForms.add(formEl);
      const submitBtn = formEl.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const releaseGuard = () => {
        inflightForms.delete(formEl);
        if (submitBtn) submitBtn.disabled = false;
      };

      setTimeout(releaseGuard, 15000);
      Promise.resolve().then(() => {
        const observer = new MutationObserver(() => {
          if (submitBtn && !submitBtn.disabled && inflightForms.has(formEl)) {
            inflightForms.delete(formEl);
            observer.disconnect();
          }
        });
        if (submitBtn) {
          observer.observe(submitBtn, { attributes: true, attributeFilter: ["disabled"] });
        }
      });
    }, true);
  }

  function initGuards() {
    ["feedbackForm", "contribForm"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) attachSubmissionGuards(el);
    });
  }

  initGuards();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGuards);
  }
  const recentDownloadLocks = new Set();

  function renderPreviewMeta(item) {
    if (!item) return;
    const detEl = document.getElementById("previewDetails");
    if (!detEl) return;
    const cntMap = window.nileinData?.downloadCounts || (typeof downloadCounts !== "undefined" ? downloadCounts : {});
    const countVal = Number(cntMap?.[item.id] || 0);
    const escFn = typeof esc === "function" ? esc : (v) => String(v ?? "");
    detEl.innerHTML = `
      <div class="preview-detail"><b>${escFn(item.year_label || "")}</b><span>السنة</span></div>
      <div class="preview-detail"><b>${escFn(item.semester_label || "")}</b><span>السمستر</span></div>
      <div class="preview-detail"><b>${escFn(item.size_label || "")}</b><span>الحجم</span></div>
      <div class="preview-detail"><b>${countVal}</b><span>التنزيلات</span></div>`;
  }

  window.renderPreviewMeta = renderPreviewMeta;

  function bindDownloadGuard() {
    const act = document.getElementById("previewAction");
    if (!act || act.dataset.stage1CounterBound === "true") return;
    act.dataset.stage1CounterBound = "true";

    act.addEventListener("click", (e) => {
      const item = window.__CURRENT_PREVIEW_ITEM__ || (typeof currentPreviewItem !== "undefined" ? currentPreviewItem : null);
      const lockKey = item?.id ? String(item.id) : "__default__";
      if (recentDownloadLocks.has(lockKey)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      recentDownloadLocks.add(lockKey);
      setTimeout(() => recentDownloadLocks.delete(lockKey), 1500);
      if (item) {
        setTimeout(() => renderPreviewMeta(item), 60);
      }
    }, true);
  }

  function guardVisitsCounter() {
    const el = document.getElementById("siteVisitsCount");
    if (!el) return;
    const stored = Number(localStorage.getItem("neelain-visits") || 0);
    const shown = Number(String(el.textContent || "0").replace(/[^\d]/g, "")) || 0;
    const safeVal = Math.max(1, stored, shown);
    localStorage.setItem("neelain-visits", String(safeVal));
    el.textContent = String(safeVal);
  }

  bindDownloadGuard();
  guardVisitsCounter();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bindDownloadGuard();
      guardVisitsCounter();
    });
  }
  function runStage1Bootstrap() {
    if (window.__STAGE1_BOOTSTRAP_DONE__) return;
    window.__STAGE1_BOOTSTRAP_DONE__ = true;

    const searchEl = document.getElementById("searchInput");
    const clearBtn = document.getElementById("searchClear");
    if (searchEl && clearBtn) {
      clearBtn.hidden = !String(searchEl.value || "").trim();
    }

    if (typeof renderPreviewMeta === "function" && window.__CURRENT_PREVIEW_ITEM__) {
      renderPreviewMeta(window.__CURRENT_PREVIEW_ITEM__);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runStage1Bootstrap, { once: true });
  } else {
    runStage1Bootstrap();
  }
})();

// === STAGE2_SEARCH_FILTER_ENHANCEMENT ===
(() => {
  function syncSearchResultsUI() {
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("searchClear");
    if (clearBtn && input) {
      clearBtn.hidden = !String(input.value || "").trim();
    }
    /* WAVE2_DESIGN_FIXES: never rewrite the library path; only keep the result count honest */
    const grid = document.getElementById("resourceGrid");
    const pill = document.querySelector("#activePath .result-count-pill");
    if (!grid || !pill) return;
    const visible = [...grid.querySelectorAll(".resource-card[data-resource-card]")]
      .filter((card) => card.style.display !== "none" && !card.hidden).length;
    pill.textContent = visible === 0 ? "لا نتائج" : visible === 1 ? "نتيجة واحدة" : visible + " نتيجة";
    const legacyCount = document.getElementById("stage44ResultCount");
    if (legacyCount) legacyCount.textContent = "النتائج: " + visible;
  }

  function wireEnhancedSearch() {
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("searchClear");
    if (input && input.dataset.stage2SearchBound !== "true") {
      input.dataset.stage2SearchBound = "true";
      const onChange = () => {
        if (typeof refresh === "function") refresh();
        syncSearchResultsUI();
      };
      input.addEventListener("input", onChange);
      input.addEventListener("search", onChange);
    }
    if (clearBtn && clearBtn.dataset.stage2ClearBound !== "true") {
      clearBtn.dataset.stage2ClearBound = "true";
      clearBtn.addEventListener("click", () => {
        if (input) {
          input.value = "";
          input.focus();
        }
        if (typeof refresh === "function") refresh();
        syncSearchResultsUI();
      });
    }
    syncSearchResultsUI();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireEnhancedSearch, { once: true });
  } else {
    wireEnhancedSearch();
  }
  function resolveSubjectName(item) {
    if (!item || !item.subject_id) return "";
    const list = window.nileinData?.subjects || (typeof subjects !== "undefined" ? subjects : []);
    const found = Array.isArray(list) ? list.find((s) => s.id === item.subject_id) : null;
    return found?.name ? String(found.name).trim() : "";
  }

  function syncPreviewAcademicContext(item) {
    if (!item) return;
    const escFn = typeof esc === "function" ? esc : (v) => String(v ?? "");
    const subEl = document.getElementById("previewSubtitle");
    const subjName = resolveSubjectName(item);
    const baseParts = [item.display_type, item.format, subjName].filter(Boolean);
    if (subEl && baseParts.length) {
      subEl.textContent = baseParts.join(" · ");
    }

    const dlg = document.getElementById("previewDialog");
    if (!dlg) return;
    let descBox = dlg.querySelector("[data-stage2-preview-desc]");
    const descText = String(item.description || item.notes || "").trim();

    if (!descText) {
      if (descBox) descBox.remove();
      return;
    }

    if (!descBox) {
      descBox = document.createElement("p");
      descBox.dataset.stage2PreviewDesc = "true";
      descBox.style.cssText = "margin:10px 0 0;padding:10px 12px;border-radius:10px;background:rgba(128,128,128,0.12);font-size:0.92rem;line-height:1.55;";
      const detEl = document.getElementById("previewDetails");
      if (detEl && detEl.parentNode) {
        detEl.insertAdjacentElement("afterend", descBox);
      } else {
        dlg.appendChild(descBox);
      }
    }
    descBox.textContent = escFn(descText);
  }

  function enhancePreviewButtonFeedback() {
    const act = document.getElementById("previewAction");
    if (!act || act.dataset.stage2BtnBound === "true") return;
    act.dataset.stage2BtnBound = "true";

    act.addEventListener("click", () => {
      if (act.disabled) return;
      const origText = act.textContent;
      act.textContent = "جاري التجهيز...";
      setTimeout(() => {
        if (act.textContent === "جاري التجهيز...") {
          act.textContent = origText;
        }
      }, 1400);
    }, true);
  }

  function hookPreviewDialog() {
    const dlg = document.getElementById("previewDialog");
    if (!dlg || dlg.dataset.stage2DlgBound === "true") return;
    dlg.dataset.stage2DlgBound = "true";

    const observer = new MutationObserver(() => {
      if (dlg.open && window.__CURRENT_PREVIEW_ITEM__) {
        syncPreviewAcademicContext(window.__CURRENT_PREVIEW_ITEM__);
      }
    });
    observer.observe(dlg, { attributes: true, attributeFilter: ["open"] });
  }

  enhancePreviewButtonFeedback();
  hookPreviewDialog();
  if (window.__CURRENT_PREVIEW_ITEM__) {
    syncPreviewAcademicContext(window.__CURRENT_PREVIEW_ITEM__);
  }
  function notifyUser(msg) {
    if (typeof toast === "function") {
      toast(msg);
    }
  }

  function activateSavedFilter() {
    const chips = Array.from(document.querySelectorAll(".filter-chip"));
    const savedChip = chips.find((el) => String(el.textContent || "").includes("محفوظاتي"));
    if (savedChip) {
      savedChip.click();
    } else if (typeof activeFilter !== "undefined") {
      activeFilter = "محفوظاتي";
      if (typeof refresh === "function") refresh();
    }
    const grid = document.getElementById("resourceGrid") || document.getElementById("emptyState");
    if (grid) {
      grid.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const savedList = window.nileinData?.savedIds;
    const count = savedList && typeof savedList.size === "number" ? savedList.size : Number(document.getElementById("savedCountBadge")?.textContent || 0);
    notifyUser(count > 0 ? `عرض ${count} من الموارد المحفوظة` : "لا توجد موارد محفوظة بعد — اضغط ☆ على أي مورد");
  }

  function bindSavedQuickAccess() {
    const badge = document.getElementById("savedCountBadge");
    const target = badge?.closest("button, a, [role='button'], .saved-pill, .saved-btn") || badge?.parentElement || badge;
    if (!target || target.dataset.stage2SavedBound === "true") return;
    target.dataset.stage2SavedBound = "true";
    target.style.cursor = "pointer";
    target.addEventListener("click", (e) => {
      if (target.closest("form")) return;
      e.preventDefault();
      activateSavedFilter();
    });
  }

  function bindBookmarkFeedback() {
    if (document.body?.dataset.stage2BookmarkToastBound === "true") return;
    if (!document.body) return;
    document.body.dataset.stage2BookmarkToastBound = "true";
    document.body.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-bookmark], .bookmark-btn");
      if (!btn) return;
      setTimeout(() => {
        const isNowSaved = btn.classList.contains("is-saved") || String(btn.textContent || "").includes("★");
        notifyUser(isNowSaved ? "تمت الإضافة إلى محفوظاتي" : "تمت الإزالة من محفوظاتي");
      }, 40);
    });
  }

  function resetAttachmentLabelsAfterSubmit() {
    ["feedbackForm", "contribForm"].forEach((id) => {
      const form = document.getElementById(id);
      if (!form || form.dataset.stage2ResetBound === "true") return;
      form.dataset.stage2ResetBound = "true";
      form.addEventListener("submit", () => {
        setTimeout(() => {
          form.querySelectorAll("[data-file-name-label], .file-name-display, .selected-file-name").forEach((el) => {
            el.textContent = "";
          });
        }, 600);
      });
    });
  }

  function initStage2Ux() {
    bindSavedQuickAccess();
    bindBookmarkFeedback();
    resetAttachmentLabelsAfterSubmit();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initStage2Ux, { once: true });
  } else {
    initStage2Ux();
  }
  function syncNavAriaAndAutoClose() {
    const toggleBtn = document.getElementById("menuToggle");
    const nav = document.getElementById("navLinks");
    if (!toggleBtn || !nav) return;

    const updateExpanded = () => {
      toggleBtn.setAttribute("aria-expanded", String(nav.classList.contains("open")));
    };

    if (toggleBtn.dataset.stage2NavBound !== "true") {
      toggleBtn.dataset.stage2NavBound = "true";
      toggleBtn.addEventListener("click", () => {
        setTimeout(updateExpanded, 0);
      });
    }

    if (nav.dataset.stage2NavLinksBound !== "true") {
      nav.dataset.stage2NavLinksBound = "true";
      nav.addEventListener("click", (e) => {
        const link = e.target.closest("a");
        if (link && nav.classList.contains("open")) {
          nav.classList.remove("open");
          updateExpanded();
        }
      });
    }

    updateExpanded();
  }

  function runStage2FinalPolish() {
    syncNavAriaAndAutoClose();
    if (typeof updateSavedBadge === "function") {
      updateSavedBadge();
    }
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("searchClear");
    if (input && clearBtn) {
      clearBtn.hidden = !String(input.value || "").trim();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runStage2FinalPolish, { once: true });
  } else {
    runStage2FinalPolish();
  }
})();

// === STAGE3_ANNOUNCEMENTS_FAQS_SYNC ===
(() => {
  const safeEsc = (v) =>
    typeof esc === "function"
      ? esc(v)
      : String(v ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

  async function syncStage3AnnouncementsAndFaqs() {
    const sb = window.supabaseClient || window._supabase || (typeof db !== "undefined" ? db : null);
    if (!sb || typeof sb.from !== "function") return;

    const PRIORITY_LABELS = { normal: "عادي", important: "مهم", urgent: "عاجل" };
    const priorityBadge = (value) => {
      const key = String(value || "normal").toLowerCase();
      if (key === "normal" || !PRIORITY_LABELS[key]) return "";
      return `<span class="priority-badge ${safeEsc(key)}">${PRIORITY_LABELS[key]}</span>`;
    };

    const annGrid = document.getElementById("announcementsGrid") || document.getElementById("announcementsList");
    const annSec = document.getElementById("announcementsSection");
    const annChip = document.getElementById("announcementsChip");

    if (annGrid) {
      try {
        const { data: anns, error } = await sb
          .from("announcements")
          .select("*")
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(6);

        const list = (!error && Array.isArray(anns)) ? anns.filter((a) => String(a?.status || "published").toLowerCase() === "published") : [];

        if (list.length > 0) {
          if (annSec) { annSec.hidden = false; annSec.dataset.empty = "false"; }
          if (annChip) annChip.textContent = `${list.length} إعلانات نشطة`;
          annGrid.innerHTML = list
            .map(
              (a) => `
            <article class="announcement-card">
              ${priorityBadge(a.priority)}
              <h3>${safeEsc(a.title || "إعلان للدفعة")}</h3>
              <p>${safeEsc(a.body || a.content || "")}</p>
            </article>
          `
            )
            .join("");
        } else {
          annGrid.innerHTML = "";
          if (annSec) { annSec.hidden = true; annSec.dataset.empty = "true"; }
        }
      } catch (_) {}
    }

    const faqList = document.getElementById("faqList");
    const faqSec = document.getElementById("faqsSection") || document.getElementById("faqSection");
    const faqChip = document.getElementById("faqsCountChip");

    if (faqList) {
      try {
        const { data: faqs, error } = await sb
          .from("faqs")
          .select("*")
          .eq("status", "published")
          .order("created_at", { ascending: true })
          .limit(20);

        const list = (!error && Array.isArray(faqs))
          ? faqs.filter((f) => String(f?.status || "published").toLowerCase() === "published" && String(f?.question || "").trim() && String(f?.answer || "").trim())
          : [];

        if (list.length > 0) {
          if (faqSec) { faqSec.hidden = false; faqSec.dataset.empty = "false"; }
          if (faqChip) faqChip.textContent = `${list.length} أسئلة`;
          faqList.innerHTML = list
            .map(
              (f) => `
            <details class="faq-item">
              <summary>${safeEsc(f.question || "")}</summary>
              <p>${safeEsc(f.answer || "")}</p>
            </details>
          `
            )
            .join("");
        } else {
          faqList.innerHTML = "";
          if (faqSec) { faqSec.hidden = true; faqSec.dataset.empty = "true"; }
        }
      } catch (_) {}
    }
    document.dispatchEvent(new CustomEvent("nilein:sections-updated"));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(syncStage3AnnouncementsAndFaqs, 150);
    }, { once: true });
  } else {
    setTimeout(syncStage3AnnouncementsAndFaqs, 150);
  }
})();

// === STAGE3_LINKS_AND_FILES_SAFETY ===
(() => {
  function sanitizeStage3ExternalUrl(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    if (/^(javascript|data|vbscript|file):/i.test(val)) return "";
    const candidate = /^https?:\/\//i.test(val) ? val : "https://" + val.replace(/^\/+/, "");
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch (_) {}
    return "";
  }

  window.sanitizeStage3ExternalUrl = sanitizeStage3ExternalUrl;

  function syncPreviewAvailabilityNotice(item) {
    const dlg = document.getElementById("previewDialog");
    if (!dlg || !item) return;

    const hasFile = Boolean(String(item.file_path || "").trim());
    const safeExt = sanitizeStage3ExternalUrl(item.external_url);
    let notice = dlg.querySelector("[data-stage3-unavail-notice]");

    if (hasFile || safeExt) {
      if (notice) notice.remove();
      return;
    }

    if (!notice) {
      notice = document.createElement("p");
      notice.dataset.stage3UnavailNotice = "true";
      notice.style.cssText = "margin:10px 0 0;padding:10px 12px;border-radius:10px;background:rgba(217,119,6,0.14);font-size:0.9rem;line-height:1.5;";
      const detEl = document.getElementById("previewDetails");
      if (detEl && detEl.parentNode) {
        detEl.insertAdjacentElement("afterend", notice);
      } else {
        dlg.appendChild(notice);
      }
    }
    notice.textContent = "هذا المورد لا يحتوي حالياً على ملف مباشر أو رابط خارجي متاح للتنزيل.";
  }

  function hardenPreviewAndLinks() {
    const dlg = document.getElementById("previewDialog");
    if (dlg && dlg.dataset.stage3LinkObserver !== "true") {
      dlg.dataset.stage3LinkObserver = "true";
      const observer = new MutationObserver(() => {
        if (dlg.open && window.__CURRENT_PREVIEW_ITEM__) {
          syncPreviewAvailabilityNotice(window.__CURRENT_PREVIEW_ITEM__);
          const act = document.getElementById("previewAction");
          const item = window.__CURRENT_PREVIEW_ITEM__;
          const hasFile = Boolean(String(item.file_path || "").trim());
          const safeExt = sanitizeStage3ExternalUrl(item.external_url);
          if (act && !hasFile && safeExt) {
            act.disabled = false;
            act.textContent = "فتح الرابط ↗";
            act.onclick = (ev) => {
              ev.preventDefault();
              ev.stopImmediatePropagation();
              window.open(safeExt, "_blank", "noopener,noreferrer");
            };
          }
        }
      });
      observer.observe(dlg, { attributes: true, attributeFilter: ["open"] });
    }

    if (document.body && document.body.dataset.stage3BlankRelBound !== "true") {
      document.body.dataset.stage3BlankRelBound = "true";
      document.body.addEventListener("click", (e) => {
        const anchor = e.target.closest("a[href]");
        if (!anchor) return;
        const href = anchor.getAttribute("href") || "";
        if (/^(javascript|data|vbscript):/i.test(href.trim())) {
          e.preventDefault();
          return;
        }
        if (anchor.getAttribute("target") === "_blank") {
          const rel = (anchor.getAttribute("rel") || "").toLowerCase();
          if (!rel.includes("noopener")) {
            anchor.setAttribute("rel", (rel + " noopener noreferrer").trim());
          }
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hardenPreviewAndLinks, { once: true });
  } else {
    hardenPreviewAndLinks();
  }
})();

// === STAGE3_PUBLISHED_FAQS_FIX ===
(() => {
  const safeEsc = (v) =>
    typeof esc === "function"
      ? esc(v)
      : String(v ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

  async function renderPublishedFaqsOnly() {
    const sb = window.supabaseClient || window._supabase || (typeof db !== "undefined" ? db : null);
    if (!sb || typeof sb.from !== "function") return;

    const faqList = document.getElementById("faqList");
    const faqSec = document.getElementById("faqsSection") || document.getElementById("faqSection");
    const faqChip = document.getElementById("faqsCountChip");
    if (!faqList) return;

    try {
      let query = sb
        .from("faqs")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: true })
        .limit(20);

      let { data: faqs, error } = await query;

      if (error && /status/i.test(String(error.message || ""))) {
        const fallback = await sb
          .from("faqs")
          .select("*")
          .order("created_at", { ascending: true })
          .limit(20);
        faqs = fallback.data;
        error = fallback.error;
      }

      if (error) return;

      const published = (Array.isArray(faqs) ? faqs : []).filter((f) => {
        const hasStatusField = Object.prototype.hasOwnProperty.call(f || {}, "status") && f.status != null && String(f.status).trim() !== "";
        const isPub = !hasStatusField || String(f.status).trim().toLowerCase() === "published";
        const q = String(f?.question || "").trim();
        const a = String(f?.answer || "").trim();
        return isPub && Boolean(q) && Boolean(a);
      });

      if (published.length > 0) {
        if (faqSec) faqSec.hidden = false;
        if (faqChip) faqChip.textContent = `${published.length} أسئلة`;
        faqList.innerHTML = published
          .map(
            (f) => `
          <details class="faq-item">
            <summary>${safeEsc(f.question)}</summary>
            <p>${safeEsc(f.answer)}</p>
          </details>
        `
          )
          .join("");
      } else {
        if (faqChip) faqChip.textContent = "0 أسئلة";
        faqList.innerHTML = "";
        if (faqSec) faqSec.hidden = true;
      }
    } catch (_) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(renderPublishedFaqsOnly, 250);
    }, { once: true });
  } else {
    setTimeout(renderPublishedFaqsOnly, 250);
  }
})();


// === STAGE4_1_SMART_SEARCH_ENGINE ===
(() => {
  const RECENT_KEY = "nilein_ledger_recent_searches_v1";

  function normalizeArabicSmart(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/ـ/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function editDistanceLimited(a, b, maxDist = 2) {
    if (a === b) return 0;
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > maxDist) return maxDist + 1;
    let prev = Array.from({ length: lb + 1 }, (_, i) => i);
    for (let i = 1; i <= la; i++) {
      const curr = [i];
      for (let j = 1; j <= lb; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr.push(Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost));
      }
      prev = curr;
    }
    return prev[lb];
  }

  function tokenMatchesSmart(tokenNorm, textNorm) {
    if (!tokenNorm) return true;
    if (textNorm.includes(tokenNorm)) return true;
    const words = textNorm.split(/[^a-z0-9\u0600-\u06FF]+/).filter(Boolean);
    const tol = tokenNorm.length >= 5 ? 2 : tokenNorm.length >= 3 ? 1 : 0;
    if (tol === 0) return false;
    return words.some(
      (w) =>
        w.startsWith(tokenNorm.slice(0, Math.max(2, tokenNorm.length - 1))) ||
        editDistanceLimited(tokenNorm, w, tol) <= tol
    );
  }

  function queryMatchesTextSmart(rawQuery, rawText) {
    const qNorm = normalizeArabicSmart(rawQuery);
    if (!qNorm) return true;
    const tNorm = normalizeArabicSmart(rawText);
    if (!tNorm) return false;
    if (tNorm.includes(qNorm)) return true;
    const tokens = qNorm.split(" ").filter(Boolean);
    return tokens.every((tok) => tokenMatchesSmart(tok, tNorm));
  }

  function highlightTextNode(el, query) {
    if (!el || el.querySelector("input,button,select,textarea")) return;
    const rawQ = String(query || "").trim();
    if (!rawQ) return;

    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || p.closest("mark.smart-hit,script,style,kbd,button,input")) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const tokens = normalizeArabicSmart(rawQ).split(" ").filter((t) => t.length >= 2);
    if (!tokens.length) return;

    const textNodes = [];
    let n;
    while ((n = walker.nextNode())) textNodes.push(n);

    textNodes.forEach((node) => {
      const orig = node.nodeValue;
      const normOrig = normalizeArabicSmart(orig);
      if (!tokens.some((tok) => normOrig.includes(tok))) return;

      const patternParts = tokens.map((t) =>
        t
          .split("")
          .map((ch) => {
            if (ch === "ا") return "[اأإآ]";
            if (ch === "ي") return "[ييى]";
            if (ch === "ه") return "[هة]";
            return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          })
          .join("[\\u064B-\\u065F\\u0670]*")
      );
      const rx = new RegExp(`(${patternParts.join("|")})`, "gi");
      if (!rx.test(orig)) return;
      rx.lastIndex = 0;

      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let m;
      while ((m = rx.exec(orig)) !== null) {
        if (m.index > lastIdx) {
          frag.appendChild(document.createTextNode(orig.slice(lastIdx, m.index)));
        }
        const mark = document.createElement("mark");
        mark.className = "smart-hit";
        mark.textContent = m[0];
        frag.appendChild(mark);
        lastIdx = rx.lastIndex;
      }
      if (lastIdx < orig.length) {
        frag.appendChild(document.createTextNode(orig.slice(lastIdx)));
      }
      node.parentNode.replaceChild(frag, node);
    });
  }

  function clearHighlights(container) {
    if (!container) return;
    container.querySelectorAll("mark.smart-hit").forEach((mark) => {
      const txt = document.createTextNode(mark.textContent || "");
      mark.replaceWith(txt);
    });
    container.normalize();
  }

  function getRecentSearches() {
    try {
      const arr = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      if (!Array.isArray(arr)) return [];
      const cleaned = arr
        .map((x) => String(x || "").trim())
        .filter((x) => x.length >= 2);
      // Drop obvious partial prefixes of a longer saved term (e.g. "مح", "محا", "محاس" when "محاسبة" exists)
      const filtered = cleaned.filter(
        (item, idx, list) =>
          !list.some((other, oIdx) => oIdx !== idx && other.length > item.length && normalizeArabicSmart(other).startsWith(normalizeArabicSmart(item)))
      );
      return filtered.slice(0, 6);
    } catch (_) {
      return [];
    }
  }

  function saveSubmittedSearch(term) {
    const clean = String(term || "").trim();
    if (clean.length < 2) return;
    try {
      const normClean = normalizeArabicSmart(clean);
      const existing = getRecentSearches().filter((x) => {
        const nx = normalizeArabicSmart(x);
        if (nx === normClean) return false;
        if (normClean.length > nx.length && normClean.startsWith(nx)) return false;
        return true;
      });
      const next = [clean, ...existing].slice(0, 6);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      renderRecentSearchesUI();
    } catch (_) {}
  }

  function clearRecentSearches() {
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch (_) {}
    renderRecentSearchesUI();
  }

  function syncVisibleResourceCounter(visibleCount) {
    /* WAVE2_DESIGN_FIXES: one counter, same wording everywhere (no more 9 vs 35) */
    updateResultsCount(visibleCount);
  }

  function applySmartFilterNow() {
    const input = document.getElementById("searchInput");
    const grid = document.getElementById("resourceGrid");
    if (!input || !grid) return;
    const q = input.value || "";
    clearHighlights(grid);

    const resourceCards = Array.from(grid.querySelectorAll(".resource-card[data-resource-card]"));

    const targets = resourceCards.length
      ? resourceCards
      : Array.from(grid.children).filter((el) => el.nodeType === 1 && !el.classList.contains("subject-group"));

    let visibleCount = 0;

    targets.forEach((card) => {
      if (!q.trim()) {
        card.style.display = "";
        visibleCount += 1;
        return;
      }
      const match = queryMatchesTextSmart(q, card.textContent || "");
      card.style.display = match ? "" : "none";
      if (match) {
        visibleCount += 1;
        highlightTextNode(card, q);
      }
    });

    // Hide subject group wrappers if all nested resource cards inside them are hidden
    grid.querySelectorAll(".subject-group").forEach((grp) => {
      const innerCards = Array.from(grp.querySelectorAll(".resource-card[data-resource-card]"));
      if (innerCards.length > 0) {
        const anyShown = innerCards.some((c) => c.style.display !== "none");
        grp.style.display = anyShown ? "" : "none";
      }
    });

    const emptyEl = document.getElementById("emptyState");
    if (emptyEl) {
      emptyEl.hidden = visibleCount > 0;
    }

    syncVisibleResourceCounter(visibleCount);
  }

  function renderRecentSearchesUI() {
    const input = document.getElementById("searchInput");
    if (!input) return;
    const box = input.closest(".search-box") || input.parentElement;
    if (!box || !box.parentNode) return;

    let bar = document.getElementById("smartSearchToolbar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "smartSearchToolbar";
      bar.className = "smart-search-toolbar";
      box.insertAdjacentElement("afterend", bar);
    }

    const items = getRecentSearches();
    if (!items.length) {
      bar.innerHTML = `<span class="muted" style="font-size:12px;">بحث ذكي يدعم الهمزات والتشكيل والأخطاء البسيطة · يُحفظ عند الضغط على البحث</span>`;
      return;
    }

    bar.innerHTML = `
      <div class="recent-searches-row" aria-label="آخر البحث">
        <span class="muted" style="font-size:12px;">آخر البحث:</span>
        ${items
          .map(
            (t) =>
              `<button type="button" class="recent-search-chip" data-recent-q="${t.replace(/"/g, "&quot;")}">${t.replace(/</g, "&lt;")}</button>`
          )
          .join("")}
        <button type="button" class="recent-search-chip" id="clearRecentSearchesBtn" title="مسح سجل البحث">مسح ×</button>
      </div>
    `;

    bar.querySelectorAll("[data-recent-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = btn.dataset.recentQ || "";
        input.value = chosen;
        const clearBtn = document.getElementById("searchClear");
        if (clearBtn) clearBtn.hidden = !input.value.trim();
        applySmartFilterNow();
        saveSubmittedSearch(chosen);
        input.focus();
      });
    });

    const clearRecentBtn = document.getElementById("clearRecentSearchesBtn");
    if (clearRecentBtn) {
      clearRecentBtn.addEventListener("click", clearRecentSearches);
    }
  }

  function setupShortcutsAndMobileTrigger() {
    const input = document.getElementById("searchInput");
    if (!input) return;

    if (!document.getElementById("mobileSearchFab")) {
      const fab = document.createElement("button");
      fab.type = "button";
      fab.id = "mobileSearchFab";
      fab.className = "mobile-search-fab";
      fab.setAttribute("aria-label", "بحث سريع في المكتبة");
      fab.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><span>بحث</span>`;
      fab.addEventListener("click", () => {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => input.focus(), 200);
      });
      document.body.appendChild(fab);

      const updateFabVisibility = () => {
        const vh = window.innerHeight || 800;
        const inView = (el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.bottom > 80 && r.top < vh - 40;
        };
        const zones = [
          ...document.querySelectorAll("main > section:not(#home)"),
          document.getElementById("footer")
        ].filter(Boolean);
        const hide = zones.some(inView);
        fab.classList.toggle("is-hidden", hide);
      };
      updateFabVisibility();
      window.addEventListener("scroll", updateFabVisibility, { passive: true });
      window.addEventListener("resize", updateFabVisibility);
      document.addEventListener("click", (e) => {
        if (e.target.closest("[data-top-tab], .filter-chip, [data-year], [data-semester], .year-card")) {
          setTimeout(updateFabVisibility, 120);
        }
      }, true);
    }

    if (document.documentElement.dataset.stage41ShortcutBound !== "true") {
      document.documentElement.dataset.stage41ShortcutBound = "true";
      document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "k") {
          e.preventDefault();
          input.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => input.focus(), 80);
        }
      });
    }

    if (input.dataset.stage41SmartBound !== "true") {
      input.dataset.stage41SmartBound = "true";
      const clearBtn = document.getElementById("searchClear");

      // Live filtering only (NO saving of partial typing progress)
      input.addEventListener("input", () => {
        if (clearBtn) clearBtn.hidden = !String(input.value || "").trim();
        applySmartFilterNow();
      });

      // Save ONLY when user submits search (Enter / keyboard search button / search event / blur with non-empty value)
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          applySmartFilterNow();
          if (input.value.trim().length >= 2) {
            saveSubmittedSearch(input.value.trim());
          }
        }
      });

      input.addEventListener("search", () => {
        applySmartFilterNow();
        if (input.value.trim().length >= 2) {
          saveSubmittedSearch(input.value.trim());
        }
      });

      input.addEventListener("change", () => {
        applySmartFilterNow();
        if (input.value.trim().length >= 2) {
          saveSubmittedSearch(input.value.trim());
        }
      });

      const form = input.closest("form");
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          applySmartFilterNow();
          if (input.value.trim().length >= 2) {
            saveSubmittedSearch(input.value.trim());
          }
        });
      }

      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          input.value = "";
          clearBtn.hidden = true;
          applySmartFilterNow();
          input.focus();
        });
      }

      const grid = document.getElementById("resourceGrid");
      if (grid && grid.dataset.stage41Obs !== "true") {
        grid.dataset.stage41Obs = "true";
        const obs = new MutationObserver(() => {
          if (typeof refresh === 'function') refresh();
        });
        obs.observe(grid, { childList: true, subtree: true });
      }
    }
  }

  function initStage41SmartSearch() {
    setupShortcutsAndMobileTrigger();
    renderRecentSearchesUI();
    applySmartFilterNow();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(initStage41SmartSearch, 250), { once: true });
  } else {
    setTimeout(initStage41SmartSearch, 250);
  }
})();




// === STAGE4_2_INLINE_FILE_VIEWER ===
(() => {
  let currentZoom = 100;
  let currentIndex = 0;
  let currentItems = [];
  let currentKind = null; // "image" | "pdf" | "office" | null
  let lastRenderedSignature = "";
  let resolveSeq = 0;

  function isSafeHttpUrl(urlStr) {
    const raw = String(urlStr || "").trim();
    if (!raw) return false;
    try {
      const parsed = new URL(raw, window.location.origin);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  function detectKindFromItem(item){
    const q=[item?.format,item?.resource_type,item?.display_type,item?.file_name,item?.file_path,item?.external_url].filter(Boolean).join(" ").toLowerCase();
    if(/(^|[\s._/-])pdf([\s._/?#-]|$)/i.test(q)||/\.pdf(\?|#|$)/i.test(q))return "pdf";
    if(/(^|[\s._/-])(img|image|png|jpg|jpeg|webp|gif)([\s._/?#-]|$)/i.test(q)||/\.(png|jpe?g|webp|gif|bmp|svg)(\?|#|$)/i.test(q))return "image";
    if(/(^|[\s._/-])(doc|docx|word|xls|xlsx|excel|ppt|pptx|powerpoint)([\s._/?#-]|$)/i.test(q)||/\.(docx?|xlsx?|pptx?)(\?|#|$)/i.test(q))return "office";
    if(/(^|[\s._/-])(txt|text|csv)([\s._/?#-]|$)/i.test(q)||/\.(txt|csv)(\?|#|$)/i.test(q))return "text";
    return null;
  }

  async function resolvePreviewUrl(item){
    if(!item)return "";
    const path=String(item.file_path||"").replace(/^\/+/, "");
    if(path){
      try{const client=window.supabaseClient||window._supabase;if(!client?.storage)throw new Error("Supabase client unavailable");const {data,error}=await client.storage.from("academic-resources").createSignedUrl(path,300);if(!error&&data?.signedUrl&&isSafeHttpUrl(data.signedUrl))return data.signedUrl;console.error("private resource preview signed URL:",error||"missing URL");}
      catch(e){console.error("private resource preview exception:",e);}
      return "";
    }
    const ext=String(item.external_url||"").trim();
    if(ext){const u=/^https?:\/\//i.test(ext)?ext:"https://"+ext.replace(/^\/+/, "");if(isSafeHttpUrl(u))return u;}
    return "";
  }

  function buildEmbedUrlForItem(itemUrl, kind) {
    return itemUrl;
  }

  function applyZoomAndNavUI() {
    const zoomLabel = document.getElementById("viewerZoomLabel");
    const navWrap = document.getElementById("viewerNavControls");
    const pageInd = document.getElementById("viewerPageIndicator");
    const prevBtn = document.getElementById("viewerPrevItem");
    const nextBtn = document.getElementById("viewerNextItem");
    const canvas = document.getElementById("inlineViewerCanvas");

    if (zoomLabel) zoomLabel.textContent = `${currentZoom}%`;

    const activeMedia = canvas ? canvas.querySelector(".inline-viewer-img, .inline-viewer-pdf") : null;
    if (activeMedia) {
      if (currentKind === "image") {
        activeMedia.style.transform = `scale(${currentZoom / 100})`;
      } else if (currentKind === "pdf" || currentKind === "office") {
        const scale = currentZoom / 100;
        activeMedia.style.width = `${Math.max(100, currentZoom)}%`;
        activeMedia.style.transform = scale === 1 ? "" : "none";
      }
    }

    if (navWrap) {
      const showNav = currentItems.length > 1;
      navWrap.hidden = !showNav;
      if (showNav) {
        if (pageInd) pageInd.textContent = `${currentIndex + 1} / ${currentItems.length}`;
        if (prevBtn) prevBtn.disabled = currentIndex <= 0;
        if (nextBtn) nextBtn.disabled = currentIndex >= currentItems.length - 1;
      }
    }
  }

  function renderCurrentInlineItem() {
    const viewer = document.getElementById("inlineFileViewer");
    const canvas = document.getElementById("inlineViewerCanvas");
    if (!viewer || !canvas) return;

    const item = currentItems[currentIndex];
    if (!item || !currentKind) {
      viewer.hidden = true;
      canvas.innerHTML = "";
      return;
    }

    viewer.hidden = false;
    canvas.innerHTML = "";

    if (currentKind === "image") {
      const img = document.createElement("img");
      img.className = "inline-viewer-img";
      img.src = item;
      img.alt = document.getElementById("previewTitle")?.textContent || "معاينة الصورة";
      img.loading = "lazy";
      canvas.appendChild(img);
    } else if(currentKind==="pdf"||currentKind==="office"||currentKind==="text"){
      const frame=document.createElement("iframe");frame.className="inline-viewer-pdf";frame.src=currentKind==="text"?item:buildEmbedUrlForItem(item,currentKind);
      frame.title=document.getElementById("previewTitle")?.textContent||"معاينة الملف";frame.setAttribute("loading","lazy");canvas.appendChild(frame);
    }
    applyZoomAndNavUI();
  }

  function resetInlineViewer() {
    resolveSeq += 1;
    currentZoom = 100;
    currentIndex = 0;
    currentItems = [];
    currentKind = null;
    lastRenderedSignature = "";
    const viewer = document.getElementById("inlineFileViewer");
    const canvas = document.getElementById("inlineViewerCanvas");
    if (canvas) canvas.innerHTML = "";
    if (viewer) viewer.hidden = true;
  }

  async function syncInlineViewerFromDialog() {
    const dlg = document.getElementById("previewDialog");
    if (!dlg || (dlg.tagName === "DIALOG" && !dlg.open)) return;

    const item = window.__CURRENT_PREVIEW_ITEM__ || null;
    if (!item) {
      resetInlineViewer();
      return;
    }

    const kind=detectKindFromItem(item);
    if(!kind){resolveSeq++;currentKind=null;currentItems=[];currentIndex=0;const viewer=document.getElementById("inlineFileViewer"),canvas=document.getElementById("inlineViewerCanvas");if(viewer&&canvas){viewer.hidden=false;canvas.innerHTML='<div role="status" style="padding:22px;text-align:center;line-height:1.9">لا تتوفر معاينة داخل الموقع لهذا النوع من الملفات. استخدم زر «تنزيل الملف» لفتحه على جهازك.</div>';}return;}

    if(kind==="office"){const viewer=document.getElementById("inlineFileViewer"),canvas=document.getElementById("inlineViewerCanvas");currentKind="office";currentItems=[];currentIndex=0;if(viewer&&canvas){viewer.hidden=false;canvas.innerHTML='<div role="status" style="padding:22px;text-align:center;line-height:1.9">ملفات Word وExcel وPowerPoint لا تُعايَن عبر خدمات خارجية. اضغط «تنزيل الملف» لفتحها بالتطبيق المناسب على جهازك.</div>';}return;}
    const seq = ++resolveSeq;
    const resolvedUrl = await resolvePreviewUrl(item);
    if (seq !== resolveSeq) return;

    if(!resolvedUrl){const viewer=document.getElementById("inlineFileViewer"),canvas=document.getElementById("inlineViewerCanvas");if(viewer&&canvas){viewer.hidden=false;canvas.innerHTML='<div role="alert" style="padding:22px;text-align:center;line-height:1.9">تعذر إنشاء رابط المعاينة الآمن. أغلق النافذة ثم جرّب التنزيل، أو أبلغ المشرف إذا تكررت المشكلة.</div>';}return;}

    const sig = `${item.id || ""}|${kind}|${resolvedUrl}`;
    if (sig === lastRenderedSignature) return;
    lastRenderedSignature = sig;

    currentKind = kind;
    currentItems = [resolvedUrl];
    currentIndex = 0;
    currentZoom = 100;
    renderCurrentInlineItem();
  }

  function bindInlineViewerControls() {
    const zoomIn = document.getElementById("viewerZoomIn");
    const zoomOut = document.getElementById("viewerZoomOut");
    const zoomReset = document.getElementById("viewerZoomReset");
    const prevBtn = document.getElementById("viewerPrevItem");
    const nextBtn = document.getElementById("viewerNextItem");
    const closeBtn = document.getElementById("previewClose");
    const dlg = document.getElementById("previewDialog");

    if (zoomIn && zoomIn.dataset.bound !== "true") {
      zoomIn.dataset.bound = "true";
      zoomIn.addEventListener("click", () => {
        currentZoom = Math.min(180, currentZoom + 15);
        applyZoomAndNavUI();
      });
    }

    if (zoomOut && zoomOut.dataset.bound !== "true") {
      zoomOut.dataset.bound = "true";
      zoomOut.addEventListener("click", () => {
        currentZoom = Math.max(70, currentZoom - 15);
        applyZoomAndNavUI();
      });
    }

    if (zoomReset && zoomReset.dataset.bound !== "true") {
      zoomReset.dataset.bound = "true";
      zoomReset.addEventListener("click", () => {
        currentZoom = 100;
        applyZoomAndNavUI();
      });
    }

    if (prevBtn && prevBtn.dataset.bound !== "true") {
      prevBtn.dataset.bound = "true";
      prevBtn.addEventListener("click", () => {
        if (currentIndex > 0) {
          currentIndex -= 1;
          currentZoom = 100;
          renderCurrentInlineItem();
        }
      });
    }

    if (nextBtn && nextBtn.dataset.bound !== "true") {
      nextBtn.dataset.bound = "true";
      nextBtn.addEventListener("click", () => {
        if (currentIndex < currentItems.length - 1) {
          currentIndex += 1;
          currentZoom = 100;
          renderCurrentInlineItem();
        }
      });
    }

    if (closeBtn && closeBtn.dataset.viewerBound !== "true") {
      closeBtn.dataset.viewerBound = "true";
      closeBtn.addEventListener("click", resetInlineViewer);
    }

    if (dlg && dlg.dataset.viewerBound !== "true") {
      dlg.dataset.viewerBound = "true";
      dlg.addEventListener("close", resetInlineViewer);

      const obs = new MutationObserver(() => {
        if (dlg.open) {
          setTimeout(syncInlineViewerFromDialog, 40);
        } else {
          resetInlineViewer();
        }
      });
      obs.observe(dlg, { attributes: true, attributeFilter: ["open"] });
    }

    document.addEventListener("click", () => {
      setTimeout(syncInlineViewerFromDialog, 120);
      setTimeout(syncInlineViewerFromDialog, 350);
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindInlineViewerControls, { once: true });
  } else {
    bindInlineViewerControls();
  }
})();



// === STAGE4_3_QUICK_SAVED ===
(() => {
  const STORAGE_KEY = "neelain-saved-courses";

  const SHARE_ICON_SVG = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:0 0 auto;">
      <circle cx="18" cy="5" r="3"></circle>
      <circle cx="6" cy="12" r="3"></circle>
      <circle cx="18" cy="19" r="3"></circle>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
    </svg>
  `.trim();

  function readSavedSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch (_) {
      return new Set();
    }
  }

  function writeSavedSet(setObj) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...setObj]));
    } catch (_) {}
  }

  function upgradeShareButtonIcon(parent, actionBtn) {
    if (!parent) return;
    const candidates = [...parent.querySelectorAll("button, a")].filter(
      (el) => el !== actionBtn && el.id !== "previewSaveToggleBtn" && el.id !== "previewClose"
    );

    candidates.forEach((btn) => {
      const txt = String(btn.textContent || "").trim();
      if (txt.includes("مشاركة") || btn.id?.toLowerCase().includes("share") || btn.dataset?.share !== undefined) {
        if (btn.dataset.shareIconApplied !== "true") {
          btn.dataset.shareIconApplied = "true";
          btn.innerHTML = `${SHARE_ICON_SVG}<span>مشاركة</span>`;
        }
      }
    });
  }

  function arrangePreviewActionsLayout(actionBtn) {
    const parent = actionBtn?.parentElement;
    if (!parent) return;

    upgradeShareButtonIcon(parent, actionBtn);

    parent.style.display = "flex";
    parent.style.flexWrap = "wrap";
    parent.style.alignItems = "stretch";
    parent.style.justifyContent = "space-between";
    parent.style.gap = "10px";

    const otherBtns = [...parent.querySelectorAll("button, a")].filter(
      (el) => el !== actionBtn && el.id !== "previewSaveToggleBtn" && el.id !== "previewClose"
    );

    actionBtn.style.flex = "1 1 calc(50% - 5px)";
    actionBtn.style.minWidth = "130px";
    actionBtn.style.minHeight = "44px";
    actionBtn.style.display = "inline-flex";
    actionBtn.style.alignItems = "center";
    actionBtn.style.justifyContent = "center";
    actionBtn.style.gap = "6px";
    actionBtn.style.borderRadius = "14px";
    actionBtn.style.fontWeight = "700";

    otherBtns.forEach((btn) => {
      btn.style.flex = "1 1 calc(50% - 5px)";
      btn.style.minWidth = "130px";
      btn.style.minHeight = "44px";
      btn.style.display = "inline-flex";
      btn.style.alignItems = "center";
      btn.style.justifyContent = "center";
      btn.style.gap = "6px";
      btn.style.borderRadius = "14px";
      btn.style.fontWeight = "700";
    });
  }

  function syncBadgeAndButtons(resourceId) {
    const saved = readSavedSet();
    const badge = document.getElementById("savedCountBadge");
    if (badge) badge.textContent = String(saved.size);

    document.querySelectorAll("[data-bookmark]").forEach((btn) => {
      const id = String(btn.dataset.bookmark || "");
      const isSaved = saved.has(id);
      btn.classList.toggle("is-saved", isSaved);
      btn.textContent = isSaved ? "★" : "☆";
      btn.setAttribute("aria-pressed", String(isSaved));
      btn.setAttribute("aria-label", isSaved ? "إزالة من المحفوظات" : "حفظ في المحفوظات");
      btn.title = isSaved ? "إزالة من المحفوظات" : "حفظ في المحفوظات";
    });

    const quickBtn = document.getElementById("previewSaveToggleBtn");
    const targetId = String(resourceId || window.__CURRENT_PREVIEW_ITEM__?.id || "");
    if (quickBtn) {
      const isSaved = targetId ? saved.has(targetId) : false;
      quickBtn.classList.toggle("is-saved", isSaved);
      quickBtn.setAttribute("aria-pressed", String(isSaved));
      quickBtn.textContent = isSaved ? "★ محفوظ" : "☆ حفظ";
      quickBtn.style.background = isSaved ? "rgba(245, 158, 11, 0.14)" : "var(--surface, #fff)";
      quickBtn.style.borderColor = isSaved ? "rgba(245, 158, 11, 0.55)" : "var(--line, #e2e8f0)";
      quickBtn.style.color = isSaved ? "#d97706" : "var(--text, #0f172a)";
    }
  }

  function ensurePreviewSaveButton() {
    const dlg = document.getElementById("previewDialog");
    const actionBtn = document.getElementById("previewAction");
    if (!dlg || !actionBtn || !actionBtn.parentElement) return null;

    arrangePreviewActionsLayout(actionBtn);

    let btn = document.getElementById("previewSaveToggleBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "previewSaveToggleBtn";
      btn.className = "preview-save-btn";
      actionBtn.parentElement.appendChild(btn);
    }

    btn.style.cssText = [
      "flex: 1 1 calc(50% - 5px)",
      "width: auto",
      "min-height: 44px",
      "padding: 0 16px",
      "border-radius: 14px",
      "border: 1px solid var(--line, #e2e8f0)",
      "background: var(--surface, #fff)",
      "color: var(--text, #0f172a)",
      "display: inline-flex",
      "align-items: center",
      "justify-content: center",
      "gap: 6px",
      "font-weight: 700",
      "font-size: 13px",
      "white-space: nowrap",
      "cursor: pointer",
      "transition: .2s"
    ].join(";");

    if (btn.dataset.bound !== "true") {
      btn.dataset.bound = "true";
      btn.addEventListener("click", () => {
        const item = window.__CURRENT_PREVIEW_ITEM__;
        if (!item || !item.id) return;
        const id = String(item.id);
        const saved = readSavedSet();
        if (saved.has(id)) {
          saved.delete(id);
        } else {
          saved.add(id);
        }
        writeSavedSet(saved);
        window.__NILEIN_SYNC_SAVED__?.([...saved]);
        syncBadgeAndButtons(id);

        const activeChip = document.querySelector(".filter-chip.active");
        const isSavedFilter = String(activeChip?.dataset?.filter || activeChip?.textContent || "").includes("محفوظاتي");
        if (isSavedFilter && typeof refresh === "function") {
          refresh();
          renderEmptySavedHintIfNeeded();
        }
      });
    }

    return btn;
  }

  function renderEmptySavedHintIfNeeded() {
    const activeChip = document.querySelector(".filter-chip.active");
    const isSavedFilter = String(activeChip?.dataset?.filter || activeChip?.textContent || "").includes("محفوظاتي");
    const grid = document.getElementById("resourceGrid");
    if (!grid) return;

    const existingHint = document.getElementById("emptySavedNotice");
    if (existingHint) existingHint.remove();

    const saved = readSavedSet();
    if (isSavedFilter && saved.size === 0) {
      const box = document.createElement("div");
      box.id = "emptySavedNotice";
      box.style.cssText = "grid-column:1/-1;text-align:center;padding:22px 14px;border:1px dashed var(--line);border-radius:14px;color:var(--muted);font-size:13px;";
      box.textContent = "لا توجد موارد محفوظة حالياً — اضغط على ☆ في أي بطاقة أو داخل نافذة المعاينة لإضافتها هنا.";
      grid.appendChild(box);
    }
  }

  function bindSavedEnhancements() {
    ensurePreviewSaveButton();
    syncBadgeAndButtons();

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-bookmark], .filter-chip, [data-open-preview], .file-open")) {
        setTimeout(() => {
          ensurePreviewSaveButton();
          syncBadgeAndButtons();
          renderEmptySavedHintIfNeeded();
        }, 80);
      }
    }, true);

    const dlg = document.getElementById("previewDialog");
    if (dlg && dlg.dataset.savedObsBound !== "true") {
      dlg.dataset.savedObsBound = "true";
      const obs = new MutationObserver(() => {
        if (dlg.open) {
          ensurePreviewSaveButton();
          syncBadgeAndButtons();
        }
      });
      obs.observe(dlg, { attributes: true, attributeFilter: ["open"] });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindSavedEnhancements, { once: true });
  } else {
    bindSavedEnhancements();
  }
})();


// === STAGE4_4_ADVANCED_FILTER_SORT ===
(() => {
  let sortMode = "newest"; // "newest" | "downloads" | "title"

  function getDownloadCountFor(card) {
    const id = card.getAttribute("data-id") || card.querySelector("[data-bookmark]")?.dataset?.bookmark || "";
    if (id && typeof downloadCounts === "object" && downloadCounts && downloadCounts[id] != null) {
      return Number(downloadCounts[id]) || 0;
    }
    const text = card.textContent || "";
    const match = text.match(/(\d+)\s*(?:تنزيل|تحميل)/);
    return match ? Number(match[1]) : 0;
  }

  function getCardTitle(card) {
    return (
      card.querySelector("h3, h4, .resource-title, .card-title")?.textContent ||
      card.textContent ||
      ""
    ).trim();
  }

  function ensureSortBarAndCount() {
    const grid = document.getElementById("resourceGrid");
    const filterRow = document.getElementById("filterRow");
    if (!grid) return;

    let bar = document.getElementById("stage44SortBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "stage44SortBar";

      const countSpan = document.createElement("span");
      countSpan.id = "stage44ResultCount";

      const rightWrap = document.createElement("div");
      rightWrap.style.cssText = "display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;font-family:inherit;";

      const label = document.createElement("label");
      label.htmlFor = "stage44SortSelect";
      label.textContent = "الترتيب:";
      label.style.cssText = "color:var(--muted, #475569);font-weight:600;font-size:12px;font-family:inherit;";

      const select = document.createElement("select");
      select.id = "stage44SortSelect";

      select.innerHTML = `
        <option value="newest">الأحدث</option>
        <option value="downloads">الأكثر تنزيلاً</option>
        <option value="title">أبجدياً</option>
      `;
      select.value = sortMode;

      select.addEventListener("change", () => {
        sortMode = select.value;
        applySortAndCount();
      });

      rightWrap.appendChild(label);
      rightWrap.appendChild(select);
      bar.appendChild(countSpan);
      bar.appendChild(rightWrap);

      if (filterRow && filterRow.parentElement) {
        filterRow.parentElement.insertBefore(bar, filterRow.nextSibling);
      } else if (grid.parentElement) {
        grid.parentElement.insertBefore(bar, grid);
      }
    }

    bar.style.cssText = [
      "display:flex",
      "flex-wrap:wrap",
      "align-items:center",
      "justify-content:space-between",
      "gap:8px",
      "margin:10px 0 6px",
      "padding:6px 10px",
      "border:1px solid var(--line, #e2e8f0)",
      "border-radius:12px",
      "background:transparent",
      "font-family:inherit",
      "font-size:12px"
    ].join(";");

    const countEl = document.getElementById("stage44ResultCount");
    if (countEl) {
      countEl.style.cssText = "color:var(--muted, #475569);font-weight:600;font-size:12px;font-family:inherit;";
    }

    const selectEl = document.getElementById("stage44SortSelect");
    if (selectEl) {
      selectEl.style.cssText = [
        "height:28px",
        "padding:0 8px",
        "border-radius:8px",
        "border:1px solid var(--line, #cbd5e1)",
        "background:var(--surface, #fff)",
        "color:var(--text, #0f172a)",
        "font-family:inherit",
        "font-weight:600",
        "font-size:12px",
        "line-height:1.2",
        "cursor:pointer"
      ].join(";");
    }
  }

  function applySortAndCount() {
    ensureSortBarAndCount();
    const grid = document.getElementById("resourceGrid");
    if (!grid) return;

    /* WAVE2_DESIGN_FIXES: sort the cards inside each subject group, never the group headers themselves */
    grid.querySelectorAll(".subject-resources").forEach((container) => {
      const cards = [...container.querySelectorAll(".resource-card[data-resource-card]")];
      if (cards.length < 2) return;
      const indexed = cards.map((card, idx) => ({
        card,
        idx,
        downloads: getDownloadCountFor(card),
        title: getCardTitle(card),
        natural: Number(card.dataset.naturalOrder ?? idx)
      }));

      indexed.sort((a, b) => {
        if (sortMode === "downloads") {
          return (b.downloads - a.downloads) || (a.natural - b.natural);
        }
        if (sortMode === "title") {
          return a.title.localeCompare(b.title, "ar") || (a.natural - b.natural);
        }
        return a.natural - b.natural;
      });

      if (!indexed.every((x, i) => x.card === cards[i])) {
        indexed.forEach(({ card }) => container.appendChild(card));
      }
    });

    const visibleCards = [...grid.querySelectorAll(".resource-card[data-resource-card]")]
      .filter((c) => c.style.display !== "none" && !c.hidden);
    updateResultsCount(visibleCards.length);
  }

  function bindSortEnhancements() {
    applySortAndCount();

    const grid = document.getElementById("resourceGrid");
    if (grid && grid.dataset.sortObsBound !== "true") {
      grid.dataset.sortObsBound = "true";
      const obs = new MutationObserver(() => {
        clearTimeout(window.__stage44SortTimer);
        window.__stage44SortTimer = setTimeout(applySortAndCount, 40);
      });
      obs.observe(grid, { childList: true });
    }

    document.addEventListener("click", (e) => {
      if (e.target.closest(".filter-chip, [data-year], [data-semester], #searchClear")) {
        setTimeout(applySortAndCount, 90);
      }
    }, true);

    document.addEventListener("input", (e) => {
      if (e.target?.id === "searchInput") {
        setTimeout(applySortAndCount, 90);
      }
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindSortEnhancements, { once: true });
  } else {
    bindSortEnhancements();
  }
})();

// === STAGE5_1_SMART_SHARE ===
(() => {
  function buildSharePayload(item) {
    const title = String(
      item?.title ||
      item?.name ||
      document.getElementById("previewTitle")?.textContent ||
      "مورد دراسي — محاسبة النيلين"
    ).trim();

    const year = item?.year || item?.level_no || "";
    const sem = item?.semester || item?.semester_no || "";
    const fmt = item?.format || item?.file_type || "";
    const metaBits = [
      year ? `السنة ${year}` : "",
      sem ? `السمستر ${sem}` : "",
      fmt ? String(fmt).toUpperCase() : ""
    ].filter(Boolean);

    const shareUrl = String(item?.external_url || item?.url || window.location.href || "").trim();
    const headerLine = metaBits.length ? `${title} (${metaBits.join(" • ")})` : title;
    const text = `${headerLine}\nمنصة محاسبة النيلين — الدفعة 33`;

    return { title, text, shareUrl };
  }

  function showShareFeedback(msg) {
    if (typeof showToast === "function") {
      showToast(msg);
      return;
    }
    let toast = document.getElementById("stage51ShareToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "stage51ShareToast";
      toast.style.cssText = [
        "position:fixed",
        "bottom:20px",
        "left:50%",
        "transform:translateX(-50%)",
        "z-index:9999",
        "padding:10px 16px",
        "border-radius:12px",
        "background:#0f172a",
        "color:#fff",
        "font-family:inherit",
        "font-size:12.5px",
        "font-weight:700",
        "box-shadow:0 8px 24px rgba(15,23,42,.22)",
        "transition:opacity .2s"
      ].join(";");
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = "1";
    clearTimeout(window.__stage51ToastTimer);
    window.__stage51ToastTimer = setTimeout(() => {
      toast.style.opacity = "0";
    }, 2400);
  }

  async function handleSmartShare(event) {
    const trigger = event.target.closest("#previewShare, #previewShareBtn, [data-share-preview], .preview-share, .preview-share-btn");
    if (!trigger) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const item = window.__CURRENT_PREVIEW_ITEM__ || null;
    const { title, text, shareUrl } = buildSharePayload(item);

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }

    const clipboardText = shareUrl ? `${text}\n${shareUrl}` : text;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(clipboardText);
        showShareFeedback("تم نسخ تفاصيل ورابط المورد للمشاركة");
        return;
      } catch (_) {}
    }

    window.prompt("انسخ رابط المورد:", shareUrl || clipboardText);
  }

  function openWhatsAppShare(item) {
    const { title, text, shareUrl } = buildSharePayload(item);
    const url = "https://wa.me/?text=" + encodeURIComponent(text + (shareUrl ? "\n" + shareUrl : ""));
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!window.__stage51ShareBound) {
    window.__stage51ShareBound = true;
    document.addEventListener("click", handleSmartShare, true);
    document.addEventListener("click", (e) => {
      const t = e.target.closest("#previewShareWhatsApp, [data-share-whatsapp], .preview-share-wa");
      if (!t) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openWhatsAppShare(window.__CURRENT_PREVIEW_ITEM__ || null);
    }, true);
  }
})();

// === STAGE5_2_CONTRIBUTOR_LEADERBOARD ===
(() => {
  const POINTS_PER_FILE = 10;
  const POINTS_PER_DOWNLOAD = 1;
  const DEFAULT_NAME = "طالب من الدفعة 33";
  let period = "all";
  let lastRows = [];
  let loading = false;

  function looksLikeUuidOrId(val) {
    const s = String(val || "").trim();
    if (!s) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return true;
    return false;
  }
  function cleanName(raw) {
    const cleaned = String(raw || "").replace(/\s+/g, " ").trim();
    if (!cleaned || looksLikeUuidOrId(cleaned)) return "";
    if (cleaned === DEFAULT_NAME) return "";
    return cleaned;
  }
  function monthStart() {
    const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  }
  function inPeriod(dateStr) {
    if (period !== "month") return true;
    const t = Date.parse(dateStr || "");
    if (Number.isNaN(t)) return false;
    return t >= monthStart();
  }
  function getResourceList() {
    try { if (typeof resources !== "undefined" && Array.isArray(resources)) return resources; } catch (_) {}
    if (Array.isArray(window.resources)) return window.resources;
    if (window.nileinData && Array.isArray(window.nileinData.resources)) return window.nileinData.resources;
    return [];
  }
  function getDownloadsMap() {
    try { if (typeof downloadCounts !== "undefined" && downloadCounts && typeof downloadCounts === "object") return downloadCounts; } catch (_) {}
    if (window.nileinData && window.nileinData.downloadCounts && typeof window.nileinData.downloadCounts === "object") return window.nileinData.downloadCounts;
    return {};
  }
  function medalFor(idx) { return idx===0?"🥇":idx===1?"🥈":idx===2?"🥉":`#${idx+1}`; }
  function rankClass(idx){ return idx===0?"gold":idx===1?"silver":idx===2?"bronze":""; }

  function aggregate(items) {
    const map = new Map();
    let anonymous = { filesCount: 0, downloadsCount: 0, points: 0 };
    (items||[]).forEach((item) => {
      const name = cleanName(item.name || item.submitter_name || item.author_name || item.contributor_name);
      const files = Number(item.filesCount || item.files_count || item.count || 1) || 1;
      const dl = Number(item.downloadsCount || item.downloads_count || item.download_count || item.downloads || 0) || 0;
      const points = Number(item.points != null ? item.points : (files * POINTS_PER_FILE + dl * POINTS_PER_DOWNLOAD)) || 0;
      const when = item.created_at || item.last_at || item.published_at || item.date || null;
      if (period === "month" && !inPeriod(when)) return;
      if (!name) { anonymous.filesCount += files; anonymous.downloadsCount += dl; anonymous.points += points; return; }
      if (!map.has(name)) map.set(name, { name, filesCount: 0, downloadsCount: 0, points: 0 });
      const e = map.get(name);
      e.filesCount += files; e.downloadsCount += dl; e.points += points;
    });
    const rows = [...map.values()].sort((a,b)=>(b.points-a.points)||(b.downloadsCount-a.downloadsCount)||(b.filesCount-a.filesCount)||a.name.localeCompare(b.name,"ar"));
    return { rows, anonymous };
  }

  async function fetchLeaderboardData() {
    const sb = window.supabaseClient || window._supabase;
    // 1) RPC aggregated (best)
    if (sb && typeof sb.rpc === "function") {
      try {
        const { data, error } = await sb.rpc("get_contributor_leaderboard");
        if (!error && Array.isArray(data)) return { items: data, source: "rpc" };
      } catch (_) {}
    }
    // 2) Approved submissions (if readable)
    if (sb && typeof sb.from === "function") {
      try {
        const { data, error } = await sb.from("submissions")
          .select("submitter_name,created_at,status,submission_type")
          .eq("submission_type", "resource")
          .in("status", ["approved","published"])
          .limit(500);
        if (!error && Array.isArray(data) && data.length) {
          return { items: data.map(x => ({ name: x.submitter_name, created_at: x.created_at, filesCount: 1, downloadsCount: 0 })), source: "submissions" };
        }
      } catch (_) {}
    }
    // 3) Fallback: resources (may lack names)
    const list = getResourceList();
    const dlMap = getDownloadsMap();
    const items = list.map((item) => {
      const name = cleanName(item.author_name || item.submitter_name || item.contributor_name || item.uploader_name || item.student_name || item.uploaded_by);
      const id = item?.id != null ? String(item.id) : "";
      const dl = id && dlMap[id] != null ? Number(dlMap[id]) || 0 : Number(item?.download_count || item?.downloads || 0) || 0;
      return { name, filesCount: 1, downloadsCount: dl, created_at: item.created_at || item.published_at || null };
    });
    return { items, source: "resources" };
  }

  function render() {
    const listEl = document.getElementById("leaderboardList");
    const statusEl = document.getElementById("leaderboardStatus");
    const countEl = document.getElementById("leaderboardCount");
    const noteEl = document.getElementById("leaderboardNote");
    if (!listEl || !statusEl) return;
    if (loading) { statusEl.hidden = false; statusEl.textContent = "جارٍ تحميل لوحة الصدارة..."; listEl.innerHTML = ""; return; }
    const { rows, anonymous } = aggregate(lastRows);
    if (countEl) countEl.textContent = `${rows.length} مساهم`;
    if (!rows.length && !(anonymous.points || anonymous.filesCount)) {
      statusEl.hidden = false;
      statusEl.textContent = "لا توجد مساهمات معتمدة بالأسماء بعد. كن أول من يرفع ملفاً ويظهر اسمه هنا.";
      listEl.innerHTML = "";
      if (noteEl) noteEl.textContent = "تظهر الصدارة عندما تحتوي المساهمات المعتمدة على اسم المساهم.";
      return;
    }
    statusEl.hidden = true;
    const top = rows.slice(0, 10);
    const anonRow = (anonymous.filesCount || anonymous.downloadsCount) ? `
      <div class="lb-row">
        <div class="lb-main">
          <span class="lb-rank">•</span>
          <div style="min-width:0">
            <div class="lb-name">مساهمون بدون اسم ظاهر</div>
            <div class="lb-meta">${anonymous.filesCount} ملف • ${anonymous.downloadsCount} تنزيل</div>
          </div>
        </div>
        <div class="lb-points">${anonymous.points} نقطة</div>
      </div>` : "";
    listEl.innerHTML = top.map((r, idx) => `
      <div class="lb-row ${idx===0?"is-top1":""}">
        <div class="lb-main">
          <span class="lb-rank ${rankClass(idx)}">${medalFor(idx)}</span>
          <div style="min-width:0">
            <div class="lb-name">${escapeHtml(r.name)}</div>
            <div class="lb-meta">${r.filesCount} ملف • ${r.downloadsCount} تنزيل</div>
          </div>
        </div>
        <div class="lb-points">${r.points} نقطة</div>
      </div>`).join("") + anonRow;
    if (noteEl) noteEl.textContent = period === "month" ? "عرض مساهمات هذا الشهر (حسب تاريخ الإضافة المتاح)." : "أسماء المساهمين تُؤخذ من المساهمات المعتمدة. ثبّت اسمك عند كل رفع.";
  }

  function escapeHtml(v){ return String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

  async function loadAndRender() {
    loading = true; render();
    try {
      const res = await fetchLeaderboardData();
      lastRows = Array.isArray(res.items) ? res.items : [];
      loading = false;
      render();
      if ((!lastRows.length || aggregate(lastRows).rows.length === 0) && res.source === "resources") {
        const noteEl = document.getElementById("leaderboardNote");
        if (noteEl) noteEl.textContent = "ملاحظة: لعرض الأسماء بدقة يلزم مصدر أسماء المساهمين (RPC/حقل contributor). حالياً لا توجد أسماء مساهمين في بيانات الموارد العامة.";
      }
    } catch (_) {
      loading = false;
      const statusEl = document.getElementById("leaderboardStatus");
      if (statusEl) { statusEl.hidden = false; statusEl.textContent = "تعذر تحميل لوحة الصدارة حالياً."; }
    }
  }

  function bind() {
    const tabs = document.getElementById("leaderboardTabs");
    if (tabs && !tabs.dataset.bound) {
      tabs.dataset.bound = "1";
      tabs.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-lb-period]");
        if (!btn) return;
        period = btn.dataset.lbPeriod === "month" ? "month" : "all";
        tabs.querySelectorAll("[data-lb-period]").forEach(b => b.classList.toggle("active", b === btn));
        render();
      });
    }
    // name consistency hint (kept)
    const inputs = document.querySelectorAll('input[name="submitter_name"], input[name="author"], input[name="name"], #contribName, #subName');
    inputs.forEach((inp) => {
      const container = inp.closest(".field, .form-group, .input-group, label") || inp.parentElement;
      if (!container || container.querySelector(".stage52-name-hint")) return;
      const hint = document.createElement("div");
      hint.className = "stage52-name-hint";
      hint.style.cssText = "margin-top:5px;font-size:11.5px;line-height:1.45;color:var(--muted,#475569);font-family:inherit";
      hint.textContent = "تنبيه: يُستخدم اسمك في لوحة الصدارة؛ ثبّت نفس الاسم في كل رفع حتى لا تتوزع نقاطك.";
      container.appendChild(hint);
    });
  }

  function init() {
    bind();
    loadAndRender();
    document.addEventListener("nilein:sections-updated", () => { bind(); loadAndRender(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();

// === STAGE5_3_CONTRIBUTION_LOGIC ===
(() => {
  function classifyTaskType(rawVal) {
    const v = String(rawVal || "").toLowerCase().trim();
    if (!v) return "file";
    if (v.includes("note") || v.includes("ملاحظ") || v.includes("تعليق")) return "note";
    if (v.includes("suggest") || v.includes("missing") || v.includes("اقتراح") || v.includes("مادة") || v.includes("ناقص") || v.includes("طلب")) return "request";
    return "file";
  }

  function findFormContext() {
    const typeSelect =
      document.querySelector('#submissionType, #contribType, select[name="submission_type"], select[name="type"]') ||
      [...document.querySelectorAll("form select")].find(sel =>
        /مساهم|ملف|ملاحظ|اقتراح|ناقص|file|note|suggest/i.test(sel.innerHTML)
      );
    if (!typeSelect) return null;
    const form = typeSelect.closest("form") || typeSelect.parentElement;
    if (!form) return null;

    const detailsField =
      form.querySelector('textarea[name="content"], textarea[name="details"], textarea, #contribDetails, #subDetails') || null;
    const fileField =
      form.querySelector('input[type="file"]') || null;

    return { form, typeSelect, detailsField, fileField };
  }

  function getFieldWrapper(el) {
    if (!el) return null;
    return el.closest(".field, .form-group, .input-group, [data-field]") || el.parentElement;
  }

  function getSemestersForYear(yearVal) {
    const yr = Number(yearVal);
    if (Number.isFinite(yr) && yr >= 1) {
      const firstSem = (yr - 1) * 2 + 1;
      const secondSem = yr * 2;
      return [
        [String(firstSem), `السمستر ${firstSem}`],
        [String(secondSem), `السمستر ${secondSem}`]
      ];
    }
    return [
      ["1", "السمستر 1"],
      ["2", "السمستر 2"],
      ["3", "السمستر 3"],
      ["4", "السمستر 4"],
      ["5", "السمستر 5"],
      ["6", "السمستر 6"],
      ["7", "السمستر 7"],
      ["8", "السمستر 8"]
    ];
  }

  function updateSemesterOptions(yearSelect, semSelect, preserveValue = true) {
    if (!yearSelect || !semSelect) return;
    const prevVal = preserveValue ? String(semSelect.value || "") : "";
    const options = [["", "اختر السمستر..."], ...getSemestersForYear(yearSelect.value)];

    semSelect.innerHTML = "";
    options.forEach(([val, label]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      semSelect.appendChild(opt);
    });

    if (prevVal && options.some(([val]) => val === prevVal)) {
      semSelect.value = prevVal;
    } else {
      semSelect.value = "";
    }
  }

  function buildPlacementBox(form, typeSelect) {
    let box = form.querySelector("#stage53PlacementBox");
    if (box) return box;

    box = document.createElement("div");
    box.id = "stage53PlacementBox";
    box.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0;font-family:inherit;";

    const yearWrap = document.createElement("div");
    yearWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;font-family:inherit;";
    const yearLabel = document.createElement("label");
    yearLabel.htmlFor = "stage53YearSelect";
    yearLabel.textContent = "السنة الدراسية";
    yearLabel.style.cssText = "font-size:12px;font-weight:700;color:var(--text, #0f172a);font-family:inherit;";

    const yearSelect = document.createElement("select");
    yearSelect.id = "stage53YearSelect";
    yearSelect.name = "stage53_year";
    yearSelect.style.cssText = "height:38px;padding:0 10px;border-radius:10px;border:1px solid var(--line, #cbd5e1);background:var(--bg, #f8fafc);color:var(--text, #0f172a);font-family:inherit;font-size:12.5px;font-weight:600;";

    [
      ["", "اختر السنة..."],
      ["1", "السنة 1"],
      ["2", "السنة 2"],
      ["3", "السنة 3"],
      ["4", "السنة 4"]
    ].forEach(([val, text]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = text;
      yearSelect.appendChild(opt);
    });

    const semWrap = document.createElement("div");
    semWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;font-family:inherit;";
    const semLabel = document.createElement("label");
    semLabel.htmlFor = "stage53SemesterSelect";
    semLabel.textContent = "السمستر";
    semLabel.style.cssText = "font-size:12px;font-weight:700;color:var(--text, #0f172a);font-family:inherit;";

    const semSelect = document.createElement("select");
    semSelect.id = "stage53SemesterSelect";
    semSelect.name = "stage53_semester";
    semSelect.style.cssText = yearSelect.style.cssText;

    updateSemesterOptions(yearSelect, semSelect, false);

    yearSelect.addEventListener("change", () => {
      updateSemesterOptions(yearSelect, semSelect, false);
    });

    yearWrap.appendChild(yearLabel);
    yearWrap.appendChild(yearSelect);
    semWrap.appendChild(semLabel);
    semWrap.appendChild(semSelect);
    box.appendChild(yearWrap);
    box.appendChild(semWrap);

    const typeContainer = typeSelect.closest(".field, .form-group, .input-group") || typeSelect.parentElement;
    if (typeContainer && typeContainer.parentElement) {
      typeContainer.parentElement.insertBefore(box, typeContainer.nextSibling);
    } else {
      form.insertBefore(box, typeSelect.nextSibling);
    }

    return box;
  }

  function applyTaskMode() {
    return; /* v33: معطّل - يتعارض مع نموذج المساهمة الجديد */
    const ctx = findFormContext();
    if (!ctx) return;

    const { form, typeSelect, detailsField, fileField } = ctx;
    const box = buildPlacementBox(form, typeSelect);
    const kind = classifyTaskType(typeSelect.value);
    const detailsWrap = getFieldWrapper(detailsField);
    const fileWrap = getFieldWrapper(fileField);

    if (kind === "file") {
      box.style.display = "grid";
      if (fileWrap) fileWrap.style.display = "";
      if (detailsWrap) {
        detailsWrap.style.display = "";
        const lbl = detailsWrap.querySelector("label");
        if (lbl) lbl.textContent = "ملاحظة إضافية للمشرفين (اختياري)";
        if (detailsField) {
          detailsField.placeholder = "ملاحظة قصيرة حول الملف إن وُجدت (اختياري)...";
          detailsField.rows = 2;
        }
      }
    } else if (kind === "note") {
      box.style.display = "none";
      if (fileWrap) fileWrap.style.display = "none";
      if (detailsWrap) {
        detailsWrap.style.display = "";
        const lbl = detailsWrap.querySelector("label");
        if (lbl) lbl.textContent = "نص الملاحظة";
        if (detailsField) {
          detailsField.placeholder = "اكتب ملاحظتك أو مقترحك بوضوح...";
          detailsField.rows = 4;
        }
      }
    } else {
      box.style.display = "grid";
      if (fileWrap) fileWrap.style.display = "none";
      if (detailsWrap) {
        detailsWrap.style.display = "";
        const lbl = detailsWrap.querySelector("label");
        if (lbl) lbl.textContent = "تفاصيل المادة أو الملف الناقص";
        if (detailsField) {
          detailsField.placeholder = "اذكر اسم المادة أو عنوان الملف المطلوب أو أي رابط مرجعي...";
          detailsField.rows = 3;
        }
      }
    }

    if (!form.dataset.stage53Bound) {
      form.dataset.stage53Bound = "true";
      typeSelect.addEventListener("change", applyTaskMode);
      form.addEventListener("submit", () => {
        const yVal = form.querySelector("#stage53YearSelect")?.value || "";
        const sVal = form.querySelector("#stage53SemesterSelect")?.value || "";
        const tag = [
          yVal ? `السنة ${yVal}` : "",
          sVal ? `السمستر ${sVal}` : ""
        ].filter(Boolean).join(" • ");

        if (tag && detailsField) {
          const cur = String(detailsField.value || "").trim();
          if (!cur.includes(tag)) {
            detailsField.value = cur ? `${tag} | ${cur}` : tag;
          }
        }
      }, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyTaskMode, { once: true });
  } else {
    applyTaskMode();
  }
  window.addEventListener("load", applyTaskMode, { once: true });
})();


// === UNIFIED_TOP_TABS_AND_STABLE_SEARCH ===
(() => {
  const TABS = [
    { id: "library", label: "المكتبة والملفات" },
    { id: "years", label: "السنوات والسمسترات" },
    { id: "contributions", label: "المساهمات والصدارة" },
    { id: "more", label: "الإعلانات والأسئلة وحول المنصة" },
    { id: "exams", label: "بنك الامتحانات" }
  ];

  function getSectionsByTab(tabId) {
    if (tabId === "years") return ["years"];
    if (tabId === "contributions") return ["contributions"];
    if (tabId === "more") return ["announcementsSection", "faqsSection", "about"];
    if (tabId === "exams") return ["library"];
    return ["library"];
  }

  function allManagedSectionIds() {
    return ["library", "years", "contributions", "announcementsSection", "faqsSection", "about"];
  }

  function ensureTopTabsBar() {
    const libraryEl = document.getElementById("library");
    const anchor = document.getElementById("college") || document.getElementById("weekly") || document.getElementById("quick") || document.getElementById("official") || libraryEl;
    if (!anchor || !anchor.parentElement) return null;

    let bar = document.getElementById("topSectionTabs");
    if (!bar) {
      bar = document.createElement("nav");
      bar.id = "topSectionTabs";
      bar.className = "top-section-tabs";
      bar.setAttribute("aria-label", "تبويبات الأقسام الرئيسية");

      TABS.forEach((t, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "top-tab-btn";
        btn.dataset.topTab = t.id;
        btn.textContent = t.label;
        btn.setAttribute("aria-selected", i === 0 ? "true" : "false");

        btn.addEventListener("click", () => {
          activateTab(t.id, true);
        });

        bar.appendChild(btn);
      });

      anchor.parentElement.insertBefore(bar, anchor);
    }
    return bar;
  }

  function styleTabButtons(activeId) {
    const bar = document.getElementById("topSectionTabs");
    if (!bar) return;
    bar.querySelectorAll("[data-top-tab]").forEach((btn) => {
      const isActive = btn.dataset.topTab === activeId;
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
      btn.classList.toggle("active", isActive);
    });
  }

  let activeTabId = "library";

  function activateTab(tabId, shouldScroll = false) {
    const validIds = new Set(TABS.map((t) => t.id));
    const currentTab = validIds.has(tabId) ? tabId : "library";
    activeTabId = currentTab;
    const visibleSections = new Set(getSectionsByTab(currentTab));

    allManagedSectionIds().forEach((secId) => {
      const sec = document.getElementById(secId);
      if (!sec) return;
      if (visibleSections.has(secId) && sec.dataset.empty !== "true") {
        sec.removeAttribute("hidden");
        sec.style.display = "";
      } else {
        sec.style.display = "none";
      }
    });

    styleTabButtons(currentTab);

    if (currentTab === "exams") {
      activeFilter = "امتحانات";
      refresh();
    }

    if (shouldScroll) {
      /* مع شريط التبويبات الثابت، ننتقل إلى بداية قسم التبويب نفسه لا إلى الشريط فقط */
      const firstId = getSectionsByTab(currentTab).find((id) => {
        const el = document.getElementById(id);
        return el && el.dataset.empty !== "true";
      });
      const target = firstId ? document.getElementById(firstId) : null;
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      } else {
        document.getElementById("topSectionTabs")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }

  function filterCardsByFixedSearch() {
    const input = document.getElementById("searchInput");
    const grid = document.getElementById("resourceGrid");
    if (!input || !grid) return;

    const q = String(input.value || "").trim().toLowerCase();
    const clearBtn = document.getElementById("searchClear");
    if (clearBtn) clearBtn.hidden = q.length === 0;

    // لا نعيد ترتيب العناصر أو إنشاء حقول جديدة أثناء الكتابة حتى لا يفقد الكيبورد تركيزه
    const cards = [...grid.children];
    if (!cards.length) return;

    cards.forEach((card) => {
      const text = String(card.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      const match = !q || text.includes(q);
      card.style.display = match ? "" : "none";
    });
  }

  function bindStableSearch() {
    const input = document.getElementById("searchInput");
    if (!input || input.dataset.stableSearchBound === "true") return;
    input.dataset.stableSearchBound = "true";

    input.addEventListener("input", () => {
      filterCardsByFixedSearch();
    });

    const clearBtn = document.getElementById("searchClear");
    if (clearBtn && clearBtn.dataset.stableClearBound !== "true") {
      clearBtn.dataset.stableClearBound = "true";
      clearBtn.addEventListener("click", () => {
        input.value = "";
        clearBtn.hidden = true;
        filterCardsByFixedSearch();
        input.focus();
      });
    }

    const resetBtn = document.getElementById("resetSearch");
    if (resetBtn && resetBtn.dataset.stableResetBound !== "true") {
      resetBtn.dataset.stableResetBound = "true";
      resetBtn.addEventListener("click", () => {
        input.value = "";
        if (clearBtn) clearBtn.hidden = true;
        filterCardsByFixedSearch();
      });
    }
  }

  function bindHashAndNavLinks() {
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a[href^='#']");
      if (!link) return;
      const href = link.getAttribute("href") || "";
      if (href === "#years") {
        activateTab("years", true);
      } else if (href === "#library") {
        activateTab("library", true);
      } else if (href === "#contributions") {
        activateTab("contributions", true);
      } else if (["#announcementsSection", "#faqsSection", "#about"].includes(href)) {
        activateTab("more", true);
      } else if (href === "#home" || href === "#top") {
        activateTab("library", false);
      }
    });

    // عند اختيار سمستر أو مادة داخل السنوات، ننتقل تلقائياً إلى تبويب المكتبة لعرض الموارد
    document.addEventListener("click", (e) => {
      const yearsGrid = document.getElementById("yearsGrid");
      if (yearsGrid && yearsGrid.contains(e.target) && e.target.closest("button, a, .year-card, .semester-chip, .subject-pill")) {
        setTimeout(() => activateTab("library", false), 80);
      }
    });
  }

  const HASH_TABS = {
    "#library": "library",
    "#years": "years",
    "#contributions": "contributions",
    "#more": "more",
    "#exams": "exams",
    "#announcementssection": "more",
    "#faqssection": "more",
    "#about": "more",
    "#home": "library",
    "#top": "library"
  };

  function tabFromHash() {
    return HASH_TABS[String(window.location.hash || "").toLowerCase()] || "";
  }

  function scrollToHashTarget() {
    const id = String(window.location.hash || "").slice(1).toLowerCase();
    if (!id || id === "home" || id === "top") return;
    const target = document.getElementById(id);
    if (!target) return;
    const inView = () => {
      const rect = target.getBoundingClientRect();
      return rect.top >= -12 && rect.top <= 180;
    };
    /* محاولة واحدة بعد استقرار الواجهة (بدون إعادة سحب متكررة) */
    setTimeout(() => {
      if (target.dataset.empty === "true" || inView()) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 180);
  }

  function initUnifiedStage1() {
    ensureTopTabsBar();
    const initHash = String(window.location.hash || "").toLowerCase();
    if (initHash.startsWith("#subject:")) {
      subjectId = initHash.slice("#subject:".length).trim() || null;
    }
    activateTab(tabFromHash() || "library", false);
    bindStableSearch();
    bindHashAndNavLinks();
    scrollToHashTarget();

    window.addEventListener("hashchange", () => {
      const hash = String(window.location.hash || "").toLowerCase();
      if (hash.startsWith("#subject:")) {
        subjectId = hash.slice("#subject:".length).trim() || null;
        if (!subjectId) { subjectId = null; refresh(); return; }
        activateTab("library", false);
        setTimeout(() => document.getElementById("library")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
        return;
      }
      if (subjectId) { subjectId = null; refresh(); }
      const tab = tabFromHash();
      if (!tab) return;
      activateTab(tab, false);
      scrollToHashTarget();
    });

    document.addEventListener("nilein:sections-updated", () => {
      activateTab(activeTabId, false);
      scrollToHashTarget();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUnifiedStage1, { once: true });
  } else {
    initUnifiedStage1();
  }
})();

// === STAGE3_HERO_TAB_HOOK ===
(() => {
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href='#years'], a[href='#library'], a[href='#contributions'], a[href='#announcementsSection'], a[href='#faqsSection'], a[href='#about']");
    if (!a) return;
    const href = a.getAttribute("href");
    const targetId = href ? href.slice(1) : "";
    const section = targetId ? document.getElementById(targetId) : null;
    if (section) {
      section.removeAttribute("hidden");
      section.style.display = "";
    }
  });
})();

// === LEADERBOARD_IN_CONTRIBUTIONS_SECTION ===
(() => {
  function placeLeaderboardInsideContributions() {
    const contribSec = document.getElementById("contributions");
    if (!contribSec) return;

    const lbSection =
      document.querySelector('section[aria-label="لوحة صدارة المساهمين"]') ||
      [...document.querySelectorAll("section")].find((s) =>
        (s.textContent || "").includes("لوحة صدارة المساهمين")
      );

    if (lbSection && lbSection.parentElement !== contribSec) {
      contribSec.appendChild(lbSection);
    }
  }

  function runPlace() {
    placeLeaderboardInsideContributions();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runPlace();
      setTimeout(runPlace, 120);
      setTimeout(runPlace, 400);
    }, { once: true });
  } else {
    runPlace();
    setTimeout(runPlace, 120);
    setTimeout(runPlace, 400);
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest('[data-top-tab="contributions"], a[href="#contributions"]')) {
      setTimeout(runPlace, 60);
    }
  });
})();

// === BATCH33_TYPOGRAPHY_ICONS_AND_UX ===
(() => {
  const ARABIC_DIGITS = /[٠-٩]/g;

  function toWesternDigits(str) {
    return String(str ?? "").replace(ARABIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660));
  }

  function normalizeVisibleWesternDigits(root = document.body) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parentTag = node.parentElement?.tagName;
      if (!parentTag || ["SCRIPT", "STYLE", "TEXTAREA", "INPUT"].includes(parentTag)) continue;
      if (ARABIC_DIGITS.test(node.nodeValue || "")) {
        node.nodeValue = toWesternDigits(node.nodeValue);
      }
    }
  }

  function replaceTextSymbolsWithCleanMarks(root = document.body) {
    if (!root) return;
    root.querySelectorAll("button, a").forEach((el) => {
      if (el.id === "memorialClose") {
        el.textContent = "إغلاق";
        return;
      }
      const txt = (el.textContent || "").trim();
      if (txt === "★" || txt === "☆") {
        el.textContent = txt === "★" ? "محفوظ" : "حفظ";
        if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", txt === "★" ? "إزالة من المحفوظات" : "حفظ في المحفوظات");
      } else if (txt === "↗") {
        el.textContent = "فتح";
        if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", "فتح المورد");
      } else if ((txt === "×" || txt === "مسح ×") && el.id === "searchClear") {
        el.textContent = "×";
      }
    });
  }

  function refineFriendlyMicrocopy(root = document.body) {
    if (!root) return;
    const desc = root.querySelector("#emptyDesc") || document.getElementById("emptyDesc");
    if (!desc) return;
    if (desc.children.length > 0) return;
    const t = (desc.textContent || "").trim();
    if (!t) {
      desc.textContent = "لم تجد مادتك؟ جرّب كلمة بحث أخرى أو ساعدنا بإضافتها من بوابة المشاركة.";
    }
  }

  const origShowToast = typeof window.showToast === "function" ? window.showToast : null;
  if (origShowToast && !window.__batch33ToastWrapped) {
    window.__batch33ToastWrapped = true;
    window.showToast = function (msg, ...rest) {
      const cleanMsg = toWesternDigits(msg);
      if (navigator.vibrate && /تم|نجاح|حفظ|إرسال|ممتاز/i.test(cleanMsg)) {
        try { navigator.vibrate(25); } catch (_) {}
      }
      return origShowToast.call(this, cleanMsg, ...rest);
    };
  }

  function runPolish() {
    normalizeVisibleWesternDigits(document.body);
    replaceTextSymbolsWithCleanMarks(document.body);
    refineFriendlyMicrocopy(document.body);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runPolish();
      setTimeout(runPolish, 250);
    }, { once: true });
  } else {
    runPolish();
    setTimeout(runPolish, 250);
  }
})();

// === STEP5_ACCOUNTING_TONE_AND_ONE_HAND ===
(() => {
  function polishFriendlyToneAndLedgerTouch(root = document.body) {
    if (!root) return;

    root.querySelectorAll("button, a").forEach((el) => {
      const txt = (el.textContent || "").trim();
      if (txt === "تنزيل الملف ↓" || txt === "تنزيل الملف" || txt === "تحميل الملف ↓" || txt === "تحميل الملف") {
        el.textContent = "تحميل الملف";
      } else if (txt === "فتح الرابط ↗" || txt === "فتح الرابط") {
        el.textContent = "فتح الرابط";
      }
    });

    root.querySelectorAll("p, span, div").forEach((el) => {
      if (el.children.length > 0) return;
      const txt = (el.textContent || "").trim();
      if (/^عدد الزيارات$/i.test(txt)) {
        el.textContent = "رصيد الزيارات";
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      polishFriendlyToneAndLedgerTouch();
      setTimeout(polishFriendlyToneAndLedgerTouch, 300);
    }, { once: true });
  } else {
    polishFriendlyToneAndLedgerTouch();
    setTimeout(polishFriendlyToneAndLedgerTouch, 300);
  }
})();

// === ALL_IN_ONE_FAQS_SPACING_AND_COMPACT_FOOTER ===
(() => {
  const DEFAULT_FAQS = [
    {
      q: "ما هي منصة «محاسبة النيلين – الدفعة 33»؟",
      a: "هي مساحة أكاديمية تنظيمية صممها ويديرها طلاب الدفعة 33 بكلية التجارة – جامعة النيلين، بهدف تجميع المقررات الدراسية، الشيتات، الملخصات، والامتحانات السابقة في مكان واحد يسهل الوصول إليه دون عناء البحث في القنوات المتفرقة."
    },
    {
      q: "كيف أصل إلى مواد وملفات سمستر معين؟",
      a: "يمكنك التوجه إلى قسم «السنوات الدراسية» واختيار السنة ثم السمستر المطلوب، أو استخدام شريط البحث السريع في «المكتبة الدراسية» (أو اختصار Ctrl + K) للبحث باسم المقرر أو تصنيف الملف (محاضرات، شيتات، امتحانات، ملخصات)."
    },
    {
      q: "كيف تعمل ميزة «محفوظاتي»؟",
      a: "تتيح لك ميزة «محفوظاتي» وضع علامة نجمة (★) على المقررات أو الملفات المهمة لديك لتتمكن من الوصول إليها بسرعة لاحقاً دون الحاجة لإعادة البحث عنها في كل مرة."
    },
    {
      q: "لديّ شيتات أو ملخصات، كيف أشاركها مع الدفعة؟",
      a: "يمكنك المساهمة بسهولة من خلال الضغط على زر «رفع مستند أو مرجع دراسي» في قسم بوابة المشاركة الطلابية، ثم تحديد السنة والسمستر والمقرر وإرفاق الملف (PDF أو صورة). سيصل الملف إلى المشرفين لمراجعته واعتماده في المكتبة."
    },
    {
      q: "كم يستغرق ظهور الملف الذي قمت برفعه في المكتبة؟",
      a: "تخضع جميع الملفات المرفوعة لمراجعة سريعة من قبل مشرفي المنصة للتأكد من وضوحها وصحة تصنيفها وعدم تكرارها، وتُعتمد وتُنشر في المكتبة عادةً خلال 24 ساعة."
    },
    {
      q: "وجدت ملفاً ناقصاً أو خطأً في اسم مقرر، كيف أبلغ عنه؟",
      a: "من خلال نافذة «تواصل مع المشرفين»، اختر نوع المساهمة (بلاغ عن ملف ناقص أو خطأ، أو مقترح تحديث جدول)، واكتب التفاصيل وسنقوم بالتعديل فوراً."
    },
    {
      q: "هل المنصة رسمية وتابعة لإدارة الكلية؟",
      a: "المنصة هي مبادرة طلابية مستقلة لخدمة وتنظيم شؤون طلاب الدفعة 33 وتسهيل دراستهم، ولا تُغني عن متابعة الإعلانات الرسمية الصادرة عن إدارة كلية التجارة أو منصة التعليم الإلكتروني للجامعة."
    }
  ];

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const syncFaqs = () => {
    const faqList = document.getElementById("faqList");
    const chip = document.getElementById("faqsCountChip");
    if (!faqList) return;

    const existing = [...faqList.querySelectorAll("details")];
    const seen = new Set(existing.map((d) => (d.querySelector("summary")?.textContent || "").trim()));

    const items = [
      ...existing.map((d) => ({
        q: (d.querySelector("summary")?.textContent || "").trim(),
        a: (d.querySelector("p")?.textContent || "").trim()
      })).filter((x) => x.q),
      ...DEFAULT_FAQS.filter((item) => !seen.has(item.q))
    ];

    if (items.length >= 7 && (existing.length < 7 || faqList.children.length !== items.length)) {
      faqList.innerHTML = items.map((f) => `
        <details class="faq-item">
          <summary>${esc(f.q)}</summary>
          <p style="margin:0;padding:0 20px 14px;line-height:1.7;opacity:0.9;">${esc(f.a)}</p>
        </details>
      `).join("");
    }
    if (chip) chip.textContent = `${items.length} أسئلة`;
  };

  const syncSpacing = () => {
    const annGrid = document.getElementById("announcementsGrid");
    const annSec = document.getElementById("announcementsSection");
    if (annGrid && annSec) {
      const hasCards = annGrid.children.length > 0;
      annGrid.style.display = hasCards ? "" : "none";
      annSec.style.paddingBottom = hasCards ? "" : "12px";
      annSec.style.marginBottom = hasCards ? "" : "4px";
    }

    const faqSec = document.getElementById("faqsSection");
    if (faqSec) {
      faqSec.style.paddingTop = "12px";
      faqSec.style.marginTop = "0px";
    }
  };

  const syncCompactFooter = () => {
    const styleId = "nilein-compact-footer-override";
    let st = document.getElementById(styleId);
    if (!st) {
      st = document.createElement("style");
      st.id = styleId;
      document.head.appendChild(st);
    }
    st.textContent = `
      footer.site-footer,
      #footer {
        padding: 10px 0 8px !important;
        margin-top: 14px !important;
        font-size: 11.5px !important;
        line-height: 1.3 !important;
      }
      footer.site-footer .footer-inner,
      #footer .footer-inner {
        display: flex !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px 12px !important;
      }
      footer.site-footer .footer-center-stack,
      #footer .footer-center-stack {
        gap: 3px !important;
        margin: 0 !important;
      }
      footer.site-footer .visit-badge,
      #footer .visit-badge {
        padding: 3px 9px !important;
        font-size: 10.5px !important;
        border-radius: 999px !important;
      }
      footer.site-footer .footer-tagline,
      #footer .footer-tagline {
        margin: 0 !important;
        font-size: 10.5px !important;
        opacity: 0.85;
      }
      footer.site-footer .footer-bottom,
      #footer .footer-bottom {
        padding-top: 6px !important;
        margin-top: 6px !important;
        font-size: 10px !important;
      }
    `;
  };

  const runAll = () => {
    syncFaqs();
    syncSpacing();
    syncCompactFooter();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runAll();
      setTimeout(runAll, 500);
      setTimeout(runAll, 1500);
    });
  } else {
    runAll();
    setTimeout(runAll, 500);
    setTimeout(runAll, 1500);
  }
  window.addEventListener("load", () => setTimeout(runAll, 600));
})();


// === STRUCTURED_THREE_TIER_FOOTER ===
(() => {
  const STYLE_ID = "nilein-three-tier-footer-style";

  const ensureStyles = () => {
    let st = document.getElementById(STYLE_ID);
    if (!st) {
      st = document.createElement("style");
      st.id = STYLE_ID;
      document.head.appendChild(st);
    }
    st.textContent = `
      footer.site-footer,
      #footer,
      .site-footer {
        min-height: 0 !important;
        height: auto !important;
        padding: 14px 0 12px !important;
        margin-top: 14px !important;
      }
      #nileinFooter3Tier {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        text-align: center;
      }
      .nilein-ft-top {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }
      .nilein-ft-brand-row {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }
      .nilein-ft-brand-title {
        font-weight: 700;
        font-size: 13.5px;
        line-height: 1.3;
      }
      .nilein-ft-brand-row svg,
      .nilein-ft-brand-row img {
        width: 24px !important;
        height: 24px !important;
        max-width: 24px !important;
        max-height: 24px !important;
        flex: 0 0 24px;
      }
      .nilein-ft-subtitle {
        margin: 0 !important;
        font-size: 11.5px !important;
        line-height: 1.3 !important;
        opacity: 0.78;
      }
      .nilein-ft-mid {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .nilein-ft-mid .visit-badge,
      .nilein-ft-mid [class*="visit"] {
        margin: 0 !important;
        padding: 4px 10px !important;
        font-size: 11px !important;
        line-height: 1.2 !important;
      }
      .nilein-ft-mid a,
      .nilein-ft-mid button {
        margin: 0 !important;
        padding: 4px 12px !important;
        font-size: 11px !important;
        line-height: 1.25 !important;
      }
      .nilein-ft-bottom {
        width: 100%;
        border-top: 1px solid rgba(148, 163, 184, 0.22);
        padding-top: 8px;
        margin-top: 2px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px 14px;
        text-align: center !important;
        font-size: 11px !important;
        line-height: 1.35 !important;
        opacity: 0.85;
      }
      .nilein-ft-bottom p,
      .nilein-ft-bottom span,
      .nilein-ft-bottom div {
        margin: 0 !important;
        text-align: center !important;
      }
    `;
  };

  const extractHeaderLogoClone = () => {
    const header = document.querySelector("header");
    if (!header) return null;
    const svg = header.querySelector("svg");
    if (svg) {
      const clone = svg.cloneNode(true);
      clone.removeAttribute("id");
      return clone;
    }
    const img = header.querySelector("img");
    if (img && img.src) {
      const clone = img.cloneNode(true);
      clone.removeAttribute("id");
      return clone;
    }
    return null;
  };

  const buildThreeTierFooter = () => {
    ensureStyles();
    const footer = document.querySelector("footer.site-footer, #footer, footer");
    if (!footer) return;
    if (footer.dataset.threeTierBuilt === "1") return;

    const visitEl =
      footer.querySelector(".visit-badge") ||
      [...footer.querySelectorAll("span, div, a, button")].find((el) =>
        (el.textContent || "").includes("رصيد الزيارات")
      );

    const adminEl =
      footer.querySelector('a[href*="admin"]') ||
      [...footer.querySelectorAll("a, button")].find((el) =>
        (el.textContent || "").trim() === "الإدارة"
      );

    const copyrightEl = [...footer.querySelectorAll("p, span, div")].find((el) => {
      const t = (el.textContent || "").trim();
      return (t.includes("2026") || t.includes("حقوق") || t.includes("©")) && t.length < 120;
    });

    const container = footer.querySelector(".container") || footer;

    const wrapper = document.createElement("div");
    wrapper.id = "nileinFooter3Tier";

    // 1. المستوى العلوي: الهوية
    const topTier = document.createElement("div");
    topTier.className = "nilein-ft-top";

    const brandRow = document.createElement("div");
    brandRow.className = "nilein-ft-brand-row";

    const logoClone = extractHeaderLogoClone();
    if (logoClone) brandRow.appendChild(logoClone);

    const brandTitle = document.createElement("span");
    brandTitle.className = "nilein-ft-brand-title";
    brandTitle.textContent = "محاسبة النيلين – الدفعة 33";
    brandRow.appendChild(brandTitle);

    const subtitle = document.createElement("p");
    subtitle.className = "nilein-ft-subtitle";
    subtitle.textContent = "دليلك الأكاديمي المنظم";

    topTier.appendChild(brandRow);
    topTier.appendChild(subtitle);

    // 2. المستوى الأوسط: الإحصائيات والإدارة
    const midTier = document.createElement("div");
    midTier.className = "nilein-ft-mid";
    if (visitEl) midTier.appendChild(visitEl);
    if (adminEl) midTier.appendChild(adminEl);

    // 3. المستوى السفلي: الحقوق
    const bottomTier = document.createElement("div");
    bottomTier.className = "nilein-ft-bottom";



    if (copyrightEl) {
      copyrightEl.style.textAlign = "center";
      bottomTier.appendChild(copyrightEl);
    } else {
      const cp = document.createElement("span");
      cp.textContent = "© 2026 محاسبة النيلين";
      bottomTier.appendChild(cp);
    }

    wrapper.appendChild(topTier);
    wrapper.appendChild(midTier);
    wrapper.appendChild(bottomTier);

    container.innerHTML = "";
    container.appendChild(wrapper);
    footer.dataset.threeTierBuilt = "1";
  };

  const run = () => {
    buildThreeTierFooter();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      run();
      setTimeout(run, 400);
      setTimeout(run, 1300);
    });
  } else {
    run();
    setTimeout(run, 400);
    setTimeout(run, 1300);
  }
  window.addEventListener("load", () => setTimeout(run, 500));
})();

