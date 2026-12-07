/* ============================================================
   NILEIN — إعجابات جدار الدفعة
   - wall_likes: صف واحد لكل (منشور، جهاز)، مفتاح أساسي مركّب يمنع التكرار.
   - wall_toggle_like(): دالة آمنة للعامة (security definer) تبدّل الإعجاب
     وتُرجع العدد الجديد، ولا تعمل إلا على منشور منشور فعلاً (approved).
   - wall_like_counts: عرض للقراءة فقط بعدد الإعجابات لكل منشور.
   ============================================================ */

create table if not exists public.wall_likes (
  post_id uuid not null references public.wall_posts(id) on delete cascade,
  device text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, device)
);

alter table public.wall_likes enable row level security;

/* لا كتابة مباشرة من anon/authenticated: كل التبديل عبر الدالة.
   القراءة: عمود post_id فقط (عدّ الإعجابات)، وبدون عمود device. */
revoke all on public.wall_likes from anon, authenticated;
grant select (post_id) on public.wall_likes to anon, authenticated;

drop policy if exists "wall likes public read" on public.wall_likes;
create policy "wall likes public read" on public.wall_likes
  for select to anon, authenticated using (true);

create or replace function public.wall_toggle_like(p_post uuid, p_device text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c integer;
begin
  if p_device is null or char_length(p_device) < 8 or char_length(p_device) > 64 then
    raise exception 'bad device id';
  end if;

  if not exists (
    select 1 from public.wall_posts
    where id = p_post and status = 'approved'
  ) then
    raise exception 'post not available';
  end if;

  delete from public.wall_likes
  where post_id = p_post and device = p_device;

  if not found then
    insert into public.wall_likes (post_id, device)
    values (p_post, p_device)
    on conflict do nothing;
  end if;

  select count(*) into c
  from public.wall_likes
  where post_id = p_post;

  return c;
end;
$$;

revoke all on function public.wall_toggle_like(uuid, text) from public;
grant execute on function public.wall_toggle_like(uuid, text) to anon, authenticated;

/* عدّاد عام: العرض يعمل بصلاحيات الزائر (security_invoker) فلا يتجاوز RLS،
   ويقرأ عمود post_id المسموح به فقط، فلا يكشف أجهزة الطلاب. */
create or replace view public.wall_like_counts
with (security_invoker = true) as
  select post_id, count(*)::int as likes
  from public.wall_likes
  group by post_id;

grant select on public.wall_like_counts to anon, authenticated;
