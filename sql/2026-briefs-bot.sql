-- بريف الأسبوع: السماح للسكربت الأسبوعي بإضافة مسودات فقط (بدون نشر)
grant insert on public.briefs to anon;

drop policy if exists "briefs bot insert" on public.briefs;
create policy "briefs bot insert" on public.briefs
  for insert to anon
  with check (
    status = 'draft'
    and created_by is null
    and (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-brief-key') = 'REPLACE_WITH_SECRET_FROM_ENV'
  );

create unique index if not exists briefs_ai_week_uniq
  on public.briefs (week_start)
  where (stats->>'generated_by' = 'gemini' and status = 'draft');
