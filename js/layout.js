/* ============================================================
   NILEIN — LAYOUT 2026 (v72)
   طبقة الهيكل المشترك لكل الصفحات الإحدى عشرة:
   1) ترتيب الهيدر الموحّد وتحديد الصفحة الحالية
   2) شريط التعزية داخل التدفّق (فوق الهيدر بلا تداخل)
   3) تذييل موحّد للصفحات كلها + إزالة التذييلات القديمة
   4) ختم المصداقية في الجداول والإعلانات والدليل
   5) إزالة الإيموجي من عناصر الواجهة واستبداله بأيقونات SVG
   6) توحيد الأرقام إلى الأرقام الغربية (0-9)
   7) تصفية الأسئلة الشائعة في updates.html
   ============================================================ */
(() => {
  "use strict";

  window.__NILEIN_LAYOUT__ = "v72";

  const doc = document;
  const PAGE = (location.pathname.split("/").pop() || "index.html").toLowerCase() || "index.html";
  const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));

  /* ---------- أيقونات SVG محلية (Lucide-style) ---------- */
  const svg = (paths, extra) =>
    '<svg class="nx-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' +
    (extra || "") + ">" + paths + "</svg>";

  const ICONS = {
    book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19"/>'),
    bookOpen: svg('<path d="M12 6.5C10 4.8 7.6 4.2 4 4.4v13.8c3.6-.2 6 .4 8 2.1 2-1.7 4.4-2.3 8-2.1V4.4c-3.6-.2-6 .4-8 2.1Z"/><path d="M12 6.5v13.8"/>'),
    bell: svg('<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z"/><path d="M10 19a2 2 0 0 0 4 0"/>'),
    printer: svg('<path d="M7 8V3.5h10V8"/><rect x="4" y="8" width="16" height="8.5" rx="2"/><path d="M7 13.5h10V21H7Z"/>'),
    medal: svg('<circle cx="12" cy="14" r="5.5"/><path d="m8.5 9 -2-6h4l1.5 5 1.5-5h4l-2 6"/><path d="m12 11.6 .8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2Z"/>'),
    trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3"/><path d="M12 13v4M8.5 20h7M9.5 17h5v3h-5Z"/>'),
    target: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>'),
    calendar: svg('<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M4 10h16"/>'),
    flame: svg('<path d="M12 3s5 4.4 5 9.5A5 5 0 0 1 7 12.5C7 9 9.5 7.5 12 3Z"/><path d="M12 21a3 3 0 0 0 3-3c0-1.6-1.6-2.6-3-4.7-1.4 2.1-3 3.1-3 4.7a3 3 0 0 0 3 3Z"/>'),
    bolt: svg('<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12Z"/>'),
    sprout: svg('<path d="M12 21v-8"/><path d="M12 13c0-4 2.6-6.4 7-6.4 0 4.2-2.6 6.4-7 6.4Z"/><path d="M12 15c0-3.2-2-5.2-5.6-5.2 0 3.4 2 5.2 5.6 5.2Z"/>'),
    share: svg('<path d="M12 15V4"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 13v6.5h14V13"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>'),
    spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>'),
    shield: svg('<path d="M12 3 5 6v5c0 4.4 2.9 8.1 7 10 4.1-1.9 7-5.6 7-10V6Z"/><path d="m9 12 2.2 2.2 4.2-4.4"/>'),
    lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2.5"/>'),
    chat: svg('<path d="M5 5.5h14v10H10l-4.5 3.5v-3.5H5Z"/><path d="M8.5 9.5h7M8.5 12h4.5"/>'),
    heart: svg('<path d="M12 20s-7-4.3-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.7 12 20 12 20Z"/>')
  };

  const EMOJI_MAP = {
    "📘": ICONS.book,
    "🔔": ICONS.bell,
    "🖨": ICONS.printer,
    "🏅": ICONS.medal,
    "🏆": ICONS.trophy,
    "🎯": ICONS.target,
    "📅": ICONS.calendar,
    "🗓": ICONS.calendar,
    "🔥": ICONS.flame,
    "⚡": ICONS.bolt,
    "🌱": ICONS.sprout,
    "📤": ICONS.share,
    "🔗": ICONS.link,
    "💪": ICONS.shield,
    "📖": ICONS.bookOpen,
    "🥇": ICONS.trophy,
    "🥈": ICONS.medal,
    "🥉": ICONS.medal,
    "🔒": ICONS.lock,
    "💬": ICONS.chat,
    "🎉": ICONS.spark,
    "💚": ICONS.heart
  };
  const EMOJI_RE = new RegExp("(" + Object.keys(EMOJI_MAP).map((k) => k + "\uFE0F?").join("|") + ")", "u");

  /* ---------- 1) الهيدر الموحّد ---------- */
  const NAV_ORDER = [
    "index.html", "guide.html", "years.html", "library.html", "updates.html",
    "contribute.html", "about.html", "students.html", "challenge.html", "wall.html"
  ];

  function normalizeHeader() {
    const nav = doc.getElementById("navLinks");
    if (!nav) return;
    const links = Array.prototype.slice.call(nav.querySelectorAll(":scope > a"));
    const rank = (a) => {
      const href = (a.getAttribute("href") || "").split("#")[0].split("?")[0].replace(/^\.?\//, "");
      const i = NAV_ORDER.indexOf(href);
      return i === -1 ? 99 : i;
    };
    links
      .map((a, i) => ({ a, i, r: rank(a) }))
      .sort((x, y) => (x.r - y.r) || (x.i - y.i))
      .forEach((o) => nav.appendChild(o.a));
    links.forEach((a) => {
      const target = (a.getAttribute("href") || "").split("#")[0].split("?")[0].replace(/^\.?\//, "");
      const isCurrent = target === PAGE;
      if (isCurrent) {
        a.setAttribute("aria-current", "page");
        a.classList.add("is-current");
      } else {
        a.removeAttribute("aria-current");
        a.classList.remove("is-current");
      }
    });
  }

  /* ---------- 2) شريط التعزية داخل التدفّق ---------- */
  function normalizeMemorial() {
    const banner = doc.getElementById("memorialBanner");
    const header = doc.querySelector("header.site-header");
    if (!banner) return;
    if (header && banner.parentNode && (banner.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      header.parentNode.insertBefore(banner, header);
    }
  }

  /* ---------- 3) التذييل الموحّد ---------- */
  const FOOTER_LINKS = [
    ["index.html", "الرئيسية"],
    ["guide.html", "دليل الطالب"],
    ["years.html", "السنوات الدراسية"],
    ["library.html", "المكتبة"],
    ["updates.html", "التحديثات والأسئلة"],
    ["college.html", "كلية التجارة"],
    ["students.html", "ركن الطلاب"],
    ["challenge.html", "تحدي المحاسب"],
    ["wall.html", "جدار الدفعة"],
    ["contribute.html", "ساهم معنا"],
    ["about.html", "عن المنصة"],
    ["admin.html", "الإدارة"]
  ];

  function buildFooter() {
    const footer = doc.createElement("footer");
    footer.className = "site-footer";
    footer.id = "footer";
    footer.setAttribute("role", "contentinfo");
    footer.innerHTML =
      '<div class="container footer-unified">' +
        '<div class="footer-brand-block">' +
          '<div class="footer-brand-line"><strong>محاسبة النيلين</strong><small>كلية التجارة · جامعة النيلين</small></div>' +
          '<p class="footer-tagline">مبادرة طالبية مستقلة — قسم المحاسبة، الدفعة 33 · جامعة النيلين</p>' +
        "</div>" +
        '<nav class="footer-links" aria-label="روابط التذييل">' +
          FOOTER_LINKS.map((it) => '<a href="' + esc(it[0]) + '">' + esc(it[1]) + "</a>").join("") +
        "</nav>" +
      "</div>" +
      '<div class="container footer-bottom">' +
        '<span>© <span id="yearNow">' + new Date().getFullYear() + "</span> محاسبة النيلين — مبادرة طالبية مستقلة</span>" +
        "<span>المعلومات الإدارية مرجعها إعلانات الكلية والدفعة وقابلة للتغيير.</span>" +
      "</div>";
    return footer;
  }

  function mountUnifiedFooter() {
    /* إزالة أنماط الضغط القديمة التي كانت تحقن <style> للتذييل */
    ["nilein-compact-footer-override", "nilein-three-tier-footer-style"].forEach((id) => {
      const st = doc.getElementById(id);
      if (st) st.remove();
    });
    const unified = buildFooter();
    const holder = doc.querySelector("[data-shell-footer]");
    /* إزالة كل التذييلات القديمة */
    doc.querySelectorAll("footer.site-footer, #footer, footer#nileinFooter3Tier").forEach((f) => {
      if (f.parentNode) f.parentNode.removeChild(f);
    });
    doc.querySelectorAll('[data-shell-footer]').forEach((h) => { h.innerHTML = ""; });
    if (holder) {
      holder.appendChild(unified);
    } else {
      const main = doc.querySelector("main");
      if (main && main.parentNode) main.parentNode.insertBefore(unified, main.nextSibling);
      else doc.body.appendChild(unified);
    }
    /* التذييل القديم ثلاثي المستويات قد يُبنى لاحقاً */
    const oldYear = doc.getElementById("yearNow");
    if (oldYear) oldYear.textContent = String(new Date().getFullYear());
  }

  /* ---------- 4) ختم المصداقية ---------- */
  function stampHtml(extra) {
    return (
      '<span class="verified-stamp">' + ICONS.shield +
      "<span>موثّق من المصدر</span><small>" + esc(extra || "آخر تحديث: 21 ديسمبر 2026") + "</small></span>"
    );
  }

  function addStampNear(anchor, placement, extra) {
    if (!anchor) return;
    const sec = anchor.closest("section, .college-block, article, .ng-status") || anchor.parentElement;
    if (!sec || sec.querySelector(":scope > .verified-stamp, .section-heading .verified-stamp")) return;
    const holder = doc.createElement("div");
    holder.className = "verified-stamp-wrap";
    holder.insertAdjacentHTML("beforeend", stampHtml(extra));
    if (placement === "heading") {
      const headInner = sec.querySelector(":scope > .section-heading > div, :scope > .section-heading");
      if (headInner) { headInner.appendChild(holder); return; }
    }
    if (anchor.insertAdjacentElement) anchor.insertAdjacentElement("afterend", holder);
    else sec.appendChild(holder);
  }

  function addStamps() {
    if (PAGE === "guide.html") {
      addStampNear(doc.getElementById("guideSchedules"), "before");
      addStampNear(doc.getElementById("guideLinks"), "before");
      addStampNear(doc.getElementById("guideSituations"), "before", "المصدر: إعلانات الكلية والدفعة");
    } else if (PAGE === "updates.html") {
      addStampNear(doc.getElementById("announcementsSection"), "heading", "المصدر: إعلانات الدفعة");
      addStampNear(doc.getElementById("faqList"), "before", "إجابات تجميعية من إعلانات الدفعة");
    } else if (PAGE === "college.html") {
      const contact = doc.querySelector(".college-contact-table");
      addStampNear(contact, "before", "المصدر: الموقع الرسمي للجامعة");
    } else if (PAGE === "library.html") {
      addStampNear(doc.getElementById("library"), "before", "الملفات مرفوعة من الطلاب ومشرفي الدفعة");
    }
  }

  /* ---------- 5) الإيموجي → SVG ---------- */
  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest("script,style,textarea,code,pre,[contenteditable='true'],[data-keep-emoji]")) return true;
    /* منشورات جدار الدفعة تُبقي إيموجي الطلاب كما هي */
    if (el.closest(".nx-wall-card figcaption, .nx-wall-caption, .nx-post")) return true;
    return false;
  }

  function emojiToSvg(node) {
    const value = node.nodeValue;
    if (!value || !EMOJI_RE.test(value)) return;
    const frag = doc.createDocumentFragment();
    const parts = value.split(EMOJI_RE);
    parts.forEach((part) => {
      if (!part) return;
      const bare = part.replace(/\uFE0F/g, "");
      if (EMOJI_MAP[bare]) {
        const span = doc.createElement("span");
        span.className = "nx-ico";
        span.setAttribute("aria-hidden", "true");
        span.insertAdjacentHTML("beforeend", EMOJI_MAP[bare]);
        frag.appendChild(span);
      } else {
        frag.appendChild(doc.createTextNode(part));
      }
    });
    node.parentNode.replaceChild(frag, node);
  }

  function walkEmoji(root) {
    if (!root) return;
    const startEl = root.nodeType === 1 ? root : root.parentElement;
    if (!startEl || isExcluded(startEl)) return;
    const walker = doc.createTreeWalker(startEl, NodeFilter.SHOW_TEXT, null);
    const targets = [];
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && EMOJI_RE.test(n.nodeValue) && !isExcluded(n.parentElement)) targets.push(n);
    }
    targets.forEach(emojiToSvg);
  }

  /* ---------- 6) الأرقام الغربية ---------- */
  const DIGITS = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9" };
  const DIGIT_RE = /[٠-٩۰-۹]/;

  function fixDigitsNode(node) {
    const v = node.nodeValue;
    if (!v || !DIGIT_RE.test(v)) return;
    const out = v.replace(/[٠-٩۰-۹]/g, (d) => DIGITS[d] || d);
    if (out !== v) node.nodeValue = out;
  }

  function walkDigits(root) {
    if (!root) return;
    const startEl = root.nodeType === 1 ? root : root.parentElement;
    if (!startEl || startEl.closest("script,style,textarea,input,option")) return;
    const walker = doc.createTreeWalker(startEl, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && DIGIT_RE.test(n.nodeValue)) fixDigitsNode(n);
    }
  }

  /* ---------- مراقبة العناصر الديناميكية (الأسئلة، الإعلانات، الشارات) ---------- */
  function observeDynamic() {
    if (!("MutationObserver" in window) || !doc.body) return;
    let queue = [];
    let timer = null;
    const flush = () => {
      timer = null;
      const items = queue.splice(0, 60);
      items.forEach((node) => {
        if (!node || !node.isConnected) return;
        if (node.nodeType === 3) {
          if (!isExcluded(node.parentElement)) {
            if (DIGIT_RE.test(node.nodeValue || "")) fixDigitsNode(node);
            if (EMOJI_RE.test(node.nodeValue || "")) emojiToSvg(node);
          }
        } else if (node.nodeType === 1) {
          walkDigits(node);
          walkEmoji(node);
        }
      });
      if (queue.length && !timer) timer = setTimeout(flush, 60);
    };
    const push = (node) => {
      if (!node) return;
      queue.push(node);
      if (!timer) timer = setTimeout(flush, 60);
    };
    const mo = new MutationObserver((muts) => {
      muts.forEach((m) => {
        if (m.type === "childList") {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === 1 || n.nodeType === 3) push(n);
          });
        } else if (m.type === "characterData") {
          push(m.target);
        }
      });
    });
    mo.observe(doc.body, { childList: true, subtree: true, characterData: true });
  }

  /* ---------- 7) تصفية الأسئلة الشائعة ---------- */
  function faqFilter() {
    const sec = doc.getElementById("faqsSection");
    const list = doc.getElementById("faqList");
    if (!sec || !list) return;
    if (doc.getElementById("faqFilter")) return;
    const head = sec.querySelector(".section-heading");
    const tools = doc.createElement("div");
    tools.className = "faq-tools";
    tools.innerHTML =
      '<label class="faq-search"><span class="sr-only">ابحث في الأسئلة الشائعة</span>' +
      '<input type="search" id="faqFilter" placeholder="ابحث في الأسئلة الشائعة..." autocomplete="off" spellcheck="false">' +
      "</label>" +
      '<span class="faq-filter-count" id="faqFilterCount" aria-live="polite"></span>';
    (head ? head.parentNode : sec).insertBefore(tools, head ? head.nextSibling : sec.firstChild);
    const input = tools.querySelector("#faqFilter");
    const count = tools.querySelector("#faqFilterCount");
    const norm = (v) => String(v || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[\u064B-\u065F]/g, "").toLowerCase().trim();
    function apply() {
      const q = norm(input.value);
      const items = list.querySelectorAll("details");
      let shown = 0;
      items.forEach((d) => {
        const hit = !q || norm(d.textContent).indexOf(q) !== -1;
        d.hidden = !hit;
        if (hit) shown += 1;
      });
      if (count) count.textContent = items.length ? shown + " من " + items.length + " سؤال" : "";
    }
    input.addEventListener("input", apply);
    if ("MutationObserver" in window) {
      let t = null;
      new MutationObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => { apply(); walkDigits(list); walkEmoji(list); }, 120);
      }).observe(list, { childList: true, subtree: true });
    }
    apply();
  }

  /* ---------- 7ب) طيّ أقسام الدليل على الهاتف ---------- */
  function guideAccordion() {
    const host = doc.getElementById("guideSections");
    if (!host) return;
    const mq = window.matchMedia ? window.matchMedia("(max-width: 760px)") : null;
    const search = doc.getElementById("guideSearch");
    const chevron = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    function decorate() {
      host.querySelectorAll(".ng-card").forEach((card) => {
        if (card.querySelector(".ng-acc-btn")) return;
        const head = card.querySelector(".ng-card-head");
        if (!head) return;
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.className = "ng-acc-btn";
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", "إظهار تفاصيل القسم");
        btn.insertAdjacentHTML("beforeend", chevron);
        btn.addEventListener("click", () => {
          const open = card.classList.toggle("is-open");
          btn.setAttribute("aria-expanded", open ? "true" : "false");
          sync();
        });
        head.appendChild(btn);
      });
    }
    function sync() {
      const mobile = !!(mq && mq.matches);
      const searching = !!(search && search.value && search.value.trim());
      host.querySelectorAll(".ng-card").forEach((card) => {
        const body = card.querySelector(".ng-card-body");
        const foot = card.querySelector(".ng-card-foot");
        const btn = card.querySelector(".ng-acc-btn");
        if (!body || !btn) return;
        if (!mobile) {
          body.hidden = false;
          if (foot) foot.hidden = false;
          btn.hidden = true;
          return;
        }
        btn.hidden = false;
        const open = card.classList.contains("is-open") || searching;
        body.hidden = !open;
        if (foot) foot.hidden = !open;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.classList.toggle("is-open", open);
      });
    }
    if (mq && mq.addEventListener) mq.addEventListener("change", sync);
    if (search) search.addEventListener("input", () => setTimeout(sync, 30));
    const chips = doc.getElementById("guideChips");
    if (chips) chips.addEventListener("click", () => setTimeout(sync, 30));
    if ("MutationObserver" in window) {
      new MutationObserver(() => { decorate(); sync(); }).observe(host, { childList: true });
    }
    decorate();
    sync();
  }

  /* ---------- 8) روابط سريعة: إزالة الإيموجي من زر دليل الطالب العائم ---------- */
  function normalizeChrome() {
    const fab = doc.getElementById("guideQuickFab");
    if (fab) {
      fab.setAttribute("aria-hidden", "false");
      fab.setAttribute("tabindex", "0");
    }
    /* نص البحث على الهاتف بدون اختصار لوحة المفاتيح */
    const search = doc.getElementById("searchInput");
    if (search && window.matchMedia && window.matchMedia("(max-width: 760px)").matches) {
      search.setAttribute("placeholder", "ابحث عن مادة أو ملف...");
    }
  }

  /* ---------- تشغيل ---------- */
  function init() {
    normalizeHeader();
    normalizeMemorial();
    mountUnifiedFooter();
    addStamps();
    normalizeChrome();
    faqFilter();
    guideAccordion();
    walkEmoji(doc.body);
    walkDigits(doc.body);
    observeDynamic();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init, { once: true });
  else init();

  /* إعادة فرض التذييل الموحّد لو حاولت طبقة قديمة استبداله */
  window.addEventListener("load", () => {
    setTimeout(() => {
      const f = doc.getElementById("footer");
      if (!f || !f.classList.contains("site-footer") || !f.querySelector(".footer-unified")) mountUnifiedFooter();
      const oldStyle = doc.getElementById("nilein-compact-footer-override");
      if (oldStyle) oldStyle.remove();
      const oldStyle2 = doc.getElementById("nilein-three-tier-footer-style");
      if (oldStyle2) oldStyle2.remove();
    }, 1800);
  });

  window.NileinLayout = { version: "v72", page: PAGE, icons: ICONS, reduceMotion: reduceMotion };
})();
