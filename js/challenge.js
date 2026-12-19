/* ============================================================
   NILEIN — تحدي المحاسب (v2)
   لعبة عشرة أسئلة (4 سهلة + 3 متوسطة + 3 صعبة)، ولوحة متصدرين.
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
  const boardPanel = document.getElementById("quizBoardPanel");
  const boardToggle = document.getElementById("quizBoardToggle");
  const boardToggleText = document.getElementById("quizBoardToggleText");
  const podiumEl = document.getElementById("quizPodium");
  const boardCountEl = document.getElementById("quizBoardCount");
  const whyEl = document.getElementById("quizWhy");
  const shareBtn = document.getElementById("quizShareBtn");
  const copyBtn = document.getElementById("quizCopyBtn");
  const reviewBtn = document.getElementById("quizReviewBtn");
  const reviewBox = document.getElementById("quizReview");
  const reviewList = document.getElementById("quizReviewList");
  const retryWrongBtn = document.getElementById("quizRetryWrong");
  const practiceNote = document.getElementById("quizPracticeNote");
  const myRankEl = document.getElementById("quizMyRank");
  const streakEl = document.getElementById("quizStreak");
  const streakNumEl = document.getElementById("quizStreakNum");
  const streakLabelEl = document.getElementById("quizStreakLabel");
  const dailyQEl = document.getElementById("quizDailyQ");
  const dailyOptsEl = document.getElementById("quizDailyOpts");
  const dailyFbEl = document.getElementById("quizDailyFb");
  const dailyTimerEl = document.getElementById("quizDailyTimer");
  const levelTabsEl = document.getElementById("quizLevelTabs");
  const pbEl = document.getElementById("quizPB");
  const outOfEl = document.getElementById("quizOutOf");
  const shareRow = document.querySelector(".qz-share");
  const badgesBox = document.getElementById("quizBadges");
  const timerWrap = document.getElementById("quizTimerWrap");
  const timebar = document.getElementById("quizTimebar");
  const timeFill = document.getElementById("quizTimeFill");
  const dotsEl = document.getElementById("quizDots");
  const diffEl = document.getElementById("quizDiff");
  const qNumEl = document.getElementById("quizQNum");
  const ringMeter = document.getElementById("quizRingMeter");
  const earnedEl = document.getElementById("quizEarned");

  const ROUND = 10;
  const LEVELS = [
    { id: "easy", label: "سهلة", seconds: 20 },
    { id: "mid", label: "متوسطة", seconds: 15 },
    { id: "hard", label: "صعبة", seconds: 12 },
    { id: "daily", label: "اليومي", seconds: 15 }
  ];
  const COMPOSITION = { easy: 4, mid: 3, hard: 3 };
  const DEFAULT_LEVEL = "mid";
  const BEST_KEY = "nilein_quiz_best_v1";
  const BADGES_KEY = "nilein_quiz_badges_v1";
  const LAST_KEY = "nilein_quiz_last_v1";
  const STREAK_KEY = "nilein_quiz_streak_v1";
  const LEVEL_BEST_KEY = "nilein_quiz_level_best_v1";
  const SITE_URL = "https://acc-batch33.onrender.com/challenge.html";
  const BADGES = [
    { id: "perfect", icon: "🏆", label: "محاسب الدفعة", desc: "10/10 في تحدي المحاسب" },
    { id: "sharp", icon: "💪", label: "محاسب ماهر", desc: "7+ نقطة في جولة" },
    { id: "steady", icon: "📖", label: "محاسب مبتدئ", desc: "2+ نقطة في جولة" },
    { id: "streak", icon: "🔥", label: "محاسب ملتزم", desc: "3 أيام متتالية" }
  ];

  /* قواعد مختصرة تُعرض بعد كل إجابة */
  const RULES = [
    { k: ["خصم نقدي", "الخصم النقدي", "خصم مكتسب", "خصم مسموح", "تشجيع السداد", "المكتسب", "المسموح به"], t: "الخصم النقدي مقابل السداد خلال المدة: يُسجَّل في حساب الخصم المسموح به للمشتري أو المكتسب للبائع، ولا يُخصم من قيمة البضاعة في القيد." },
    { k: ["خصم تجاري", "سعر القائمة", "حجم الكمية"], t: "الخصم التجاري يُخصم من قيمة الفاتورة قبل القيد، فلا يظهر حساب مستقل له في الدفاتر." },
    { k: ["مردودات"], t: "المردودات بعكس العملية الأصلية: مردودات المشتريات دائنة، ومردودات المبيعات مدينة، وتُقفل مع حساب المشتريات أو المبيعات." },
    { k: ["مخزون", "الجرد", "بضاعة آخر المدة"], t: "المخزون يُقاس بالتكلفة أو صافي القيمة القابلة للتحقق أيّهما أقل، وفروق الجرد تُعالج في تسوية الجرد." },
    { k: ["إهلاك", "مجمع الإهلاك", "أصل ثابت", "الأصول الثابتة"], t: "الإهلاك توزيع لتكلفة الأصل على عمره الإنتاجي: مصروف يُقابل بمجمع الإهلاك، ولا يُغلق حساب الأصل." },
    { k: ["ميزان المراجعة"], t: "ميزان المراجعة يتساوى طرفاه، لكنه لا يكشف الأخطاء التي تحفظ التوازن (كقيد في حساب خاطئ أو إغفال قيد كامل)." },
    { k: ["مستحق", "مقدمة", "مقدم", "تسوية"], t: "المصروف المستحق يُثبت مصروفاً والتزاماً، والإيراد المقدم يبقى التزاماً حتى يُنفَّذ، وتُجرى التسويات قبل القوائم." },
    { k: ["ضريبة", "القيمة المضافة"], t: "ضريبة المخرجات تُخصم منها ضريبة المدخلات، والفرق يُورَّد للجهة الضريبية وليست إيراداً للمنشأة." },
    { k: ["شيك", "كمبيالة", "ورقة قبض", "ورقة دفع", "أوراق القبض", "أوراق الدفع"], t: "أوراق القبض أصل وأوراق الدفع التزام، وتُقيَّد حسب حالتها: تحصيل، خصم، أو رهن." },
    { k: ["رأس المال", "مسحوبات", "المسحوبات", "لاستخدامه الشخصي"], t: "رأس المال دائن بطبيعته والمسحوبات مدينة، وتُقفل المسحوبات في حساب رأس المال نهاية الفترة." },
    { k: ["معادلة", "الميزانية", "المركز المالي"], t: "المعادلة: الأصول = الالتزامات + حقوق الملكية، وكل قيد صحيح يحفظ توازنها." },
    { k: ["الخزينة", "البنك", "نقداً", "شيك"], t: "الخزينة والبنك أصول مدينة تزيد بالمدين وتنقص بالدائن، والتحويل بينهما لا يغيّر إجمالي الأصول." },
    { k: ["المشتريات", "المبيعات", "تكلفة البضاعة"], t: "المشتريات مدينة (تكلفة) والمبيعات دائنة (إيراد)، ومجمل الربح = المبيعات − تكلفة البضاعة المباعة." },
    { k: ["المصروفات", "الإيرادات", "مصروف", "إيراد"], t: "المصروف مدينة والإيراد دائن، وكلاهما يُقفل في حساب الأرباح والخسائر لاستخراج نتيجة الفترة." },
    { k: ["خطأ", "الأخطاء"], t: "الخطأ المحاسبي يُصحح بقيد عكسي أو تصحيحي حسب نوعه وأثره على الأرصدة، لا بمحو القيد الأصلي." },
    { k: ["لجنة", "الرقابة", "تسوية بنك", "مذكرة"], t: "الرقابة الداخلية تفصل بين التحصيل والتسجيل والصرف، وتسوية البنك تطابق سجلات المنشأة مع كشف البنك." },
    { k: ["تسلسل حدوثها الزمني", "المعالجة المحاسبية التسلسلية"], t: "التسلسل المحاسبي: مستند → دفتر اليومية (زمنياً) → الترحيل إلى الأستاذ العام → ميزان المراجعة → القوائم المالية." },
    { k: ["حصة كل مساهم", "حصته", "المساهم"], t: "في شركات الأموال تُفتح لكل مساهم حصة مستقلة في الأستاذ المساعد لحساب رأس المال، ويُجمَع الكل في حساب مراقبة رأس المال." },
    { k: ["أصبح مورداً الآن", "أصبح عميلاً الآن"], t: "الحساب يتبع طبيعة الرصيد لا الشخص: من له رصيد مدين يُعامَل عميلاً، ومن له رصيد دائن يُعامَل مورداً، ويُفتح الحساب المناسب." },
    { k: ["قُوّمت بسعر التكلفة", "قُوّمت بسعر البيع", "البضاعة المسحوبة"], t: "البضاعة المسحوبة لصاحب المنشأة تُقيَّد بسعر التكلفة في حساب المسحوبات، وأي فرق سعر بيع لا يُسجَّل ربحاً لأنها لم تُبَع خارجياً." },
    { k: ["الخطوة الأولى المنطقية", "الخطوة الثانية المنطقية"], t: "الخصم التجاري: أولاً يُحسب مبلغ الخصم من سعر القائمة، ثم يُطرح للوصول لصافي قيمة الفاتورة قبل أي خصم نقدي." },
    { k: ["شراء سيارة لابنه", "خارج المنشأة", "من ماله الخاص"], t: "ما يدفعه صاحب المنشأة من ماله الشخصي لأغراض شخصية لا يخص المنشأة، ولا يُسجَّل في دفاترها إطلاقاً." },
    { k: ["الرصيد الفردي الجديد"], t: "في الأستاذ المساعد للبنوك يُعدَّل رصيد كل بنك على حدة، ثم تُجمَع الأرصدة في حساب مراقبة البنوك." },
    { k: ["ثم خصماً نقدياً", "خصماً تجارياً 10%"], t: "الخصم التجاري يُخصم أولاً من سعر القائمة، ثم يُحسب الخصم النقدي على الصافي بعد التجاري." },
    { k: ["علاقة صحيحة بين الحساب وطبيعته", "طبيعته الأصلية"], t: "الطبيعة الأصلية: الأصول والمصروفات والمسحوبات مدينة، والالتزامات وحقوق الملكية والإيرادات دائنة." },
    { k: ["سعر قائمة يشمل خصم"], t: "إذا كان سعر البيع يشمل خصماً تجارياً، فيُفصل الخصم أولاً ويُقيَّد البيع بصافي القيمة بعد الخصم." },
    { k: ["دفتر اليومية", "دفتر الأستاذ", "الأستاذ المساعد", "الترحيل", "الترصيد", "حساب مراقبة", "ميزان المراجعة"], t: "اليومية تُقيَّد فيها العمليات زمنياً ثم تُرحَّل إلى الأستاذ العام، والأستاذ المساعد تفاصيل يقابلها حساب مراقبة، والترصيد ينقل رصيد الفترة للسنة التالية." },
    { k: ["القيد المزدوج", "مدين", "دائن", "قيد"], t: "القيد المزدوج: كل عملية لها طرفان متساويان — مدين ودائن — ولا يصح قيد بلا توازن." }
  ];

  function ruleFor(item) {
    if (!item) return "";
    const text = String(item.q || "");
    const hit = RULES.find((r) => r.k.some((k) => text.includes(k)));
    return hit ? hit.t : "";
  }

  let db = null;
  try {
    if (window.supabase && window.NILEIN_SUPABASE_URL && window.NILEIN_SUPABASE_KEY) {
      db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
    }
  } catch (_) { db = null; }

  const RAW_BANK = Array.isArray(window.NILEIN_CHALLENGE_BANK) ? window.NILEIN_CHALLENGE_BANK : [];
  const BANK = RAW_BANK.map((q) => ({ ...q, d: q.d || "mid" }));

  let queue = [];
  let index = 0;
  let score = 0;
  let answered = false;
  let currentOptions = [];
  let currentAnswer = -1;
  let currentLevel = DEFAULT_LEVEL;
  let timerId = null;
  let left = LEVEL_SECONDS(DEFAULT_LEVEL);
  let saved = false;
  let period = "week";
  let boardLevel = "all";
  let roundLen = ROUND;
  let mistakes = [];
  let dailyStamp = "";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function mixedOptions(item) {
    const options = Array.isArray(item && item.o) ? item.o : [];
    const order = shuffle(options.map((_, i) => i));
    return {
      options: order.map((i) => options[i]),
      answer: order.indexOf(Number(item && item.a))
    };
  }

  function bestScore() {
    try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch (_) { return 0; }
  }
  function paintBest() {
    const b = bestScore();
    if (bestChip) bestChip.textContent = b > 0 ? "أفضل نتيجة: " + b + " من " + ROUND : "أفضل نتيجة: —";
  }

  const DIFF_LABEL = { easy: "سهل", mid: "متوسط", hard: "صعب", daily: "تحدي اليوم" };

  function paintDots() {
    if (!dotsEl) return;
    if (dotsEl.children.length !== roundLen) {
      dotsEl.innerHTML = "";
      for (let i = 0; i < roundLen; i++) dotsEl.appendChild(document.createElement("i"));
    }
    Array.from(dotsEl.children).forEach((dot, i) => {
      dot.className = i < index ? (dot.classList.contains("is-wrong") ? "is-wrong" : "is-done") : (i === index ? "is-now" : "");
    });
  }

  function setBar() {
    if (stepEl) stepEl.textContent = "سؤال " + Math.min(index + 1, roundLen) + " من " + roundLen;
    if (scoreEl) scoreEl.textContent = score + " / " + roundLen;
    if (qNumEl) qNumEl.textContent = (currentLevel === "daily" ? "تحدي اليوم" : "جولة " + LEVEL_LABEL(currentLevel)) + " · " + roundLen + " أسئلة";
    paintDots();
  }

  function LEVEL_SECONDS(id) { const l = LEVELS.find((x) => x.id === id) || LEVELS[1]; return l.seconds; }
  function LEVEL_TITLE(id) {
    if (id === "easy") return "مستوى سهل";
    if (id === "mid") return "مستوى متوسط";
    if (id === "hard") return "مستوى صعب";
    if (id === "daily") return "تحدي اليوم";
    return "جولة مختلطة";
  }

  function LEVEL_LABEL(id) {
    if (id === "all") return "مختلطة";
    if (id === "practice") return "تدريب حر";
    if (id === "review") return "مراجعة الأخطاء";
    const l = LEVELS.find((x) => x.id === id);
    return l ? l.label : "مختلطة";
  }

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
    if (timerWrap) timerWrap.classList.remove("is-low");
    if (timebar) timebar.classList.remove("is-low");
  }

  function paintTime(total) {
    const ratio = Math.max(0, Math.min(1, left / total));
    if (timeFill) timeFill.style.width = (ratio * 100) + "%";
    if (timerWrap) timerWrap.style.setProperty("--p", String(ratio * 100));
    const low = left <= Math.max(4, Math.round(total * 0.3));
    if (timerWrap) timerWrap.classList.toggle("is-low", low);
    if (timebar) timebar.classList.toggle("is-low", low);
  }

  function startTimer(levelId) {
    stopTimer();
    const total = LEVEL_SECONDS(levelId || currentLevel);
    left = total;
    if (timerEl) timerEl.textContent = String(left);
    if (timerWrap) timerWrap.hidden = false;
    if (timebar) timebar.hidden = false;
    if (timeFill) timeFill.style.width = "100%";
    if (timerWrap) timerWrap.style.setProperty("--p", "100");
    if (timerWrap) timerWrap.classList.remove("is-low");
    if (timebar) timebar.classList.remove("is-low");
    timerId = setInterval(() => {
      left -= 1;
      if (timerEl) timerEl.textContent = String(Math.max(left, 0));
      paintTime(total);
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
    if (diffEl) {
      const key = item.d || "mid";
      diffEl.textContent = DIFF_LABEL[key] || "متوسط";
      diffEl.className = "qz-diff" + (key === "easy" ? "" : " is-" + key);
    }
    if (feedbackEl) { feedbackEl.hidden = true; feedbackEl.textContent = ""; feedbackEl.classList.remove("is-bad"); }
    if (whyEl) { whyEl.hidden = true; whyEl.textContent = ""; }
    if (nextBtn) nextBtn.hidden = true;
    const view = mixedOptions(item);
    currentOptions = view.options;
    currentAnswer = view.answer;
    if (optionsEl) {
      optionsEl.innerHTML = "";
      const letters = ["أ", "ب", "ج", "د"];
      currentOptions.forEach((text, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "qz-option";
        const badge = document.createElement("span");
        badge.className = "qz-option-letter";
        badge.textContent = letters[i] || String(i + 1);
        const label = document.createElement("span");
        label.className = "qz-option-text";
        label.textContent = text;
        btn.append(badge, label);
        btn.addEventListener("click", () => revealAnswer(i));
        optionsEl.appendChild(btn);
      });
    }
    setBar();
    if (currentLevel === "practice" || currentLevel === "review") {
      stopTimer();
      if (timerWrap) timerWrap.hidden = true;
      if (timebar) timebar.hidden = true;
    } else {
      startTimer(item.d);
    }
  }

  function revealAnswer(picked) {
    if (answered) return;
    answered = true;
    stopTimer();
    const item = queue[index];
    const options = currentOptions.length ? currentOptions : item.o;
    const correct = currentAnswer >= 0 ? currentAnswer : Number(item.a);
    const buttons = optionsEl ? Array.from(optionsEl.querySelectorAll("button")) : [];
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (i === correct) b.classList.add("is-correct");
      else if (i === picked) b.classList.add("is-wrong");
      else b.classList.add("is-dim");
    });
    const isRight = picked === correct;
    if (isRight) score += 1;
    else mistakes.push({ q: item.q, o: options.slice(), a: correct, d: item.d, picked });
    if (dotsEl && dotsEl.children[index]) {
      dotsEl.children[index].classList.remove("is-now");
      dotsEl.children[index].classList.add(isRight ? "is-done" : "is-wrong");
    }
    if (scoreEl) scoreEl.textContent = score + " / " + roundLen;
    if (feedbackEl) {
      feedbackEl.hidden = false;
      feedbackEl.classList.toggle("is-bad", !isRight);
      if (picked === -1) feedbackEl.textContent = "انتهى الوقت — الإجابة الصحيحة: " + options[correct];
      else if (isRight) feedbackEl.textContent = "صح ✔";
      else feedbackEl.textContent = "الإجابة الصحيحة: " + options[correct];
    }
    if (whyEl) {
      const why = ruleFor(item);
      whyEl.hidden = !why;
      whyEl.textContent = why ? "القاعدة: " + why : "";
    }
    if (nextBtn) {
      nextBtn.hidden = false;
      nextBtn.textContent = index + 1 >= roundLen ? "شاهد النتيجة ←" : "التالي ←";
    }
  }

  function next() {
    index += 1;
    if (index >= roundLen) finish();
    else paintQuestion();
  }

  function evaluateBadges(sc) {
    let record = {};
    try { record = JSON.parse(localStorage.getItem(BADGES_KEY) || "{}"); } catch (_) { record = {}; }
    const earnedIds = [];
    if (currentLevel === "practice" || currentLevel === "review") return [];
    const streak = readStreak().count || 0;
    for (const b of BADGES) {
      const ok =
        b.id === "perfect" ? (sc === roundLen) :
        b.id === "sharp" ? (sc >= 7) :
        b.id === "streak" ? (streak >= 3) :
        (sc >= 2);
      if (ok && !record[b.id]) {
        record[b.id] = { at: Date.now(), score: sc };
        earnedIds.push(b.id);
      }
    }
    try { localStorage.setItem(BADGES_KEY, JSON.stringify(record)); } catch (_) {}
    paintBadges(record);
    return earnedIds;
  }

  function paintBadges(record) {
    const box = document.getElementById("quizBadges");
    const grid = document.getElementById("quizBadgesGrid");
    if (!box || !grid) return;
    box.hidden = false;
    grid.innerHTML = "";
    for (const b of BADGES) {
      const el = document.createElement("div");
      el.className = "nx-quiz-badge" + (record[b.id] ? "" : " is-locked");
      const icon = document.createElement("span");
      icon.className = "nx-quiz-badge-icon";
      icon.textContent = record[b.id] ? b.icon : "🔒";
      const label = document.createElement("span");
      label.className = "nx-quiz-badge-label";
      label.textContent = b.label;
      const desc = document.createElement("span");
      desc.className = "nx-quiz-badge-desc";
      desc.textContent = record[b.id] ? b.desc : "جرّب تحدي اليوم";
      el.append(icon, label, desc);
      grid.appendChild(el);
    }
  }


  /* ------------------------- السلسلة اليومية */
  function dayKey(d) {
    const x = d || new Date();
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  }
  function readStreak() {
    try { return JSON.parse(localStorage.getItem(STREAK_KEY) || "null") || { last: "", count: 0 }; }
    catch (_) { return { last: "", count: 0 }; }
  }
  function bumpStreak() {
    const now = new Date();
    const key = dayKey(now);
    const prev = readStreak();
    if (prev.last === key) return prev.count || 1;
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const count = prev.last === dayKey(y) ? (prev.count || 0) + 1 : 1;
    try { localStorage.setItem(STREAK_KEY, JSON.stringify({ last: key, count })); } catch (_) {}
    return count;
  }
  function paintStreak() {
    const st = readStreak();
    const today = dayKey();
    const y = new Date();
    y.setDate(y.getDate() - 1);
    let count = Number(st.count) || 0;
    if (st.last !== today && st.last !== dayKey(y)) count = 0;
    if (streakNumEl) streakNumEl.textContent = String(count);
    if (streakLabelEl) streakLabelEl.textContent = count === 1 ? "يوم — كمّل بكرة" : "أيام متتالية";
    if (streakEl) streakEl.hidden = count < 1;
  }

  /* ------------------------- أفضل نتيجة لكل مستوى */
  function readLevelBest() {
    try { return JSON.parse(localStorage.getItem(LEVEL_BEST_KEY) || "{}") || {}; }
    catch (_) { return {}; }
  }
  function saveLevelBest(level, sc) {
    if (!level || level === "practice" || level === "review") return;
    const rec = readLevelBest();
    if (!rec[level] || sc > rec[level]) rec[level] = sc;
    try { localStorage.setItem(LEVEL_BEST_KEY, JSON.stringify(rec)); } catch (_) {}
  }
  function paintPB() {
    if (!pbEl) return;
    const rec = readLevelBest();
    const labels = [["all", "مختلطة"], ["easy", "سهلة"], ["mid", "متوسطة"], ["hard", "صعبة"], ["daily", "اليومي"]];
    const parts = labels.filter((x) => rec[x[0]] != null).map((x) => x[1] + " " + rec[x[0]] + " من " + ROUND);
    pbEl.hidden = !parts.length;
    pbEl.textContent = parts.length ? "أفضل نتائجك — " + parts.join(" · ") : "";
  }

  /* ------------------------- سؤال اليوم */
  function dailyItem() { return seededShuffle(BANK)[0]; }

  function paintDaily() {
    if (!dailyQEl || !dailyOptsEl) return;
    const item = dailyItem();
    dailyStamp = dayKey();
    dailyQEl.textContent = item.q;
    dailyOptsEl.innerHTML = "";
    dailyOptsEl.dataset.done = "";
    if (dailyFbEl) { dailyFbEl.hidden = true; dailyFbEl.textContent = ""; }
    const letters = ["أ", "ب", "ج", "د"];
    const view = mixedOptions(item);
    const options = view.options;
    const correct = view.answer;
    options.forEach((text, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qz-daily-opt";
      const badge = document.createElement("span");
      badge.className = "qz-daily-letter";
      badge.textContent = letters[i] || String(i + 1);
      const span = document.createElement("span");
      span.textContent = text;
      btn.append(badge, span);
      btn.addEventListener("click", () => {
        if (dailyOptsEl.dataset.done) return;
        dailyOptsEl.dataset.done = "1";
        Array.from(dailyOptsEl.children).forEach((el, j) => {
          el.disabled = true;
          if (j === correct) el.classList.add("is-correct");
          else if (j === i) el.classList.add("is-wrong");
          else el.classList.add("is-dim");
        });
        const ok = i === correct;
        if (window.NXTrack) window.NXTrack(ok ? "daily-right" : "daily-wrong");
        if (dailyFbEl) {
          const why = ruleFor(item);
          dailyFbEl.hidden = false;
          dailyFbEl.className = "qz-daily-fb " + (ok ? "is-ok" : "is-bad");
          dailyFbEl.textContent = (ok ? "صح ✔ " : "الصح: " + options[correct] + " — ") + (why ? "القاعدة: " + why : "");
        }
      });
      dailyOptsEl.appendChild(btn);
    });
  }

  function tickDaily() {
    if (dailyTimerEl) {
      const now = new Date();
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      const s = Math.max(0, Math.floor((end - now) / 1000));
      dailyTimerEl.textContent =
        String(Math.floor(s / 3600)).padStart(2, "0") + ":" +
        String(Math.floor((s % 3600) / 60)).padStart(2, "0") + ":" +
        String(s % 60).padStart(2, "0");
    }
    if (dayKey() !== dailyStamp) paintDaily();
  }

  /* ------------------------- مشاركة النتيجة */
  function resultShareText() {
    const lvl = currentLevel === "practice" ? "" : " — " + LEVEL_TITLE(currentLevel);
    return "جبت " + score + " من " + roundLen + lvl + " في تحدي المحاسب — محاسبة النيلين 💚";
  }
  async function shareResult() {
    const text = resultShareText();
    const payload = text + "\nجرّب أنت كمان: " + SITE_URL;
    if (navigator.share) {
      try { await navigator.share({ title: "تحدي المحاسب — محاسبة النيلين", text: payload, url: SITE_URL }); return; }
      catch (_) { /* أُغلقت المشاركة */ }
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(payload), "_blank");
  }
  async function copyResult() {
    const text = resultShareText() + "\n" + SITE_URL;
    try {
      await navigator.clipboard.writeText(text);
      setStatus("تم نسخ النتيجة والرابط ✔ الصقه في أي مكان.", false);
    } catch (_) {
      setStatus("انسخ الرابط يدوياً: " + SITE_URL, true);
    }
  }

  /* ------------------------- مراجعة الأخطاء */
  function paintReview() {
    if (!reviewList) return;
    reviewList.innerHTML = "";
    mistakes.forEach((m, i) => {
      const li = document.createElement("li");
      li.className = "qz-review-item";
      const q = document.createElement("p");
      q.className = "qz-review-q";
      q.textContent = (i + 1) + ". " + m.q;
      const a = document.createElement("p");
      a.className = "qz-review-a";
      const bad = document.createElement("span");
      bad.className = "qz-review-bad";
      bad.textContent = "إجابتك: " + (m.picked < 0 ? "انتهى الوقت" : m.o[m.picked]);
      const good = document.createElement("span");
      good.className = "qz-review-good";
      good.textContent = "الصح: " + m.o[m.a];
      a.append(bad, good);
      li.append(q, a);
      const why = ruleFor(m);
      if (why) {
        const w = document.createElement("p");
        w.className = "qz-review-why";
        w.textContent = "القاعدة: " + why;
        li.appendChild(w);
      }
      reviewList.appendChild(li);
    });
  }

  /* ------------------------- عمود المستوى في اللوحة */
  let hasLevelColumn = null;
  async function ensureLevelColumn() {
    if (!db) return false;
    if (hasLevelColumn !== null) return hasLevelColumn;
    try {
      const { error } = await db.from("quiz_scores").select("level").limit(1);
      hasLevelColumn = !error;
    } catch (_) { hasLevelColumn = false; }
    return hasLevelColumn;
  }

  function finish() {
    stopTimer();
    if (playEl) playEl.hidden = true;
    if (resultEl) resultEl.hidden = false;
    if (timerWrap) timerWrap.hidden = true;
    if (timebar) timebar.hidden = true;
    if (finalScoreEl) finalScoreEl.textContent = String(score);
    if (outOfEl) outOfEl.textContent = "من " + roundLen;
    if (ringMeter) {
      const pct = roundLen ? score / roundLen : 0;
      ringMeter.style.stroke = pct >= 0.7 ? "#10b981" : (pct >= 0.4 ? "#f59e0b" : "#ef4444");
      ringMeter.style.strokeDashoffset = String(326.7 * (1 - pct));
    }
    if (stepEl) stepEl.textContent = "انتهت الجولة";
    if (resultTextEl) {
      const perfect = score === roundLen;
      const ratio = roundLen ? score / roundLen : 0;
      const base =
        perfect ? (roundLen > 5 ? "عشرة من عشرة! محاسب الدفعة بلا منازع 🏆" : "كل الأسئلة صح! 🏆") :
        ratio >= 0.7 ? "نتيجة قوية — شوية مراجعة وتوصل للعشرة." :
        ratio >= 0.2 ? "نتيجة جيدة. جرّب جولة ثانية، الأسئلة تتغير كل مرة." :
        "لا تزعل، القيد بيجي بالتمرين. جرّب مرة أخرى 💪";
      resultTextEl.textContent = LEVEL_TITLE(currentLevel) + " — " + base;
    }
    if (window.NXTrack) window.NXTrack("quiz-finish-" + currentLevel, score + " من " + roundLen);
    const earnedNow = evaluateBadges(score);
    if (earnedEl) {
      earnedEl.hidden = !earnedNow.length;
      earnedEl.innerHTML = "";
      earnedNow.forEach((id) => {
        const b = BADGES.find((x) => x.id === id);
        if (!b) return;
        const chip = document.createElement("span");
        chip.textContent = b.icon + " " + b.label + " — شارة جديدة!";
        earnedEl.appendChild(chip);
      });
    }
    saved = false;
    const untracked = currentLevel === "practice" || currentLevel === "review";
    if (saveForm) saveForm.hidden = untracked;
    if (practiceNote) {
      practiceNote.hidden = !untracked;
      if (untracked) practiceNote.textContent = (currentLevel === "review" ? "مراجعة الأخطاء — " : "وضع التدريب — ") + "النتيجة مش بتتسجل في اللوحة.";
    }
    if (shareRow) shareRow.hidden = false;
    if (myRankEl) myRankEl.hidden = true;
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "سجّل نتيجتي"; }
    if (!untracked) {
      try {
        if (score > bestScore()) localStorage.setItem(BEST_KEY, String(score));
        bumpStreak();
        saveLevelBest(currentLevel, score);
      } catch (_) {}
    }
    paintBest();
    paintStreak();
    paintPB();

    /* مراجعة الأخطاء */
    const wrong = mistakes.length;
    if (reviewBtn) {
      reviewBtn.hidden = wrong === 0;
      reviewBtn.textContent = "راجع أخطاءك (" + wrong + ")";
      reviewBtn.classList.remove("is-open");
    }
    if (reviewBox) reviewBox.hidden = true;
  }

  function daySeed() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - start) / 86400000);
    return now.getFullYear() * 10000 + dayOfYear;
  }

  function seededShuffle(arr) {
    const a = arr.slice();
    let h = daySeed() >>> 0;
    const rnd = () => {
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startDailyRound() {
    currentLevel = "daily";
    queue = seededShuffle(BANK).slice(0, ROUND);
    index = 0;
    score = 0;
    if (introEl) introEl.hidden = true;
    if (resultEl) resultEl.hidden = true;
    if (playEl) playEl.hidden = false;
    if (badgesBox) badgesBox.hidden = true;
    if (earnedEl) earnedEl.hidden = true;
    setBar();
    paintQuestion();
  }

  function beginQueue(pool, level) {
    currentLevel = level;
    queue = pool;
    roundLen = Math.max(1, queue.length);
    index = 0;
    score = 0;
    mistakes = [];
    saved = false;
    if (introEl) introEl.hidden = true;
    if (resultEl) resultEl.hidden = true;
    if (playEl) playEl.hidden = false;
    if (badgesBox) badgesBox.hidden = true;
    if (earnedEl) earnedEl.hidden = true;
    if (reviewBox) reviewBox.hidden = true;
    if (reviewBtn) reviewBtn.hidden = true;
    if (myRankEl) myRankEl.hidden = true;
    if (whyEl) { whyEl.hidden = true; whyEl.textContent = ""; }
    queueDots();
    setBar();
    if (window.NXTrack) window.NXTrack("quiz-start-" + currentLevel);
    paintQuestion();
  }
  function queueDots() {
    if (!dotsEl) return;
    dotsEl.innerHTML = "";
    for (let i = 0; i < roundLen; i++) dotsEl.appendChild(document.createElement("i"));
  }

  function startRound(levelId) {
    const level = levelId || DEFAULT_LEVEL;
    if (level === "practice") {
      beginQueue(shuffle(BANK).slice(0, ROUND), "practice");
      return;
    }
    let pool;
    if (level === "all") {
      const easy = shuffle(BANK.filter((q) => q.d === "easy")).slice(0, COMPOSITION.easy);
      const mid = shuffle(BANK.filter((q) => q.d === "mid")).slice(0, COMPOSITION.mid);
      const hard = shuffle(BANK.filter((q) => q.d === "hard")).slice(0, COMPOSITION.hard);
      pool = shuffle([...easy, ...mid, ...hard]);
    } else if (level === "daily") {
      pool = seededShuffle(BANK).slice(0, ROUND);
    } else {
      pool = shuffle(BANK.filter((q) => q.d === level)).slice(0, ROUND);
    }
    beginQueue(pool, level);
  }

  function startReviewRound() {
    if (!mistakes.length) return;
    beginQueue(mistakes.slice(), "review");
  }

  startBtn?.addEventListener("click", () => startRound("all"));
  nextBtn?.addEventListener("click", next);
  againBtn?.addEventListener("click", () => startRound("all"));
  document.querySelectorAll("[data-quiz-level]").forEach((b) => b.addEventListener("click", () => startRound(b.dataset.quizLevel)));

  /* ------------------------- حفظ النتيجة */
  function setStatus(msg, bad) {
    const box = document.getElementById("quizSaveStatus");
    if (!box) return;
    box.hidden = !msg;
    box.textContent = msg || "";
    box.classList.toggle("is-bad", !!bad);
  }

  saveForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (saved) return;
    const name = String(nameInput?.value || "").trim().slice(0, 20);
    if (name.length < 2) { setStatus("اكتب اسماً من حرفين على الأقل.", true); return; }
    if (!db) { setStatus("لوحة الصدارة غير متاحة الآن، لكن نتيجتك محفوظة على جهازك.", true); return; }
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "جارٍ التسجيل…"; }
    const payload = { name, score, total: roundLen };
    if (await ensureLevelColumn()) payload.level = currentLevel === "all" ? "mixed" : currentLevel;
    const { error } = await db.from("quiz_scores").insert(payload);
    if (error) {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "سجّل نتيجتي"; }
      setStatus("تعذّر تسجيل النتيجة: " + (error.message || "حاول لاحقاً"), true);
      return;
    }
    saved = true;
    try {
      localStorage.setItem("nilein_quiz_name_v1", name);
      localStorage.setItem(LAST_KEY, JSON.stringify({ name, score, total: roundLen, level: currentLevel, at: Date.now() }));
    } catch (_) {}
    if (saveForm) saveForm.hidden = true;
    setStatus("تم تسجيل نتيجتك في لوحة المتصدرين ✔", false);

    /* ترتيبك بين اللاعبين */
    try {
      const { count } = await db.from("quiz_scores").select("id", { count: "exact", head: true }).gt("score", score);
      const { count: all } = await db.from("quiz_scores").select("id", { count: "exact", head: true });
      if (myRankEl && count != null) {
        myRankEl.hidden = false;
        myRankEl.textContent = "أنت رقم " + (count + 1) + " بين " + (all || count + 1) + " لاعب 🎉";
      }
    } catch (_) {}
    boardLoaded = true;
    if (!boardPanel || boardPanel.hidden) setBoardOpen(true);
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

  const TOP_MEDIAS = ["🥇", "🥈", "🥉"];
  const TOP_CLASSES = ["gold", "silver", "bronze"];

  function lastSave() {
    try { return JSON.parse(localStorage.getItem(LAST_KEY) || "null"); } catch (_) { return null; }
  }
  function isMine(row) {
    const me = lastSave();
    return !!me && row.name === me.name && Number(row.score) === Number(me.score) && Number(row.total || ROUND) === Number(me.total);
  }

  function boardRow(row, i) {
    const li = document.createElement("li");
    li.className = "qz-rank-row" + (i < 3 ? " is-top is-" + TOP_CLASSES[i] : "");
    const medal = document.createElement("span");
    medal.className = "qz-rank-medal";
    medal.textContent = i < 3 ? TOP_MEDIAS[i] : String(i + 1);
    const avatar = document.createElement("span");
    avatar.className = "qz-rank-avatar";
    avatar.textContent = Array.from(String(row.name || "?").trim())[0] || "?";
    const name = document.createElement("span");
    name.className = "qz-rank-name";
    name.textContent = row.name;
    const when = document.createElement("span");
    when.className = "qz-rank-time";
    when.textContent = whenText(row.created_at);
    const pts = document.createElement("span");
    pts.className = "qz-rank-score";
    const strong = document.createElement("strong");
    strong.textContent = String(row.score);
    const small = document.createElement("small");
    small.textContent = " / " + (row.total || ROUND);
    pts.append(strong, small);
    li.append(medal, avatar, name, when, pts);
    if (isMine(row)) {
      li.classList.add("is-me");
      const chip = document.createElement("span");
      chip.className = "qz-rank-me";
      chip.textContent = "أنت";
      name.appendChild(chip);
    }
    return li;
  }

  function podiumCard(row, place) {
    const el = document.createElement("div");
    el.className = "qz-podium-card is-" + TOP_CLASSES[place];
    const crown = document.createElement("span");
    crown.className = "qz-podium-medal";
    crown.textContent = TOP_MEDIAS[place];
    const avatar = document.createElement("span");
    avatar.className = "qz-podium-avatar";
    avatar.textContent = Array.from(String(row.name || "?").trim())[0] || "?";
    const name = document.createElement("span");
    name.className = "qz-podium-name";
    name.textContent = row.name;
    const score = document.createElement("span");
    score.className = "qz-podium-score";
    const strong = document.createElement("strong");
    strong.textContent = String(row.score);
    const small = document.createElement("small");
    small.textContent = " / " + (row.total || ROUND);
    score.append(strong, small);
    const when = document.createElement("span");
    when.className = "qz-podium-time";
    when.textContent = whenText(row.created_at);
    el.append(crown, avatar, name, score, when);
    if (isMine(row)) {
      el.classList.add("is-me");
      const chip = document.createElement("span");
      chip.className = "qz-rank-me";
      chip.textContent = "أنت";
      name.appendChild(chip);
    }
    return el;
  }

  async function loadBoard() {
    if (!boardEl) return;
    if (podiumEl) podiumEl.innerHTML = "";
    if (boardCountEl) boardCountEl.textContent = "";
    if (!db) {
      boardEl.innerHTML = '<li class="qz-rank-empty">لوحة المتصدرين تظهر عند الاتصال بالخادم.</li>';
      return;
    }
    boardEl.innerHTML = '<li class="qz-rank-empty">جارٍ تحميل النتائج...</li>';
    const byLevel = boardLevel !== "all";
    if (byLevel && !(await ensureLevelColumn())) {
      boardEl.innerHTML = '<li class="qz-rank-empty">لوحة كل مستوى محتاجة تفعيل بسيط من إدارة الموقع — لحد ساعتها شوف أفضل نتائجك فوق ↑</li>';
      return;
    }
    let q = db.from("quiz_scores").select(byLevel ? "name,score,total,created_at,level" : "name,score,total,created_at");
    if (period === "week") q = q.gte("created_at", weekStartISO());
    if (byLevel) q = q.eq("level", boardLevel);
    const { data, error } = await q.order("score", { ascending: false }).order("created_at", { ascending: true }).limit(25);
    if (error) {
      boardEl.innerHTML = '<li class="qz-rank-empty">تعذّر تحميل اللوحة الآن.</li>';
      return;
    }
    if (!data || !data.length) {
      boardEl.innerHTML = '<li class="qz-rank-empty">لا نتائج بعد — كن أول المتصدرين.</li>';
      return;
    }
    if (boardCountEl) boardCountEl.textContent = data.length + " لاعب";
    if (podiumEl) {
      podiumEl.innerHTML = "";
      data.slice(0, 3).forEach((row, i) => podiumEl.appendChild(podiumCard(row, i)));
    }
    boardEl.innerHTML = "";
    const rest = data.slice(3);
    if (!rest.length) return;
    rest.forEach((row, i) => boardEl.appendChild(boardRow(row, i + 3)));
  }

  let boardLoaded = false;
  function setBoardOpen(open) {
    if (!boardPanel || !boardToggle) return;
    boardPanel.hidden = !open;
    boardToggle.setAttribute("aria-expanded", String(open));
    boardToggle.classList.toggle("is-open", open);
    if (boardToggleText) boardToggleText.textContent = open ? "اخفِ ↑" : "اعرض ←";
    if (open && !boardLoaded) {
      boardLoaded = true;
      loadBoard();
    }
  }

  boardToggle?.addEventListener("click", () => setBoardOpen(boardPanel ? boardPanel.hidden : false));


  tabsEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quiz-period]");
    if (!btn) return;
    period = btn.dataset.quizPeriod || "week";
    tabsEl.querySelectorAll(".qz-seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    loadBoard();
  });

  levelTabsEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quiz-board-level]");
    if (!btn) return;
    boardLevel = btn.dataset.quizBoardLevel || "all";
    levelTabsEl.querySelectorAll(".qz-seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    loadBoard();
  });

  shareBtn?.addEventListener("click", shareResult);
  copyBtn?.addEventListener("click", copyResult);

  reviewBtn?.addEventListener("click", () => {
    if (!reviewBox) return;
    const open = reviewBox.hidden;
    if (open) paintReview();
    reviewBox.hidden = !open;
    reviewBtn.classList.toggle("is-open", open);
  });
  retryWrongBtn?.addEventListener("click", () => startReviewRound());

  try {
    const remembered = localStorage.getItem("nilein_quiz_name_v1");
    if (remembered && nameInput) nameInput.value = remembered;
  } catch (_) {}

  paintBest();
  paintBadges({});
  paintStreak();
  paintPB();
  paintDaily();
  tickDaily();
  setInterval(tickDaily, 1000);
})();
