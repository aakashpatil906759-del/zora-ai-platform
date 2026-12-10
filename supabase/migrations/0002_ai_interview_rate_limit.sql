-- Zora AI practice interview usage limiter.
-- Stores only candidate ID and request timestamp; never stores interview content.

create table if not exists public.ai_interview_rate_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists ai_interview_rate_events_candidate_time_idx
  on public.ai_interview_rate_events (candidate_id, created_at desc);

alter table public.ai_interview_rate_events enable row level security;
revoke all on public.ai_interview_rate_events from anon, authenticated;

create or replace function public.consume_ai_interview_turn()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  recent_event_count integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    return false;
  end if;

  -- Serialize usage checks per candidate to prevent simultaneous requests
  -- from racing past the quota.
  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text, 0));

  delete from public.ai_interview_rate_events
    where created_at < now() - interval '24 hours';

  select count(*)::integer
    into recent_event_count
    from public.ai_interview_rate_events
    where candidate_id = current_user_id
      and created_at >= now() - interval '1 hour';

  if recent_event_count >= 20 then
    return false;
  end if;

  insert into public.ai_interview_rate_events (candidate_id)
    values (current_user_id);

  return true;
end;
$$;

revoke all on function public.consume_ai_interview_turn() from public, anon;
grant execute on function public.consume_ai_interview_turn() to authenticated;
