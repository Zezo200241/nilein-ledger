/* ============================================================
   NILEIN — RLS hardening patch (manual apply via Supabase SQL editor)
   ------------------------------------------------------------
   يُطبَّق مرة واحدة على قاعدة البيانات الحالية بعد الملفات السابقة.
   آمن لإعادة التشغيل (idempotent) ولا يحذف أي بيانات.

   ما يفعله:
   1) briefs: إلغاء الإدراج المباشر لـ anon وإزالة سياسة "briefs bot insert".
      المولّد الأسبوعي يكتب الآن حصراً عبر RPC public.ai_brief_repl
      (الذي يتحقق من p_secret ويقبل generated_by = 'gemini' فقط).
      تأكد أن BRIEF_TOKEN في .env يطابق السر المطبق في الدالة.
   2) storage.objects: رفع صور الجدار مسموح فقط للمسارات تحت wall/
      (سياسة الرفع الحالية تسمح بأي اسم داخل bucket wall).
   3) لا تغيير على user_roles أو صلاحيات المشرفين: admin.js يقرأ الدور
      من public.user_roles عبر loadRoles()، و user_metadata للعرض فقط.

   خطوات التطبيق اليدوي:
   - المتطلب المسبق: طبّق sql/2026-briefs-replace.sql مع استبدال
     REPLACE_WITH_SECRET_FROM_ENV بقيمة BRIEF_TOKEN الحقيقية من .env،
     لأن إغلاق الإدراج المباشر يجعل ai_brief_repl المسار الوحيد للحفظ.
     تحقق أولاً: select public.ai_brief_repl('<BRIEF_TOKEN>', 't', 'b', '2026-12-14', '{"generated_by":"gemini"}'::jsonb)
     يجب أن تُرفض القيم غير المطابقة وأن ينجح السر الصحيح (يمكن حذف الصف التجريبي بعدها).
   - Supabase Dashboard → SQL Editor → الصق هذا الملف → Run.
   - ثم نفّذ استعلام تحقق سريع:
       select tablename, policyname, cmd, roles from pg_policies
       where schemaname in ('public','storage') and tablename in ('briefs','objects');
     يجب ألا تظهر سياسة "briefs bot insert"، وأن تظهر سياسة رفع الجدار
     بشرط name like 'wall/%'.
   - اختبار المولّد: python3 gen_brief.py --dry-run ثم تشغيل عادي؛
     يجب أن ينجح الحفظ عبر ai_brief_repl بدون الاعتماد على insert المباشر.
     إن ظهر "unauthorized" فقيمة p_secret (BRIEF_TOKEN) لا تطابق السر المطبق في الدالة.
   ============================================================ */

-- 1) briefs: إغلاق الإدراج المباشر لـ anon (المسار الوحيد: ai_brief_repl)
revoke insert on public.briefs from anon;
drop policy if exists "briefs bot insert" on public.briefs;

-- 2) wall storage: رفع الصور تحت wall/ فقط
drop policy if exists "wall images public upload" on storage.objects;
create policy "wall images public upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'wall' and name like 'wall/%');
