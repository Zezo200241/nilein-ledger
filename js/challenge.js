/* ============================================================
   NILEIN — تحدي المحاسب (v1)
   لعبة خمسة أسئلة عشوائية، 15 ثانية للسؤال، ولوحة متصدرين.
   النتائج تُسجَّل في quiz_scores (إدراج عام، قراءة عامة).
   ============================================================ */
(() => {
  "use strict";

  const section = document.getElementById("challenge");
  if (!section) return;

  const startBtn = document.getElementById("quizStartBtn");
  const introEl = document.getElementById("quizIntro");
  const playEl = document.getElementById("quizPlay");
  const resultEl = document.getElementById("quizResult");
  const questionEl = document.getElementById("quizQuestion");
  const optionsEl = document.getElementById("quizOptions");
  const feedbackEl = document.getElementById("quizFeedback");
  const nextBtn = document.getElementById("quizNextBtn");
  const stepEl = document.getElementById("quizStep");
  const scoreEl = document.getElementById("quizScore");
  const timerEl = document.getElementById("quizTimer");
  const finalScoreEl = document.getElementById("quizFinalScore");
  const resultTextEl = document.getElementById("quizResultText");
  const saveForm = document.getElementById("quizSaveForm");
  const nameInput = document.getElementById("quizName");
  const saveBtn = document.getElementById("quizSaveBtn");
  const againBtn = document.getElementById("quizAgainBtn");
  const boardEl = document.getElementById("quizBoard");
  const tabsEl = document.getElementById("quizTabs");
  const bestChip = document.getElementById("challengeBest");

  const ROUND = 5;
  const LEVELS = [
    { id: "easy", label: "سهلة", seconds: 20 },
    { id: "mid", label: "متوسطة", seconds: 15 },
    { id: "hard", label: "صعبة", seconds: 12 }
  ];
  const DEFAULT_LEVEL = "mid";
  const BEST_KEY = "nilein_quiz_best_v1";

  let db = null;
  try {
    if (window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
    }
  } catch (_) { db = null; }

  const RAW_BANK = [
    { q: "ما المعادلة الأساسية للمحاسبة؟", o: ["الأصول = الخصوم + حقوق الملكية", "الأصول = الإيرادات − المصروفات", "الخصوم = الأصول + حقوق الملكية", "حقوق الملكية = الأصول + الخصوم"], a: 0 },
    { q: "ماذا يعني القيد المزدوج؟", o: ["كل عملية تؤثر على حسابين على الأقل", "تسجيل كل عملية مرتين في نفس الحساب", "قيد يُكتب بالقلم الرصاص ثم يُراجع", "قيد يخص الدائن والمدين فقط"], a: 0 },
    { q: "أي قائمة تعرض نتيجة أعمال المنشأة خلال الفترة؟", o: ["قائمة الدخل", "قائمة المركز المالي", "قائمة التدفقات النقدية", "الميزان المراجعة"], a: 0 },
    { q: "الإهلاك هو…", o: ["توزيع تكلفة الأصل الثابت على عمره الإنتاجي", "انخفاض قيمة المخزون في السوق", "خصم يمنحه المورد للمشتري", "مصروف يدفع نقداً كل شهر"], a: 0 },
    { q: "أي مما يلي يُعد أصلاً متداولاً؟", o: ["المخزون", "المباني", "الأراضي", "السيارات المستخدمة في النشاط"], a: 0 },
    { q: "الرصيد المدين يزيد في…", o: ["الأصول والمصروفات", "الخصوم والإيرادات", "حقوق الملكية فقط", "الخصوم فقط"], a: 0 },
    { q: "المعيار الدولي IFRS 15 يخص…", o: ["الإيرادات من العقود مع العملاء", "عقود الإيجار", "الأدوات المالية", "المخزون"], a: 0 },
    { q: "ما هو الميزان المراجعة؟", o: ["قائمة بأرصدة الحسابات للتأكد من توازن القيود", "قائمة الأرباح والخسائر", "تقرير المراجع الخارجي", "كشف حساب البنك"], a: 0 },
    { q: "صافي الربح يُحسب كالتالي:", o: ["الإيرادات − المصروفات", "الأصول − الخصوم", "الإيرادات + المصروفات", "المبيعات − المخزون"], a: 0 },
    { q: "ضريبة القيمة المضافة تُصنَّف كـ…", o: ["ضريبة غير مباشرة على الاستهلاك", "ضريبة مباشرة على الدخل", "رسم جمركي على الصادرات", "اشتراك اختياري"], a: 0 },
    { q: "رأس المال العامل =", o: ["الأصول المتداولة − الخصوم المتداولة", "الأصول الثابتة − الإهلاك", "حقوق الملكية − الخصوم", "الإيرادات − تكلفة البضاعة"], a: 0 },
    { q: "أي بند يظهر في قائمة المركز المالي؟", o: ["المخزون", "الإيرادات", "المصروفات", "تكلفة البضاعة المباعة"], a: 0 },
    { q: "مبدأ الاستحقاق يعني…", o: ["تسجيل الإيراد عند تحققه لا عند تحصيله", "تسجيل كل شيء عند الدفع النقدي فقط", "تأجيل تسجيل المصروفات للعام القادم", "تسجيل الإيراد عند التحصيل فقط"], a: 0 },
    { q: "الهدف الأساسي من المراجعة الخارجية هو…", o: ["إبداء رأي محايد في القوائم المالية", "إعداد القيود اليومية للشركة", "تحصيل ديون العملاء", "إدارة مخزون الشركة"], a: 0 },
    { q: "معيار IFRS 16 يخص…", o: ["عقود الإيجار", "الإيرادات", "الأدوات المالية", "الأصول غير الملموسة"], a: 0 },
    { q: "شراء أصل نقداً يؤثر على…", o: ["زيادة أصل ونقص النقد، دون تغيير مجموع الأصول", "زيادة الأصول والخصوم معاً", "زيادة حقوق الملكية فقط", "نقص الأصول والخصوم معاً"], a: 0 },
    { q: "حقوق الملكية تساوي…", o: ["الأصول − الخصوم", "الأصول + الخصوم", "الإيرادات − المصروفات + النقد", "الخصوم − الأصول"], a: 0 },
    { q: "أول خطوة في الدورة المحاسبية هي…", o: ["تسجيل القيود في دفتر اليومية", "إعداد قائمة الدخل", "ترحيل القيود للأستاذ", "إعداد الميزان المراجعة"], a: 0 },
    { q: "الخصم التجاري هو…", o: ["خصم يمنحه البائع للمشتري عند الشراء", "خصم يمنحه البنك على القروض", "غرامة تأخير سداد", "ضريبة على المبيعات"], a: 0 },
    { q: "الرقابة الداخلية تهدف إلى…", o: ["حماية الأصول وضبط دقة السجلات", "زيادة المبيعات فقط", "تقليل عدد الموظفين", "إلغاء المراجعة الخارجية"], a: 0 },
    { q: "تكلفة البضاعة المباعة =", o: ["مخزون بداية + مشتريات − مخزون نهاية", "مخزون بداية − مشتريات + مخزون نهاية", "المبيعات − المصروفات", "المشتريات + الإيرادات"], a: 0 },
    { q: "معيار IFRS 18 المقرر تطبيقه 2027 يخص…", o: ["عرض القوائم المالية", "المخزون", "عقود الإيجار", "الزراعة"], a: 0 },
    { q: "أي مما يلي أصل ثابت؟", o: ["الأراضي والمباني", "النقد في الصندوق", "أوراق القبض", "المخزون"], a: 0 },
    { q: "القوائم المالية الأساسية هي…", o: ["المركز المالي والدخل وحقوق الملكية والتدفقات النقدية", "الدخل والميزان المراجعة فقط", "المركز المالي والتدفقات فقط", "الدخل والمخزون والبنك"], a: 0 },
    { q: "السيولة تعني…", o: ["القدرة على سداد الالتزامات قصيرة الأجل", "القدرة على زيادة المبيعات", "قيمة الأصول الثابتة", "نسبة الأرباح المحتجزة"], a: 0 },
    { q: "هامش صافي الربح =", o: ["صافي الربح ÷ الإيرادات", "الإيرادات ÷ الأصول", "الخصوم ÷ الأصول", "المصروفات ÷ الإيرادات"], a: 0 },
    { q: "دفتر الأستاذ يُستخدم لـ…", o: ["تجميع القيود حسب كل حساب", "تسجيل العمليات بترتيب زمني", "إعداد كشف الرواتب", "مطابقة كشف البنك"], a: 0 },
    { q: "تسوية البنك تعني…", o: ["مطابقة رصيد دفاتر المنشأة مع كشف البنك", "فتح حساب بنكي جديد", "تحويل الأرباح للبنك", "إغلاق الحساب البنكي"], a: 0 },
    { q: "الاحتياطي القانوني هو…", o: ["جزء من الأرباح يُحتفظ به وفق القانون", "قرض من البنك المركزي", "ضريبة على الأرباح", "مصروف مستحق"], a: 0 },
    { q: "أي مما يلي يُعد مصروفاً؟", o: ["الرواتب والأجور", "النقد في الصندوق", "المخزون", "رأس المال"], a: 0 },
    { q: "معيار IFRS 9 يخص…", o: ["الأدوات المالية", "الإيرادات", "المخزون", "الأصول الثابتة"], a: 0 },
    { q: "المخصص في المحاسبة هو…", o: ["التزام محتمل غير مؤكد المبلغ أو التوقيت", "أصل غير ملموس", "إيراد مؤجل", "خصم نقدي"], a: 0 },
    { q: "ما هي الأصول؟", o: ["ما يملكه المنشأة من حقوق ملكية ملموسة أو غير ملموسة", "الإيرادات المتوقعة من العميل", "المصروفات المخططة", "خطة التطوير"], a: 0, d: "easy" },
    { q: "ما هي الخصوم؟", o: ["أصول مخصومة لتقاس من قبل المنشأة", "أصول نقدية", "إيرادات مؤجلة", "المخزون"], a: 0, d: "easy" },
    { q: "ما الفرق بين الدين المستحق والدين المطلوب؟", o: ["مختلفان في التواريخ", "متطابقان دائماً", "شيء واحد فقط", "لا فرق بينهما"], a: 0, d: "easy" },
    { q: "ما هي قائمة الأصول؟", o: ["قائمة بكل الأصول الموجودة", "قائمة بالمخزون فقط", "قائمة بالخصوم", "قائمة بالإيرادات"], a: 0, d: "easy" },
    { q: "ما هو الالتزام؟", o: ["التزام ناتج عن عمل المنشأة", "التزام ناتج عن عمل الغير", "التزام ناتج عن التطوير", "التزام ناتج عن الإيراد"], a: 0, d: "easy" },
    { q: "ما هو الإيراد؟", o: ["زيادة الأصول نتيجة إتمام عمل", "نقص الأصول نتيجة إتمام عمل", "زيادة المخزون", "نقص الخصوم"], a: 0, d: "easy" },
    { q: "كيف يُحسب الأرباح قبل إعداد القوائم المالية؟", o: ["الإيرادات − المصروفات − الضرائب", "الإيرادات + المصروفات", "الإيرادات − الضرائب فقط", "المبيعات − تكلفة البضاعة"], a: 0, d: "mid" },
    { q: "ما هو الاحتياطي القانوني؟", o: ["جزء من الأرباح محفوظ وفق القانون", "خصم ضريبي مؤجل", "إيراد مؤجل", "مخزون مؤقت"], a: 0, d: "mid" },
    { q: "ما هي معايير اتخاذ القرار المالي؟", o: ["الربحية والعائدية والسيولة", "السيولة فقط", "الربحية فقط", "العائدية فقط"], a: 0, d: "mid" },
    { q: "كيف يُحسب صافي الربح وفق المعايير الدولية IAS 18؟", o: ["الإيرادات المستحقة − المصروفات المحددة", "الإيرادات المحققة فقط", "المبيعات − التكاليف فقط", "الإيرادات − المصروفات دون ضرائب"], a: 0, d: "hard" },
    { q: "ما الفرق بين المعيارين IAS 15 و IAS 16 في الإيرادات والأصول؟", o: ["الفارق في تعريف الإيراد والأصل", "لا فرق بينهما", "فرق في الضرائب فقط", "فرق في المخزون فقط"], a: 0, d: "hard" },
    { q: "ما المقصود بمبدأ التوحيد المحاسبي؟", o: ["توحيد طريقة التسجيل والعرض", "توحيد الضرائب فقط", "توحيد التدقيق فقط", "توحيد الجهات فقط"], a: 0, d: "hard" },
    { q: "ما الفرق بين التكلفة التشغيلية والتكلفة التجهيزية؟", o: ["إنتاجية مقابل تشغيلية", "جانبان ماليان", "لا فرق", "تشغيلية فقط"], a: 0, d: "hard" },
    { q: "ما هي فكرة إدارة التدفقات النقدية في التخطيط المالي؟", o: ["تحقيق توازن بين التدفقات الداخلية والخارجية", "زيادة الإيرادات فقط", "تقليل المصروفات فقط", "زيادة الأصول فقط"], a: 0, d: "hard" },
  ];
  const BANK = RAW_BANK.map((q) => ({ ...q, d: q.d || "mid" }));

  let queue = [];
  let index = 0;
  let score = 0;
  let answered = false;
  let currentLevel = DEFAULT_LEVEL;
  let timerId = null;
  let left = LEVEL_SECONDS(DEFAULT_LEVEL);
  let saved = false;
  let period = "week";

  const esc = (s) => String(s == null ? "" : s);
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function bestScore() {
    try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch (_) { return 0; }
  }
  function paintBest() {
    const b = bestScore();
    if (bestChip) bestChip.textContent = b > 0 ? "أفضل نتيجة: " + b + " / " + ROUND : "أفضل نتيجة: —";
  }

  function setBar() {
    if (stepEl) stepEl.textContent = "سؤال " + Math.min(index + 1, ROUND) + " من " + ROUND;
    if (scoreEl) scoreEl.textContent = score + " / " + ROUND;
  }

  function LEVEL_SECONDS(id) { const l = LEVELS.find((x) => x.id === id) || LEVELS[1]; return l.seconds; }
  function LEVEL_LABEL(id) { const l = LEVELS.find((x) => x.id === id) || LEVELS[1]; return l.label; }

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
    if (timerEl) timerEl.classList.remove("is-low");
  }

  function startTimer() {
    stopTimer();
    left = LEVEL_SECONDS(currentLevel);
    if (timerEl) { timerEl.hidden = false; timerEl.textContent = String(left); }
    timerId = setInterval(() => {
      left -= 1;
      if (timerEl) {
        timerEl.textContent = String(Math.max(left, 0));
        timerEl.classList.toggle("is-low", left <= 5);
      }
      if (left <= 0) {
        stopTimer();
        revealAnswer(-1);
      }
    }, 1000);
  }

  function paintQuestion() {
    const item = queue[index];
    answered = false;
    if (!item) return finish();
    if (questionEl) questionEl.textContent = item.q;
    if (feedbackEl) { feedbackEl.hidden = true; feedbackEl.textContent = ""; feedbackEl.classList.remove("is-bad"); }
    if (nextBtn) nextBtn.hidden = true;
    if (optionsEl) {
      optionsEl.innerHTML = "";
      item.o.forEach((text, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nx-quiz-option";
        btn.textContent = text;
        btn.addEventListener("click", () => revealAnswer(i));
        optionsEl.appendChild(btn);
      });
    }
    setBar();
    startTimer();
  }

  function revealAnswer(picked) {
    if (answered) return;
    answered = true;
    stopTimer();
    const item = queue[index];
    const correct = item.a;
    const buttons = optionsEl ? Array.from(optionsEl.querySelectorAll("button")) : [];
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === correct) b.classList.add("is-correct");
      else if (i === picked) b.classList.add("is-wrong");
      else b.classList.add("is-dim");
    });
    const isRight = picked === correct;
    if (isRight) score += 1;
    if (scoreEl) scoreEl.textContent = score + " / " + ROUND;
    if (feedbackEl) {
      feedbackEl.hidden = false;
      feedbackEl.classList.toggle("is-bad", !isRight);
      if (picked === -1) feedbackEl.textContent = "انتهى الوقت — الإجابة الصحيحة: " + item.o[correct];
      else if (isRight) feedbackEl.textContent = "صح ✔";
      else feedbackEl.textContent = "الإجابة الصحيحة: " + item.o[correct];
    }
    if (nextBtn) {
      nextBtn.hidden = false;
      nextBtn.textContent = index + 1 >= ROUND ? "شاهد النتيجة ←" : "التالي ←";
    }
  }

  function next() {
    index += 1;
    if (index >= ROUND) finish();
    else paintQuestion();
  }

  function finish() {
    stopTimer();
    if (playEl) playEl.hidden = true;
    if (resultEl) resultEl.hidden = false;
    if (timerEl) timerEl.hidden = true;
    if (finalScoreEl) finalScoreEl.textContent = String(score);
    if (stepEl) stepEl.textContent = "انتهت الجولة";
    if (resultTextEl) {
      const base =
        score === ROUND ? "خمسة من خمسة! محاسب الدفعة بلا منازع 🏆" :
        score >= 3 ? "نتيجة قوية — شوية مراجعة وتوصل للخمسة." :
        score >= 1 ? "بداية طيبة. جرّب جولة ثانية، الأسئلة تتغير كل مرة." :
        "لا تزعل، القيد بيجي بالتمرين. جرّب مرة أخرى 💪";
      resultTextEl.textContent = "مستوى " + LEVEL_LABEL(currentLevel) + " — " + base;
    }
    saved = false;
    if (saveForm) saveForm.hidden = false;
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "سجّل نتيجتي"; }
    try {
      if (score > bestScore()) localStorage.setItem(BEST_KEY, String(score));
    } catch (_) {}
    paintBest();
  }

  function startRound(levelId) {
    currentLevel = levelId || DEFAULT_LEVEL;
    const lvl = LEVELS.find((x) => x.id === currentLevel) || LEVELS[1];
    const pool = lvl.id === "all" ? BANK : BANK.filter((q) => q.d === lvl.id);
    queue = shuffle(pool).slice(0, ROUND);
    index = 0;
    score = 0;
    if (introEl) introEl.hidden = true;
    if (resultEl) resultEl.hidden = true;
    if (playEl) playEl.hidden = false;
    setBar();
    paintQuestion();
  }

  startBtn?.addEventListener("click", () => startRound("all"));
  nextBtn?.addEventListener("click", next);
  againBtn?.addEventListener("click", () => startRound("all"));
  document.querySelectorAll("[data-quiz-level]").forEach((b) => b.addEventListener("click", () => startRound(b.dataset.quizLevel)));

  /* ------------------------- حفظ النتيجة */
  function setStatus(msg, bad) {
    if (!feedbackEl) return;
    feedbackEl.hidden = !msg;
    feedbackEl.textContent = msg || "";
    feedbackEl.classList.toggle("is-bad", !!bad);
  }

  saveForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (saved) return;
    const name = String(nameInput?.value || "").trim().slice(0, 20);
    if (name.length < 2) { setStatus("اكتب اسماً من حرفين على الأقل.", true); return; }
    if (!db) { setStatus("لوحة الصدارة غير متاحة الآن، لكن نتيجتك محفوظة على جهازك.", true); return; }
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "جارٍ التسجيل…"; }
    const { error } = await db.from("quiz_scores").insert({ name, score, total: ROUND });
    if (error) {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "سجّل نتيجتي"; }
      setStatus("تعذّر تسجيل النتيجة: " + (error.message || "حاول لاحقاً"), true);
      return;
    }
    saved = true;
    try { localStorage.setItem("nilein_quiz_name_v1", name); } catch (_) {}
    if (saveForm) saveForm.hidden = true;
    setStatus("تم تسجيل نتيجتك في لوحة المتصدرين ✔", false);
    await loadBoard();
  });

  /* ------------------------- لوحة المتصدرين */
  function weekStartISO() {
    const d = new Date();
    const day = d.getDay(); // 0=الأحد
    const diff = (day + 6) % 7; // الاثنين بداية الأسبوع
    d.setDate(d.getDate() - diff);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }

  function whenText(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (mins < 60) return "قبل " + Math.max(mins, 1) + " دقيقة";
    const hours = Math.round(mins / 60);
    if (hours < 24) return "قبل " + hours + " ساعة";
    const days = Math.round(hours / 24);
    if (days < 7) return "قبل " + days + " يوم";
    try { return d.toLocaleDateString("ar-EG", { day: "numeric", month: "short" }); } catch (_) { return ""; }
  }

  async function loadBoard() {
    if (!boardEl) return;
    if (!db) {
      boardEl.innerHTML = '<li class="nx-loading">لوحة المتصدرين تظهر عند الاتصال بالخادم.</li>';
      return;
    }
    boardEl.innerHTML = '<li class="nx-loading">جارٍ تحميل النتائج...</li>';
    let q = db.from("quiz_scores").select("name,score,total,created_at");
    if (period === "week") q = q.gte("created_at", weekStartISO());
    const { data, error } = await q.order("score", { ascending: false }).order("created_at", { ascending: true }).limit(25);
    if (error) {
      boardEl.innerHTML = '<li class="nx-loading">تعذّر تحميل اللوحة الآن.</li>';
      return;
    }
    if (!data || !data.length) {
      boardEl.innerHTML = '<li class="nx-loading">لا نتائج بعد — كن أول المتصدرين.</li>';
      return;
    }
    boardEl.innerHTML = "";
    data.forEach((row) => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.className = "nx-quiz-name";
      name.textContent = row.name;
      const pts = document.createElement("span");
      pts.className = "nx-quiz-points";
      pts.textContent = row.score + " / " + (row.total || ROUND);
      const when = document.createElement("span");
      when.className = "nx-quiz-when";
      when.textContent = whenText(row.created_at);
      li.append(name, pts, when);
      boardEl.appendChild(li);
    });
  }

  tabsEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quiz-period]");
    if (!btn) return;
    period = btn.dataset.quizPeriod || "week";
    tabsEl.querySelectorAll(".lb-tab").forEach((b) => b.classList.toggle("active", b === btn));
    loadBoard();
  });

  try {
    const remembered = localStorage.getItem("nilein_quiz_name_v1");
    if (remembered && nameInput) nameInput.value = remembered;
  } catch (_) {}

  paintBest();
  loadBoard();
})();
