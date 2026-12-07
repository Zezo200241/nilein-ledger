create or replace function public.ai_brief_repl(
  p_secret text, p_title text, p_body text, p_week date, p_stats jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if p_secret is distinct from 'REPLACE_WITH_SECRET_FROM_ENV' then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_stats->>'generated_by','') <> 'gemini' then
    raise exception 'bad payload' using errcode = '22023';
  end if;
  delete from public.briefs b
   where b.week_start = p_week
     and b.status = 'draft'
     and b.stats->>'generated_by' = 'gemini';
  insert into public.briefs (title, body, week_start, status, stats)
  values (p_title, p_body, p_week, 'draft', p_stats)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.ai_brief_repl(text,text,text,date,jsonb) from public, anon, authenticated;
grant execute on function public.ai_brief_repl(text,text,text,date,jsonb) to anon;
