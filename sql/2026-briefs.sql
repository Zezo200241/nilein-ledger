/* ============================================================
   NILEIN — بريف الأسبوع (briefs)
   جدول واحد يحمل التقرير الأسبوعي: مسودة → منشور → مخفي.
   القراءة العامة للمنشور فقط، والكتابة للمشرفين (admin/leader/moderator).
   ============================================================ */

create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  week_start date not null default (date_trunc('week', now())::date),
  status text not null default 'draft',
  stats jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

alter table public.briefs drop constraint if exists briefs_status_check;
alter table public.briefs
  add constraint briefs_status_check check (status in ('draft', 'published', 'hidden'));

create index if not exists briefs_published_idx
  on public.briefs (status, published_at desc nulls last, created_at desc);

alter table public.briefs enable row level security;

grant select on public.briefs to anon, authenticated;
grant insert, update, delete on public.briefs to authenticated;

/* قراءة عامة للمنشور فقط */
drop policy if exists "briefs public read published" on public.briefs;
create policy "briefs public read published" on public.briefs
  for select to anon, authenticated
  using (status = 'published');

/* المشرفون يقرأون كل الحالات */
drop policy if exists "briefs admin read all" on public.briefs;
create policy "briefs admin read all" on public.briefs
  for select to authenticated
  using (
    exists (
      select 1 from public.user_roles r
      where r.user_id = auth.uid()
        and r.role in ('admin', 'leader', 'moderator')
    )
  );

/* المشرفون يضيفون ويعدلون ويحذفون */
drop policy if exists "briefs admin write" on public.briefs;
create policy "briefs admin write" on public.briefs
  for all to authenticated
  using (
    exists (
      select 1 from public.user_roles r
      where r.user_id = auth.uid()
        and r.role in ('admin', 'leader', 'moderator')
    )
  )
  with check (
    exists (
      select 1 from public.user_roles r
      where r.user_id = auth.uid()
        and r.role in ('admin', 'leader', 'moderator')
    )
  );

/* updated_at تلقائي */
create or replace function public.touch_briefs()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists briefs_touch on public.briefs;
create trigger briefs_touch
  before update on public.briefs
  for each row execute function public.touch_briefs();
