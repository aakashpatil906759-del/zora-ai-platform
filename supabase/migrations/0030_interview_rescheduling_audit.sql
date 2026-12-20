-- Auditable interview changes and safe rescheduling.
alter table public.user_notifications drop constraint if exists user_notifications_event_type_check;
alter table public.user_notifications add constraint user_notifications_event_type_check check (event_type in (
  'application_received','application_stage_changed','application_withdrawn','application_reapplied',
  'interview_scheduled','interview_accepted','interview_declined','interview_cancelled','interview_rescheduled',
  'ai_interview_invited','ai_interview_submitted','ai_interview_cancelled',
  'intro_requested','intro_accepted','intro_declined','intro_revoked'
));

create table if not exists public.job_interview_events (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.job_interviews(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null check (actor_role in ('candidate','employer','admin','system')),
  event_type text not null check (event_type in ('scheduled','rescheduled','accepted','declined','cancelled')),
  previous_starts_at timestamptz,
  starts_at timestamptz not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists job_interview_events_interview_idx
  on public.job_interview_events(interview_id,created_at asc);
alter table public.job_interview_events enable row level security;
revoke all on public.job_interview_events from public,anon,authenticated;

create or replace function public.audit_job_interview_change()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
  v_actor uuid:=auth.uid();
  v_role text;
  v_event text;
begin
  if v_actor is null then
    v_role:='system';
  else
    select p.role::text into v_role from public.profiles p where p.id=v_actor;
    v_role:=coalesce(v_role,'system');
  end if;

  if tg_op='INSERT' then
    v_event:='scheduled';
    insert into public.job_interview_events(interview_id,actor_id,actor_role,event_type,starts_at,note)
    values(new.id,v_actor,v_role,v_event,new.starts_at,'Interview proposed by employer.');
    return new;
  end if;

  if old.starts_at is distinct from new.starts_at
     or old.duration_minutes is distinct from new.duration_minutes
     or old.timezone is distinct from new.timezone
     or old.meeting_url is distinct from new.meeting_url then
    v_event:='rescheduled';
  elsif old.status is distinct from new.status then
    v_event:=new.status;
  else
    return new;
  end if;

  insert into public.job_interview_events(
    interview_id,actor_id,actor_role,event_type,previous_starts_at,starts_at,note
  ) values (
    new.id,v_actor,v_role,v_event,old.starts_at,new.starts_at,
    nullif(trim(coalesce(new.response_note,'')),'')
  );
  return new;
end;
$$;
revoke all on function public.audit_job_interview_change() from public,anon,authenticated;

drop trigger if exists job_interview_audit_insert on public.job_interviews;
create trigger job_interview_audit_insert after insert on public.job_interviews
for each row execute function public.audit_job_interview_change();
drop trigger if exists job_interview_audit_update on public.job_interviews;
create trigger job_interview_audit_update after update on public.job_interviews
for each row execute function public.audit_job_interview_change();

create or replace function public.employer_reschedule_interview(
  p_interview_id uuid,
  p_starts_at timestamptz,
  p_duration_minutes integer,
  p_timezone text,
  p_meeting_url text,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_interview public.job_interviews%rowtype;
  v_job_title text;
begin
  if v_uid is null or not exists(
    select 1 from public.profiles p where p.id=v_uid and p.role='employer'
  ) then raise exception 'Employer access required'; end if;
  if not exists(
    select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified'
  ) then raise exception 'Company verification is required'; end if;
  if p_starts_at is null or p_starts_at<now()+interval '5 minutes' then
    raise exception 'Choose a future interview time';
  end if;
  if p_duration_minutes not in (15,30,45,60,90) then raise exception 'Invalid interview duration'; end if;
  if p_timezone is null or not exists(select 1 from pg_catalog.pg_timezone_names tz where tz.name=p_timezone) then
    raise exception 'Choose a valid timezone';
  end if;
  if length(coalesce(p_meeting_url,''))>2000 or length(coalesce(p_message,''))>2000 then
    raise exception 'Interview details are too long';
  end if;

  select i.* into v_interview
  from public.job_interviews i
  where i.id=p_interview_id and i.employer_id=v_uid
  for update;
  if not found then raise exception 'Interview not found'; end if;
  if v_interview.status not in ('pending','accepted','declined','cancelled') then
    raise exception 'This interview can no longer be rescheduled';
  end if;
  select j.title into v_job_title from public.jobs j where j.id=v_interview.job_id;

  update public.job_interviews
  set starts_at=p_starts_at,
      duration_minutes=p_duration_minutes,
      timezone=p_timezone,
      meeting_url=coalesce(trim(p_meeting_url),''),
      message=coalesce(trim(p_message),''),
      response_note='',
      status='pending',
      responded_at=null,
      updated_at=now()
  where id=v_interview.id;

  insert into public.user_notifications(
    recipient_id,actor_id,event_type,title,body,href,resource_type,resource_id
  ) values (
    v_interview.candidate_id,v_uid,'interview_rescheduled',
    'Interview time changed',
    'The interview for '||coalesce(v_job_title,'your application')||' has a new proposed time. Please review and respond again.',
    '/candidate/dashboard#interviews','job_interview',v_interview.id
  );

  return jsonb_build_object(
    'id',v_interview.id,'status','pending','startsAt',p_starts_at,
    'message','Updated interview invitation sent. The candidate must confirm the new time.'
  );
end;
$$;
revoke all on function public.employer_reschedule_interview(uuid,timestamptz,integer,text,text,text) from public,anon;
grant execute on function public.employer_reschedule_interview(uuid,timestamptz,integer,text,text,text) to authenticated;

comment on table public.job_interview_events is
  'Append-only history of interview scheduling, time changes and participant responses.';
