(() => {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s),
        $$ = (s, root = document) => [...root.querySelectorAll(s)];

  // مصدر البيانات فارغ حالياً؛ ستُحمّل المقررات والملفات من Supabase في المرحلة التالية.
  const semesters = Array.from({ length: 8 }, (_, i) => ({
    year: Math.floor(i / 2) + 1,
    semester: i + 1,
    courses: []
  }));
  const resources = [];

  // إدارة المحفوظات والإحصائيات المحلية (جاهزة للربط مع Supabase لاحقاً)
  let savedIds = new Set(JSON.parse(localStorage.getItem("neelain-saved-courses") || "[]"));
  let itemViewsMap = JSON.parse(localStorage.getItem("neelain-item-views") || "{}");




  function updateSavedBadge() {
    const badge = $("#savedCountBadge");
    if (badge) badge.textContent = savedIds.size;
    updateFilterPill();
  }

  // تطبيع النصوص العربية لتسهيل البحث وتجاوز أخطاء الهمزات
  function normalizeArabic(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/[\u064B-\u065F]/g, "")
      .trim();
  }

  let activeFilter = "الكل",
      activeYear = null,
      activeSemester = null,
      currentPreviewItem = null,
      searchTimer;

  const yearsGrid = $("#yearsGrid"),
        resourceGrid = $("#resourceGrid"),
        searchInput = $("#searchInput"),
        searchClear = $("#searchClear"),
        yearNames = ["السنة الأولى", "السنة الثانية", "السنة الثالثة", "السنة الرابعة"];

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
        splash = $("#splash"),
        seenSplash = localStorage.getItem("neelain-splash-seen"),
        splashWillShow = !reduced && !seenSplash;

  // مزامنة الحالة مع رابط الصفحة (Deep Linking)
  function syncURL(courseId = null) {
    const url = new URL(location.href);
    activeYear ? url.searchParams.set("year", activeYear) : url.searchParams.delete("year");
    activeSemester ? url.searchParams.set("sem", activeSemester) : url.searchParams.delete("sem");
    activeFilter !== "الكل" ? url.searchParams.set("filter", activeFilter) : url.searchParams.delete("filter");
    const q = searchInput.value.trim();
    q ? url.searchParams.set("q", q) : url.searchParams.delete("q");
    courseId ? url.searchParams.set("course", courseId) : url.searchParams.delete("course");
    history.replaceState(null, "", url);
  }

  function restoreFromURL() {
    const params = new URLSearchParams(location.search);
    const y = Number(params.get("year"));
    if (y >= 1 && y <= 4) activeYear = y;
    const s = Number(params.get("sem"));
    if (s >= 1 && s <= 8) {
      activeSemester = s;
      if (!activeYear) activeYear = Math.ceil(s / 2);
    }
    const f = params.get("filter");
    if (f && ["الكل", "محفوظاتي", "محاضرات", "شيتات", "امتحانات", "ملخصات"].includes(f)) {
      activeFilter = f;
    }
    const q = params.get("q");
    if (q) searchInput.value = q;

    updateSearchClearState();
    updateFilterButtons();
    refresh(false, false);

    const courseParam = params.get("course");
    if (courseParam) {
      const targetItem = resources.find(r => r.id === courseParam || r.title === courseParam);
      if (targetItem) {
        setTimeout(() => {
          $("#library")?.scrollIntoView({ behavior: "smooth" });
          openPreview(targetItem);
        }, splashWillShow ? 2300 : 150);
      }
    } else if (activeYear || activeSemester || activeFilter !== "الكل" || q) {
      setTimeout(() => $("#library")?.scrollIntoView({ behavior: "smooth" }), splashWillShow ? 2300 : 150);
    }
  }

  function renderYears() {
    yearsGrid.innerHTML = yearNames.map((name, i) => `
      <button class="year-card reveal" data-year="${i + 1}" aria-label="عرض ${name}" style="--stagger:${i * 90}ms">
        <span class="year-index">YEAR 0${i + 1}</span>
        <h3>${name}</h3>
        <p>السمستر ${i * 2 + 1} و${i * 2 + 2}</p>
        <div class="year-bottom"><span>سمستران دراسيان</span><span class="year-arrow">←</span></div>
      </button>
    `).join("");
    observeReveals();
  }

  function renderResources(list) {
    resourceGrid.innerHTML = list.map((item, i) => {
      const isSaved = savedIds.has(item.id);
      return `
        <article class="resource-card stagger-in" data-type="${item.type}" style="--stagger:${i * 55}ms">
          <div class="file-icon">${item.format}</div>
          <div class="resource-info">
            <h3>${item.title}</h3>
            <p>السنة ${item.year} · السمستر ${item.semester}</p>
            <div class="resource-meta">
              <span class="badge type">${item.type}</span>
              <span class="badge">${item.format} · ${item.size}</span>
            </div>
          </div>
          <div class="card-actions">
            <button class="bookmark-btn ${isSaved ? "is-saved" : ""}" data-bookmark="${item.id}" aria-label="${isSaved ? "إزالة من المحفوظات" : "حفظ في محفوظاتي"}" title="${isSaved ? "محفوظ" : "حفظ المادة"}">${isSaved ? "★" : "☆"}</button>
            <button class="file-open" data-id="${item.id}" aria-label="معاينة ${item.title}" title="معاينة">↗</button>
          </div>
        </article>
      `;
    }).join("");

    const emptyState = $("#emptyState");
    if (list.length === 0) {
      emptyState.hidden = false;
      resourceGrid.hidden = true;
      if (activeFilter === "محفوظاتي" && savedIds.size === 0) {
        $("#emptyTitle").textContent = "قائمة محفوظاتك فارغة حالياً";
        $("#emptyDesc").textContent = "اضغط على أيقونة النجمة (☆) بجانب أي مادة لحفظها هنا والوصول إليها بسرعة.";
      } else {
        $("#emptyTitle").textContent = "لم نجد هذه المادة بعد";
        $("#emptyDesc").textContent = "جرّب البحث بكلمة أخرى أو تصفح السنوات الدراسية.";
      }
    } else {
      emptyState.hidden = true;
      resourceGrid.hidden = false;
    }
  }

  function renderSemesterControls() {
    const wrap = $("#semesterControls");
    if (!activeYear) {
      wrap.hidden = true;
      wrap.innerHTML = "";
      return;
    }
    const first = activeYear * 2 - 1,
          second = activeYear * 2;
    wrap.hidden = false;
    wrap.innerHTML = `
      <button class="semester-chip ${activeSemester === null ? "active" : ""}" data-semester="all">الكل</button>
      <button class="semester-chip ${activeSemester === first ? "active" : ""}" data-semester="${first}">السمستر الأول</button>
      <button class="semester-chip ${activeSemester === second ? "active" : ""}" data-semester="${second}">السمستر الثاني</button>
    `;
  }

  function currentList() {
    const q = normalizeArabic(searchInput.value);
    return resources.filter(x => {
      const matchYear = !activeYear || x.year === activeYear;
      const matchSem = !activeSemester || x.semester === activeSemester;
      const matchFilter =
        activeFilter === "الكل" ? true :
        activeFilter === "محفوظاتي" ? savedIds.has(x.id) :
        x.type === activeFilter;

      const searchable = normalizeArabic(`${x.title} السنة ${x.year} السمستر ${x.semester} ${x.type}`);
      const matchQuery = !q || searchable.includes(q);
      return matchYear && matchSem && matchFilter && matchQuery;
    });
  }

  function updatePath() {
    const bits = [
      "المكتبة العامة",
      activeFilter === "محفوظاتي" ? "محفوظاتي ★" : "",
      activeYear ? yearNames[activeYear - 1] : "جميع السنوات",
      activeSemester ? `السمستر ${activeSemester}` : ""
    ].filter(Boolean);
    $("#activePath").innerHTML = bits.map((x, i) => `${i ? "<span>›</span>" : ""}<span>${x}</span>`).join("");
  }

  function refresh(skeleton = false, updateUrl = true) {
    clearTimeout(searchTimer);
    if (updateUrl) syncURL();
    const draw = () => {
      renderSemesterControls();
      renderResources(currentList());
      updatePath();
    };
    if (skeleton && !reduced) {
      resourceGrid.hidden = false;
      $("#emptyState").hidden = true;
      resourceGrid.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton"></div>').join("");
      searchTimer = setTimeout(draw, 220);
    } else {
      draw();
    }
  }

  // ضبط موقع خلفية الفلتر المنزلقة (يدعم تدوير الشاشة وتغيير الحجم)
  function updateFilterPill() {
    const row = $("#filterRow"),
          active = $(".filter-chip.active", row);
    if (active && row) {
      row.style.setProperty("--pill-width", `${active.offsetWidth}px`);
      row.style.setProperty("--pill-x", `${active.offsetLeft}px`);
    }
  }

  function updateFilterButtons() {
    $$(".filter-chip").forEach(b => b.classList.toggle("active", b.dataset.filter === activeFilter));
    requestAnimationFrame(updateFilterPill);
  }

  // المستمعات التفاعلية
  yearsGrid.addEventListener("click", e => {
    const card = e.target.closest("[data-year]");
    if (!card) return;
    activeYear = Number(card.dataset.year);
    activeSemester = null;
    searchInput.value = "";
    updateSearchClearState();
    if (activeFilter === "محفوظاتي") activeFilter = "الكل";
    updateFilterButtons();
    refresh(true);
    $("#library").scrollIntoView({ behavior: "smooth" });
  });

  $("#semesterControls").addEventListener("click", e => {
    const chip = e.target.closest("[data-semester]");
    if (!chip) return;
    activeSemester = chip.dataset.semester === "all" ? null : Number(chip.dataset.semester);
    refresh(true);
  });

  resourceGrid.addEventListener("click", e => {
    const bookmarkBtn = e.target.closest("[data-bookmark]");
    if (bookmarkBtn) {
      const id = bookmarkBtn.dataset.bookmark;
      if (savedIds.has(id)) {
        savedIds.delete(id);
        showToast("تمت الإزالة من المحفوظات");
      } else {
        savedIds.add(id);
        showToast("تم الحفظ في محفوظاتي ★");
      }
      localStorage.setItem("neelain-saved-courses", JSON.stringify([...savedIds]));
      updateSavedBadge();
      if (activeFilter === "محفوظاتي") {
        refresh(false);
      } else {
        const isSaved = savedIds.has(id);
        bookmarkBtn.classList.toggle("is-saved", isSaved);
        bookmarkBtn.textContent = isSaved ? "★" : "☆";
        bookmarkBtn.setAttribute("aria-label", isSaved ? "إزالة من المحفوظات" : "حفظ في محفوظاتي");
      }
      return;
    }

    const openBtn = e.target.closest("[data-id]") || e.target.closest(".resource-card");
    if (!openBtn) return;
    const id = openBtn.dataset.id || openBtn.querySelector("[data-id]")?.dataset.id;
    const item = resources.find(x => x.id === id);
    if (item) openPreview(item);
  });

  $$(".filter-chip").forEach(btn =>
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter;
      updateFilterButtons();
      refresh(true);
    })
  );

  function updateSearchClearState() {
    searchClear.hidden = searchInput.value.length === 0;
  }

  searchInput.addEventListener("input", () => {
    updateSearchClearState();
    refresh(true);
  });

  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    updateSearchClearState();
    searchInput.focus();
    refresh(true);
  });

  $("#resetSearch").addEventListener("click", () => {
    searchInput.value = "";
    updateSearchClearState();
    activeYear = null;
    activeSemester = null;
    activeFilter = "الكل";
    updateFilterButtons();
    refresh();
    showToast("تمت إعادة ضبط البحث");
  });

  // اختصارات لوحة المفاتيح (Ctrl+K أو /)
  document.addEventListener("keydown", e => {
    const isInput = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    } else if (e.key === "/" && !isInput) {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === "Escape" && document.activeElement === searchInput && searchInput.value) {
      searchInput.value = "";
      updateSearchClearState();
      refresh(true);
    }
  });

  function showToast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  // نافذة المعاينة والمشاركة الذكية
  function openPreview(item) {
    currentPreviewItem = item;
    syncURL(item.id);

    $("#previewTitle").textContent = item.title;
    $("#previewSubtitle").textContent = `${item.type} · ${item.format}`;
    $("#previewFileMark").textContent = item.format;
    $("#previewDetails").innerHTML = `
      <div class="preview-detail"><b>السنة ${item.year}</b><span>السنة الدراسية</span></div>
      <div class="preview-detail"><b>السمستر ${item.semester}</b><span>الفصل الدراسي</span></div>
      <div class="preview-detail"><b>${item.size}</b><span>حجم الملف</span></div>

    `;
    const d = $("#previewDialog");
    if (d.showModal) d.showModal();
    else showToast("المعاينة غير مدعومة في هذا المتصفح");
  }

  function closePreview() {
    $("#previewDialog").close();
    currentPreviewItem = null;
    syncURL(null);
  }

  $("#previewClose").addEventListener("click", closePreview);
  $("#previewDialog").addEventListener("click", e => {
    if (e.target === $("#previewDialog")) closePreview();
  });
  $("#previewDialog").addEventListener("cancel", () => {
    currentPreviewItem = null;
    syncURL(null);
  });

  $("#previewShare").addEventListener("click", async () => {
    if (!currentPreviewItem) return;
    const shareUrl = new URL(location.href);
    shareUrl.searchParams.set("course", currentPreviewItem.id);
    const urlStr = shareUrl.toString();
    const shareData = {
      title: `${currentPreviewItem.title} | محاسبة النيلين – الدفعة 33`,
      text: `مورد دراسي: ${currentPreviewItem.title} (${currentPreviewItem.type} - السنة ${currentPreviewItem.year} / السمستر ${currentPreviewItem.semester})`,
      url: urlStr
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if (err.name !== "AbortError") copyToClipboard(urlStr);
      }
    } else {
      copyToClipboard(urlStr);
    }
  });

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("تم نسخ رابط المادة المباشر للمشاركة ✓");
    } catch {
      showToast("تعذر نسخ الرابط تلقائياً");
    }
  }

  // تبديل المظهر والقائمة
  $("#themeToggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("neelain-theme", next);
  });
  const savedTheme = localStorage.getItem("neelain-theme");
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;

  $("#menuToggle").addEventListener("click", () => {
    const open = $("#navLinks").classList.toggle("open");
    $("#menuToggle").setAttribute("aria-expanded", String(open));
  });
  $$("#navLinks a").forEach(a =>
    a.addEventListener("click", () => {
      $("#navLinks").classList.remove("open");
      $("#menuToggle").setAttribute("aria-expanded", "false");
    })
  );

  // التحريك عند الظهور والعدادات
  function observeReveals() {
    const nodes = $$(".reveal:not(.observed)");
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(n => n.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 }
    );
    nodes.forEach(n => {
      n.classList.add("observed");
      io.observe(n);
    });
  }

  function animateCounters() {
    $$("[data-count]").forEach(el => {
      const target = Number(el.dataset.count);
      if (reduced) {
        el.textContent = target;
        return;
      }
      const start = performance.now(),
            duration = 850;
      function tick(now) {
        const p = Math.min((now - start) / duration, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    $("#scrollProgress").style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
    $("#backToTop").classList.toggle("visible", scrollY > 420);
  }
  addEventListener("scroll", onScroll, { passive: true });
  $("#backToTop").addEventListener("click", () => $("#searchInput").scrollIntoView({ behavior: "smooth", block: "center" }));
  $("#yearNow").textContent = new Date().getFullYear();

  // تعميم تتبع الإضاءة (Spotlight) عبر Event Delegation ليشمل البطاقات الديناميكية
  document.addEventListener(
    "pointermove",
    e => {
      const card = e.target.closest(".year-card, .resource-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
      card.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
    },
    { passive: true }
  );

  // إعادة ضبط مؤشر الفلترة عند تدوير الشاشة أو تغيير حجمها
  addEventListener("resize", () => requestAnimationFrame(updateFilterPill), { passive: true });
  if ("ResizeObserver" in window && $("#filterRow")) {
    new ResizeObserver(() => requestAnimationFrame(updateFilterPill)).observe($("#filterRow"));
  }

  // الميلان ثلاثي الأبعاد لبطاقة 33
  const panel = $(".hero-panel");
  panel.addEventListener("pointermove", e => {
    if (e.pointerType === "touch" || reduced) return;
    const r = panel.getBoundingClientRect(),
          x = (e.clientX - r.left) / r.width - 0.5,
          y = (e.clientY - r.top) / r.height - 0.5;
    panel.style.transform = `perspective(900px) rotateY(${x * 4}deg) rotateX(${-y * 4}deg)`;
  });
  panel.addEventListener("pointerleave", () => (panel.style.transform = ""));

  if ("DeviceOrientationEvent" in window) {
    addEventListener(
      "deviceorientation",
      e => {
        if (reduced || e.beta == null || e.gamma == null) return;
        const rx = Math.max(-2.5, Math.min(2.5, e.beta / 18)),
              ry = Math.max(-2.5, Math.min(2.5, e.gamma / 18));
        panel.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      },
      { passive: true }
    );
  }

  // تأثير التموج البصري عند اللمس
  document.addEventListener(
    "pointerdown",
    e => {
      const host = e.target.closest(
        ".year-card,.resource-card,.button,.filter-chip,.semester-chip,.icon-button,.menu-toggle,.file-open,.bookmark-btn,.back-to-top,.preview-close"
      );
      if (!host || reduced) return;
      const r = host.getBoundingClientRect(),
            wave = document.createElement("span");
      wave.className = "ripple-wave";
      wave.style.left = `${e.clientX - r.left}px`;
      wave.style.top = `${e.clientY - r.top}px`;
      host.appendChild(wave);
      setTimeout(() => wave.remove(), 700);
    },
    { passive: true }
  );

  // التهيئة الأولية
  renderYears();
  updateSavedBadge();
  restoreFromURL();
  observeReveals();
  onScroll();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateFilterPill);
  }

  if (splashWillShow) {
    localStorage.setItem("neelain-splash-seen", "1");
    setTimeout(animateCounters, 2150);
    setTimeout(() => splash.classList.add("is-leaving"), 2200);
    setTimeout(() => splash.remove(), 3150);
  } else {
    splash.remove();
    animateCounters();
  }
})();
