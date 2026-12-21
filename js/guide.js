/* ============================================================
   NILEIN — دليل الطالب: العرض والتفاعل (v70)
   - بطاقة «الحالة والمواعيد» (الرئيسية / التحديثات / الدليل)
   - عدّاد تنازلي مباشر للحدث القادم
   - الجداول الرسمية + ملف تقويم .ics
   - أقسام الخدمات مع بحث وفلاتر وزر نسخ
   - المصطلحات + «أنا في أي حالة؟» + الروابط الرسمية
   - نسخ رابط الدليل + وصول سريع من الرئيسية
   يعتمد كلياً على DOM API (textContent) فلا يُدرج HTML ديناميكياً.
   ============================================================ */
(() => {
  "use strict";

  const META = window.NILEIN_GUIDE_META || {};
  const DATA = window.NILEIN_GUIDE_DATA || {};
  const statuses = Array.isArray(DATA.statuses) ? DATA.statuses : [];
  const schedules = Array.isArray(DATA.schedules) ? DATA.schedules : [];
  const sections = Array.isArray(DATA.sections) ? DATA.sections : [];
  const glossary = Array.isArray(DATA.glossary) ? DATA.glossary : [];
  const situations = Array.isArray(DATA.situations) ? DATA.situations : [];
  const links = Array.isArray(DATA.links) ? DATA.links : [];
  const warnings = Array.isArray(DATA.warnings) ? DATA.warnings : [];

  /* ---------- أدوات DOM ---------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function append(parent, ...children) {
    children.forEach((child) => {
      if (child === undefined || child === null || child === false) return;
      if (Array.isArray(child)) {
        child.forEach((c) => append(parent, c));
        return;
      }
      parent.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return parent;
  }

  function safeHref(href) {
    const value = String(href || "").trim();
    if (!value) return "#";
    if (/^(#|https:\/\/|http:\/\/|mailto:|tel:|\/|\.{0,2}\/)/i.test(value)) return value;
    if (/^[\w.-]+\.html(?:[?#].*)?$/i.test(value)) return value;
    return "#";
  }

  function isExternal(href) {
    return /^https?:\/\//i.test(String(href || ""));
  }

  function toast(message) {
    if (window.NILEIN_TOAST && typeof window.NILEIN_TOAST === "function") {
      window.NILEIN_TOAST(message);
      return;
    }
    const shell = window.NileinShell;
    if (shell && typeof shell.toast === "function") {
      shell.toast(message);
      return;
    }
    const existing = document.getElementById("toast");
    if (existing) {
      existing.textContent = message;
      existing.classList.add("show");
      clearTimeout(toast.t);
      toast.t = setTimeout(() => existing.classList.remove("show"), 2400);
    }
  }

  function externalLink(link, className) {
    const href = safeHref(link && link.href);
    const a = el("a", className || "ng-inline-link");
    a.href = href;
    const external = (link && link.external) || isExternal(href);
    if (external) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    const label = (link && (link.label || link.title)) || "";
    append(a, label, external ? " ↗" : " ←");
    return a;
  }

  /* ---------- التواريخ والعدّاد ---------- */
  function khartoumDayIndex(date) {
    return Math.floor((date.getTime() + 2 * 3600 * 1000) / 86400000);
  }

  function daysUntil(iso) {
    const target = new Date(iso);
    if (Number.isNaN(target.getTime())) return null;
    return khartoumDayIndex(target) - khartoumDayIndex(new Date());
  }

  function countdownText(days) {
    if (days === null || days === undefined) return "";
    if (days > 1) return "متبقٍ " + days + " يوماً";
    if (days === 1) return "غداً";
    if (days === 0) return "اليوم";
    return "انتهى موعده";
  }

  function resolveHref(href, onGuide) {
    const value = String(href || "");
    if (!onGuide && value.charAt(0) === "#") return "guide.html" + value;
    return value;
  }

  /* ---------- الحدث القادم والعدّاد التنازلي ---------- */
  function getNextEvent() {
    const now = Date.now();
    const candidates = [];
    statuses.forEach((s) => {
      if (!s.dateISO) return;
      const target = new Date(s.dateISO);
      if (Number.isNaN(target.getTime()) || target.getTime() <= now) return;
      const timePhrase = s.countdown || s.id === "makeup-exams" ? " • الساعة 1:00 ظهراً بتوقيت السودان" : "";
      candidates.push({
        id: s.id,
        title: s.title || "",
        meta: (s.dateText || "") + timePhrase,
        target: target,
        weight: 0,
        href: s.link && s.link.href ? s.link.href : "#schedules"
      });
    });
    schedules.forEach((schedule) => {
      if (schedule.kind !== "exams") return;
      (schedule.rows || []).forEach((row) => {
        if (!row.iso) return;
        const target = new Date(row.iso + "T13:00:00+02:00");
        if (Number.isNaN(target.getTime()) || target.getTime() <= now) return;
        candidates.push({
          id: schedule.id + "-" + row.iso,
          title: "امتحان: " + (row.subject || ""),
          meta: [row.day, row.dateText].filter(Boolean).join(" ") + " — الساعة 1:00 ظهراً بتوقيت السودان",
          target: target,
          weight: 1,
          href: "#schedule-" + schedule.id
        });
      });
    });
    candidates.sort((a, b) => (a.target.getTime() - b.target.getTime()) || (a.weight - b.weight));
    return candidates[0] || null;
  }

  function buildCountdown() {
    const wrap = el("div", "ng-countdown");
    wrap.setAttribute("role", "timer");
    wrap.setAttribute("aria-live", "off");
    const defs = [
      { key: "days", label: "يوم" },
      { key: "hours", label: "ساعة" },
      { key: "minutes", label: "دقيقة" },
      { key: "seconds", label: "ثانية" }
    ];
    const nodes = {};
    defs.forEach((def) => {
      const unit = el("div", "ng-countdown-unit");
      unit.dataset.unit = def.key;
      const value = el("strong", null, "00");
      value.dataset.unit = def.key;
      append(unit, value, el("span", null, def.label));
      nodes[def.key] = value;
      wrap.appendChild(unit);
    });
    return { node: wrap, nodes: nodes };
  }

  function paintCountdown(nodes, diffMs) {
    const total = Math.max(0, Math.floor(diffMs / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    nodes.days.textContent = days > 99 ? String(days) : pad(days);
    nodes.hours.textContent = pad(hours);
    nodes.minutes.textContent = pad(minutes);
    nodes.seconds.textContent = pad(seconds);
  }

  /* ---------- 1) بطاقة الحالة والمواعيد ---------- */
  function renderStatus(container) {
    const full = container.dataset.guideStatus === "full";
    const onGuide = full || location.pathname.toLowerCase().endsWith("/guide.html");

    const wrap = el("div", "ng-status");
    wrap.dataset.mode = full ? "full" : "compact";

    const top = el("div", "ng-status-top");
    const titleBox = el("div", "ng-status-title");
    const eyebrow = el("span", "eyebrow");
    append(eyebrow, el("i"), " الحالة والمواعيد");
    append(
      titleBox,
      eyebrow,
      el("h2", null, full ? "الحالة والمواعيد الحالية" : "ما الجاري الآن في الدفعة؟"),
      el("p", "ng-status-sub", "أهم الأحداث الحالية والقادمة وفق آخر إعلانات الكلية ومجموعة الدفعة.")
    );

    const aside = el("div", "ng-status-aside");
    const updated = el("span", "ng-updated", "آخر تحديث: " + (META.updatedLabel || ""));
    aside.appendChild(updated);
    if (full) {
      const jump = el("a", "button button-primary button-sm ng-status-cta");
      jump.href = "#services";
      append(jump, "تصفّح الخدمات", el("span", null, "←"));
      aside.appendChild(jump);
    } else {
      const cta = el("a", "button button-primary button-sm ng-status-cta");
      cta.href = "guide.html";
      append(cta, "افتح دليل الطالب", el("span", null, "←"));
      aside.appendChild(cta);
    }
    append(top, titleBox, aside);

    /* الحدث القادم + العدّاد التنازلي المباشر */
    let currentEvent = getNextEvent();
    const eventBox = el("section", "ng-event");
    eventBox.setAttribute("aria-label", "الحدث القادم والعد التنازلي");
    const eventCopy = el("div", "ng-event-copy");
    const eventHead = el("div", "ng-event-head");
    const eventKicker = el("span", "ng-kicker", "الحدث القادم");
    const live = el("span", "ng-event-live", "مباشر");
    append(eventHead, eventKicker, live);
    const eventTitle = el("h3", null, "");
    const eventMeta = el("p", "ng-event-meta", "");
    const eventLink = el("a", "ng-inline-link ng-event-link", "عرض المواعيد ←");
    append(eventCopy, eventHead, eventTitle, eventMeta, eventLink);
    const countdownUI = buildCountdown();
    append(eventBox, eventCopy, countdownUI.node);
    eventBox.hidden = !currentEvent;

    function paintEventCopy(evt) {
      if (!evt) return;
      /* وسم «مباشر» يظهر فقط للأحداث القريبة خلال 21 يوماً */
      const soon = evt.target ? (evt.target.getTime() - Date.now()) <= 21 * 86400000 : false;
      live.hidden = !soon;
      eventTitle.textContent = evt.title;
      eventMeta.textContent = evt.meta || "";
      if (evt.href) {
        const href = resolveHref(evt.href, onGuide);
        eventLink.hidden = false;
        eventLink.href = href;
        if (isExternal(href)) {
          eventLink.target = "_blank";
          eventLink.rel = "noopener noreferrer";
        }
      } else {
        eventLink.hidden = true;
      }
      countdownUI.node.setAttribute("aria-label", "العد التنازلي حتى " + evt.title);
    }
    if (currentEvent) paintEventCopy(currentEvent);

    const list = statuses
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .filter((s) => (full ? true : Boolean(s.featured)));

    const grid = el("div", "ng-status-grid");
    list.forEach((s) => {
      const tone = s.tone || "open";
      const card = el("article", "ng-status-card");
      card.dataset.tone = tone;

      const head = el("div", "ng-status-card-head");
      const badge = el("span", "ng-badge", s.label || "");
      badge.dataset.tone = tone;
      append(head, badge, el("span", "ng-status-date", s.dateText || ""));
      append(card, head, el("h3", null, s.title || ""), el("p", null, s.detail || ""));

      const foot = el("div", "ng-status-card-foot");
      if (s.countdown && s.dateISO) {
        const days = daysUntil(s.dateISO);
        const count = el("span", "ng-count", countdownText(days));
        count.dataset.countdownTo = s.dateISO;
        foot.appendChild(count);
      }
      if (s.link && s.link.href) {
        const linkData = Object.assign({}, s.link, {
          href: resolveHref(s.link.href, onGuide),
          external: s.link.external || isExternal(s.link.href)
        });
        foot.appendChild(externalLink(linkData, "ng-inline-link"));
      }
      if (foot.childNodes.length) card.appendChild(foot);
      grid.appendChild(card);
    });
    append(wrap, top, eventBox, grid);

    const bottom = el("p", "ng-status-note", META.sourceNote || "");
    wrap.appendChild(bottom);
    container.replaceChildren(wrap);

    function tick() {
      if (currentEvent && currentEvent.target.getTime() <= Date.now()) {
        const next = getNextEvent();
        if (next && next.target.getTime() !== currentEvent.target.getTime()) {
          currentEvent = next;
          eventBox.hidden = false;
          paintEventCopy(currentEvent);
        } else if (!next) {
          currentEvent = null;
        }
      }
      if (currentEvent) {
        paintCountdown(countdownUI.nodes, currentEvent.target.getTime() - Date.now());
      } else {
        paintCountdown(countdownUI.nodes, 0);
        eventMeta.textContent = "انطلق الحدث";
        eventLink.hidden = true;
      }
      document.querySelectorAll(".ng-count[data-countdown-to]").forEach((node) => {
        const days = daysUntil(node.dataset.countdownTo);
        if (days !== null) node.textContent = countdownText(days);
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- 2) الجداول الرسمية ---------- */
  function icsEscape(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  function downloadIcs(schedule) {
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Nilein//Student Guide//AR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH"
    ];
    (schedule.rows || []).forEach((row) => {
      const iso = String(row.iso || "").replace(/-/g, "");
      if (!iso) return;
      lines.push(
        "BEGIN:VEVENT",
        "UID:" + schedule.id + "-" + row.iso + "@acc-batch33.onrender.com",
        "DTSTAMP:20261220T000000Z",
        "DTSTART:" + iso + "T110000Z",
        "DTEND:" + iso + "T130000Z",
        "SUMMARY:" + icsEscape("امتحان: " + row.subject),
        "DESCRIPTION:" + icsEscape((schedule.title || "") + " — " + (schedule.note || "")),
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = schedule.icsName || "exams.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("تم تجهيز ملف التقويم (.ics)");
  }

  function renderSchedules() {
    const host = document.getElementById("guideSchedules");
    if (!host) return;
    const frag = document.createDocumentFragment();

    schedules.forEach((schedule) => {
      const card = el("article", "ng-schedule-card");
      card.id = "schedule-" + schedule.id;

      const head = el("header", "ng-schedule-head");
      const titleWrap = el("div", "ng-schedule-title");
      append(
        titleWrap,
        el("span", "ng-kicker", schedule.kicker || ""),
        el("h3", null, schedule.title || ""),
        el("p", "ng-schedule-sub", schedule.subtitle || "")
      );
      append(head, titleWrap, el("span", "ng-schedule-badge", schedule.badge || ""));
      card.appendChild(head);

      const tableWrap = el("div", "ng-table-wrap");
      const table = el("table", "ng-table");
      table.setAttribute("aria-label", schedule.title || "");

      const thead = el("thead");
      const headRow = el("tr");
      (schedule.columns || []).forEach((col) => headRow.appendChild(el("th", null, col)));
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = el("tbody");
      (schedule.rows || []).forEach((row) => {
        const tr = el("tr");
        if (schedule.kind === "lectures") {
          append(tr, el("td", "ng-cell-strong", row.subject || ""), el("td", null, row.teacher || ""));
        } else {
          append(
            tr,
            el("td", "ng-cell-day", row.day || ""),
            el("td", "ng-cell-date", row.dateText || ""),
            el("td", "ng-cell-strong", row.subject || "")
          );
        }
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      card.appendChild(tableWrap);

      if (schedule.note) card.appendChild(el("p", "ng-schedule-note", schedule.note));
      if (schedule.kind === "exams") {
        const tools = el("div", "ng-schedule-tools");
        const btn = el("button", "ng-ics-btn", "أضف المواعيد إلى التقويم (.ics)");
        btn.type = "button";
        btn.addEventListener("click", () => downloadIcs(schedule));
        tools.appendChild(btn);
        card.appendChild(tools);
      }
      if (schedule.source) card.appendChild(el("p", "ng-source-line", "المصدر: " + schedule.source));
      frag.appendChild(card);
    });

    host.replaceChildren(frag);
  }

  /* ---------- 3) أقسام الخدمات: بحث وفلاتر ---------- */
  const state = { filter: "all", query: "" };
  const searchIndex = new Map();

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  function sectionText(section) {
    const parts = [section.title, section.summary, section.keywords];
    (section.items || []).forEach((item) => {
      parts.push(item.title, item.text, item.note);
      (item.steps || []).forEach((s) => parts.push(s));
      (item.bullets || []).forEach((b) => parts.push(b));
    });
    return parts.filter(Boolean).join(" ");
  }

  function copySectionText(section) {
    const lines = [section.title, section.summary, ""];
    (section.items || []).forEach((item) => {
      if (item.title) lines.push("• " + item.title);
      if (item.text) lines.push(item.text);
      (item.steps || []).forEach((step, idx) => lines.push(idx + 1 + ". " + step));
      (item.bullets || []).forEach((b) => lines.push("- " + b));
      if (item.note) lines.push("ملاحظة: " + item.note);
      lines.push("");
    });
    if (section.source) lines.push("المصدر: " + section.source);
    if (section.updated) lines.push("آخر تحديث: " + section.updated);
    lines.push("— دليل الطالب | محاسبة النيلين – الدفعة 33");
    return lines.join("\n").trim();
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* نجرب الطريقة البديلة */ }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  async function shareGuide() {
    const btn = document.getElementById("guideShareBtn");
    const url = location.origin + "/guide.html";
    const ok = await copyText(url);
    toast(ok ? "تم نسخ رابط دليل الطالب — شاركه مع زملائك" : "تعذّر نسخ الرابط تلقائياً");
    if (btn) {
      if (!btn.dataset.label) btn.dataset.label = btn.textContent;
      if (ok) {
        btn.textContent = "تم نسخ الرابط ✓";
        clearTimeout(shareGuide.t);
        shareGuide.t = setTimeout(() => { btn.textContent = btn.dataset.label; }, 2000);
      }
    }
  }

  function initQuickFab() {
    const fab = document.getElementById("guideQuickFab");
    if (!fab) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const show = window.scrollY > 420;
      fab.classList.toggle("is-visible", show);
      fab.setAttribute("aria-hidden", show ? "false" : "true");
      fab.tabIndex = show ? 0 : -1;
    };
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  function buildSectionCard(section, index) {
    const card = el("article", "ng-card");
    card.id = section.id;
    card.dataset.section = section.id;

    const head = el("header", "ng-card-head");
    const num = el("span", "ng-num", String(index + 1).padStart(2, "0"));
    const headText = el("div", "ng-card-heading");
    append(headText, el("h3", null, section.title || ""), el("p", "ng-card-summary", section.summary || ""));
    append(head, num, headText);

    const body = el("div", "ng-card-body");
    (section.items || []).forEach((item) => {
      const block = el("div", "ng-item");
      if (item.title) block.appendChild(el("h4", null, item.title));
      if (item.text) block.appendChild(el("p", null, item.text));
      if (Array.isArray(item.steps) && item.steps.length) {
        const ol = el("ol", "ng-steps");
        item.steps.forEach((step) => ol.appendChild(el("li", null, step)));
        block.appendChild(ol);
      }
      if (Array.isArray(item.bullets) && item.bullets.length) {
        const ul = el("ul", "ng-bullets");
        item.bullets.forEach((bullet) => ul.appendChild(el("li", null, bullet)));
        block.appendChild(ul);
      }
      if (item.note) block.appendChild(el("p", "ng-note", item.note));
      body.appendChild(block);
    });

    const foot = el("footer", "ng-card-foot");
    const meta = el("div", "ng-card-meta");
    if (section.updated) meta.appendChild(el("span", "ng-meta-pill", "آخر تحديث: " + section.updated));
    if (section.source) meta.appendChild(el("span", "ng-meta-source", "المصدر: " + section.source));
    foot.appendChild(meta);

    const actions = el("div", "ng-card-actions");
    if (section.link && section.link.href) actions.appendChild(externalLink(section.link, "ng-card-link"));
    const copyBtn = el("button", "ng-copy-btn", "انسخ الإجابة");
    copyBtn.type = "button";
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(copySectionText(section));
      toast(ok ? "تم نسخ ملخص قسم «" + section.title + "»" : "تعذّر النسخ تلقائياً");
      if (ok) {
        copyBtn.textContent = "تم النسخ ✓";
        setTimeout(() => { copyBtn.textContent = "انسخ الإجابة"; }, 1800);
      }
    });
    actions.appendChild(copyBtn);
    foot.appendChild(actions);

    append(card, head, body, foot);
    return card;
  }

  function applySectionFilter() {
    const host = document.getElementById("guideSections");
    if (!host) return;
    const q = normalize(state.query);
    const cards = host.querySelectorAll(".ng-card");
    let visible = 0;

    cards.forEach((card) => {
      const id = card.dataset.section || "";
      const matchFilter = state.filter === "all" || state.filter === id;
      const matchQuery = !q || normalize(searchIndex.get(id) || "").includes(q);
      const show = matchFilter && matchQuery;
      card.hidden = !show;
      if (show) visible += 1;
    });

    const count = document.getElementById("guideCount");
    if (count) count.textContent = "يعرض " + visible + " من " + cards.length + " أقسام";
    const empty = document.getElementById("guideEmpty");
    if (empty) empty.hidden = visible !== 0;
    const reset = document.getElementById("guideReset");
    if (reset) reset.hidden = !(q || state.filter !== "all");
  }

  function renderSections() {
    const host = document.getElementById("guideSections");
    if (!host) return;

    const chipsHost = document.getElementById("guideChips");
    const chipButtons = [];

    function setFilter(id) {
      state.filter = id;
      chipButtons.forEach((btn) => {
        const on = btn.dataset.filter === id;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", String(on));
      });
      applySectionFilter();
    }

    if (chipsHost) {
      const allBtn = el("button", "ng-chip is-active", "الكل");
      allBtn.type = "button";
      allBtn.dataset.filter = "all";
      allBtn.setAttribute("aria-pressed", "true");
      allBtn.addEventListener("click", () => setFilter("all"));
      chipButtons.push(allBtn);
      chipsHost.replaceChildren(allBtn);

      sections.forEach((section) => {
        const btn = el("button", "ng-chip", section.short || section.title || "");
        btn.type = "button";
        btn.dataset.filter = section.id;
        btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", () => setFilter(section.id));
        chipButtons.push(btn);
        chipsHost.appendChild(btn);
      });
    }

    const frag = document.createDocumentFragment();
    sections.forEach((section, idx) => {
      searchIndex.set(section.id, sectionText(section));
      frag.appendChild(buildSectionCard(section, idx));
    });
    host.replaceChildren(frag);

    const search = document.getElementById("guideSearch");
    if (search) {
      search.addEventListener("input", () => {
        state.query = search.value || "";
        applySectionFilter();
      });
    }

    const reset = document.getElementById("guideReset");
    if (reset) {
      reset.addEventListener("click", () => {
        state.query = "";
        if (search) search.value = "";
        setFilter("all");
        if (search) search.focus();
      });
    }

    applySectionFilter();
  }

  /* ---------- 4) المصطلحات ---------- */
  function renderGlossary() {
    const host = document.getElementById("guideGlossary");
    if (!host) return;
    const dl = el("dl", "ng-glossary");
    glossary.forEach((entry) => {
      const item = el("div", "ng-glossary-item");
      append(item, el("dt", null, entry.term || ""), el("dd", null, entry.def || ""));
      dl.appendChild(item);
    });
    host.replaceChildren(dl);
  }

  /* ---------- 5) أنا في أي حالة؟ ---------- */
  function renderSituations() {
    const host = document.getElementById("guideSituations");
    if (!host) return;

    const layout = el("div", "ng-situation-layout");
    const list = el("div", "ng-situation-list");
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "اختر حالتك");
    const panel = el("div", "ng-situation-panel");
    panel.setAttribute("aria-live", "polite");
    panel.appendChild(el("p", "ng-situation-placeholder", "اختر حالتك من القائمة لعرض الإجراء المقترح."));

    const buttons = [];
    function select(situation) {
      buttons.forEach((btn) => {
        const on = btn.dataset.situation === situation.id;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", String(on));
      });
      const frag = document.createDocumentFragment();
      append(
        frag,
        el("span", "ng-kicker", "الإجراء المقترح"),
        el("h3", null, situation.q || ""),
        el("p", null, situation.a || "")
      );
      if (situation.href) {
        const a = el("a", "ng-inline-link", (situation.linkLabel || "اذهب للتفاصيل") + " ←");
        a.href = safeHref(situation.href);
        if (isExternal(a.href)) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        frag.appendChild(a);
      }
      panel.replaceChildren(frag);
    }

    situations.forEach((situation, idx) => {
      const btn = el("button", "ng-situation-btn");
      btn.type = "button";
      btn.dataset.situation = situation.id;
      btn.setAttribute("aria-pressed", "false");
      append(btn, el("span", "ng-situation-num", String(idx + 1).padStart(2, "0")), el("span", null, situation.q || ""));
      btn.addEventListener("click", () => select(situation));
      buttons.push(btn);
      list.appendChild(btn);
    });

    /* حالة افتراضية مفعّلة بدل لوحة فارغة */
    if (situations.length) select(situations[0]);

    append(layout, list, panel);
    host.replaceChildren(layout);
  }

  /* ---------- 6) الروابط الرسمية والتحذيرات ---------- */
  function renderLinks() {
    const host = document.getElementById("guideLinks");
    if (host) {
      const grid = el("div", "ng-links-grid");
      links.forEach((item) => {
        const a = el("a", "ng-link-card");
        a.href = safeHref(item.href);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        const copy = el("span", "ng-link-copy");
        append(copy, el("strong", null, item.title || ""), el("small", null, item.desc || ""));
        append(
          a,
          el("span", "ng-link-ico", "↗"),
          copy,
          el("span", "ng-link-url", item.display || item.href || "")
        );
        grid.appendChild(a);
      });
      host.replaceChildren(grid);
    }

    const warnHost = document.getElementById("guideWarnings");
    if (warnHost) {
      const box = el("div", "ng-warning");
      box.appendChild(el("strong", null, "تنبيهات مهمة قبل أن تتصرف"));
      const ul = el("ul");
      warnings.forEach((w) => ul.appendChild(el("li", null, w)));
      box.appendChild(ul);
      warnHost.replaceChildren(box);
    }
  }

  /* ---------- التشغيل ---------- */
  function init() {
    document.querySelectorAll("[data-guide-updated]").forEach((node) => {
      node.textContent = META.updatedLabel || "";
    });
    document.querySelectorAll("[data-guide-disclaimer]").forEach((node) => {
      node.textContent = META.disclaimer || "";
    });
    document.querySelectorAll("[data-guide-source]").forEach((node) => {
      node.textContent = META.sourceNote || "";
    });

    const counts = {
      statuses: statuses.length,
      schedules: schedules.length,
      services: sections.length,
      glossary: glossary.length
    };
    document.querySelectorAll("[data-guide-stat]").forEach((node) => {
      const value = counts[node.dataset.guideStat];
      if (value !== undefined) node.textContent = String(value);
    });

    const shareBtn = document.getElementById("guideShareBtn");
    if (shareBtn) shareBtn.addEventListener("click", shareGuide);

    document.querySelectorAll("[data-guide-status]").forEach(renderStatus);
    renderSchedules();
    renderSections();
    renderGlossary();
    renderSituations();
    renderLinks();
    initQuickFab();

    if (location.hash && location.hash.length > 1) {
      try {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      } catch (_) { /* تجاهل الهاش غير الصالح */ }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
