/* ============================================================
   NILEIN — Guide Web Push subscriptions (2026-12-20)
   ------------------------------------------------------------
   يُطبَّق مرة واحدة عبر Supabase SQL Editor (idempotent).
   لا يمنح anon أي وصول مباشر للجدول: الكتابة/الحذف فقط عبر
   دوال SECURITY DEFINER محدودة ومتحققة من المدخلات.
   ============================================================ */

create table if not exists public.guide_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  topics text[] not null default array['schedules', 'results', 'services']::text[],
  user_agent text,
  active boolean not null default true,
  failures integer not null default 0,
  last_success_at timestamptz,
  last_test_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guide_push_endpoint_check check (
    char_length(endpoint) between 20 and 2048 and endpoint like 'https://%'
  ),
  constraint guide_push_keys_check check (
    char_length(p256dh) between 80 and 120 and p256dh ~ '^[A-Za-z0-9_-]+$'
    and char_length(auth) between 16 and 64 and auth ~ '^[A-Za-z0-9_-]+$'
  ),
  constraint guide_push_topics_check check (
    cardinality(topics) >= 1
    and topics <@ array['schedules', 'results', 'services']::text[]
  )
);

create index if not exists guide_push_subscriptions_active_idx
  on public.guide_push_subscriptions (updated_at desc)
  where active;

alter table public.guide_push_subscriptions enable row level security;
revoke all on table public.guide_push_subscriptions from anon, authenticated;

/* ---------- حالة آخر مزامنة للإشعارات (صف واحد) ---------- */
create table if not exists public.guide_push_state (
  id smallint primary key default 1,
  alerts_version text not null default '',
  seen_ids text[] not null default '{}'::text[],
  last_sync_at timestamptz,
  last_result jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint guide_push_state_singleton check (id = 1)
);

alter table public.guide_push_state enable row level security;
revoke all on table public.guide_push_state from anon, authenticated;

/* ---------- اشتراك/تحديث اشتراك الجهاز ---------- */
create or replace function public.guide_push_subscribe(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_topics text[] default null,
  p_user_agent text default null
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_topics text[];
begin
  if p_endpoint is null or char_length(p_endpoint) < 20 or char_length(p_endpoint) > 2048
     or p_endpoint not like 'https://%' then
    raise exception 'invalid_endpoint';
  end if;
  if p_p256dh is null or char_length(p_p256dh) not between 80 and 120 or p_p256dh !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'invalid_p256dh';
  end if;
  if p_auth is null or char_length(p_auth) not between 16 and 64 or p_auth !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'invalid_auth';
  end if;

  if p_topics is null then
    v_topics := null;
  else
    select coalesce(array_agg(distinct t), array[]::text[])
      into v_topics
      from unnest(p_topics) as t
      where t in ('schedules', 'results', 'services');
    if cardinality(v_topics) = 0 then
      v_topics := array['schedules', 'results', 'services']::text[];
    end if;
  end if;

  insert into public.guide_push_subscriptions (endpoint, p256dh, auth, topics, user_agent)
  values (
    p_endpoint, p_p256dh, p_auth,
    coalesce(v_topics, array['schedules', 'results', 'services']::text[]),
    left(coalesce(p_user_agent, ''), 300)
  )
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        topics = coalesce(v_topics, public.guide_push_subscriptions.topics),
        user_agent = excluded.user_agent,
        active = true,
        failures = 0,
        updated_at = now();

  return true;
end;
$$;

/* ---------- إلغاء الاشتراك ---------- */
create or replace function public.guide_push_unsubscribe(p_endpoint text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  if p_endpoint is null or char_length(p_endpoint) > 2048 then
    return false;
  end if;
  delete from public.guide_push_subscriptions where endpoint = p_endpoint;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

/* ---------- تجديد اشتراك المتصفح (pushsubscriptionchange) ---------- */
create or replace function public.guide_push_resubscribe(
  p_old_endpoint text,
  p_endpoint text,
  p_p256dh text,
  p_auth text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_topics text[];
  v_ua text;
begin
  if p_endpoint is null or char_length(p_endpoint) < 20 or char_length(p_endpoint) > 2048
     or p_endpoint not like 'https://%' then
    raise exception 'invalid_endpoint';
  end if;
  if p_p256dh is null or char_length(p_p256dh) not between 80 and 120 or p_p256dh !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'invalid_p256dh';
  end if;
  if p_auth is null or char_length(p_auth) not between 16 and 64 or p_auth !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'invalid_auth';
  end if;

  select topics, user_agent into v_topics, v_ua
    from public.guide_push_subscriptions
    where endpoint = p_old_endpoint;

  if p_old_endpoint is not null and p_old_endpoint <> p_endpoint then
    delete from public.guide_push_subscriptions where endpoint = p_old_endpoint;
  end if;

  insert into public.guide_push_subscriptions (endpoint, p256dh, auth, topics, user_agent)
  values (
    p_endpoint, p_p256dh, p_auth,
    coalesce(v_topics, array['schedules', 'results', 'services']::text[]),
    coalesce(v_ua, '')
  )
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        active = true,
        failures = 0,
        updated_at = now();

  return true;
end;
$$;

revoke all on function public.guide_push_subscribe(text, text, text, text[], text) from public;
revoke all on function public.guide_push_unsubscribe(text) from public;
revoke all on function public.guide_push_resubscribe(text, text, text, text) from public;
grant execute on function public.guide_push_subscribe(text, text, text, text[], text) to anon, authenticated;
grant execute on function public.guide_push_unsubscribe(text) to anon, authenticated;
grant execute on function public.guide_push_resubscribe(text, text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
