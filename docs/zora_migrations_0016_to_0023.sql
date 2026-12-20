-- Zora combined migrations 0016-0023
-- Source: exact migration files from branch codex/auditable-hiring-workflow
-- Prerequisite: migrations 0001-0015 must already be applied.
-- Run once in Supabase SQL Editor. If it errors, stop and inspect before retrying.

BEGIN;

-- ===== BEGIN supabase/migrations/0016_interview_scheduling.sql =====
-- Interview scheduling for the general hiring marketplace.
create table if not exists public.job_interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.job_applications(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes in (15,30,45,60,90)),
  timezone text not null default 'Asia/Kolkata' check (length(timezone) between 3 and 80),
  meeting_url text not null default '' check (length(meeting_url)<=2000),
  message text not null default '' check (length(message)<=2000),
  response_note text not null default '' check (length(response_note)<=1000),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at > created_at)
);
create index if not exists job_interviews_candidate_idx on public.job_interviews(candidate_id,starts_at);
create index if not exists job_interviews_employer_idx on public.job_interviews(employer_id,starts_at);
alter table public.job_interviews enable row level security;
revoke all on public.job_interviews from anon,authenticated;
grant select,insert,update on public.job_interviews to authenticated;
create policy "Interview participants can view" on public.job_interviews
 for select to authenticated using (candidate_id=(select auth.uid()) or employer_id=(select auth.uid()));
create policy "Verified job owners can schedule" on public.job_interviews
 for insert to authenticated with check (
  employer_id=(select auth.uid())
  and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='employer')
  and exists(select 1 from public.employer_profiles e where e.user_id=(select auth.uid()) and e.verification_status='verified')
  and exists(select 1 from public.jobs j where j.id=job_id and j.employer_id=(select auth.uid()))
  and exists(select 1 from public.job_applications a where a.id=job_interviews.application_id and a.job_id=job_interviews.job_id and a.candidate_id=job_interviews.candidate_id and a.status in ('shortlisted','interview'))
  and status='pending'
 );
create policy "Candidates respond to pending interviews" on public.job_interviews
 for update to authenticated using (candidate_id=(select auth.uid()) and status='pending')
 with check (candidate_id=(select auth.uid()) and status in ('accepted','declined'));
create policy "Employers cancel pending interviews" on public.job_interviews
 for update to authenticated using (employer_id=(select auth.uid()) and status='pending')
 with check (employer_id=(select auth.uid()) and status='cancelled');
-- ===== END supabase/migrations/0016_interview_scheduling.sql =====

-- ===== BEGIN supabase/migrations/0017_interview_security_hardening.sql =====
-- Tighten interview writes and expose only the employer-owned application needed for scheduling.
revoke update on public.job_interviews from authenticated;
grant update(status,response_note,responded_at,updated_at) on public.job_interviews to authenticated;

create or replace function public.employer_get_interview_application(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_row record;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then raise exception 'Company verification is required'; end if;
 select a.id,a.job_id,a.candidate_id,a.status into v_row
 from public.job_applications a join public.jobs j on j.id=a.job_id
 where a.id=p_application_id and j.employer_id=v_uid;
 if not found then raise exception 'Application not found'; end if;
 if v_row.status not in ('shortlisted','interview') then raise exception 'Only shortlisted candidates can be invited to interview'; end if;
 return jsonb_build_object('id',v_row.id,'jobId',v_row.job_id,'candidateId',v_row.candidate_id,'status',v_row.status);
end; $$;
revoke all on function public.employer_get_interview_application(uuid) from public,anon;
grant execute on function public.employer_get_interview_application(uuid) to authenticated;
-- ===== END supabase/migrations/0017_interview_security_hardening.sql =====

-- ===== BEGIN supabase/migrations/0018_interview_scheduler_rpc.sql =====
-- Schedule interviews through a verified, ownership-checking function; avoid client-side table inserts.
revoke insert on public.job_interviews from authenticated;

create or replace function public.employer_schedule_interview(
 p_application_id uuid,
 p_starts_at timestamptz,
 p_duration_minutes integer,
 p_timezone text,
 p_meeting_url text,
 p_message text
) returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_app record; v_interview public.job_interviews%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then raise exception 'Company verification is required'; end if;
 if p_starts_at is null or p_starts_at<now()+interval '5 minutes' then raise exception 'Choose a future interview time'; end if;
 if p_duration_minutes not in (15,30,45,60,90) then raise exception 'Invalid interview duration'; end if;
 if p_timezone is null or length(p_timezone) not between 3 and 80 then raise exception 'Invalid timezone'; end if;
 if length(coalesce(p_meeting_url,''))>2000 or length(coalesce(p_message,''))>2000 then raise exception 'Interview details are too long'; end if;
 select a.id,a.job_id,a.candidate_id,a.status into v_app
 from public.job_applications a join public.jobs j on j.id=a.job_id
 where a.id=p_application_id and j.employer_id=v_uid;
 if not found then raise exception 'Application not found'; end if;
 if v_app.status not in ('shortlisted','interview') then raise exception 'Only shortlisted candidates can be invited to interview'; end if;
 insert into public.job_interviews(application_id,job_id,employer_id,candidate_id,starts_at,duration_minutes,timezone,meeting_url,message)
 values(v_app.id,v_app.job_id,v_uid,v_app.candidate_id,p_starts_at,p_duration_minutes,p_timezone,coalesce(trim(p_meeting_url),''),coalesce(trim(p_message),'')) returning * into v_interview;
 return jsonb_build_object('id',v_interview.id,'status',v_interview.status,'startsAt',v_interview.starts_at);
end; $$;
revoke all on function public.employer_schedule_interview(uuid,timestamptz,integer,text,text,text) from public,anon;
grant execute on function public.employer_schedule_interview(uuid,timestamptz,integer,text,text,text) to authenticated;
-- ===== END supabase/migrations/0018_interview_scheduler_rpc.sql =====

-- ===== BEGIN supabase/migrations/0019_job_ai_interviews.sql =====
-- Employer-invited, job-specific AI interviews. Candidate consent is required.
create table if not exists public.job_ai_interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.job_applications(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','in_progress','submitted','cancelled')),
  consent_at timestamptz,
  consent_version text,
  transcript jsonb not null default '[]'::jsonb check (jsonb_typeof(transcript) = 'array'),
  answer_count integer not null default 0 check (answer_count between 0 and 6),
  started_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_ai_interviews_candidate_idx on public.job_ai_interviews(candidate_id,created_at desc);
create index if not exists job_ai_interviews_employer_idx on public.job_ai_interviews(employer_id,job_id,status);
alter table public.job_ai_interviews enable row level security;
revoke all on public.job_ai_interviews from public,anon,authenticated;
grant select on public.job_ai_interviews to authenticated;
create policy "Candidates read own job AI interviews" on public.job_ai_interviews
 for select to authenticated using (candidate_id = (select auth.uid()));
create policy "Verified employers read own job AI interviews" on public.job_ai_interviews
 for select to authenticated using (
   employer_id = (select auth.uid())
   and exists(select 1 from public.employer_profiles ep where ep.user_id = (select auth.uid()) and ep.verification_status = 'verified')
);

create or replace function public.employer_invite_job_ai_interview(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_application public.job_applications; v_job public.jobs; v_interview public.job_ai_interviews;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;
 select * into v_application from public.job_applications a where a.id=p_application_id;
 if not found then raise exception 'Application not found'; end if;
 select * into v_job from public.jobs j where j.id=v_application.job_id and j.employer_id=v_uid;
 if not found then raise exception 'Application not owned by employer'; end if;
 if v_application.status not in ('shortlisted','interview') then raise exception 'Candidate must be shortlisted first'; end if;
 insert into public.job_ai_interviews(application_id,job_id,employer_id,candidate_id)
 values(p_application_id,v_job.id,v_uid,v_application.candidate_id)
 on conflict(application_id) do update set updated_at=now()
 returning * into v_interview;
 return jsonb_build_object('id',v_interview.id,'status',v_interview.status);
end;
$$;

create or replace function public.candidate_save_job_ai_interview(
 p_interview_id uuid,
 p_transcript jsonb,
 p_answer_count integer,
 p_start boolean,
 p_complete boolean,
 p_consent_version text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.job_ai_interviews;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_transcript) <> 'array' or jsonb_array_length(p_transcript) > 13 then raise exception 'Invalid transcript'; end if;
 if p_answer_count < 0 or p_answer_count > 6 then raise exception 'Invalid answer count'; end if;
 select * into v_row from public.job_ai_interviews i where i.id=p_interview_id and i.candidate_id=v_uid for update;
 if not found then raise exception 'Interview not found'; end if;
 if v_row.status in ('submitted','cancelled') then raise exception 'Interview is no longer active'; end if;
 if p_start and v_row.status not in ('invited','in_progress') then raise exception 'Interview cannot be started'; end if;
 if not p_start and v_row.status <> 'in_progress' then raise exception 'Interview has not started'; end if;
 if p_start and v_row.consent_at is null and coalesce(length(trim(p_consent_version)),0)=0 then raise exception 'Consent is required'; end if;
 update public.job_ai_interviews set
   status=case when p_complete then 'submitted' when p_start then 'in_progress' else status end,
   consent_at=case when p_start then coalesce(consent_at,now()) else consent_at end,
   consent_version=case when p_start then coalesce(consent_version,p_consent_version) else consent_version end,
   started_at=case when p_start then coalesce(started_at,now()) else started_at end,
   transcript=p_transcript, answer_count=p_answer_count,
   submitted_at=case when p_complete then now() else submitted_at end,
   updated_at=now()
 where id=p_interview_id returning * into v_row;
 return jsonb_build_object('id',v_row.id,'status',v_row.status,'answerCount',v_row.answer_count);
end;
$$;
revoke all on function public.employer_invite_job_ai_interview(uuid) from public,anon;
revoke all on function public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text) from public,anon;
grant execute on function public.employer_invite_job_ai_interview(uuid) to authenticated;
grant execute on function public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text) to authenticated;
-- ===== END supabase/migrations/0019_job_ai_interviews.sql =====

-- ===== BEGIN supabase/migrations/0020_job_ai_interview_reports.sql =====
-- Persist the qualitative AI interview report so employers can review it later.
alter table public.job_ai_interviews
  add column if not exists ai_report jsonb;

drop function if exists public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text);
create function public.candidate_save_job_ai_interview(
 p_interview_id uuid,
 p_transcript jsonb,
 p_answer_count integer,
 p_start boolean,
 p_complete boolean,
 p_consent_version text,
 p_report jsonb
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.job_ai_interviews;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_transcript) <> 'array' or jsonb_array_length(p_transcript) > 13 then raise exception 'Invalid transcript'; end if;
 if p_answer_count < 0 or p_answer_count > 6 then raise exception 'Invalid answer count'; end if;
 if p_complete and (jsonb_typeof(p_report) <> 'object' or coalesce(length(p_report->>'summary'),0)=0) then raise exception 'Completed interview report is required'; end if;
 if not p_complete and p_report is not null then raise exception 'Report is only accepted on completion'; end if;
 select * into v_row from public.job_ai_interviews i where i.id=p_interview_id and i.candidate_id=v_uid for update;
 if not found then raise exception 'Interview not found'; end if;
 if v_row.status in ('submitted','cancelled') then raise exception 'Interview is no longer active'; end if;
 if p_start and v_row.status not in ('invited','in_progress') then raise exception 'Interview cannot be started'; end if;
 if not p_start and v_row.status <> 'in_progress' then raise exception 'Interview has not started'; end if;
 if p_start and v_row.consent_at is null and coalesce(length(trim(p_consent_version)),0)=0 then raise exception 'Consent is required'; end if;
 update public.job_ai_interviews set
   status=case when p_complete then 'submitted' when p_start then 'in_progress' else status end,
   consent_at=case when p_start then coalesce(consent_at,now()) else consent_at end,
   consent_version=case when p_start then coalesce(consent_version,p_consent_version) else consent_version end,
   started_at=case when p_start then coalesce(started_at,now()) else started_at end,
   transcript=p_transcript, answer_count=p_answer_count,
   ai_report=case when p_complete then p_report else ai_report end,
   submitted_at=case when p_complete then now() else submitted_at end,
   updated_at=now()
 where id=p_interview_id returning * into v_row;
 return jsonb_build_object('id',v_row.id,'status',v_row.status,'answerCount',v_row.answer_count);
end;
$$;
revoke all on function public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text,jsonb) from public,anon;
grant execute on function public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text,jsonb) to authenticated;
-- ===== END supabase/migrations/0020_job_ai_interview_reports.sql =====

-- ===== BEGIN supabase/migrations/0021_employer_ai_interview_review.sql =====
-- Human reviewer scorecard for submitted job AI interviews.
alter table public.job_ai_interviews
  add column if not exists employer_review jsonb,
  add column if not exists employer_reviewed_by uuid references public.profiles(id),
  add column if not exists employer_reviewed_at timestamptz;

create or replace function public.employer_save_job_ai_interview_review(
 p_interview_id uuid,
 p_notes text,
 p_scores jsonb
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.job_ai_interviews; v_key text;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;
 if coalesce(length(trim(p_notes)),0)<10 or length(p_notes)>3000 then raise exception 'Reviewer notes must be 10 to 3000 characters'; end if;
 if jsonb_typeof(p_scores)<>'object' then raise exception 'Competency scores are required'; end if;
 foreach v_key in array array['technical_reasoning','practical_execution','tradeoff_judgment'] loop
   if not (p_scores ? v_key) or (p_scores->>v_key) !~ '^[1-5]$' then raise exception 'Each competency score must be an integer from 1 to 5'; end if;
 end loop;
 if (select count(*) from jsonb_object_keys(p_scores))<>3 then raise exception 'Unexpected competency score'; end if;
 select * into v_row from public.job_ai_interviews i where i.id=p_interview_id and i.employer_id=v_uid for update;
 if not found then raise exception 'Interview not found'; end if;
 if v_row.status<>'submitted' then raise exception 'Interview must be submitted before review'; end if;
 update public.job_ai_interviews set employer_review=jsonb_build_object('notes',trim(p_notes),'scores',p_scores),
   employer_reviewed_by=v_uid,employer_reviewed_at=now(),updated_at=now()
 where id=p_interview_id returning * into v_row;
 return jsonb_build_object('notes',v_row.employer_review->>'notes','scores',v_row.employer_review->'scores','reviewedAt',v_row.employer_reviewed_at);
end;
$$;
revoke all on function public.employer_save_job_ai_interview_review(uuid,text,jsonb) from public,anon;
grant execute on function public.employer_save_job_ai_interview_review(uuid,text,jsonb) to authenticated;
-- ===== END supabase/migrations/0021_employer_ai_interview_review.sql =====

-- ===== BEGIN supabase/migrations/0022_job_ai_interview_controls.sql =====
-- Employer-controlled cancellation and safe repeat-invite behavior for job AI interviews.
create or replace function public.employer_invite_job_ai_interview(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_application public.job_applications;
  v_job public.jobs;
  v_interview public.job_ai_interviews;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
  if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;

  select * into v_application from public.job_applications a where a.id=p_application_id;
  if not found then raise exception 'Application not found'; end if;
  select * into v_job from public.jobs j where j.id=v_application.job_id and j.employer_id=v_uid;
  if not found then raise exception 'Application not owned by employer'; end if;
  if v_application.status not in ('shortlisted','interview') then raise exception 'Candidate must be shortlisted first'; end if;

  select * into v_interview from public.job_ai_interviews i where i.application_id=p_application_id for update;
  if found then
    if v_interview.status <> 'invited' then
      raise exception 'An interview already exists and cannot be re-invited';
    end if;
    return jsonb_build_object('id',v_interview.id,'status',v_interview.status,'alreadyInvited',true);
  end if;

  insert into public.job_ai_interviews(application_id,job_id,employer_id,candidate_id)
  values(p_application_id,v_job.id,v_uid,v_application.candidate_id)
  returning * into v_interview;
  return jsonb_build_object('id',v_interview.id,'status',v_interview.status,'alreadyInvited',false);
end;
$$;

create or replace function public.employer_cancel_job_ai_interview(p_interview_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.job_ai_interviews;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
  if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;

  update public.job_ai_interviews
  set status='cancelled',updated_at=now()
  where id=p_interview_id and employer_id=v_uid and status in ('invited','in_progress')
  returning * into v_row;

  if not found then raise exception 'Interview not found or no longer cancellable'; end if;
  return jsonb_build_object('id',v_row.id,'status',v_row.status);
end;
$$;

revoke all on function public.employer_invite_job_ai_interview(uuid) from public,anon;
grant execute on function public.employer_invite_job_ai_interview(uuid) to authenticated;
revoke all on function public.employer_cancel_job_ai_interview(uuid) from public,anon;
grant execute on function public.employer_cancel_job_ai_interview(uuid) to authenticated;
-- ===== END supabase/migrations/0022_job_ai_interview_controls.sql =====

-- ===== BEGIN supabase/migrations/0023_job_application_activity.sql =====
-- Human-audited application stages and candidate-visible decision context.
create table if not exists public.job_application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.job_applications(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null check (actor_role in ('candidate','employer','admin','system')),
  from_status text check (from_status is null or from_status in ('applied','shortlisted','interview','rejected','hired','withdrawn')),
  to_status text not null check (to_status in ('applied','shortlisted','interview','rejected','hired','withdrawn')),
  note text check (note is null or length(note) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists job_application_events_application_idx
  on public.job_application_events(application_id,created_at,id);

alter table public.job_application_events enable row level security;
revoke all on public.job_application_events from public,anon,authenticated;
grant select on public.job_application_events to authenticated;

create or replace function public.can_read_job_application_event(p_application_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists(
    select 1
    from public.job_applications a
    join public.profiles actor on actor.id=auth.uid()
    left join public.jobs j on j.id=a.job_id
    where a.id=p_application_id
      and (
        (a.candidate_id=auth.uid() and actor.role='candidate')
        or (
          j.employer_id=auth.uid()
          and actor.role='employer'
          and exists(
            select 1 from public.employer_profiles ep
            where ep.user_id=auth.uid() and ep.verification_status='verified'
          )
        )
      )
  );
$$;
revoke all on function public.can_read_job_application_event(uuid) from public,anon;
grant execute on function public.can_read_job_application_event(uuid) to authenticated;

drop policy if exists "Application participants can read activity" on public.job_application_events;
create policy "Application participants can read activity" on public.job_application_events
for select to authenticated using (
  public.can_read_job_application_event(job_application_events.application_id)
);

create or replace function public.record_job_application_event()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.job_application_events(application_id,actor_id,actor_role,from_status,to_status,created_at)
  values(new.id,new.candidate_id,'candidate',null,new.status,new.created_at);
  return new;
end;
$$;
revoke all on function public.record_job_application_event() from public,anon,authenticated;
drop trigger if exists job_application_record_initial_event on public.job_applications;
create trigger job_application_record_initial_event
after insert on public.job_applications
for each row execute function public.record_job_application_event();

-- Existing applications have a known current stage but no recoverable stage history.
insert into public.job_application_events(application_id,actor_role,to_status,created_at)
select a.id,'system',a.status,a.status_updated_at
from public.job_applications a
where not exists (
  select 1 from public.job_application_events e where e.application_id=a.id
);

create or replace function public.employer_list_job_applications(p_job_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null or not exists(
    select 1 from public.profiles p where p.id=v_uid and p.role='employer'
  ) then raise exception 'Employer access required'; end if;
  if not exists(
    select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified'
  ) then raise exception 'Company verification required'; end if;
  if not exists(select 1 from public.jobs j where j.id=p_job_id and j.employer_id=v_uid) then
    raise exception 'Job not found';
  end if;

  insert into public.job_application_access_log(application_id,employer_id)
  select a.id,v_uid from public.job_applications a where a.job_id=p_job_id;

  update public.job_applications set employer_viewed_at=now()
  where job_id=p_job_id and employer_viewed_at is null;

  select coalesce(jsonb_agg(jsonb_build_object(
    'applicationId',a.id,
    'candidateId',p.id,
    'candidateName',p.full_name,
    'candidateEmail',p.email,
    'headline',cp.headline,
    'city',cp.city,
    'experienceYears',cp.experience_years,
    'skills',coalesce(to_jsonb(cp.skills),'[]'::jsonb),
    'portfolioUrl',cp.portfolio_url,
    'linkedinUrl',cp.linkedin_url,
    'githubUrl',cp.github_url,
    'availability',cp.availability,
    'coverNote',a.cover_note,
    'status',a.status,
    'appliedAt',a.created_at,
    'events',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',e.id,
        'fromStatus',e.from_status,
        'toStatus',e.to_status,
        'note',e.note,
        'actorRole',e.actor_role,
        'createdAt',e.created_at
      ) order by e.created_at,e.id)
      from public.job_application_events e
      where e.application_id=a.id
    ),'[]'::jsonb)
  ) order by a.created_at desc),'[]'::jsonb)
  into v_result
  from public.job_applications a
  join public.profiles p on p.id=a.candidate_id
  left join public.candidate_profiles cp on cp.user_id=p.id
  where a.job_id=p_job_id;

  return jsonb_build_object('applications',v_result,'count',jsonb_array_length(v_result));
end;
$$;

drop function if exists public.employer_update_application_status(uuid,text);
create function public.employer_update_application_status(
  p_application_id uuid,
  p_status text,
  p_note text default null
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.job_applications;
  v_event public.job_application_events;
  v_previous_status text;
  v_note text := nullif(trim(coalesce(p_note,'')),'');
begin
  if v_uid is null or not exists(
    select 1 from public.profiles p where p.id=v_uid and p.role='employer'
  ) then raise exception 'Employer access required'; end if;
  if not exists(
    select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified'
  ) then raise exception 'Company verification required'; end if;
  if p_status is null or p_status not in ('shortlisted','interview','rejected','hired') then
    raise exception 'Invalid application status';
  end if;
  if p_note is not null and length(p_note)>2000 then raise exception 'Decision note is too long'; end if;
  if p_status in ('rejected','hired') and coalesce(length(v_note),0)<10 then
    raise exception 'Please provide at least 10 characters of candidate-visible decision context';
  end if;

  select a.* into v_row
  from public.job_applications a
  join public.jobs j on j.id=a.job_id
  where a.id=p_application_id and j.employer_id=v_uid
  for update of a;
  if not found then raise exception 'Application not found'; end if;
  if v_row.status=p_status then raise exception 'Application is already at that stage'; end if;
  v_previous_status := v_row.status;

  if not (
    (v_row.status='applied' and p_status in ('shortlisted','rejected'))
    or (v_row.status='shortlisted' and p_status in ('interview','rejected','hired'))
    or (v_row.status='interview' and p_status in ('rejected','hired'))
  ) then raise exception 'Invalid status transition'; end if;

  update public.job_applications
  set status=p_status,status_updated_at=now()
  where id=p_application_id
  returning * into v_row;

  insert into public.job_application_events(application_id,actor_id,actor_role,from_status,to_status,note)
  values(v_row.id,v_uid,'employer',v_previous_status,p_status,v_note)
  returning * into v_event;

  return jsonb_build_object(
    'applicationId',v_row.id,
    'status',v_row.status,
    'event',jsonb_build_object(
      'id',v_event.id,
      'fromStatus',v_event.from_status,
      'toStatus',v_event.to_status,
      'note',v_event.note,
      'actorRole',v_event.actor_role,
      'createdAt',v_event.created_at
    )
  );
end;
$$;

revoke all on function public.employer_list_job_applications(uuid) from public,anon;
grant execute on function public.employer_list_job_applications(uuid) to authenticated;
revoke all on function public.employer_update_application_status(uuid,text,text) from public,anon;
grant execute on function public.employer_update_application_status(uuid,text,text) to authenticated;
-- ===== END supabase/migrations/0023_job_application_activity.sql =====

COMMIT;
