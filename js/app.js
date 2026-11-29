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
  let savedIds = new Set(JSON.parse(localStorage.getItem("neelain-saved-courses") || "[]"));
  let activeFilter = "الكل", activeYear = null, activeSemester = null, currentPreviewItem = null;

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const norm = v => String(v || "").toLowerCase().replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[\u064B-\u065F]/g,"").trim();
  const fmtSize = n => !n ? "—" : n < 1024 ? n + " B" : n < 1048576 ? (n/1024).toFixed(1) + " KB" : (n/1048576).toFixed(1) + " MB";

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

  function currentList() {
    const q = typeof norm === "function" ? norm(document.getElementById("searchInput")?.value || "") : String(document.getElementById("searchInput")?.value || "").trim().toLowerCase();
    return resources.filter(r => {
      const sub = subjects.find(s => s.id === r.subject_id);
      const sem = semesters.find(s => s.id === sub?.semester_id);
      const y = sem?.level_no || r.year;
      const sn = sem?.semester_no || r.semester;
      const okYear = !activeYear || y === activeYear;
      const okSem = !activeSemester || sn === activeSemester;
      const okFilter = activeFilter === "الكل"
        || (activeFilter === "محفوظاتي" && savedIds.has(r.id))
        || r.display_type === activeFilter
        || (activeFilter === "شيتات" && (r.resource_type === "document" || String(r.display_type).includes("شيت")));
      const hay = norm([r.title, sub?.name, r.description, r.display_type, y, sn].join(" "));
      return okYear && okSem && okFilter && (!q || hay.includes(q));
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

  function renderResources() {
    if (!resourceGrid) return;
    const list = currentList();
    const groups = new Map();
    list.forEach(r => {
      const sub = subjects.find(s => s.id === r.subject_id);
      const key = r.subject_id || "general";
      if (!groups.has(key)) groups.set(key, { name: sub?.name || "موارد عامة", items: [], total: 0 });
      groups.get(key).items.push(r);
      groups.get(key).total += Number(downloadCounts[r.id] || 0);
    });
    resourceGrid.innerHTML = [...groups].map(([, g]) => `
      <section class="subject-group">
        <header class="subject-heading"><h3>${esc(g.name)}</h3><span class="badge">↓ ${g.total} تحميل</span></header>
        <div class="subject-resources">${g.items.map(r => `
          <article class="resource-card" data-type="${esc(r.display_type)}">
            <div class="file-icon">${esc(r.format)}</div>
            <div class="resource-info">
              <h3>${esc(r.title)}</h3>
              <p>${esc(r.year_label)} · ${esc(r.semester_label)}</p>
              <div class="resource-meta">
                <span class="badge type">${esc(r.display_type)}</span>
                <span class="badge">${esc(r.format)} · ${esc(r.size_label)}</span>
                <span class="badge">↓ ${Number(downloadCounts[r.id] || 0)} تحميل</span>
              </div>
            </div>
            <div class="card-actions">
              <button class="bookmark-btn ${savedIds.has(r.id) ? "is-saved" : ""}" data-bookmark="${esc(r.id)}">${savedIds.has(r.id) ? "★" : "☆"}</button>
              <button class="file-open" data-id="${esc(r.id)}">↗</button>
            </div>
          </article>`).join("")}</div>
      </section>`).join("");

    const empty = $("#emptyState");
    if (empty) {
      empty.hidden = list.length > 0;
      resourceGrid.hidden = list.length === 0;
    }
  }

  function refresh() {
    renderSemesters();
    renderResources();
    const pathEl = $("#activePath");
    if (pathEl) {
      const bits = ["المكتبة العامة", activeFilter !== "الكل" ? activeFilter : "", activeYear ? yearNames[activeYear - 1] : "جميع السنوات", activeSemester ? "السمستر " + activeSemester : ""].filter(Boolean);
      pathEl.innerHTML = bits.map((x, i) => (i ? "<span>›</span>" : "") + "<span>" + esc(x) + "</span>").join("") + `<span class="result-count-pill">${currentList().length} نتيجة</span>`;
    }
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
      <div class="preview-detail"><b>${Number(downloadCounts[r.id] || 0)}</b><span>التنزيلات</span></div>`;
    const act = $("#previewAction");
    if (act) {
      act.disabled = !r.file_path && !r.external_url;
      act.textContent = r.file_path ? "تنزيل الملف ↓" : r.external_url ? "فتح الرابط ↗" : "غير متاح";
      act.onclick = async () => {
        try {
          const rawExt = (r.external_url || "").trim();
          if (rawExt && !r.file_path) {
            const fixedExt = /^https?:\/\//i.test(rawExt) ? rawExt : "https://" + rawExt.replace(/^\/+/, "");
            window.open(fixedExt, "_blank", "noopener,noreferrer");
            return;
          }
          const cleanPath = String(r.file_path || "").replace(/^\/+/, "");
          if (!cleanPath) {
            alert("لا يوجد مسار ملف لهذا المورد.");
            return;
          }
          const { data, error } = await db.storage
            .from("academic-resources")
            .createSignedUrl(cleanPath, 120, { download: r.file_name || true });
          let targetUrl = (!error && data?.signedUrl) ? data.signedUrl : "";
          if (!targetUrl) {
            const { data: pub } = db.storage.from("academic-resources").getPublicUrl(cleanPath);
            targetUrl = pub?.publicUrl || "";
          }
          if (!targetUrl) {
            alert("تعذر توليد رابط التنزيل: " + (error?.message || "تحقق من صلاحيات الملف في Storage"));
            return;
          }
          const a = document.createElement("a");
          a.href = targetUrl;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.download = r.file_name || r.title || "file";
          document.body.appendChild(a);
          a.click();
          a.remove();
          if (r?.id) {
            try { await db.rpc("register_resource_download", { p_resource_id: r.id }); } catch (_) {}
            downloadCounts[r.id] = Number(downloadCounts[r.id] || 0) + 1;
            const detEl = document.getElementById("previewDetails");
            if (detEl) {
              detEl.innerHTML = `
                <div class="preview-detail"><b>${esc(r.year_label)}</b><span>السنة</span></div>
                <div class="preview-detail"><b>${esc(r.semester_label)}</b><span>السمستر</span></div>
                <div class="preview-detail"><b>${esc(r.size_label)}</b><span>الحجم</span></div>
                <div class="preview-detail"><b>${Number(downloadCounts[r.id] || 0)}</b><span>التنزيلات</span></div>`;
            }
            if (typeof renderResources === "function") renderResources();
          }
        } catch (err) {
          alert("حدث خطأ أثناء التنزيل: " + (err?.message || err));
        }
      };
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
  async function loadData() {
    renderYears();
    try {
      const [se, sub, res, cnt] = await Promise.all([
        db.from("semesters").select("id,semester_no,name,academic_years(level_no)").eq("is_active", true).order("semester_no"),
        db.from("subjects").select("id,semester_id,name,description").eq("is_active", true).order("name"),
        db.from("resources").select("id,subject_id,title,description,resource_type,file_path,external_url,file_name,file_size,created_at").eq("status", "published").order("created_at", { ascending: false }),
        db.rpc("get_resource_download_counts")
      ]);
      if (!se.error && se.data) semesters = se.data.map(s => ({ id: s.id, semester_no: s.semester_no, name: s.name, level_no: s.academic_years?.level_no || 1 }));
      if (!sub.error && sub.data) subjects = sub.data;
      if (!cnt.error && cnt.data) downloadCounts = Object.fromEntries(cnt.data.map(x => [x.resource_id, Number(x.download_count)]));
      if (res.error) { console.error("resources fetch error:", res.error); }
      if (!res.error && res.data) {
        resources = res.data.map(r => {
          const subObj = subjects.find(s => String(s.id) === String(r.subject_id)) || r.subjects || null;
          const semObj = semesters.find(s => String(s.id) === String(subObj?.semester_id)) || subObj?.semesters || null;
          const sem = r.subjects?.semesters || semObj;
          const y = Number(semObj?.level_no || sem?.academic_years?.level_no || 1) || 1;
          const sn = Number(semObj?.semester_no || sem?.semester_no || 1) || 1;
          return {
            ...r,
            year: y,
            semester: sn,
            year_label: "السنة " + y,
            semester_label: sem?.name || ("السمستر " + sn),
            ...(() => {
              const nameOrPath = String(r.file_name || r.file_path || r.external_url || "").toLowerCase();
              const extMatch = nameOrPath.match(/\.([a-z0-9]+)(?:\?|#|$)/i);
              const ext = extMatch ? extMatch[1].toLowerCase() : "";
              if (ext === "pdf" || r.resource_type === "pdf") {
                return { display_type: "محاضرات", format: "PDF" };
              }
              if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext) || r.resource_type === "image") {
                return { display_type: "ملخصات", format: "IMG" };
              }
              if (["doc", "docx"].includes(ext) || r.resource_type === "document") {
                return { display_type: "شيتات", format: "DOC" };
              }
              return {
                display_type: ({ link:"ملخصات", other:"ملفات" })[r.resource_type] || "ملفات",
                format: ({ link:"LINK", other:"FILE" })[r.resource_type] || "FILE"
              };
            })(),
            size_label: fmtSize(r.file_size)
          };
        });
      }
      const sel = $("#subSubject");
      if (sel) sel.innerHTML = '<option value="">غير محدد / عام</option>' + subjects.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
    } catch (e) {
      console.error(e);
    }
    updateSavedBadge();
    refresh();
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
    const op = e.target.closest("[data-id]");
    if (op) { const r = resources.find(x => x.id === op.dataset.id); if (r) openPreview(r); }
  });
  if(searchInput){searchInput.disabled=false;searchInput.readOnly=false;}searchInput?.addEventListener("keydown",e=>{if(e.key==="Escape"||e.key==="Enter")searchInput.blur();});let composing=false; let lastVal="";searchInput?.addEventListener("compositionstart",()=>{composing=true});searchInput?.addEventListener("compositionend",()=>{composing=false;if(searchClear)searchClear.hidden=!searchInput.value;refresh()});searchInput?.addEventListener("input", () => { if(composing) return; if(searchInput && searchInput.value === lastVal) return; lastVal = searchInput ? searchInput.value : "";
    if (searchClear) searchClear.hidden = !searchInput.value;
    refresh();
  });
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
    activeYear = null; activeSemester = null; activeFilter = "الكل";
    $$(".filter-chip").forEach(x => x.classList.toggle("active", x.dataset.filter === "الكل"));
    refresh();
  });
  $("#previewClose")?.addEventListener("click", () => $("#previewDialog")?.close());
  $("#themeToggle")?.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t; localStorage.setItem("neelain-theme", t);
  });
  if (localStorage.getItem("neelain-theme")) document.documentElement.dataset.theme = localStorage.getItem("neelain-theme");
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
  frm?.addEventListener("submit", async e => {
    e.preventDefault();
    const fd = new FormData(frm);
    const title = String(fd.get("title") || "").trim(), content = String(fd.get("content") || "").trim();
    if (!title || !content) return toast("يرجى تعبئة العنوان والتفاصيل");
    const submission_type = String(fd.get("submission_type") || "suggestion");
    let file_path = null, file_name = null, file_size = null;
    const file = submission_type === "resource" ? fd.get("file") : null;
    if (file && file.size > 0) {
      const ext = (file.name.match(/\.([A-Za-z0-9]{1,10})$/) || [])[1]?.toLowerCase() || "bin";
      file_path = "submissions/" + crypto.randomUUID() + "." + ext;
      const up = await db.storage.from("academic-resources").upload(file_path, file);
      if (up.error) return toast("تعذر رفع الملف");
      file_name = file.name; file_size = file.size;
    }
    const { error } = await db.from("submissions").insert([{
      title, submission_type, content,
      submitter_name: String(fd.get("submitter_name") || "").trim() || null,
      file_path, file_name, file_size, status: "pending"
    }]);
    if (error) return toast("تعذر إرسال المساهمة");
    frm.reset(); syncFields();
    const ok = $("#uploadSuccessBox"); if (ok) ok.hidden = false;
    toast("تم الرفع للمراجعة بنجاح");
    setTimeout(() => { dlg?.close(); if (ok) ok.hidden = true; }, 1400);
  });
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
    }, 4300);
    setTimeout(() => sp.parentNode && sp.remove(), 5200);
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
  const step = setInterval(() => {
    target.textContent += fullText.charAt(i);
    i += 1;
    if (i >= fullText.length) clearInterval(step);
  }, 60);
  setTimeout(() => {
    sp.classList.add("splash-go-up", "swipe-up-exit", "is-leaving");
    setTimeout(() => {
      if (sp && sp.parentNode) sp.remove();
    }, 950);
  }, 4200);
  setTimeout(() => {
    if (sp && sp.parentNode) sp.remove();
  }, 5300);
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
      const typedEl = document.getElementById("splashTypedText");
      const text = (typedEl?.textContent || "").trim() || "أهلاً بك في منصة محاسبة النيلين – الدفعة 33";
      let exitDelay = 2800;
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
  const fileGroup = document.getElementById("contribFileGroup");
  const academicGroup = document.getElementById("contribAcademicFields");
  const yearSel = document.getElementById("contribYear");
  const semSel = document.getElementById("contribSemester");
  const courseSel = document.getElementById("contribCourse");
  function syncContribVisibility() {
    const val = (typeSel?.value || "").toLowerCase();
    const isFileMode = !val || val.includes("file") || val.includes("ملف") || val.includes("مرجع") || val.includes("مادة");
    if (fileGroup) {
      fileGroup.removeAttribute("hidden");
      fileGroup.setAttribute("data-open", isFileMode ? "true" : "false");
    }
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
  // 3. حفظ الطلب أولاً ثم رفع الملف وتحديث شريط التقدم
  const contribForm = document.getElementById("contribForm");
  if (contribForm && !contribForm.dataset.phase0Bound) {
    contribForm.dataset.phase0Bound = "true";
    contribForm.addEventListener("submit", async (e) => {
      const sb = window.supabaseClient || window._supabase;
      if (!sb) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const submitBtn = contribForm.querySelector('button[type="submit"]');
      const progressWrap = document.getElementById("contribProgressWrap");
      const progressFill = document.getElementById("contribProgressFill");
      const progressText = document.getElementById("contribProgressText");
      const fileInput = document.getElementById("contribFile");
      const file = fileInput?.files?.[0] || null;
      const setProgress = (pct, msg) => {
        if (progressWrap) progressWrap.hidden = false;
        if (progressFill) progressFill.style.width = pct + "%";
        if (progressText) progressText.textContent = msg;
      };
      const title = (contribForm.querySelector('[name="title"], #contribTitle')?.value || "").trim();
      const author = (contribForm.querySelector('[name="author"], [name="name"], #contribName')?.value || "").trim();
      const details = (contribForm.querySelector('[name="details"], [name="notes"], #contribDetails')?.value || "").trim();
      const type = typeSel?.value || "file";
      const year = yearSel?.value || null;
      const semester = semSel?.value || null;
      const course = courseSel?.value || null;
      if (!title) {
        alert("يرجى كتابة العنوان المختصر أولاً.");
        return;
      }
      if (submitBtn) submitBtn.disabled = true;
      try {
        setProgress(25, "جاري حفظ بيانات المساهمة...");
        const payload = {
          type,
          title,
          author_name: author || null,
          details: [
            year ? "السنة: " + year : "",
            semester ? "السمستر: " + semester : "",
            course ? "المقرر: " + course : "",
            details
          ].filter(Boolean).join(" | "),
          year,
          semester,
          course,
          status: "pending"
        };
        let { data: inserted, error: insertErr } = await sb
          .from("contributions")
          .insert([payload])
          .select()
          .single();
        if (insertErr) {
          const fallbackPayload = {
            type,
            title,
            author_name: author || null,
            details: payload.details,
            status: "pending"
          };
          const retry = await sb.from("contributions").insert([fallbackPayload]).select().single();
          inserted = retry.data;
          insertErr = retry.error;
        }
        if (insertErr) throw insertErr;
        if (file) {
          setProgress(60, "جاري رفع الملف المرفق...");
          const safeName = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const storagePath = "pending/" + (inserted?.id || "item") + "/" + safeName;
          const { error: upErr } = await sb.storage
            .from("contributions")
            .upload(storagePath, file, { contentType: file.type || "application/octet-stream", upsert: false });
          if (upErr) {
            if (inserted?.id) {
              await sb.from("contributions").delete().eq("id", inserted.id);
            }
            throw upErr;
          }
          setProgress(88, "جاري ربط الملف بالطلب...");
          const { data: pub } = sb.storage.from("contributions").getPublicUrl(storagePath);
          if (inserted?.id) {
            await sb.from("contributions").update({ file_url: pub?.publicUrl || storagePath }).eq("id", inserted.id);
          }
        }
        setProgress(100, "تم إرسال مساهمتك بنجاح!");
        contribForm.reset();
        syncContribVisibility();
      } catch (err) {
        console.error("Contribution error:", err);
        setProgress(0, "تعذر إرسال المساهمة: " + (err?.message || "خطأ غير متوقع"));
      } finally {
      window.nileinData = {
        get semesters() { return semesters; },
        get subjects() { return subjects; },
        get resources() { return resources; },
        get downloadCounts() { return downloadCounts; },
        get activeItem() { return currentPreviewItem; }
      };
        if (submitBtn) submitBtn.disabled = false;
      }
    }, true);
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
  // 5. تحميل الإعلانات والأسئلة الشائعة في الصفحة العامة
  async function loadPublicAnnouncementsAndFaqs() {
    const sb = window.supabaseClient || window._supabase;
    if (!sb) return;
    const annList = document.getElementById("announcementsList");
    const annSec = document.getElementById("announcementsSection");
    if (annList) {
      const { data: anns } = await sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(6);
      if (Array.isArray(anns) && anns.length > 0) {
        if (annSec) annSec.hidden = false;
        annList.innerHTML = anns.map(a => `
          <article class="announcement-card">
            <h3>${a.title || "إعلان للدفعة"}</h3>
            <p>${a.body || a.content || ""}</p>
          </article>
        `).join("");
      }
    }
    const faqList = document.getElementById("faqList");
    const faqSec = document.getElementById("faqSection");
    if (faqList) {
      const { data: faqs } = await sb.from("faqs").select("*").order("created_at", { ascending: true }).limit(20);
      if (Array.isArray(faqs) && faqs.length > 0) {
        if (faqSec) faqSec.hidden = false;
        faqList.innerHTML = faqs.map(f => `
          <details class="faq-item">
            <summary>${f.question || ""}</summary>
            <p>${f.answer || ""}</p>
          </details>
        `).join("");
      }
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadPublicAnnouncementsAndFaqs);
  } else {
    loadPublicAnnouncementsAndFaqs();
  }
})();
// === FEEDBACK_FORM_FILE_HOOK ===
(() => {
  const form = document.getElementById("feedbackForm");
  const subType = document.getElementById("subType");
  const fileGroup = document.getElementById("contribFileGroup");
  const fileInput = document.getElementById("contribFile");
  const progressWrap = document.getElementById("contribProgressWrap");
  const progressFill = document.getElementById("contribProgressFill");
  const progressText = document.getElementById("contribProgressText");
  function syncFileGroup() {
    if (!fileGroup) return;
    const isResource = !subType || subType.value === "resource";
    fileGroup.style.display = isResource ? "block" : "none";
    fileGroup.setAttribute("data-open", isResource ? "true" : "false");
    fileGroup.removeAttribute("hidden");
  }
  if (subType) {
    subType.addEventListener("change", syncFileGroup);
  }
  syncFileGroup();
  if (form && fileInput && !form.dataset.fileUploadBound) {
    form.dataset.fileUploadBound = "true";
    form.addEventListener("submit", async (e) => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const sb = window.supabaseClient || window._supabase;
      if (!sb || !sb.storage) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      if (progressWrap) progressWrap.hidden = false;
      if (progressFill) progressFill.style.width = "35%";
      if (progressText) progressText.textContent = "جاري رفع الملف المرفق...";
      try {
        const safeName = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = "submissions/" + safeName;
        const { error: upErr } = await sb.storage
          .from("contributions")
          .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
        if (upErr) throw upErr;
        if (progressFill) progressFill.style.width = "75%";
        if (progressText) progressText.textContent = "جاري حفظ الطلب مع رابط الملف...";
        const { data: pub } = sb.storage.from("contributions").getPublicUrl(path);
        const fileUrl = pub && pub.publicUrl ? pub.publicUrl : path;
        const titleEl = form.querySelector('[name="title"], #subTitle, #title');
        const notesEl = form.querySelector('[name="details"], [name="description"], [name="notes"], textarea');
        const nameEl = form.querySelector('[name="name"], [name="author"], #subName');
        const baseDetails = notesEl ? notesEl.value.trim() : "";
        const mergedDetails = baseDetails ? (baseDetails + "\nرابط الملف: " + fileUrl) : ("رابط الملف: " + fileUrl);
        if (notesEl) notesEl.value = mergedDetails;
        const { error: dbErr } = await sb.from("submissions").insert([{
          submission_type: subType ? subType.value : "resource",
          title: titleEl ? titleEl.value.trim() : file.name,
          details: mergedDetails,
          sender_name: nameEl ? nameEl.value.trim() || null : null,
          file_url: fileUrl
        }]);
        if (dbErr) {
          // توافق احتياطي لو كان اسم الجدول contributions
          await sb.from("contributions").insert([{
            type: subType ? subType.value : "resource",
            title: titleEl ? titleEl.value.trim() : file.name,
            details: mergedDetails,
            author_name: nameEl ? nameEl.value.trim() || null : null,
            file_url: fileUrl,
            status: "pending"
          }]);
        }
        if (progressFill) progressFill.style.width = "100%";
        if (progressText) progressText.textContent = "تم رفع الملف وإرسال المساهمة بنجاح.";
        form.reset();
        syncFileGroup();
      } catch (err) {
        if (progressFill) progressFill.style.width = "0%";
        if (progressText) progressText.textContent = "تعذر رفع الملف: " + (err && err.message ? err.message : "خطأ غير متوقع");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    }, true);
  }
})();
// === CLEAN_PREVIEW_ACTIONS_AND_FILE_FIELD ===
(() => {
  function syncFileFieldNow() {
    const typeSel = document.getElementById("subType");
    const fileGroup = document.getElementById("contribFileGroup");
    if (!fileGroup) return;
    const val = (typeSel?.value || "resource").toLowerCase();
    const show = !val || val === "resource" || val.includes("file") || val.includes("ملف") || val.includes("مرجع");
    fileGroup.removeAttribute("hidden");
    fileGroup.setAttribute("data-open", show ? "true" : "false");
    fileGroup.style.display = show ? "block" : "none";
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-feedback], #subType")) {
      setTimeout(syncFileFieldNow, 30);
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "subType") syncFileFieldNow();
  });
  syncFileFieldNow();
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
    if (!item || typeof item !== "object") return "";
    const rawExt = String(item.external_url || "").trim();
    if (rawExt && !item.file_path) {
      return /^https?:\/\//i.test(rawExt) ? rawExt : "https://" + rawExt.replace(/^\/+/, "");
    }

    const rawDirect = String(item.file_url || item.url || "").trim();
    if (rawDirect && /^https?:\/\//i.test(rawDirect)) {
      return rawDirect;
    }

    const cleanPath = String(item.file_path || "").replace(/^\/+/, "");
    if (!cleanPath) return "";

    const client = window.supabaseClient || window._supabase || (typeof db !== "undefined" ? db : null);
    if (!client?.storage) return "";

    const expiresIn = Number(opts.expiresIn) || 120;
    const downloadOpt = opts.asDownload !== false ? (item.file_name || true) : false;

    try {
      const { data, error } = await client.storage
        .from("academic-resources")
        .createSignedUrl(cleanPath, expiresIn, downloadOpt ? { download: downloadOpt } : undefined);
      if (!error && data?.signedUrl) return data.signedUrl;
    } catch (_) {}

    try {
      const { data: pub } = client.storage.from("academic-resources").getPublicUrl(cleanPath);
      if (pub?.publicUrl) return pub.publicUrl;
    } catch (_) {}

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
})();

// === STAGE1_SUBMISSION_STABILITY ===
(() => {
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
})();

// === STAGE1_COUNTERS_SAFETY ===
(() => {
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
})();

// === STAGE1_CLEANUP_BOOTSTRAP ===
(() => {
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
    const list = typeof currentList === "function" ? currentList() : [];
    const pathEl = document.getElementById("activePath");
    if (pathEl) {
      const qRaw = String(input?.value || "").trim();
      const baseText = String(pathEl.dataset.baseLabel || pathEl.textContent || "").split(" · ")[0].trim();
      if (baseText && !pathEl.dataset.baseLabel) pathEl.dataset.baseLabel = baseText;
      const countText = `${list.length} مورد`;
      pathEl.textContent = qRaw ? `${baseText || "النتائج"} · بحث: "${qRaw}" · ${countText}` : (baseText ? `${baseText} · ${countText}` : countText);
    }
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
})();

// === STAGE2_PREVIEW_CARDS_UPGRADE ===
(() => {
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
})();

// === STAGE2_SAVED_AND_CONTRIBUTIONS_UX ===
(() => {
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
})();

// === STAGE2_UI_PERFORMANCE_POLISH ===
(() => {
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

    const annGrid = document.getElementById("announcementsGrid") || document.getElementById("announcementsList");
    const annSec = document.getElementById("announcementsSection");
    const annChip = document.getElementById("announcementsChip");

    if (annGrid) {
      try {
        const { data: anns, error } = await sb
          .from("announcements")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(6);

        if (!error && Array.isArray(anns) && anns.length > 0) {
          if (annSec) annSec.hidden = false;
          if (annChip) annChip.textContent = `${anns.length} إعلانات نشطة`;
          annGrid.innerHTML = anns
            .map(
              (a) => `
            <article class="announcement-card">
              <h3>${safeEsc(a.title || "إعلان للدفعة")}</h3>
              <p>${safeEsc(a.body || a.content || "")}</p>
            </article>
          `
            )
            .join("");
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
          .order("created_at", { ascending: true })
          .limit(20);

        if (!error && Array.isArray(faqs) && faqs.length > 0) {
          if (faqSec) faqSec.hidden = false;
          if (faqChip) faqChip.textContent = `${faqs.length} أسئلة`;
          faqList.innerHTML = faqs
            .map(
              (f) => `
            <details class="faq-item">
              <summary>${safeEsc(f.question || "")}</summary>
              <p>${safeEsc(f.answer || "")}</p>
            </details>
          `
            )
            .join("");
        }
      } catch (_) {}
    }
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

  function syncVisibleResourceCounter(visibleCount, queryRaw) {
    const candidates = Array.from(
      document.querySelectorAll("#resultsCount, #libraryCount, .results-count, .library-status, [data-results-count]")
    );
    const label = `${visibleCount} ${visibleCount === 1 ? "مورد" : "موارد"}`;

    if (candidates.length) {
      candidates.forEach((el) => {
        const txt = String(el.textContent || "");
        if (/\d+\s*(مورد|موارد|نتيجة|نتائج)/.test(txt)) {
          el.textContent = txt.replace(/\d+\s*(مورد|موارد|نتيجة|نتائج)/, label);
        }
      });
    }

    // Fallback: update any status line in library header/section containing "مورد" or "موارد"
    const libSection = document.getElementById("resourceGrid")?.closest("section") || document.body;
    const walker = document.createTreeWalker(libSection, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest("#resourceGrid, script, style, button, input")) continue;
      const val = node.nodeValue || "";
      if (/\d+\s*(مورد|موارد)/.test(val)) {
        node.nodeValue = val.replace(/\d+\s*(مورد|موارد)/, label);
      }
    }
  }

  function applySmartFilterNow() {
    const input = document.getElementById("searchInput");
    const grid = document.getElementById("resourceGrid");
    if (!input || !grid) return;
    const q = input.value || "";
    clearHighlights(grid);

    const resourceCards = Array.from(
      grid.querySelectorAll(".resource-card, .file-card, .material-card, article, [data-resource-id]")
    );

    const targets = resourceCards.length
      ? resourceCards
      : Array.from(grid.children).filter((el) => el.nodeType === 1);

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
    const groupWrappers = Array.from(grid.children).filter(
      (el) => el.nodeType === 1 && !targets.includes(el)
    );
    groupWrappers.forEach((grp) => {
      const innerCards = Array.from(
        grp.querySelectorAll(".resource-card, .file-card, .material-card, article, [data-resource-id]")
      );
      if (innerCards.length > 0) {
        const anyShown = innerCards.some((c) => c.style.display !== "none");
        grp.style.display = anyShown ? "" : "none";
      }
    });

    const emptyEl = document.getElementById("emptyState");
    if (emptyEl) {
      emptyEl.hidden = visibleCount > 0;
    }

    syncVisibleResourceCounter(visibleCount, q);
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
      fab.innerHTML = `<span>🔍</span><span>بحث</span>`;
      fab.addEventListener("click", () => {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => input.focus(), 200);
      });
      document.body.appendChild(fab);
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

  function detectKindFromItem(item) {
    const joined = [
      item?.format,
      item?.resource_type,
      item?.display_type,
      item?.file_name,
      item?.file_path,
      item?.external_url
    ].filter(Boolean).join(" ").toLowerCase();

    if (/(^|[\s._/-])pdf([\s._/?#-]|$)/i.test(joined) || /\.pdf(\?|#|$)/i.test(joined)) {
      return "pdf";
    }
    if (
      /(^|[\s._/-])(img|image|png|jpg|jpeg|webp|gif)([\s._/?#-]|$)/i.test(joined) ||
      /\.(png|jpe?g|webp|gif|bmp|svg)(\?|#|$)/i.test(joined)
    ) {
      return "image";
    }
    if (
      /(^|[\s._/-])(doc|docx|word)([\s._/?#-]|$)/i.test(joined) ||
      /\.(docx?)(\?|#|$)/i.test(joined)
    ) {
      return "office";
    }
    return null;
  }

  async function resolvePreviewUrl(item) {
    if (!item) return "";
    const cleanPath = String(item.file_path || "").replace(/^\/+/, "");
    if (cleanPath && typeof db !== "undefined" && db?.storage) {
      try {
        const { data, error } = await db.storage
          .from("academic-resources")
          .createSignedUrl(cleanPath, 300);
        if (!error && data?.signedUrl && isSafeHttpUrl(data.signedUrl)) {
          return data.signedUrl;
        }
      } catch (_) {}
      try {
        const { data: pub } = db.storage.from("academic-resources").getPublicUrl(cleanPath);
        if (pub?.publicUrl && isSafeHttpUrl(pub.publicUrl)) {
          return pub.publicUrl;
        }
      } catch (_) {}
    }

    const extUrl = String(item.external_url || "").trim();
    if (extUrl) {
      const fixed = /^https?:\/\//i.test(extUrl) ? extUrl : "https://" + extUrl.replace(/^\/+/, "");
      if (isSafeHttpUrl(fixed)) return fixed;
    }
    return "";
  }

  function buildEmbedUrlForItem(itemUrl, kind) {
    if (kind === "office") {
      try {
        const absUrl = new URL(itemUrl, window.location.origin).toString();
        return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absUrl)}`;
      } catch (_) {
        return itemUrl;
      }
    }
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
    } else if (currentKind === "pdf" || currentKind === "office") {
      const frame = document.createElement("iframe");
      frame.className = "inline-viewer-pdf";
      frame.src = buildEmbedUrlForItem(item, currentKind);
      frame.title = document.getElementById("previewTitle")?.textContent || "معاينة الملف";
      canvas.appendChild(frame);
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

    const kind = detectKindFromItem(item);
    if (!kind) {
      resetInlineViewer();
      return;
    }

    const seq = ++resolveSeq;
    const resolvedUrl = await resolvePreviewUrl(item);
    if (seq !== resolveSeq) return;

    if (!resolvedUrl) {
      resetInlineViewer();
      return;
    }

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
      quickBtn.style.color = isSaved ? "#d97706" : "var(--ink, #0f172a)";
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
      "flex: 1 1 100%",
      "width: 100%",
      "min-height: 44px",
      "padding: 0 16px",
      "border-radius: 14px",
      "border: 1px solid var(--line, #e2e8f0)",
      "background: var(--surface, #fff)",
      "color: var(--ink, #0f172a)",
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
    const match = text.match(/(\d+)\s*تنزيل/);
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

    const cards = [...grid.children].filter(
      (el) => el.id !== "emptySavedNotice" && !el.classList.contains("empty-state")
    );

    if (sortMode !== "newest" && cards.length > 1) {
      const indexed = cards.map((card, idx) => ({
        card,
        idx,
        downloads: getDownloadCountFor(card),
        title: getCardTitle(card)
      }));

      indexed.sort((a, b) => {
        if (sortMode === "downloads") {
          return (b.downloads - a.downloads) || (a.idx - b.idx);
        }
        if (sortMode === "title") {
          return a.title.localeCompare(b.title, "ar") || (a.idx - b.idx);
        }
        return a.idx - b.idx;
      });

      indexed.forEach(({ card }) => grid.appendChild(card));
    }

    const visibleCards = cards.filter((c) => c.style.display !== "none" && !c.hidden);
    const countEl = document.getElementById("stage44ResultCount");
    if (countEl) {
      countEl.textContent = `النتائج: ${visibleCards.length}`;
    }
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

  if (!window.__stage51ShareBound) {
    window.__stage51ShareBound = true;
    document.addEventListener("click", handleSmartShare, true);
  }
})();

// === STAGE5_2_CONTRIBUTOR_LEADERBOARD ===
(() => {
  const POINTS_PER_FILE = 10;
  const POINTS_PER_DOWNLOAD = 1;
  const DEFAULT_NAME = "طالب من الدفعة 33";

  function looksLikeUuidOrId(val) {
    const s = String(val || "").trim();
    if (!s) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return true;
    return false;
  }

  function extractContributorName(item) {
    if (!item || typeof item !== "object") return DEFAULT_NAME;
    const candidates = [
      item.author_name,
      item.submitter_name,
      item.contributor_name,
      item.uploader_name,
      item.student_name,
      item.author,
      item.submitter,
      item.contributor,
      item.uploaded_by
    ];
    for (const raw of candidates) {
      const cleaned = String(raw || "").replace(/\s+/g, " ").trim();
      if (cleaned && !looksLikeUuidOrId(cleaned)) {
        return cleaned;
      }
    }
    return DEFAULT_NAME;
  }

  function getResourceList() {
    if (Array.isArray(window.resources) && window.resources.length) return window.resources;
    if (window.nileinData && Array.isArray(window.nileinData.resources)) return window.nileinData.resources;
    try {
      if (typeof resources !== "undefined" && Array.isArray(resources)) return resources;
    } catch (_) {}
    return [];
  }

  function getDownloadsMap() {
    if (window.nileinData && window.nileinData.downloadCounts && typeof window.nileinData.downloadCounts === "object") {
      return window.nileinData.downloadCounts;
    }
    try {
      if (typeof downloadCounts !== "undefined" && downloadCounts && typeof downloadCounts === "object") {
        return downloadCounts;
      }
    } catch (_) {}
    return {};
  }

  function computeLeaderboard() {
    const list = getResourceList();
    const dlMap = getDownloadsMap();
    const map = new Map();

    list.forEach((item) => {
      const name = extractContributorName(item);
      const id = item?.id != null ? String(item.id) : "";
      const dl = id && dlMap[id] != null ? Number(dlMap[id]) || 0 : Number(item?.download_count || item?.downloads || 0) || 0;

      if (!map.has(name)) {
        map.set(name, { name, filesCount: 0, downloadsCount: 0, points: 0 });
      }
      const entry = map.get(name);
      entry.filesCount += 1;
      entry.downloadsCount += dl;
      entry.points = entry.filesCount * POINTS_PER_FILE + entry.downloadsCount * POINTS_PER_DOWNLOAD;
    });

    return [...map.values()].sort(
      (a, b) =>
        (b.points - a.points) ||
        (b.downloadsCount - a.downloadsCount) ||
        (b.filesCount - a.filesCount) ||
        a.name.localeCompare(b.name, "ar")
    );
  }

  function medalFor(idx) {
    if (idx === 0) return "🥇";
    if (idx === 1) return "🥈";
    if (idx === 2) return "🥉";
    return `#${idx + 1}`;
  }

  function ensureLeaderboardSection() {
    const grid = document.getElementById("resourceGrid");
    if (!grid) return null;

    let section = document.getElementById("stage52LeaderboardSection");
    if (!section) {
      section = document.createElement("section");
      section.id = "stage52LeaderboardSection";
      section.setAttribute("aria-label", "لوحة صدارة المساهمين");
      section.style.cssText = [
        "margin:22px 0 12px",
        "padding:14px",
        "border:1px solid var(--line, #e2e8f0)",
        "border-radius:16px",
        "background:var(--surface, #fff)",
        "font-family:inherit"
      ].join(";");

      const anchorParent = grid.parentElement;
      if (anchorParent) {
        anchorParent.insertBefore(section, grid.nextSibling);
      }
    }
    return section;
  }

  function renderLeaderboard() {
    const section = ensureLeaderboardSection();
    if (!section) return;

    const rows = computeLeaderboard();
    const topRows = rows.slice(0, 8);

    const headerHtml = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:15px;font-weight:800;color:var(--text, #0f172a);font-family:inherit;">
            لوحة صدارة المساهمين — الدفعة 33
          </h3>
          <div style="font-size:11.5px;color:var(--muted, #475569);margin-top:2px;font-family:inherit;">
            النقاط = (عدد الملفات × ${POINTS_PER_FILE}) + إجمالي التحميلات
          </div>
        </div>
        <span style="font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:var(--bg, #f1f5f9);color:var(--text, #0f172a);font-family:inherit;">
          ${rows.length} مساهم
        </span>
      </div>
    `;

    if (!topRows.length) {
      section.innerHTML = headerHtml + `
        <div style="padding:14px;text-align:center;font-size:12.5px;color:var(--muted, #475569);border:1px dashed var(--line, #e2e8f0);border-radius:12px;font-family:inherit;">
          لا توجد مساهمات منشورة بعد لإظهار لوحة الصدارة.
        </div>
      `;
      return;
    }

    const itemsHtml = topRows
      .map((r, idx) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:12px;border:1px solid var(--line, #e2e8f0);background:${idx === 0 ? "rgba(16,185,129,0.06)" : "var(--bg, #f8fafc)"};">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <span style="min-width:26px;text-align:center;font-weight:800;font-size:13px;color:var(--text, #0f172a);font-family:inherit;">${medalFor(idx)}</span>
            <div style="min-width:0;">
              <div style="font-size:13px;font-weight:700;color:var(--text, #0f172a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:inherit;">${r.name}</div>
              <div style="font-size:11px;color:var(--muted, #475569);font-family:inherit;">
                ${r.filesCount} ملف • ${r.downloadsCount} تحميل
              </div>
            </div>
          </div>
          <div style="text-align:left;flex:0 0 auto;">
            <span style="display:inline-block;padding:4px 9px;border-radius:10px;font-size:12px;font-weight:800;background:var(--surface, #fff);border:1px solid var(--line, #cbd5e1);color:var(--text, #0f172a);font-family:inherit;">
              ${r.points} نقطة
            </span>
          </div>
        </div>
      `)
      .join("");

    section.innerHTML = headerHtml + `<div style="display:flex;flex-direction:column;gap:8px;">${itemsHtml}</div>`;
  }

  function injectNameConsistencyNotice() {
    const inputs = document.querySelectorAll(
      'input[name="submitter_name"], input[name="author"], input[name="name"], #contribName, #subName'
    );
    inputs.forEach((inp) => {
      const container = inp.closest(".field, .form-group, .input-group, label") || inp.parentElement;
      if (!container) return;
      if (container.querySelector(".stage52-name-hint")) return;

      const hint = document.createElement("div");
      hint.className = "stage52-name-hint";
      hint.style.cssText = [
        "margin-top:5px",
        "font-size:11.5px",
        "line-height:1.45",
        "color:var(--muted, #475569)",
        "font-family:inherit"
      ].join(";");
      hint.textContent = "تنبيه: يُستخدم اسمك في إحصاءات لوحة الصدارة؛ ثبّت نفس الاسم في كل رفع حتى لا تتوزع أو تضيع نقاطك.";
      container.appendChild(hint);
    });
  }

  function bindLeaderboard() {
    renderLeaderboard();
    injectNameConsistencyNotice();

    const grid = document.getElementById("resourceGrid");
    if (grid && grid.dataset.lbObsBound !== "true") {
      grid.dataset.lbObsBound = "true";
      const obs = new MutationObserver(() => {
        clearTimeout(window.__stage52LbTimer);
        window.__stage52LbTimer = setTimeout(() => {
          renderLeaderboard();
          injectNameConsistencyNotice();
        }, 120);
      });
      obs.observe(grid, { childList: true });
    }

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-preview], .file-open, #previewAction, [data-download], .download-btn, button, a")) {
        setTimeout(() => {
          renderLeaderboard();
          injectNameConsistencyNotice();
        }, 250);
      }
    }, true);

    document.addEventListener("focusin", () => {
      injectNameConsistencyNotice();
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindLeaderboard, { once: true });
  } else {
    bindLeaderboard();
  }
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
    { id: "more", label: "الإعلانات والأسئلة وحول المنصة" }
  ];

  function getSectionsByTab(tabId) {
    if (tabId === "years") return ["years"];
    if (tabId === "contributions") return ["contributions"];
    if (tabId === "more") return ["announcementsSection", "faqsSection", "about"];
    return ["library"];
  }

  function allManagedSectionIds() {
    return ["library", "years", "contributions", "announcementsSection", "faqsSection", "about"];
  }

  function ensureTopTabsBar() {
    const libraryEl = document.getElementById("library");
    if (!libraryEl || !libraryEl.parentElement) return null;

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

      libraryEl.parentElement.insertBefore(bar, libraryEl);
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

  function activateTab(tabId, shouldScroll = false) {
    const validIds = new Set(TABS.map((t) => t.id));
    const currentTab = validIds.has(tabId) ? tabId : "library";
    const visibleSections = new Set(getSectionsByTab(currentTab));

    allManagedSectionIds().forEach((secId) => {
      const sec = document.getElementById(secId);
      if (!sec) return;
      if (visibleSections.has(secId)) {
        sec.removeAttribute("hidden");
        sec.style.display = "";
      } else {
        sec.style.display = "none";
      }
    });

    styleTabButtons(currentTab);

    if (shouldScroll) {
      const bar = document.getElementById("topSectionTabs");
      bar?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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

  function initUnifiedStage1() {
    ensureTopTabsBar();
    activateTab("library", false);
    bindStableSearch();
    bindHashAndNavLinks();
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
      } else if (txt === "↗") {
        el.textContent = "فتح";
      } else if (txt === "×" || txt === "مسح ×") {
        el.textContent = "مسح";
      }
    });
  }

  function refineFriendlyMicrocopy(root = document.body) {
    if (!root) return;
    const desc = root.querySelector("#emptyDesc") || document.getElementById("emptyDesc");
    if (!desc) return;
    if (desc.children.length > 0) return;
    const t = (desc.textContent || "").trim();
    if (!t || t.includes("لا توجد مواد") || t.includes("لم يتم العثور") || t.includes("ستظهر المقررات") || t.includes("resources=")) {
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
      if (txt === "تنزيل الملف ↓" || txt === "تنزيل الملف") {
        el.textContent = "تنزيل الملف";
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
    brandTitle.textContent = "محاسبة النيلين - الدفعة الثالثة والثلاثون";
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

// === FORCE_MODAL_SAVE_AND_BADGE_V2 ===
(() => {
  const STYLE_ID = "nilein-modal-save-v2";

  const injectStyle = () => {
    let st = document.getElementById(STYLE_ID);
    if (!st) {
      st = document.createElement("style");
      st.id = STYLE_ID;
      document.head.appendChild(st);
    }
    st.textContent = `
      .modal .nilein-save-btn-fixed,
      .modal [data-nilein-save="1"],
      [id*="modal" i] .nilein-save-btn-fixed,
      [id*="preview" i] .nilein-save-btn-fixed {
        background: rgba(56, 189, 248, 0.16) !important;
        background-color: rgba(56, 189, 248, 0.16) !important;
        color: #f8fafc !important;
        -webkit-text-fill-color: #f8fafc !important;
        border: 1px solid rgba(148, 163, 184, 0.45) !important;
        opacity: 1 !important;
        font-weight: 700 !important;
      }
      .modal .nilein-save-btn-fixed *,
      .modal [data-nilein-save="1"] * {
        color: #f8fafc !important;
        -webkit-text-fill-color: #f8fafc !important;
        fill: #f8fafc !important;
        stroke: #f8fafc !important;
        opacity: 1 !important;
      }
      html[data-theme="light"] .modal .nilein-save-btn-fixed,
      html[data-theme="light"] .modal [data-nilein-save="1"] {
        background: rgba(15, 23, 42, 0.08) !important;
        background-color: rgba(15, 23, 42, 0.08) !important;
        color: #0f172a !important;
        -webkit-text-fill-color: #0f172a !important;
        border: 1px solid rgba(15, 23, 42, 0.25) !important;
      }
      html[data-theme="light"] .modal .nilein-save-btn-fixed *,
      html[data-theme="light"] .modal [data-nilein-save="1"] * {
        color: #0f172a !important;
        -webkit-text-fill-color: #0f172a !important;
        fill: #0f172a !important;
        stroke: #0f172a !important;
      }
    `;
  };

  const fixModalNow = () => {
    injectStyle();
    const candidates = document.querySelectorAll(
      '[role="dialog"], .modal, [class*="modal" i], [id*="modal" i], [id*="preview" i]'
    );

    candidates.forEach((box) => {
      // إخفاء شارة "مس" إن ظهرت داخل رأس النافذة أو المعاينة
      box.querySelectorAll("span, div, button, a, small, strong").forEach((el) => {
        if (el.children.length > 0) return;
        const t = (el.textContent || "").trim();
        if (t === "مس" || t === "مسـ" || t === "مس.") {
          el.style.setProperty("display", "none", "important");
        }
      });

      // استهداف زر الحفظ (أو الزر الطويل السفلي أسفل المشاركة/التنزيل)
      const btns = [...box.querySelectorAll("button")];
      btns.forEach((btn, idx) => {
        const t = (btn.textContent || "").trim();
        const idAndCls = `${btn.id || ""} ${btn.className || ""} ${btn.getAttribute("aria-label") || ""}`.toLowerCase();
        const isLastFullWidthBtn =
          idx === btns.length - 1 &&
          btns.length >= 3 &&
          !t.includes("إغلاق") &&
          !t.includes("×") &&
          !t.includes("تنزيل") &&
          !t.includes("مشاركة");

        const isSaveBtn =
          t.includes("حفظ") ||
          t.includes("محفوظ") ||
          idAndCls.includes("save") ||
          idAndCls.includes("bookmark") ||
          idAndCls.includes("fav") ||
          isLastFullWidthBtn;

        if (isSaveBtn) {
          btn.classList.add("nilein-save-btn-fixed");
          btn.setAttribute("data-nilein-save", "1");
          btn.style.setProperty("background", "rgba(56, 189, 248, 0.16)", "important");
          btn.style.setProperty("color", "#f8fafc", "important");
          btn.style.setProperty("-webkit-text-fill-color", "#f8fafc", "important");
          btn.style.setProperty("border", "1px solid rgba(148, 163, 184, 0.45)", "important");
          btn.style.setProperty("opacity", "1", "important");
        }
      });
    });
  };

  const mo = new MutationObserver(() => {
    fixModalNow();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      fixModalNow();
      mo.observe(document.body, { childList: true, subtree: true, attributes: true });
    });
  } else {
    fixModalNow();
    mo.observe(document.body, { childList: true, subtree: true, attributes: true });
  }
  document.addEventListener("click", () => setTimeout(fixModalNow, 60));
})();

// === REMOVE_JUMBLED_MS_BADGE_FINAL ===
(() => {
  const hideJumbledBadge = () => {
    // 1. إخفاء أي عنصر داخل النوافذ المنبثقة/المعاينة نصه المباشر أو الكامل "مس"
    const roots = document.querySelectorAll(
      '[role="dialog"], .modal, [class*="modal" i], [id*="modal" i], [id*="preview" i], [class*="preview" i]'
    );
    const targets = roots.length ? roots : [document.body];

    roots.forEach((modal) => {
      modal.querySelectorAll("*").forEach((el) => {
        if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
        const directText = [...el.childNodes]
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => (n.textContent || "").trim())
          .join("");
        const fullText = (el.textContent || "").trim();
        if (directText === "مس" || fullText === "مس" || fullText === "مسـ") {
          el.style.setProperty("display", "none", "important");
          el.style.setProperty("visibility", "hidden", "important");
          el.style.setProperty("width", "0", "important");
          el.style.setProperty("height", "0", "important");
          el.style.setProperty("padding", "0", "important");
          el.style.setProperty("margin", "0", "important");
        }
      });
    });

    // 2. إخفاء أي شارة دائرية صغيرة في رأس المعاينة تحتوي على حرفين فقط وبجانبها "معاينة المورد الدراسي"
    document.querySelectorAll("span, div, button, a, small, strong").forEach((el) => {
      const t = (el.textContent || "").trim();
      if (t.length <= 3 && (t === "مس" || t.includes("مس"))) {
        const parentText = (el.parentElement?.textContent || "").trim();
        if (parentText.includes("معاينة المورد الدراسي") || el.closest('[class*="modal" i], [id*="modal" i], [id*="preview" i]')) {
          el.style.setProperty("display", "none", "important");
        }
      }
    });
  };

  const obs = new MutationObserver(() => {
    hideJumbledBadge();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      hideJumbledBadge();
      obs.observe(document.body, { childList: true, subtree: true, attributes: true });
    });
  } else {
    hideJumbledBadge();
    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
  }
  document.addEventListener("click", () => {
    hideJumbledBadge();
    setTimeout(hideJumbledBadge, 50);
    setTimeout(hideJumbledBadge, 250);
  });
})();
