/* NILEIN · v1 — حارس روابط المصادقة
   إذا هبط رابط استعادة كلمة المرور (أو خطأ مصادقة) على صفحة غير صفحة التعيين،
   ينقل الزائر إليها فورًا مع الحفاظ على الوسائط، قبل أن يستهلك Supabase الجلسة. */
(function () {
  "use strict";
  try {
    var path = window.location.pathname || "";
    if (/reset-password\.html$/i.test(path)) return;

    var hash = window.location.hash || "";
    var search = window.location.search || "";

    var hashIsAuth = /(?:^|[#&])(type=recovery|access_token=|refresh_token=|error=|error_code=|error_description=)/.test(hash);
    var searchIsAuth = /[?&](token_hash=|type=recovery|code=)/.test(search);

    if (!hashIsAuth && !searchIsAuth) return;

    window.location.replace("reset-password.html" + search + hash);
  } catch (_) {}
})();
