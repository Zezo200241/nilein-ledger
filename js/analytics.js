/* ============================================================
   NILEIN — تحليلات خفيفة (GoatCounter)
   ------------------------------------------------------------
   • بلا كوكيز وبلا تخزين IP، ولا يظهر أي شيء للزائر.
   • يسجّل الزيارات تلقائياً + أحداثاً مهمة (فتح البريف، بدء
     جولة، إكمال جولة، بحث في المكتبة، نشر على الجدار).
   • لا يعمل شيء قبل وضع كود الموقع في السطر التالي.
   الخطوات: goatcounter.com → Sign up → اختَر كوداً مثل nilein-acc
   ثم ضع الكود هنا (بدون .goatcounter.com).
   ============================================================ */
(function () {
  "use strict";

  var CODE = ""; /* مثال: "nilein-acc" */
  var enabled = /^[a-z0-9][a-z0-9-]{1,40}$/i.test(CODE);

  var pending = [];
  var MAX_PENDING = 40;

  function ready() {
    return !!(window.goatcounter && typeof window.goatcounter.count === "function");
  }

  function send(payload) {
    if (!ready()) return false;
    try {
      window.goatcounter.count(payload);
      return true;
    } catch (_) {
      return false;
    }
  }

  function flush() {
    while (pending.length) {
      if (!send(pending[0])) return;
      pending.shift();
    }
  }

  /* حدث مخصّص: NXTrack("quiz-start-easy", "نص اختياري") */
  window.NXTrack = function (path, title) {
    if (!enabled) return;
    var name = String(path || "").slice(0, 60);
    if (!name) return;
    var payload = { path: name, event: true };
    if (title) payload.title = String(title).slice(0, 60);
    if (!send(payload) && pending.length < MAX_PENDING) pending.push(payload);
  };

  if (!enabled) return; /* لم يُضف الكود بعد */

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", "https://" + CODE + ".goatcounter.com/count");
  s.addEventListener("load", flush);
  document.head.appendChild(s);

  var tries = 0;
  var timer = setInterval(function () {
    flush();
    if (ready() || ++tries > 20) clearInterval(timer);
  }, 500);
})();
