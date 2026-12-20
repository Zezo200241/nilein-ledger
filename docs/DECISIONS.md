# قرارات معمارية — محاسبة النيلين (الدفعة 33)

- **التاريخ:** 2026-12-18
- **الحالة المرجعية:** `main` عند `450f246` (آخر نشر حي: `https://acc-batch33.onrender.com`)
- **نطاق الجولة:** ترقية المهارات إلى بوابات جودة + توثيق القرارات والفجوات. **لم يُعدَّل كود الصفحات.**

## 1) بنية الصفحات والهيكل المشترك
- اعتماد صفحات مستقلة: `index.html` (هبوط فقط: hero + quick bento + official links) و`library.html` و`years.html` و`contribute.html` و`updates.html` و`about.html`، مع إبقاء `students.html` و`wall.html` و`challenge.html` و`college.html` كما هي.
- `js/shell.js` هو الهيكل المشترك: الثيم، قائمة الجوال، تذييل موحّد، شريط التقدم، التوست، تفعيل الرابط النشط.
- الخطوط محلية في `/fonts` (IBM Plex Sans Arabic، Cairo المتغير، Manrope المتغير، Tajawal) — باستثناء `@import` خارجي متبقٍ في أول `css/styles.css` (دَين موثّق أدناه).
- التوجيه القديم عبر الهاش في رأس `index.html` (`#library`, `#years`, `#contributions`, `#about`, `#exams`, `#subject:` → الصفحات المستقلة).
- شريط التنقل السفلي في `js/modern.js`: 5 عناصر (الرئيسية، السنوات، المكتبة، الامتحانات، ساهم). الصفحات التي تحمّله: `index`, `years`, `contribute`, `updates`, `about`, `college`.

## 2) نظام التصميم والطبقات
- ترتيب الطبقات المعتمد في الصفحات العامة الست: `css/styles.css` → `css/polish.css` → `css/modern.css` → `css/design-v2.css` (آخر طبقة تغلب).
- الرموز الأساسية في `css/design-v2.css`: `--v2-radius: 18px`, `--v2-radius-sm: 12px`, `--v2-pill: 999px`, `--v2-measure: 66ch` + الألوان الأساسية في `styles.css` (`--bg --surface --text --muted --line --emerald --cyan --blue`).
- خط الأساس المقفول بعد `450f246`:
  - `!important`: `styles.css` 159، `modern.css` 12، `design-v2.css` 4، `index.html` 21، `library.html` 1، `contribute.html` 1، `admin.html` 1 — الإجمالي **199**.
  - `setProperty(..., "important")` في JS: **8** كلها في `js/nilein-contrib.js`.
  - كتل `<style>` المضمنة: `index.html` 4، `library.html` 2، `contribute.html` 2، `admin.html` 2، `reset-password.html` 1.
  - قيم صلبة في CSS (بلا token): ألوان/أنصاف أقطار = `styles.css` 281/86، `modern.css` 288/90، `design-v2.css` 236/27، `polish.css` 7/3.
- البوابة: `/root/.buddy/work/.claude/skills/nilein-design-system-enforcer/scripts/design_gate.py`.
- **الحالة الآن:** FAIL واحد = `css/styles.css:1` يستورد Google Fonts خارجيًا (يكسر الخطوط المحلية/العمل دون اتصال). WARN خط الأساس: `library.html` لا يحمّل `js/modern.js` (بلا شريط سفلي)، وفروق تنقل: `index.html` (8 روابط: تشمل `college.html` وتفتقد `challenge/wall`) و`college.html` (7 روابط: تشمل `college.html` وتفتقد `students/challenge/wall`) مقابل المجموعة المرجعية (9 روابط تشمل `students/challenge/wall` وتفتقد `college.html`). `--strict` يحوّل هذه الـ WARN إلى FAIL.

## 3) الموثوقية والـ Service Worker
- `sitemap.xml`: 10 روابط عامة على `https://acc-batch33.onrender.com` (`/` + `college, students, challenge, wall, updates, library, years, contribute, about`). `admin.html` و`reset-password.html` مستثنتان عمدًا (خاصة/مصادقة).
- `sw.js` الحالي: `VERSION = "nilein-shell-v28"` و`CACHE = "nilein-shell-" + VERSION` (يُنتج اسمًا مكرر البادئة `nilein-shell-nilein-shell-v28` — تجميلي لكن يُستحسن توحيده لاحقًا).
- البوابة: `/root/.buddy/work/.claude/skills/nilein-reliability-gate/scripts/reliability_gate.py` (تتضمن اختبار Chromium CDP للكاش والعمل دون اتصال، وتنظّف ملفها المؤقت تلقائيًا).
- **الحالة الآن (FAIL المتوقع قبل الإصلاح):**
  1. `css/styles.css:1` خطوط خارجية.
  2. `SHELL` ناقص **19** أصلًا مطلوبًا للصفحات العامة: 5 JS (`app.js`, `supabase-config.js`, `nilein-contrib.js`, `nilein-viewer.js`, `auth-recovery-guard.js`) + 12 خطًا عربيًا/لاتينيًا (من أصل 19 في `/fonts`) + أيقونتا manifest (`icon-192.png`, `icon-maskable.png`).
  3. تسجيل الـ SW موجود في `index.html` فقط؛ الدخول المباشر إلى `library.html` لا يسجّل Service Worker.
  4. عند انقطاع الشبكة، `navigate` في `sw.js` يعيد `caches.match("/index.html")` لأي صفحة؛ لذلك فتح `library.html` دون اتصال يعرض صفحة الهبوط بدل المكتبة.
- اجتياز هذه البوابة شرط إلزامي قبل أي `git push` مستقبلي (انظر مهارة `nilein-release`).

## 4) البنود المؤجلة (بعد `450f246`)
1. **`js/admin.js` + `user_metadata`:** لوحة الإدارة (1035 سطرًا) تستخدم `user_metadata` للعرض فقط (`admin_title`, `admin_badge`, `admin_emblem`, `admin_quote`, `full_name`) بينما الصلاحيات تُفحص من `user_roles` (سليم حاليًا). يحتاج جولة مستقلة لتدقيق نموذج الملف الشخصي/السياسات واختبار الدخول دون كسر RLS.
2. **توحيد `faq-data.json`:** `faq-data.json` (7 أسئلة) غير مستخدم حاليًا؛ الأسئلة مكررة حرفيًا داخل `js/app.js:21` و`js/admin.js:1` (`window.NILEIN_FAQS`). الخطة: مصدر واحد (fetch أو `js/faqs.js`) مع تحديث `SHELL`، دون تكرار.
3. **تقسيم `js/app.js`:** 3897 سطرًا / 163KB تغطي المكتبة، المعاينة، الفلترة، التذييل، لوحة الصدارة والمساهمة. يُقسَّم تدريجيًا حسب `nilein-refactor-modular` (وحدة واحدة لكل جولة). ملاحظات مرتبطة: `index.html` لا يزال يحمل `previewDialog` + `nilein-viewer.js` + شاشة splash قديمة رغم أن المعاينة انتقلت للمكتبة؛ `contribute.html` يحمّل `app.js` كاملًا لاستخدام جزء من لوحة الصدارة؛ `js/modern.js` فيه بقايا `#topSectionTabs` المحذوف.

## 5) قواعد الحوكمة
- لا `git push`/نشر إلا بموافقة صريحة (`phone_confirm`).
- لا تُقرأ الملفات الضخمة كاملة (`index.html`, `js/app.js`, `js/challenge.js`, `js/admin.js`, `css/*.css`)؛ تُستخدم `grep`/`sed`/Python.
- لا مساس ببيانات Supabase أو منطق الجولة أو النصوص العربية دون طلب صريح.
- خط الأساس في البوابات لا يُرفع إلا بقرار موثّق هنا وبموافقة المستخدم.
- `DESIGN.md` في جذر `/tmp/nilein` ملف تحليل تصميم غير متتبع — لا يُضاف إلى commit النشر.

## 6) دفعة «دليل الطالب» (2026-12-20)
- **السياق:** بناءً على تقرير تحليل أرشيف مجموعات الدفعة، أُضيفت حزمة إضافات كبرى تعالج الفجوات الأكاديمية والإجرائية الأكثر طلباً بدل الاكتفاء بالجداول المصوّرة.
- **صفحة جديدة `guide.html`:** تجمع بطاقة «الحالة والمواعيد»، الجداول الرسمية الثلاثة (محاضرات المستوى الثاني 2026–2027 + ملاحق المستوى الأول الفصل الأول والثاني يناير 2027) مع ملف `.ics`، 9 أقسام خدمات (النتائج، التسجيل، الرسوم والسداد، الملاحق والبدائل، إعادة التصحيح، المراكز، الإعفاءات والدعم، الرقم الجامعي، نمط الدراسة) مع بحث وتصفية وزر نسخ، «أنا في أي حالة؟»، قاموس المصطلحات، الروابط الرسمية والتحذيرات.
- **البيانات في `js/guide-data.js` وحده** (`NILEIN_GUIDE_META` + `NILEIN_GUIDE_DATA`)؛ العرض في `js/guide.js` عبر DOM API (`textContent`/`createElement`) بلا `innerHTML` ديناميكي. طبقة الأنماط `css/guide.css` خامسة بعد `design-v2.css` وتستخدم رموز التصميم فقط (بلا ألوان/أنصاف أقطار خام أو `!important` أو أنماط ضمنية).
- **بطاقة الحالة والمواعيد** تظهر بشكل مختصر في `index.html` و`updates.html` وبالكامل في `guide.html`، وتُوسم المصادر وتاريخ آخر تحديث (20 ديسمبر 2026) مع تنبيه صريح أن المنصة غير رسمية.
- **الأسئلة الشائعة:** وُسّع `js/faqs-defaults.js` من 7 إلى 18 سؤالاً وفق التقرير (النتائج، الملاحق، إعادة التصحيح، السداد، الرقم الجامعي، نمط الدراسة، المراكز، الإعفاءات، الإفادات)، وتظهر تلقائياً في `updates.html` عبر الدمج القائم مع Supabase.
- **التنقل:** أُضيف رابط «دليل الطالب» لقائمة التنقل في كل الصفحات العشر (بعد «الرئيسية») للحفاظ على تطابق القائمة، مع بطاقة في شبكة Bento بالرئيسية. لم يُغيَّر شريط التنقل السفلي (5 عناصر) حفاظاً على اختبارات الواجهة.
- **البوابات:** أُضيف `guide.html` إلى `SCOPE_PAGES` في `design_gate.py` وإلى `PUBLIC_PAGES` في `reliability_gate.py` وإلى `sitemap.xml`؛ وسُجّلت الأصول الجديدة (`/guide.html`, `/css/guide.css`, `/js/guide-data.js`, `/js/guide.js`) في `SHELL` مع رفع `VERSION` إلى `nilein-shell-v43` ووسوم `?v=v69-guide`. توسيع البوابة لا يخفض أي خط أساس.
- **قرارات محتوى:** المعلومات الإدارية المتغيرة (رسوم إعادة التصحيح 100,000 للمادة ورقم التواصل، خطوات فوري/أوكاش، مهلة الأسبوعين، رسوم الإفادة 25,000) نُشرت موسومة بالمصدر وتاريخ آخر تحديث مع تنبيه لتأكيدها من الجهة الرسمية؛ لا بيانات شخصية من الأرشيف.

## 7) تطوير «دليل الطالب»: إشعارات، عدّاد تنازلي، ووصول سريع (v70 — 2026-12-20)
- **السياق:** تطوير بصري ووظيفي للدليل الحالي دون إلغاء أي قسم أو محتوى، مع إشعارات تغييرات، عدّاد مباشر للحدث القادم، ووصول أسرع من الرئيسية.
- **الواجهة:** `guide.html` بهيرو حديث (`.ng-hero`) وإحصائيات حيّة وأزرار «فعّل إشعارات التغييرات» و«انسخ رابط الدليل» و«الجداول الرسمية»، وبطاقات وصول سريع؛ `css/guide.css` حُدِّث بهذه المكوّنات مع الالتزام بالرموز فقط وحركات `transform/opacity` واحترام `prefers-reduced-motion`.
- **العدّاد التنازلي:** مكوّن `.ng-event`/`.ng-countdown` في بطاقة الحالة (الكاملة والمختصرة) يختار أقرب حدث قادم ديناميكياً من الحالات ذات `dateISO` أو صفوف جداول الامتحانات (الساعة 13:00 بتوقيت السودان) ويحدّث كل ثانية، مع تحديث `.ng-count` الحي.
- **الإشعارات:** `guide-alerts.json` (إصدار + قائمة تحديثات) و`js/guide-notify.js` (واجهة `data-guide-notify="full|compact"`، طلب إذن `Notification` عند ضغط المستخدم فقط، تخزين الاشتراك في `localStorage`، فحص كل 60 ثانية وعند العودة للتبويب، تنبيه تجريبي). يعرض التنبيهات عبر `ServiceWorkerRegistration.showNotification` مع بديل `Notification` مباشر.
- **Service Worker `nilein-shell-v44`:** يضيف `/guide-alerts.json` و`/js/guide-notify.js` إلى `SHELL` (69 عنصراً)، ويعالج `message` (مزامنة الحالة/فحص فوري) و`periodicsync`/`sync` (وسم `nilein-guide-alerts`) و`push` و`notificationclick` (فتح/تركيز الدليل والانتقال للقسم)، ويحفظ آخر إصدار ومعرّفات الظاهرة في Cache API (`nilein-guide-notify-state`) لتفادي التكرار وعدم إرسال القديم عند أول تشغيل.
- **حدود الإشعارات:** الإشعار الفوري عند إغلاق الموقع بالكامل يحتاج Web Push حقيقياً (VAPID + خادم إرسال + جدول اشتراكات في Supabase) وهو مؤجّل لحين موافقة صريحة منفصلة؛ المتاح حالياً إشعارات أثناء فتح الصفحة/التطبيق المثبّت مع `periodicSync` عند دعم الجهاز.
- **الوصول السريع:** زر CTA مميز «دليل الطالب» في هيرو الرئيسية، زر عائم `#guideQuickFab` يظهر بعد تجاوز الهيرو على الرئيسية، إبراز بطاقة `.nx-card-guide` في Bento، تنسيق خاص لرابط `guide.html` في الهيدر عبر تحميل `css/guide.css` في كل الصفحات العامة (11 صفحة، دون تغيير روابط القائمة أو عدد أزرار الشريط السفلي)، نسخ رابط الدليل، واختصارات `shortcuts` في `manifest.json` لفتح `/guide.html` وأقسامه.
- **الوسوم:** `css/guide.css` و`js/guide.js` و`js/guide-notify.js` بوسم `?v=v70-guide`، `sw.js` بالإصدار `nilein-shell-v44`، وترقية `guide-alerts.json` إلى `2026-12-20.2`.
- **البوابات:** `design_gate.py` PASS و`reliability_gate.py` PASS و`ui_smoke.mjs` 30/30، وفحص CDP موسّع لـ v70 (53 فحصاً: العدّاد والتحديث الحي، الإشعارات بإذن ممنوح/مرفوض، مزامنة حالة SW، الوصول السريع، الجوال 360/390، الوضع الداكن) بلا أخطاء.

## 8) إصلاح أيقونات الإشعارات وتنفيذ Web Push الحقيقي (v71 — 2026-12-20)
- **سبب المشكلة (اللوقوهات لا تظهر):** ملفات `assets/icon-192.png` و`icon-512.png` و`icon-maskable.png` كانت PNGs بلون مصمت بلا علامة (مربع أزرق فارغ)، كما استُخدم نفس الرمز الملون كـ `badge`؛ لذلك ظهرت الإشعارات بمربعات فارغة. تم توليد أيقونات جديدة بعلامة «33/آلة حاسبة» مطابقة لهوية الموقع (`icon-192/512/maskable`) و`favicon.svg` محدّث، وإضافة `assets/notify-badge.png` أحادي (أبيض/شفاف) مخصص لشارة الإشعار.
- **Service Worker `nilein-shell-v45`:** يفصل `GUIDE_ICON` (الملون) عن `GUIDE_BADGE` (الأحادي)، يضيف `/push-config.json` و`/assets/notify-badge.png` إلى `SHELL` (71 عنصراً)، ويستخدم `guideNotificationOptions()` الموحد لكل من تنبيهات المزامنة المحلية و`push`، مع دعم `pushsubscriptionchange` لإعادة تسجيل الاشتراك تلقائياً.
- **Web Push الحقيقي (كود جاهز، يتطلب إعداد Supabase):** `push-config.json` يحمل المفتاح العام VAPID وعنوان دالة الإرسال؛ `js/guide-notify.js` (v71) يشترك عبر `PushManager.subscribe` بعد إذن المستخدم، يحفظ الاشتراك عبر RPC `guide_push_subscribe`، ويدعم أنواع تنبيهات (مواعيد/جداول، نتائج، خدمات)، وتنبيه تجريبي يُرسل من الخادم عبر Edge Function. الدالة `supabase/functions/guide-push` (Deno) تتحقق من السر `x-guide-push-secret` للإجراءات الحساسة (`sync/status`) وتسمح بـ`test` للاشتراك المسجّل مع تبريد 30 ثانية، وترسل Web Push مشفّر (RFC 8291/8292) بدون تبعيات خارجية.
- **قاعدة البيانات (موافقة مطلوبة قبل التطبيق):** `sql/2026-guide-push.sql` ينشئ `guide_push_subscriptions` + `guide_push_state` مع RLS مفعّل وبدون منح للجدولين، ويمنح تنفيذ RPC المحدودة (`subscribe/unsubscribe/resubscribe`) فقط. **لم يُطبَّق على Supabase** لأن تعديل القاعدة يحتاج موافقة صريحة منفصلة.
- **المزامنة التلقائية:** سير عمل GitHub `/.github/workflows/guide-push.yml` يستدعي `action=sync` كل 10 دقائق (ويعمل يدوياً)؛ يحتاج سر `GUIDE_PUSH_SECRET` في GitHub Secrets وتهيئة أسرار الدالة (`GUIDE_VAPID_PUBLIC_KEY/PRIVATE_KEY/SUBJECT/PUSH_SECRET` و`SUPABASE_SERVICE_ROLE_KEY`).
- **الخصوصية/الأمان:** لا وصول مباشر من anon للجداول؛ الاشتراك يُحفظ عبر RPC محدودة التحقق؛ أسرار VAPID/الخدمة في Edge secrets فقط؛ مفتاح publishable العام موجود مسبقاً في الواجهة.
- **البوابات:** `design_gate.py` PASS، `reliability_gate.py` PASS (SHELL 71 مغطى بالكامل)، `ui_smoke.mjs` 30/30، اختبارات وحدة لمنطق Web Push/dedupe/dispatch PASS، وفحص CDP v71 (اشتراك، اختيار أنواع، تنبيه تجريبي، إلغاء، شريط مدمج، جوال/داكن) PASS.
