/* ============================================================
   NILEIN — صفحة التحديثات (v54)
   الإعلانات والتنبيهات + الأسئلة الشائعة (Supabase + بدائل ثابتة).
   بريف الأسبوع يُدار عبر js/brief.js المستقل.
   ============================================================ */
(() => {
  "use strict";

  const safeEsc = (v) =>
    String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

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

  let sb = window.supabaseClient || window._supabase || null;
  try {
    if (!sb && window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      sb = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
      window.supabaseClient = window._supabase = sb;
    }
  } catch (_) { sb = null; }

  function scrollToHashIfNeeded() {
    const hash = String(window.location.hash || "").toLowerCase();
    if (!hash || hash === "#top" || hash === "#home") return;
    const target = document.getElementById(hash.slice(1));
    if (!target || target.hidden) return;
    const rect = target.getBoundingClientRect();
    if (rect.top >= -12 && rect.top <= 180) return;
    setTimeout(() => {
      if (!target.hidden) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  }

  /* ---------- الإعلانات والتنبيهات ---------- */
  const PRIORITY_LABELS = { normal: "عادي", important: "مهم", urgent: "عاجل" };
  const priorityBadge = (value) => {
    const key = String(value || "normal").toLowerCase();
    if (key === "normal" || !PRIORITY_LABELS[key]) return "";
    return `<span class="priority-badge ${safeEsc(key)}">${PRIORITY_LABELS[key]}</span>`;
  };

  async function loadAnnouncements() {
    const grid = document.getElementById("announcementsGrid");
    const sec = document.getElementById("announcementsSection");
    const chip = document.getElementById("announcementsChip");
    if (!grid || !sb) return;

    try {
      const { data: anns, error } = await sb
        .from("announcements")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(6);

      const list = (!error && Array.isArray(anns))
        ? anns.filter((a) => String(a?.status || "published").toLowerCase() === "published")
        : [];

      if (list.length > 0) {
        if (sec) { sec.hidden = false; sec.dataset.empty = "false"; }
        if (chip) chip.textContent = `${list.length} إعلانات نشطة`;
        grid.innerHTML = list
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
        scrollToHashIfNeeded();
      } else {
        grid.innerHTML = "";
        if (sec) { sec.hidden = true; sec.dataset.empty = "true"; }
      }
    } catch (_) { /* صامت: يبقى القسم مخفياً */ }
  }

  /* ---------- الأسئلة الشائعة ---------- */
  function renderFaqs(list) {
    const faqList = document.getElementById("faqList");
    const faqSec = document.getElementById("faqsSection") || document.getElementById("faqSection");
    const faqChip = document.getElementById("faqsCountChip");
    if (!faqList) return;

    if (list.length > 0) {
      if (faqSec) { faqSec.hidden = false; faqSec.dataset.empty = "false"; }
      if (faqChip) faqChip.textContent = `${list.length} أسئلة`;
      faqList.innerHTML = list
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
      faqList.innerHTML = "";
      if (faqSec) { faqSec.hidden = true; faqSec.dataset.empty = "true"; }
    }
  }

  async function loadFaqs() {
    const merged = new Map();
    DEFAULT_FAQS.forEach((f) => merged.set(f.q, { question: f.q, answer: f.a }));
    renderFaqs([...merged.values()]);

    if (!sb) return;
    try {
      let { data: faqs, error } = await sb
        .from("faqs")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: true })
        .limit(20);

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

      const published = (Array.isArray(faqs) ? faqs : [])
        .filter((f) => {
          const hasStatusField = Object.prototype.hasOwnProperty.call(f || {}, "status") && f.status != null && String(f.status).trim() !== "";
          const isPub = !hasStatusField || String(f.status).trim().toLowerCase() === "published";
          const q = String(f?.question || "").trim();
          const a = String(f?.answer || "").trim();
          return isPub && Boolean(q) && Boolean(a);
        })
        .map((f) => ({ question: String(f.question).trim(), answer: String(f.answer).trim() }));

      const finalMap = new Map();
      published.forEach((f) => finalMap.set(f.question, f));
      merged.forEach((f, q) => { if (!finalMap.has(q)) finalMap.set(q, f); });
      renderFaqs([...finalMap.values()]);
      document.dispatchEvent(new CustomEvent("nilein:sections-updated"));
      scrollToHashIfNeeded();
    } catch (_) { /* تبقى الأسئلة الافتراضية ظاهرة */ }
  }

  function init() {
    loadAnnouncements();
    loadFaqs();
    window.addEventListener("hashchange", scrollToHashIfNeeded);
    setTimeout(scrollToHashIfNeeded, 400);
    setTimeout(scrollToHashIfNeeded, 1200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
