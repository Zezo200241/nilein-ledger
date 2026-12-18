/* ============================================================
   NILEIN — تحدي المحاسب + جدار الدفعة
   - quiz_scores: نتائج اللعبة (إدراج عام، قراءة عامة، حذف للمشرفين).
   - wall_posts: منشورات الجدار (مسودة تنتظر موافقة المشرف قبل الظهور).
   - storage bucket "wall": صور الجدار (قراءة عامة، رفع عام بحد 3MB).
   ============================================================ */

/* ------------------------------ 1) تحدي المحاسب */
create table if not exists public.quiz_scores (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  score int not null default 0,
  total int not null default 5,
  created_at timestamptz not null default now()
);

alter table public.quiz_scores drop constraint if exists quiz_scores_name_check;
alter table public.quiz_scores
  add constraint quiz_scores_name_check check (char_length(name) between 2 and 20);

alter table public.quiz_scores drop constraint if exists quiz_scores_range_check;
alter table public.quiz_scores
  add constraint quiz_scores_range_check check (score >= 0 and total between 1 and 5 and score <= total);

create index if not exists quiz_scores_rank_idx
  on public.quiz_scores (score desc, created_at asc);

alter table public.quiz_scores enable row level security;

grant select, insert on public.quiz_scores to anon, authenticated;
grant delete on public.quiz_scores to authenticated;

drop policy if exists "quiz scores public read" on public.quiz_scores;
create policy "quiz scores public read" on public.quiz_scores
  for select to anon, authenticated using (true);

drop policy if exists "quiz scores public insert" on public.quiz_scores;
create policy "quiz scores public insert" on public.quiz_scores
  for insert to anon, authenticated
  with check (score >= 0 and total between 1 and 5 and score <= total
              and char_length(name) between 2 and 20);

drop policy if exists "quiz scores admin delete" on public.quiz_scores;
create policy "quiz scores admin delete" on public.quiz_scores
  for delete to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('admin', 'leader', 'moderator')
  ));

/* ------------------------------ 2) جدار الدفعة */
create table if not exists public.wall_posts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  caption text,
  image_path text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

alter table public.wall_posts drop constraint if exists wall_posts_status_check;
alter table public.wall_posts
  add constraint wall_posts_status_check check (status in ('pending', 'approved', 'hidden'));

alter table public.wall_posts drop constraint if exists wall_posts_name_check;
alter table public.wall_posts
  add constraint wall_posts_name_check check (char_length(name) between 2 and 40);

alter table public.wall_posts drop constraint if exists wall_posts_caption_check;
alter table public.wall_posts
  add constraint wall_posts_caption_check check (caption is null or char_length(caption) <= 280);

create index if not exists wall_posts_feed_idx
  on public.wall_posts (status, created_at desc);

alter table public.wall_posts enable row level security;

grant select, insert on public.wall_posts to anon, authenticated;
grant update, delete on public.wall_posts to authenticated;

drop policy if exists "wall public read approved" on public.wall_posts;
create policy "wall public read approved" on public.wall_posts
  for select to anon, authenticated using (status = 'approved');

drop policy if exists "wall public insert pending" on public.wall_posts;
create policy "wall public insert pending" on public.wall_posts
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and char_length(name) between 2 and 40
    and (image_path is not null or char_length(coalesce(caption, '')) >= 3)
    and (image_path is null or image_path like 'wall/%')
  );

drop policy if exists "wall admin read all" on public.wall_posts;
create policy "wall admin read all" on public.wall_posts
  for select to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('admin', 'leader', 'moderator')
  ));

drop policy if exists "wall admin update" on public.wall_posts;
create policy "wall admin update" on public.wall_posts
  for update to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('admin', 'leader', 'moderator')
  ))
  with check (true);

drop policy if exists "wall admin delete" on public.wall_posts;
create policy "wall admin delete" on public.wall_posts
  for delete to authenticated
  using (exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('admin', 'leader', 'moderator')
  ));

/* ------------------------------ 3) صور الجدار */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wall', 'wall', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 3145728,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "wall images public read" on storage.objects;
create policy "wall images public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'wall');

drop policy if exists "wall images public upload" on storage.objects;
create policy "wall images public upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'wall' and name like 'wall/%');
