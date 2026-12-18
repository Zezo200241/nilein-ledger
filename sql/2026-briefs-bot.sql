-- بريف الأسبوع: السكربت الأسبوعي يكتب عبر دالة ai_brief_repl المحمية بالسر فقط (2026-briefs-replace.sql).
-- إغلاق الإدراج المباشر لـ anon نهائياً (كان يسمح بتمرير x-brief-key عبر PostgREST مع سياسة insert).
revoke insert on public.briefs from anon;
drop policy if exists "briefs bot insert" on public.briefs;

create unique index if not exists briefs_ai_week_uniq
  on public.briefs (week_start)
  where (stats->>'generated_by' = 'gemini' and status = 'draft');
