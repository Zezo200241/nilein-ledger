window.NILEIN_FAQS = [{"q": "ما هي منصة «محاسبة النيلين – الدفعة 33»؟", "a": "هي مساحة أكاديمية تنظيمية صممها ويديرها طلاب الدفعة 33 بكلية التجارة – جامعة النيلين، بهدف تجميع المقررات الدراسية، الشيتات، الملخصات، والامتحانات السابقة في مكان واحد يسهل الوصول إليه دون عناء البحث في القنوات المتفرقة."}, {"q": "كيف أصل إلى مواد وملفات سمستر معين؟", "a": "يمكنك التوجه إلى قسم «السنوات الدراسية» واختيار السنة ثم السمستر المطلوب، أو استخدام شريط البحث السريع في «المكتبة الدراسية» (أو اختصار Ctrl + K) للبحث باسم المقرر أو تصنيف الملف (محاضرات، شيتات، امتحانات، ملخصات)."}, {"q": "كيف تعمل ميزة «محفوظاتي»؟", "a": "تتيح لك ميزة «محفوظاتي» وضع علامة نجمة (★) على المقررات أو الملفات المهمة لديك لتتمكن من الوصول إليها بسرعة لاحقاً دون الحاجة لإعادة البحث عنها في كل مرة."}, {"q": "لديّ شيتات أو ملخصات، كيف أشاركها مع الدفعة؟", "a": "يمكنك المساهمة بسهولة من خلال الضغط على زر «رفع مستند أو مرجع دراسي» في قسم بوابة المشاركة الطلابية، ثم تحديد السنة والسمستر والمقرر وإرفاق الملف (PDF أو صورة). سيصل الملف إلى المشرفين لمراجعته واعتماده في المكتبة."}, {"q": "كم يستغرق ظهور الملف الذي قمت برفعه في المكتبة؟", "a": "تخضع جميع الملفات المرفوعة لمراجعة سريعة من قبل مشرفي المنصة للتأكد من وضوحها وصحة تصنيفها وعدم تكرارها، وتُعتمد وتُنشر في المكتبة عادةً خلال 24 ساعة."}, {"q": "وجدت ملفاً ناقصاً أو خطأً في اسم مقرر، كيف أبلغ عنه؟", "a": "من خلال نافذة «تواصل مع المشرفين»، اختر نوع المساهمة (بلاغ عن ملف ناقص أو خطأ، أو مقترح تحديث جدول)، واكتب التفاصيل وسنقوم بالتعديل فوراً."}, {"q": "هل المنصة رسمية وتابعة لإدارة الكلية؟", "a": "المنصة هي مبادرة طلابية مستقلة لخدمة وتنظيم شؤون طلاب الدفعة 33 وتسهيل دراستهم، ولا تُغني عن متابعة الإعلانات الرسمية الصادرة عن إدارة كلية التجارة أو منصة التعليم الإلكتروني للجامعة."}];
(() => {
  "use strict";
  const db = window.supabase.createClient(window.NILEIN_SUPABASE_URL, window.NILEIN_SUPABASE_KEY);
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let user = null;
  let activeSubjectsCache = [];
  const message = s => { $("#adminMessage").textContent = s; };

  /* WAVE2 OPS: export backup JSON of the core tables (admin session, RLS applies) */
  async function exportBackupJson() {
    const tables = ["semesters", "subjects", "resources", "announcements", "faqs", "submissions"];
    const out = {};
    for (const t of tables) {
      const { data, error } = await db.from(t).select("*");
      out[t] = error ? { error: error.message } : (Array.isArray(data) ? data : []);
    }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nilein-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    message("تم تصدير نسخة احتياطية JSON.");
  }
  const AUTH_ERROR_TEXT = {
    invalid_credentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكد ألا تكون هناك مسافة زائدة في البريد، وأن كلمة المرور هي الكلمة الجديدة بعد آخر استعادة (لا القديمة المحفوظة في المتصفح).",
    email_not_confirmed: "لم يتم تأكيد هذا البريد بعد. افتح رسالة التأكيد في بريدك ثم أعد المحاولة.",
    user_not_found: "لا يوجد حساب بهذا البريد. تأكد من كتابته كاملًا كما سُجّل.",
    weak_password: "كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع أرقام أو رموز.",
    same_password: "كلمة المرور الجديدة مطابقة للقديمة. اختر كلمة مختلفة.",
    over_email_send_rate_limit: "تم إرسال روابط كثيرة خلال وقت قصير. انتظر بضع دقائق ثم أعد المحاولة، أو استخدم بريدًا آخر.",
    over_request_rate_limit: "محاولات كثيرة خلال وقت قصير. انتظر دقيقة ثم أعد المحاولة.",
    email_address_invalid: "صيغة البريد الإلكتروني غير صحيحة.",
    session_not_found: "انتهت الجلسة. سجّل الدخول من جديد.",
    refresh_token_not_found: "انتهت الجلسة. سجّل الدخول من جديد.",
    invalid_api_key: "إعداد الاتصال بقاعدة البيانات غير صحيح (مفتاح المشروع). راجع مشرف المنصة."
  };

  function authErrorCode(error) {
    if (!error) return "";
    return String(error.code || error.error_code || error.name || "").toLowerCase();
  }

  function authErrorMessage(error) {
    const code = authErrorCode(error);
    if (AUTH_ERROR_TEXT[code]) return AUTH_ERROR_TEXT[code];
    const raw = String(error?.message || error || "").trim();
    const low = raw.toLowerCase();
    if (low.includes("invalid login credentials")) return AUTH_ERROR_TEXT.invalid_credentials;
    if (low.includes("email not confirmed")) return AUTH_ERROR_TEXT.email_not_confirmed;
    if (low.includes("rate limit") || low.includes("too many")) return AUTH_ERROR_TEXT.over_email_send_rate_limit;
    if (low.includes("failed to fetch") || low.includes("network") || low.includes("load failed")) return "تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.";
    if (low.includes("api key")) return AUTH_ERROR_TEXT.invalid_api_key;
    return raw ? "تعذر إكمال العملية: " + raw : "تعذر إكمال العملية. أعد المحاولة.";
  }

  function setLoginMessage(text, kind) {
    const el = $("#loginMessage");
    if (!el) return;
    el.textContent = text || "";
    el.className = "status" + (kind ? " is-" + kind : "");
    el.hidden = !text;
  }

  function setLoginNotice(text, kind) {
    const el = $("#loginNotice");
    if (!el) return;
    el.textContent = text || "";
    el.className = "admin-notice" + (kind ? " is-" + kind : "");
    el.hidden = !text;
  }

  function resetRedirectUrl() {
    const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, "");
    return base + "reset-password.html";
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.idleLabel = button.dataset.idleLabel || button.textContent;
      button.disabled = true;
      button.textContent = label || "جارٍ التنفيذ...";
    } else {
      button.disabled = false;
      if (button.dataset.idleLabel) button.textContent = button.dataset.idleLabel;
    }
  }

  const subTypeLabels = {
    suggestion: "مقترح",
    resource: "مورد دراسي",
    correction: "بلاغ / تصحيح",
    schedule: "جدول",
    faq: "سؤال شائع",
    other: "أخرى"
  };

  function resolveAdminIdentity(currentUser, rolesList) {
    const email = String(currentUser?.email || "").trim().toLowerCase();
    const meta = currentUser?.user_metadata || {};
    const profiles = {
      "zullkifl8@gmail.com": {
        name: "ذوالكفل حسن", title: "مصمم الموقع",
        badge: "مصمم الموقع • محاسبة النيلين (الدفعة 33)", emblem: "ذ",
        quote: "أهلاً بك يا مصمم الموقع؛ كل تفصيل في هذه المنصة يحمل بصمتك وخبرتك لخدمة طلاب الدفعة الثالثة والثلاثين."
      },
      "ahmdabraralamin@gmail.com": {
        name: "أبرار الأمين", title: "ليدر الدفعة",
        badge: "ليدر الدفعة • محاسبة النيلين (الدفعة 33)", emblem: "أ",
        quote: "أهلاً بك يا أبرار الأمين؛ حضورك يضيف ثقة وتميزاً لمسيرة الدفعة الثالثة والثلاثين في تنظيم العلم ومشاركته."
      }
    };
    const profile = profiles[email] || {};
    const roleNames = (rolesList || []).map(x => x.role);
    const defaultTitle = roleNames.includes("leader")
      ? "ليدر الدفعة"
      : roleNames.includes("admin")
        ? "مشرف عام المنصة"
        : "مشرف المنصة";

    const metaName = String(meta.full_name || meta.name || "").trim();
    const metaTitle = String(meta.admin_title || "").trim();
    const fallbackName = email.split("@")[0] || "عضو الإدارة";
    const displayName = metaName || profile.name || fallbackName;
    const title = metaTitle || profile.title || defaultTitle;
    const initials = String(meta.admin_emblem || profile.emblem || displayName.trim().slice(0, 1)).toUpperCase() || "33";

    return {
      name: displayName,
      title,
      badge: String(meta.admin_badge || "").trim() || profile.badge || (title + " • محاسبة النيلين (الدفعة 33)"),
      emblem: initials,
      quote: String(meta.admin_quote || "").trim() || profile.quote || "مرحباً بك في لوحة قيادة محاسبة النيلين؛ كل ملف يُنظّم وكل مساهمة تُراجع تصنع أثراً حقيقياً لطلاب الدفعة."
    };
  }

  function renderAdminIdentity(currentUser, rolesList) {
    const idInfo = resolveAdminIdentity(currentUser, rolesList);
    if ($("#adminDisplayName")) $("#adminDisplayName").textContent = idInfo.name + " — " + idInfo.title;
    if ($("#adminRoleBadge")) $("#adminRoleBadge").textContent = idInfo.title;
    if ($("#adminAvatar")) $("#adminAvatar").textContent = idInfo.emblem;
    if ($("#whoami")) $("#whoami").textContent = currentUser.email + " · الأدوار: " + rolesList.map(x => x.role).join("، ");
  }

  function showWelcomeModal(currentUser, rolesList) {
    const modal = $("#welcomeModal");
    if (!modal) return;
    const p = resolveAdminIdentity(currentUser, rolesList);
    $("#welcomeTitle").textContent = "أهلاً وسهلاً، " + p.name;
    $("#welcomeRole").textContent = p.badge;
    $("#welcomeQuote").textContent = p.quote;
    $("#welcomeEmblem").textContent = p.emblem;
    modal.classList.remove("hidden");

    const closeBtn = $("#enterDashboardBtn");
    const closeFn = () => modal.classList.add("hidden");
    closeBtn?.addEventListener("click", closeFn, { once: true });
    modal.addEventListener("click", ev => { if (ev.target === modal) closeFn(); }, { once: true });
  }

  function showLogin(options = {}) {
    $("#loginPanel").classList.remove("hidden");
    $("#dashboard").classList.add("hidden");
    $("#logout").hidden = true;
    $("#welcomeModal")?.classList.add("hidden");
    if (options.focus !== false) {
      setTimeout(() => $("#loginEmail")?.focus({ preventScroll: true }), 60);
    }
  }

  function showDashboard(roles) {
    $("#loginPanel").classList.add("hidden");
    $("#dashboard").classList.remove("hidden");
    $("#logout").hidden = false;
    renderAdminIdentity(user, roles);
    const weekEl = document.querySelector('#briefForm input[name="week_start"]');
    if (weekEl && !weekEl.value) weekEl.value = new Date().toISOString().slice(0, 10);
  }

  const ADMIN_ROLES = ["admin", "leader", "moderator"];

  async function loadRoles(userId) {
    try {
      const { data, error } = await db.from("user_roles").select("role").eq("user_id", userId);
      if (error) return { roles: null, error };
      return { roles: Array.isArray(data) ? data : [], error: null };
    } catch (err) {
      return { roles: null, error: err };
    }
  }

  async function start() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) { showLogin(); return; }
    user = session.user;

    setLoginNotice("جارٍ التحقق من صلاحيات الحساب...", "info");
    const { roles, error } = await loadRoles(user.id);

    if (error) {
      /* خطأ شبكة أو سياسة قراءة لا يعني أن كلمة المرور خاطئة: لا نسجّل الخروج. */
      showLogin({ focus: false });
      setLoginNotice("", "");
      setLoginMessage("تم قبول البريد وكلمة المرور، لكن تعذّر التحقق من صلاحيات الحساب (" + String(error.message || error) + "). تحقق من الاتصال ثم اضغط «تسجيل الدخول» مرة أخرى — لا حاجة لإعادة تعيين كلمة المرور.", "error");
      return;
    }

    if (!roles.some(x => ADMIN_ROLES.includes(x.role))) {
      await db.auth.signOut();
      user = null;
      showLogin({ focus: false });
      setLoginMessage("تم قبول البريد وكلمة المرور، لكن هذا الحساب لا يملك صلاحية الإدارة. اطلب من مشرف المنصة إضافة دور admin أو leader لحسابك.", "error");
      return;
    }

    setLoginNotice("", "");
    setLoginMessage("", "");
    showDashboard(roles);
    await loadAll();
    showWelcomeModal(user, roles);
    restoreAdminTab();
  }

  async function loadAll() {
    await Promise.all([
      loadStructure(),
      loadResources(),
      loadFaqs(),
      loadAnnouncements(),
      loadBriefs(),
      loadWallPosts(),
      loadSubmissions(),
      loadStats()
    ]);
  }

  async function loadStats() {
    const statusEl = $("#statsStatus");
    if (statusEl) statusEl.textContent = "جارٍ تحميل الإحصائيات...";
    try {
      const cnt = await db.rpc("get_resource_download_counts");
      if (cnt.error) throw cnt.error;
      const counts = Object.fromEntries((cnt.data || []).map(x => [x.resource_id, Number(x.download_count || 0)]));
      const res = await db.from("resources").select("id,title,content_kind,status").eq("status", "published");
      if (res.error) throw res.error;
      const rows = res.data || [];
      const totalDownloads = rows.reduce((acc, r) => acc + Number(counts[r.id] || 0), 0);
      const byKind = {};
      rows.forEach(r => { const k = String(r.content_kind || r.status || "other"); byKind[k] = (byKind[k] || 0) + 1; });
      const top = rows.map(r => ({ r, c: Number(counts[r.id] || 0) })).sort((a, b) => b.c - a.c).slice(0, 5);
      const statsHtml = `
        <div class="admin-stats">
          <div class="stat-card"><strong>${rows.length}</strong><span>مورد منشور</span></div>
          <div class="stat-card"><strong>${totalDownloads}</strong><span>إجمالي التنزيلات</span></div>
          <div class="stat-card"><strong>${Object.keys(byKind).length}</strong><span>تصنيف محتوى</span></div>
        </div>
        <h3>أكثر الملفات تنزيلاً</h3>
        <div id="statsTopList" class="admin-list"></div>`;
      $("#statsGrid").innerHTML = statsHtml;
      $("#statsTopList").innerHTML = top.map((x, i) => `
        <div class="admin-row">
          <div><strong>#${i + 1} ${esc(x.r.title || "بدون عنوان")}</strong><small>${esc(x.r.content_kind || x.r.status || "")}</small></div>
          <div class="row-actions"><span class="badge">${x.c} تنزيل</span></div>
        </div>`).join("") || "لا توجد بيانات بعد.";
      if (statusEl) statusEl.textContent = "آخر تحديث: " + new Date().toLocaleString("ar-EG");
    } catch (err) {
      if (statusEl) statusEl.textContent = "تعذر تحميل الإحصائيات: " + (err?.message || err);
    }
  }

  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim().toLowerCase();
    const password = String(fd.get("password") || "");
    const btn = $("#loginSubmit");

    setLoginNotice("", "");
    if (!email || !password) {
      setLoginMessage("أدخل البريد الإلكتروني وكلمة المرور أولًا.", "error");
      return;
    }

    setLoginMessage("جارٍ التحقق من البريد وكلمة المرور...", "info");
    setBusy(btn, true, "جارٍ التحقق...");
    try {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) {
        setLoginMessage(authErrorMessage(error), "error");
        const pw = $("#loginPassword");
        if (pw) { pw.value = ""; pw.focus(); }
        return;
      }
      setLoginMessage("تم قبول البيانات، جارٍ فتح لوحة التحكم...", "success");
      await start();
    } catch (err) {
      setLoginMessage(authErrorMessage(err), "error");
    } finally {
      setBusy(btn, false);
    }
  });

  $("#logout").addEventListener("click", async () => {
    await db.auth.signOut();
    user = null;
    showLogin();
    setLoginMessage("تم تسجيل الخروج.", "info");
  });

  $("#showForgot").addEventListener("click", () => {
    $("#forgotForm").classList.remove("hidden");
    $("#showForgot").classList.add("hidden");
    setLoginMessage("", "");
    setLoginNotice("", "");
    const email = String($("#loginEmail")?.value || "").trim().toLowerCase();
    const forgotEmail = $("#forgotForm input[name='email']");
    if (forgotEmail && email && !forgotEmail.value) forgotEmail.value = email;
    setTimeout(() => forgotEmail?.focus({ preventScroll: true }), 60);
  });

  $("#cancelForgot").addEventListener("click", () => {
    $("#forgotForm").classList.add("hidden");
    $("#showForgot").classList.remove("hidden");
    setLoginMessage("", "");
  });

  $("#forgotForm").addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email") || "").trim().toLowerCase();
    if (!email) { setLoginMessage("أدخل بريد الحساب أولًا.", "error"); return; }

    const btn = $("#forgotSubmit");
    setBusy(btn, true, "جارٍ الإرسال...");
    setLoginMessage("جارٍ إرسال رابط الاستعادة إلى " + email + " ...", "info");
    try {
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: resetRedirectUrl() });
      if (error) {
        setLoginMessage("تعذر إرسال الرابط: " + authErrorMessage(error), "error");
        return;
      }
      setLoginMessage("إن كان البريد مسجّلًا فستصلك رسالة استعادة خلال دقائق. افتح الرابط من نفس الجهاز أو من أي جهاز، وستنقلك الصفحة إلى تعيين كلمة مرور جديدة.", "success");
      setLoginNotice("لم تصلك الرسالة؟ تحقق من مجلد الرسائل غير المرغوبة (Spam) ثم أعد المحاولة بعد بضع دقائق.", "info");
    } catch (err) {
      setLoginMessage("تعذر إرسال الرابط: " + authErrorMessage(err), "error");
    } finally {
      setBusy(btn, false);
    }
  });

  /* إظهار/إخفاء كلمة المرور وتنبيه Caps Lock */
  $("#toggleLoginPassword")?.addEventListener("click", () => {
    const input = $("#loginPassword");
    const btn = $("#toggleLoginPassword");
    if (!input || !btn) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.textContent = show ? "إخفاء" : "إظهار";
    btn.setAttribute("aria-label", show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
    btn.setAttribute("aria-pressed", String(show));
    input.focus({ preventScroll: true });
  });

  const capsHintEl = $("#capsHint");
  function syncCapsHint(e) {
    if (!capsHintEl) return;
    let on = false;
    try { on = Boolean(e.getModifierState && e.getModifierState("CapsLock")); } catch (_) {}
    capsHintEl.hidden = !on;
  }
  $("#loginPassword")?.addEventListener("keydown", syncCapsHint);
  $("#loginPassword")?.addEventListener("keyup", syncCapsHint);

  /* تبويبات اللوحة محفوظة في عنوان الصفحة */
  const ADMIN_TAB_IDS = ["resources", "structure", "faqs", "announcements", "briefs", "wall", "submissions", "stats"];
  function showAdminTab(name, updateHash = true) {
    const tab = ADMIN_TAB_IDS.includes(name) ? name : "resources";
    $$("[data-tab]").forEach(x => {
      const active = x.dataset.tab === tab;
      x.classList.toggle("active", active);
      x.setAttribute("aria-selected", active ? "true" : "false");
    });
    $$("#dashboard section[id$='Tab']").forEach(x => x.classList.add("hidden"));
    document.getElementById(tab + "Tab")?.classList.remove("hidden");
    if (updateHash) {
      try { history.replaceState(null, "", "#" + tab); } catch (_) {}
    }
  }
  function restoreAdminTab() {
    const hash = String(window.location.hash || "").replace(/^#/, "");
    if (ADMIN_TAB_IDS.includes(hash)) showAdminTab(hash, false);
  }
  $$("[data-tab]").forEach(b => b.addEventListener("click", () => showAdminTab(b.dataset.tab)));
  window.addEventListener("hashchange", restoreAdminTab);

  /* WAVE2 OPS: backup export button */
  $("#exportBackupBtn")?.addEventListener("click", exportBackupJson);

  /* رسالة نجاح بعد العودة من صفحة تعيين كلمة المرور */
  (function handleResetReturn() {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch (_) { return; }
    if (params.get("reset") !== "1") return;
    const email = String(params.get("email") || "").trim().toLowerCase();
    const emailInput = $("#loginEmail");
    if (emailInput && email) emailInput.value = email;
    const pw = $("#loginPassword");
    if (pw) pw.value = "";
    setLoginMessage("تم تحديث كلمة المرور بنجاح. سجّل الدخول بالكلمة الجديدة الآن — وإن اقترح المتصفح الكلمة القديمة فاختر «استخدام كلمة مرور أخرى».", "success");
    try { history.replaceState(null, "", window.location.pathname + window.location.hash); } catch (_) {}
  })();

  /* مزامنة الواجهة مع حالة الجلسة (انتهاء، خروج من جهاز آخر) */
  db.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" && !session) {
      user = null;
      showLogin({ focus: false });
    }
  });

  async function loadStructure() {
    const [yrRes, semRes, subRes] = await Promise.all([
      db.from("academic_years").select("*").order("level_no"),
      db.from("semesters").select("*,academic_years(level_no,name)").order("semester_no"),
      db.from("subjects").select("*,semesters(name,semester_no,academic_years(level_no))").order("name")
    ]);
    if (yrRes.error || semRes.error || subRes.error) { message("تعذر تحميل البنية الأكاديمية: " + [yrRes.error,semRes.error,subRes.error].filter(Boolean).map(x=>x.message).join(" | ")); return; }
    const years = yrRes.data || [];
    const sems = semRes.data || [];
    const subs = subRes.data || [];
    activeSubjectsCache = subs.filter(s => s.is_active);

    const yearSelect = $("#yearSelect");
    if (yearSelect) yearSelect.innerHTML = years.map(y => `<option value="${y.id}">المستوى ${y.level_no} — ${esc(y.name)}</option>`).join("");
    $("#semesterSelect").innerHTML = sems.map(s => `<option value="${s.id}">السنة ${s.academic_years?.level_no || ""} — ${esc(s.name)} (${s.semester_no})</option>`).join("");
    $("#subjectSelect").innerHTML = subs.filter(s => s.is_active).map(s => `<option value="${s.id}">${esc(s.name)} — السنة ${s.semesters?.academic_years?.level_no || ""} / ${esc(s.semesters?.name || "")}</option>`).join("");

    $("#yearList").innerHTML = years.map(y => `
      <div class="admin-row">
        <div><strong>${esc(y.name)}</strong> (المستوى ${y.level_no}) <span class="status-pill">${y.is_active ? "نشط" : "معطّل"}</span></div>
        <div class="row-actions">
          <button data-toggle-active="academic_years" data-id="${y.id}" data-active="${!y.is_active}">${y.is_active ? "تعطيل" : "تفعيل"}</button>
        </div>
      </div>`).join("") || "لا توجد سنوات.";

    $("#semesterList").innerHTML = sems.map(s => `
      <div class="admin-row">
        <div><strong>${esc(s.name)}</strong> (سمستر ${s.semester_no}) · السنة ${s.academic_years?.level_no || ""} <span class="status-pill">${s.is_active ? "نشط" : "معطّل"}</span></div>
        <div class="row-actions">
          <button data-toggle-active="semesters" data-id="${s.id}" data-active="${!s.is_active}">${s.is_active ? "تعطيل" : "تفعيل"}</button>
        </div>
      </div>`).join("") || "لا توجد سمسترات.";

    $("#subjectList").innerHTML = subs.map(s => `
      <div class="admin-row">
        <div><strong>${esc(s.name)}</strong><small>السنة ${s.semesters?.academic_years?.level_no || ""} · ${esc(s.semesters?.name || "")} · ${s.is_active ? "نشطة" : "معطّلة"}</small></div>
        <div class="row-actions">
          <button data-toggle-active="subjects" data-id="${s.id}" data-active="${!s.is_active}">${s.is_active ? "تعطيل" : "تفعيل"}</button>
          <button class="danger" data-del-table="subjects" data-id="${s.id}">حذف</button>
        </div>
      </div>`).join("") || "لا توجد مواد.";
  }

  $("#subjectForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await db.from("subjects").insert({ semester_id: f.get("semester_id"), name: String(f.get("name")).trim(), description: String(f.get("description") || "").trim() || null, is_active: true });
    if (error) { message("فشل إضافة المادة: " + error.message); return; }
    e.currentTarget.reset();
    message("تمت إضافة المادة الدراسية.");
    await loadStructure();
  });

  $("#resourceForm").addEventListener("submit", async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    const f = new FormData(form);
    const file = f.get("file");
    let path = null;
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (file?.size) {
        message("جارٍ رفع الملف إلى التخزين...");
        const ext = (file.name.match(/\.([A-Za-z0-9]{1,10})$/) || [])[1]?.toLowerCase() || "bin";
        path = "resources/" + crypto.randomUUID() + "." + ext;
        const up = await db.storage.from("academic-resources").upload(path, file);
        if (up.error) { message("فشل رفع الملف: " + up.error.message); return; }
        message("تم رفع الملف. جارٍ حفظ البيانات...");
      } else {
        message("جارٍ حفظ البيانات...");
      }

      const { error } = await db.from("resources").insert({
        subject_id: f.get("subject_id"),
        title: f.get("title"),
        description: f.get("description") || null,
        resource_type: f.get("resource_type"),
        content_category: f.get("content_category") === "official" ? "official" : "additional",
        content_kind: ["lecture", "sheet", "exam", "summary"].includes(String(f.get("content_kind") || "")) ? f.get("content_kind") : null,
        status: f.get("status"),
        file_path: path,
        external_url: f.get("external_url") || null,
        file_name: file?.name || null,
        file_size: file?.size || null,
        created_by: user.id
      });

      if (error) {
        if (path) await db.storage.from("academic-resources").remove([path]);
        message("فشل الحفظ: " + error.message);
        return;
      }

      form.reset();
      message("تم حفظ المورد بنجاح.");
      await loadResources();
    } catch (err) {
      if (path) await db.storage.from("academic-resources").remove([path]).catch(() => {});
      message("فشل الحفظ: " + (err?.message || "حدث خطأ غير متوقع"));
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  async function loadResources() {
    const { data, error } = await db.from("resources").select("id,title,resource_type,content_kind,status,file_path,created_at,subjects(name)").order("created_at", { ascending: false }).limit(50);
    if (error) { $("#resourceList").innerHTML = esc(error.message); return; }
    $("#resourceList").innerHTML = (data || []).map(r => `
      <div class="admin-row">
        <div>
          <strong>${esc(r.title)}</strong>
          <small>${esc(r.subjects?.name || "بدون مادة")} · ${esc(r.content_kind || r.resource_type)} · ${r.status === "published" ? "منشور" : "مسودة"}</small>
        </div>
        <div class="row-actions">
          <button data-toggle-status="resources" data-id="${r.id}" data-next="${r.status === "published" ? "draft" : "published"}">${r.status === "published" ? "تحويل لمسودة" : "نشر"}</button>
          <button class="danger" data-del-resource="${r.id}" data-path="${esc(r.file_path || "")}">حذف</button>
        </div>
      </div>`).join("") || "لا توجد موارد بعد.";
  }

  $("#faqForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await db.from("faqs").insert({ question: f.get("question"), answer: f.get("answer"), status: f.get("status"), created_by: user.id });
    if (error) { message(error.message); return; }
    e.currentTarget.reset();
    message("تم حفظ السؤال.");
    loadFaqs();
  });

  $("#announcementForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await db.from("announcements").insert({ title: f.get("title"), content: f.get("content"), priority: f.get("priority"), status: f.get("status"), created_by: user.id });
    if (error) { message(error.message); return; }
    e.currentTarget.reset();
    message("تم حفظ الإعلان.");
    loadAnnouncements();
  });

  async function loadFaqs() {
    const { data, error } = await db.from("faqs").select("id,question,status").order("created_at", { ascending: false });
    $("#faqList").innerHTML = error ? esc(error.message) : (data || []).map(x => `
      <div class="admin-row">
        <div>${esc(x.question)}<small>${x.status === "published" ? "منشور" : "مسودة"}</small></div>
        <div class="row-actions">
          <button data-toggle-status="faqs" data-id="${x.id}" data-next="${x.status === "published" ? "draft" : "published"}">${x.status === "published" ? "إلغاء النشر" : "نشر"}</button>
          <button class="danger" data-del-table="faqs" data-id="${x.id}">حذف</button>
        </div>
      </div>`).join("") || "لا توجد أسئلة.";
  }

  async function loadAnnouncements() {
    const { data, error } = await db.from("announcements").select("id,title,priority,status").order("created_at", { ascending: false });
    $("#announcementList").innerHTML = error ? esc(error.message) : (data || []).map(x => `
      <div class="admin-row">
        <div>${esc(x.title)}<small>${esc(x.priority)} · ${x.status === "published" ? "منشور" : "مسودة"}</small></div>
        <div class="row-actions">
          <button data-toggle-status="announcements" data-id="${x.id}" data-next="${x.status === "published" ? "draft" : "published"}">${x.status === "published" ? "إلغاء النشر" : "نشر"}</button>
          <button class="danger" data-del-table="announcements" data-id="${x.id}">حذف</button>
        </div>
      </div>`).join("") || "لا توجد إعلانات.";
  }

  /* ===== بريف الأسبوع ===== */
  let briefStatsSnapshot = {};

  const briefDateText = (d) => {
    try { return new Date(d).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }); }
    catch (_) { return String(d).slice(0, 10); }
  };

  function briefFormEls() {
    const form = $("#briefForm");
    return {
      form,
      title: form?.querySelector('input[name="title"]'),
      body: form?.querySelector('textarea[name="body"]'),
      week: form?.querySelector('input[name="week_start"]'),
      status: form?.querySelector('select[name="status"]'),
      id: $("#briefEditId")
    };
  }

  function resetBriefForm() {
    const el = briefFormEls();
    if (!el.form) return;
    el.form.reset();
    if (el.id) el.id.value = "";
    if (el.week) el.week.value = new Date().toISOString().slice(0, 10);
    if (el.status) el.status.value = "draft";
    briefStatsSnapshot = {};
  }

  async function loadBriefs() {
    const listEl = $("#briefList");
    if (!listEl) return;
    try {
      const { data, error } = await db.from("briefs")
        .select("id,title,status,week_start,published_at,created_at")
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw error;
      listEl.innerHTML = (data || []).map(x => `
        <div class="admin-row">
          <div>${esc(x.title)}<small>${x.status === "published" ? "منشور" : x.status === "hidden" ? "مخفي" : "مسودة"} · ${esc(x.week_start || "")}</small></div>
          <div class="row-actions">
            <button data-edit-brief="${x.id}">تعديل</button>
            <button data-toggle-brief="${x.id}" data-next="${x.status === "published" ? "hidden" : "published"}">${x.status === "published" ? "إخفاء" : "نشر"}</button>
            <button class="danger" data-del-brief="${x.id}">حذف</button>
          </div>
        </div>`).join("") || "لا توجد بريفات بعد.";
    } catch (err) {
      listEl.innerHTML = '<p class="status">جدول البريفات غير مهيأ بعد: شغّل <code>sql/2026-briefs.sql</code> في Supabase ثم أعد التحميل.</p>';
    }
  }

  async function loadWallPosts() {
    const listEl = $("#wallPostList");
    if (!listEl) return;
    try {
      const { data, error } = await db.from("wall_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(80);
      if (error) throw error;
      listEl.innerHTML = (data || []).map(x => {
        const url = x.image_path ? db.storage.from("wall").getPublicUrl(x.image_path).data.publicUrl : "";
        return `
        <div class="admin-row wall-admin-row">
          ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="wall-admin-thumb" src="${esc(url)}" alt=""></a>` : ""}
          <div>
            <strong>${esc(x.name || "بدون اسم")}</strong>
            <small>${x.status === "approved" ? "منشور" : x.status === "hidden" ? "مخفي" : "بانتظار المراجعة"} · ${new Date(x.created_at).toLocaleString("ar")}</small>
            <p>${esc(x.caption || "—")}</p>
          </div>
          <div class="row-actions">
            <button data-wall-status="${x.id}" data-next="approved" ${x.status === "approved" ? "disabled" : ""}>نشر</button>
            <button data-wall-status="${x.id}" data-next="hidden" ${x.status === "hidden" ? "disabled" : ""}>إخفاء</button>
            <button class="danger" data-wall-del="${x.id}" data-path="${esc(x.image_path || "")}">حذف</button>
          </div>
        </div>`;
      }).join("") || "لا منشورات بعد.";
    } catch (err) {
      listEl.innerHTML = '<p class="status">جدول الجدار غير مهيأ بعد: شغّل <code>sql/2026-quiz-wall.sql</code> في Supabase ثم أعد التحميل.</p>';
    }
  }

  function generateBriefDraft() {
    const el = briefFormEls();
    const body = [
      "مهنة ومعايير",
      "• ",
      "",
      "مهارات وسوق العمل",
      "• ",
      "",
      "اقتصاد السودان",
      "• ",
      "",
      "الجامعات والتصنيفات",
      "• "
    ].join("\n");
    if (el.title) el.title.value = "بريف الأسبوع — " + briefDateText(new Date());
    if (el.body) el.body.value = body;
    if (el.week && !el.week.value) el.week.value = new Date().toISOString().slice(0, 10);
    briefStatsSnapshot = {};
    message("قالب بريف جاهز: اكتب النقاط تحت كل قسم (واحذف القسم الفارغ) ثم احفظ. أرقام المكتبة تُعرض في قسم المكتبة ولا تُذكر هنا.");
  }

  $("#briefGenerateBtn")?.addEventListener("click", generateBriefDraft);
  $("#briefNewBtn")?.addEventListener("click", () => { resetBriefForm(); message("نموذج بريف جديد."); });

  $("#briefForm")?.addEventListener("submit", async e => {
    e.preventDefault();
    const el = briefFormEls();
    const title = String(el.title?.value || "").trim();
    const body = String(el.body?.value || "").trim();
    if (!title || !body) { message("العنوان والنص مطلوبان."); return; }
    const status = String(el.status?.value || "draft");
    const payload = {
      title,
      body,
      status,
      week_start: String(el.week?.value || "") || new Date().toISOString().slice(0, 10),
      stats: briefStatsSnapshot || {}
    };
    if (status === "published") payload.published_at = new Date().toISOString();
    const id = el.id?.value;
    const q = id
      ? db.from("briefs").update(payload).eq("id", id)
      : db.from("briefs").insert({ ...payload, created_by: user.id });
    const { error } = await q;
    if (error) { message("فشل الحفظ: " + error.message); return; }
    message(id ? "تم تحديث البريف." : "تم حفظ البريف.");
    resetBriefForm();
    await loadBriefs();
  });

  async function loadSubmissions() {
    const { data, error } = await db.from("submissions").select("*,subjects(id,name),semesters(name,academic_years(level_no))").eq("status", "pending").order("created_at", { ascending: false });
    $("#submissionList").innerHTML = error ? esc(error.message) : (data || []).map(x => `
      <div class="admin-row">
        <div>
          <strong>${esc(x.title)}</strong>
          <small>${esc(subTypeLabels[x.submission_type] || x.submission_type)} · ${x.semesters ? "السنة " + esc(x.semesters?.academic_years?.level_no || "؟") + " · " + esc(x.semesters?.name || "") + " · " + esc(x.subjects?.name || "بدون مقرر محدد") + " · " : ""} ${esc(x.submitter_name || "مساهم")} · ${new Date(x.created_at).toLocaleString("ar")}</small>
          ${x.file_name ? `<small>ملف مرفق: <strong>${esc(x.file_name)}</strong>${x.file_size ? " · " + (x.file_size/1048576).toFixed(2) + " MB" : ""}</small>` : ""}
          <p>${esc(x.content || "")}</p>
        </div>
        <div class="row-actions">
          ${x.file_path ? `<button data-preview-file="${esc(x.file_path)}" data-fname="${esc(x.file_name || "file")}">معاينة الملف</button>` : ""}
          ${x.submission_type === "resource" ? `<button class="ok" data-publish-sub="${x.id}" data-sub-id="${esc(x.subjects?.id || x.subject_id || "")}" data-title="${esc(x.title)}" data-desc="${esc(x.content || "")}" data-fpath="${esc(x.file_path || "")}" data-fname="${esc(x.file_name || "")}" data-fsize="${esc(x.file_size || 0)}">اعتماد ونشر</button>` : `<button class="ok" data-review="${x.id}" data-state="approved">تمت المراجعة</button>${x.submission_type === "schedule" ? `<button class="ok" data-publish-announcement="${x.id}" data-title="${esc(x.title)}" data-content="${esc(x.content || "")}">نشر كإعلان</button>` : ""}${x.submission_type === "faq" ? `<button class="ok" data-publish-faq="${x.id}" data-title="${esc(x.title)}" data-content="${esc(x.content || "")}">نشر كسؤال شائع</button>` : ""}`}
          <button class="danger" data-review="${x.id}" data-state="rejected">رفض</button>
        </div>
      </div>`).join("") || "لا توجد مساهمات معلقة.";
  }

  document.addEventListener("click", async e => {
    const togActive = e.target.closest("[data-toggle-active]");
    if (togActive) {
      const tbl = togActive.dataset.toggleActive;
      const active = togActive.dataset.active === "true";
      const { error } = await db.from(tbl).update({ is_active: active }).eq("id", togActive.dataset.id);
      message(error ? error.message : "تم تحديث الحالة.");
      await loadStructure();
      return;
    }

    const togStatus = e.target.closest("[data-toggle-status]");
    if (togStatus) {
      const tbl = togStatus.dataset.toggleStatus;
      const next = togStatus.dataset.next;
      const patch = { status: next };
      if (tbl === "briefs" && next === "published") patch.published_at = new Date().toISOString();
      const { error } = await db.from(tbl).update(patch).eq("id", togStatus.dataset.id);
      message(error ? error.message : "تم تحديث حالة النشر.");
      if (tbl === "resources") await loadResources();
      if (tbl === "faqs") await loadFaqs();
      if (tbl === "announcements") await loadAnnouncements();
      if (tbl === "briefs") await loadBriefs();
      return;
    }

    const editBrief = e.target.closest("[data-edit-brief]");
    if (editBrief) {
      const { data, error } = await db.from("briefs").select("*").eq("id", editBrief.dataset.editBrief).maybeSingle();
      if (error || !data) { message(error ? error.message : "لم يُعثر على البريف."); return; }
      const el = briefFormEls();
      if (el.id) el.id.value = data.id;
      if (el.title) el.title.value = data.title || "";
      if (el.body) el.body.value = data.body || "";
      if (el.week) el.week.value = data.week_start || "";
      if (el.status) el.status.value = data.status || "draft";
      briefStatsSnapshot = data.stats || {};
      message("تحرير البريف: عدّل ثم احفظ.");
      el.form?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const delBrief = e.target.closest("[data-del-brief]");
    if (delBrief && confirm("حذف هذا البريف نهائياً؟")) {
      const { error } = await db.from("briefs").delete().eq("id", delBrief.dataset.delBrief);
      message(error ? error.message : "تم حذف البريف.");
      await loadBriefs();
      return;
    }

    const wallStatus = e.target.closest("[data-wall-status]");
    if (wallStatus) {
      const next = wallStatus.dataset.next;
      const patch = { status: next };
      if (next === "approved") patch.approved_at = new Date().toISOString();
      const { error } = await db.from("wall_posts").update(patch).eq("id", wallStatus.dataset.wallStatus);
      message(error ? error.message : (next === "approved" ? "تم نشر المنشور على الجدار." : "تم إخفاء المنشور."));
      await loadWallPosts();
      return;
    }

    const wallDel = e.target.closest("[data-wall-del]");
    if (wallDel && confirm("حذف منشور الجدار نهائياً؟")) {
      const path = wallDel.dataset.path;
      if (path) { try { await db.storage.from("wall").remove([path]); } catch (_) {} }
      const { error } = await db.from("wall_posts").delete().eq("id", wallDel.dataset.wallDel);
      message(error ? error.message : "تم حذف المنشور.");
      await loadWallPosts();
      return;
    }

    const delRes = e.target.closest("[data-del-resource]");
    if (delRes && confirm("حذف هذا المورد نهائياً؟")) {
      const path = delRes.dataset.path;
      const { error } = await db.from("resources").delete().eq("id", delRes.dataset.delResource);
      if (error) { message("فشل الحذف: " + error.message); return; }
      if (path) { const { error: storageError } = await db.storage.from("academic-resources").remove([path]); if (storageError) { message("حُذف سجل المورد، لكن تعذر حذف الملف من التخزين: " + storageError.message + " — يلزم تنظيف الملف يدوياً."); await loadResources(); return; } }
      message("تم حذف المورد والملف.");
      await loadResources();
      return;
    }

    const delTbl = e.target.closest("[data-del-table]");
    if (delTbl && confirm("تأكيد الحذف؟")) {
      const tbl = delTbl.dataset.delTable;
      const { error } = await db.from(tbl).delete().eq("id", delTbl.dataset.id);
      message(error ? error.message : "تم الحذف.");
      if (tbl === "subjects") await loadStructure();
      if (tbl === "faqs") await loadFaqs();
      if (tbl === "announcements") await loadAnnouncements();
      return;
    }

    const prevFile = e.target.closest("[data-preview-file]");
    if (prevFile) {
      const fpath = prevFile.dataset.previewFile;
      if (!fpath) { message("لا يوجد ملف مرفق للمعاينة."); return; }
      message("جارٍ تجهيز رابط المعاينة...");
      const { data, error } = await db.storage.from("academic-resources").createSignedUrl(fpath, 120);
      if (error || !data?.signedUrl) {
        message("تعذر فتح الملف: " + (error?.message || "تحقق من صلاحيات التخزين"));
        return;
      }
      window.open(data.signedUrl, "_blank", "noopener");
      message("تم فتح معاينة الملف.");
      return;
    }

    const pubSub = e.target.closest("[data-publish-sub]");
    if (pubSub) {
      let chosenSubjectId = pubSub.dataset.subId || "";
      if (!chosenSubjectId) {
        if (!activeSubjectsCache.length) {
          message("لا توجد مواد نشطة متاحة للنشر. أضف مادة أولاً من تبويب السنوات والمواد.");
          return;
        }
        const listText = activeSubjectsCache
          .map((s, idx) => `${idx + 1}) ${s.name} (السنة ${s.semesters?.academic_years?.level_no || ""} - ${s.semesters?.name || ""})`)
          .join("\n");
        const pick = prompt("اختر رقم المادة التي سيُنشر تحتها هذا الملف:\n" + listText);
        const idxNum = Number(pick) - 1;
        if (!pick || Number.isNaN(idxNum) || !activeSubjectsCache[idxNum]) {
          message("تم إلغاء الاعتماد والنشر.");
          return;
        }
        chosenSubjectId = activeSubjectsCache[idxNum].id;
      }

      const fpath = pubSub.dataset.fpath || null;
      const fname = pubSub.dataset.fname || null;
      const fsize = Number(pubSub.dataset.fsize || 0) || null;
      const ext = (fname || fpath || "").split(".").pop().toLowerCase();
      const inferredType = ext === "pdf"
        ? "pdf"
        : ["doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt"].includes(ext)
          ? "document"
          : ["png", "jpg", "jpeg", "webp"].includes(ext)
            ? "image"
            : "other";

      pubSub.disabled = true;
      message("جارٍ اعتماد ونشر المساهمة في المكتبة...");
      try {
        /* P4: اعتماد ذري عبر RPC */
        if (chosenSubjectId && chosenSubjectId !== pubSub.dataset.subId) {
          const { error: sErr } = await db.from("submissions").update({ subject_id: chosenSubjectId }).eq("id", pubSub.dataset.publishSub);
          if (sErr) throw sErr;
        }
        const { error: insErr } = await db.rpc("approve_resource_submission", { p_submission_id: pubSub.dataset.publishSub });
        if (insErr) throw insErr;

        message("تم اعتماد المساهمة ونشرها في المكتبة بنجاح.");
        await Promise.all([loadSubmissions(), loadResources()]);
      } catch (err) {
        message("فشل الاعتماد والنشر: " + (err?.message || "خطأ غير متوقع"));
      } finally {
        pubSub.disabled = false;
      }
      return;
    }

    const pubAnn = e.target.closest("[data-publish-announcement]");
    if (pubAnn) {
      pubAnn.disabled = true;
      try {
        const annex = {
          title: String(pubAnn.dataset.title || "جدول أو موعد جديد").trim(),
          content: String(pubAnn.dataset.content || pubAnn.dataset.title || "").trim(),
          priority: "normal",
          status: "published",
          created_by: user.id
        };
        const { error } = await db.from("announcements").insert(annex);
        if (error) throw error;
        await db.from("submissions").update({ status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", pubAnn.dataset.publishAnnouncement);
        message("نُشر الجدول في الإعلانات وتم اعتماد المساهمة.");
        await Promise.all([loadSubmissions(), loadAnnouncements()]);
      } catch (err) {
        message("تعذر نشر الجدول: " + (err?.message || "خطأ غير متوقع"));
        pubAnn.disabled = false;
      }
      return;
    }

    const pubFaq = e.target.closest("[data-publish-faq]");
    if (pubFaq) {
      pubFaq.disabled = true;
      try {
        const item = {
          question: String(pubFaq.dataset.title || "").trim(),
          answer: String(pubFaq.dataset.content || "").trim(),
          status: "published",
          created_by: user.id
        };
        if (!item.question || !item.answer) throw new Error("السؤال أو الإجابة فارغ.");
        const { error } = await db.from("faqs").insert(item);
        if (error) throw error;
        await db.from("submissions").update({ status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", pubFaq.dataset.publishFaq);
        message("نُشر السؤال في الأسئلة الشائعة وتم اعتماد المساهمة.");
        await Promise.all([loadSubmissions(), loadFaqs()]);
      } catch (err) {
        message("تعذر نشر السؤال: " + (err?.message || "خطأ غير متوقع"));
        pubFaq.disabled = false;
      }
      return;
    }

    const rev = e.target.closest("[data-review]");
    if (rev) {
      const { error } = await db.from("submissions").update({
        status: rev.dataset.state,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString()
      }).eq("id", rev.dataset.review);
      message(error ? error.message : "تم تحديث حالة المساهمة.");
      await loadSubmissions();
    }
  });

  start();
})();

// === ADMIN_SMART_PLACEMENT_MATCH ===
(() => {
  function extractPlacementMeta(text) {
    const raw = String(text || "");
    const yearMatch = raw.match(/السنة\s*(\d+)/);
    const semMatch = raw.match(/السمستر\s*(\d+)/);
    return {
      year: yearMatch ? String(Number(yearMatch[1])) : "",
      semester: semMatch ? String(Number(semMatch[1])) : ""
    };
  }

  function decoratePendingCards() {
    const cards = document.querySelectorAll('[data-publish-sub]');
    cards.forEach((btn) => {
      const card = btn.closest('article, .card, .item, .submission-card, li, tr, div') || btn.parentElement;
      if (!card || card.querySelector('.admin-placement-badge')) return;

      const meta = extractPlacementMeta(btn.dataset.desc || card.textContent || "");
      if (!meta.year && !meta.semester) return;

      const labelParts = [
        meta.year ? `السنة ${meta.year}` : "",
        meta.semester ? `السمستر ${meta.semester}` : ""
      ].filter(Boolean);

      const badge = document.createElement('div');
      badge.className = 'admin-placement-badge';
      badge.style.cssText = [
        'display:inline-flex',
        'align-items:center',
        'gap:6px',
        'margin:6px 0',
        'padding:3px 9px',
        'border-radius:999px',
        'font-size:11.5px',
        'font-weight:700',
        'background:rgba(16,185,129,.12)',
        'color:#065f46',
        'border:1px solid rgba(16,185,129,.28)'
      ].join(';');
      badge.textContent = `التصنيف المقترح: ${labelParts.join(' • ')}`;

      btn.parentElement?.insertBefore(badge, btn);
    });
  }

  const origPrompt = window.prompt.bind(window);
  window.prompt = function(message, defaultValue) {
    const msg = String(message || "");
    if (msg.includes("رقم المادة") || msg.includes("المادة") || msg.includes("اختر")) {
      const activeBtn = document.activeElement?.closest?.('[data-publish-sub]') || document.querySelector('[data-publish-sub]:hover');
      const meta = extractPlacementMeta(activeBtn?.dataset?.desc || document.body.innerText || "");
      if (meta.year || meta.semester) {
        const hint = [
          meta.year ? `السنة ${meta.year}` : "",
          meta.semester ? `السمستر ${meta.semester}` : ""
        ].filter(Boolean).join(" • ");
        msg = `${msg}\n[التصنيف المحدد من الطالب: ${hint}]`;
      }
    }
    return origPrompt(msg, defaultValue);
  };

  function bindAdminPlacementAssist() {
    decoratePendingCards();
    const obs = new MutationObserver(() => {
      clearTimeout(window.__adminPlacementTimer);
      window.__adminPlacementTimer = setTimeout(decoratePendingCards, 120);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindAdminPlacementAssist, { once: true });
  } else {
    bindAdminPlacementAssist();
  }
})();
