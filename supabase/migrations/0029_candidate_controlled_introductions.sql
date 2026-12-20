-- Candidate-controlled introductions from verified employers.
-- Contact email is released only after candidate acceptance and while discovery consent remains enabled.

alter table public.user_notifications
  drop constraint if exists user_notifications_event_type_check;
alter table public.user_notifications
  add constraint user_notifications_event_type_check check (event_type in (
    'application_received',
    'application_stage_changed',
    'application_withdrawn',
    'application_reapplied',
    'interview_scheduled',
    'interview_accepted',
    'interview_declined',
    'interview_cancelled',
    'ai_interview_invited',
    'ai_interview_submitted',
    'ai_interview_cancelled',
    'intro_requested',
    'intro_accepted',
    'intro_declined',
    'intro_revoked'
  ));

create table if not exists public.candidate_contact_requests (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (length(trim(message)) between 10 and 1000),
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','revoked')),
  response_note text check (response_note is null or length(response_note) <= 1000),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  contact_shared_at timestamptz,
  constraint candidate_contact_requests_distinct_users check (employer_id <> candidate_id)
);
create index if not exists candidate_contact_requests_candidate_idx
  on public.candidate_contact_requests(candidate_id, created_at desc);
create index if not exists candidate_contact_requests_employer_job_idx
  on public.candidate_contact_requests(employer_id, job_id, created_at desc);
create unique index if not exists candidate_contact_requests_one_pending_idx
  on public.candidate_contact_requests(job_id, candidate_id) where status = 'pending';

create table if not exists public.candidate_contact_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.candidate_contact_requests(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  event_type text not null check (event_type in ('requested','accepted','declined','revoked','re_requested')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists candidate_contact_request_events_request_idx
  on public.candidate_contact_request_events(request_id, created_at asc);

alter table public.candidate_contact_requests enable row level security;
alter table public.candidate_contact_request_events enable row level security;
revoke all on public.candidate_contact_requests from public, anon, authenticated;
revoke all on public.candidate_contact_request_events from public, anon, authenticated;

-- Turning global employer discovery off also permanently revokes previously shared
-- contact grants, so turning discovery back on does not silently restore them.
create or replace function public.revoke_introductions_when_candidate_opts_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
  v_request record;
  v_job_title text;
begin
  if old.is_discoverable is true and new.is_discoverable is false then
    for v_request in
      update public.candidate_contact_requests
      set status = 'revoked', responded_at = now(), contact_shared_at = null
      where candidate_id = new.user_id and status = 'accepted'
      returning id, employer_id, job_id
    loop
      insert into public.candidate_contact_request_events(request_id, actor_id, event_type, note)
      values (v_request.id, new.user_id, 'revoked', 'Candidate disabled employer discovery.');

      select j.title into v_job_title from public.jobs j where j.id = v_request.job_id;
      insert into public.user_notifications(
        recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
      ) values (
        v_request.employer_id, new.user_id, 'intro_revoked',
        'Candidate revoked contact sharing',
        'The candidate disabled employer discovery. Contact details are no longer shared for ' || coalesce(v_job_title, 'the role') || '.',
        '/employer/dashboard#talent', 'candidate_contact_request', v_request.id
      );
    end loop;
  end if;
  return new;
end;
$;
revoke all on function public.revoke_introductions_when_candidate_opts_out() from public, anon, authenticated;

drop trigger if exists candidate_profile_revoke_introductions on public.candidate_profiles;
create trigger candidate_profile_revoke_introductions
after update of is_discoverable on public.candidate_profiles
for each row
when (old.is_discoverable is true and new.is_discoverable is false)
execute function public.revoke_introductions_when_candidate_opts_out();

create or replace function public.employer_request_candidate_introduction(
  p_job_id uuid,
  p_candidate_id uuid,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_job public.jobs%rowtype;
  v_role_slug text;
  v_existing public.candidate_contact_requests%rowtype;
  v_request public.candidate_contact_requests%rowtype;
  v_company_name text;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'employer'
  ) then
    raise exception 'Employer access required';
  end if;

  if length(trim(coalesce(p_message, ''))) not between 10 and 1000 then
    raise exception 'Introduction message must be between 10 and 1000 characters';
  end if;

  if not exists (
    select 1 from public.employer_profiles ep
    where ep.user_id = v_uid and ep.verification_status = 'verified'
  ) then
    raise exception 'Company verification is required';
  end if;

  select j.* into v_job
  from public.jobs j
  where j.id = p_job_id and j.employer_id = v_uid and j.status = 'published';
  if not found then raise exception 'Published job not found'; end if;

  if p_candidate_id = v_uid or not exists (
    select 1
    from public.profiles p
    join public.candidate_profiles cp on cp.user_id = p.id
    where p.id = p_candidate_id and p.role = 'candidate' and cp.is_discoverable = true
  ) then
    raise exception 'Candidate is not currently available for discovery';
  end if;

  select rf.slug into v_role_slug
  from public.role_families rf
  where lower(trim(rf.name)) = lower(trim(v_job.role_family))
  limit 1;

  if v_role_slug is null or not exists (
    select 1
    from public.candidate_role_eligibility eligibility
    join public.assessment_attempts attempt
      on attempt.id = eligibility.latest_attempt_id
      and attempt.candidate_id = eligibility.candidate_id
      and attempt.assessment_slug = eligibility.role_family_slug
      and attempt.status = 'reviewed'
    join public.assessment_review_audit audit
      on audit.attempt_id = attempt.id
      and audit.candidate_id = eligibility.candidate_id
      and audit.decision = 'qualified'
    where eligibility.candidate_id = p_candidate_id
      and eligibility.role_family_slug = v_role_slug
      and eligibility.status = 'qualified'
      and eligibility.passed_at is not null
  ) then
    raise exception 'Candidate does not have a current human-reviewed qualification for this role';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_job_id::text || ':' || p_candidate_id::text, 0));

  select r.* into v_existing
  from public.candidate_contact_requests r
  where r.job_id = p_job_id and r.candidate_id = p_candidate_id
    and r.employer_id = v_uid
  order by r.created_at desc
  limit 1
  for update;

  if v_existing.id is not null and v_existing.status in ('pending','accepted') then
    return jsonb_build_object('requestId', v_existing.id, 'status', v_existing.status, 'alreadyExists', true);
  end if;

  if v_existing.id is not null and v_existing.status = 'declined'
     and v_existing.responded_at > now() - interval '30 days' then
    raise exception 'Candidate declined recently. You can send another request after 30 days.';
  end if;

  select ep.company_name into v_company_name
  from public.employer_profiles ep where ep.user_id = v_uid;

  insert into public.candidate_contact_requests(job_id, employer_id, candidate_id, message)
  values (p_job_id, v_uid, p_candidate_id, trim(p_message))
  returning * into v_request;

  insert into public.candidate_contact_request_events(request_id, actor_id, event_type, note)
  values (
    v_request.id, v_uid,
    case when v_existing.id is null then 'requested' else 're_requested' end,
    trim(p_message)
  );

  insert into public.user_notifications(
    recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
  ) values (
    p_candidate_id, v_uid, 'intro_requested',
    'Employer requested an introduction',
    coalesce(v_company_name, 'A verified employer') || ' would like to discuss ' || v_job.title || '.',
    '/candidate/dashboard#introductions', 'candidate_contact_request', v_request.id
  );

  return jsonb_build_object('requestId', v_request.id, 'status', 'pending', 'alreadyExists', false);
end;
$$;

create or replace function public.candidate_respond_to_contact_request(
  p_request_id uuid,
  p_decision text,
  p_response_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_request public.candidate_contact_requests%rowtype;
  v_company_name text;
  v_job_title text;
  v_event_type text;
  v_title text;
  v_body text;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'candidate'
  ) then
    raise exception 'Candidate access required';
  end if;
  if p_decision not in ('accepted','declined','revoked') then
    raise exception 'Choose accept, decline or revoke';
  end if;
  if p_response_note is not null and length(p_response_note) > 1000 then
    raise exception 'Response note must be 1000 characters or fewer';
  end if;

  select r.* into v_request
  from public.candidate_contact_requests r
  where r.id = p_request_id and r.candidate_id = v_uid
  for update;
  if not found then raise exception 'Introduction request not found'; end if;

  if p_decision = 'revoked' then
    if v_request.status <> 'accepted' then raise exception 'Only an accepted introduction can be revoked'; end if;
  elsif v_request.status <> 'pending' then
    raise exception 'This introduction request has already been answered';
  end if;

  if p_decision = 'accepted' and not exists (
    select 1 from public.candidate_profiles cp
    where cp.user_id = v_uid and cp.is_discoverable = true
  ) then
    raise exception 'Enable employer discovery before accepting an introduction';
  end if;

  update public.candidate_contact_requests
  set status = p_decision,
      response_note = nullif(trim(coalesce(p_response_note,'')), ''),
      responded_at = now(),
      contact_shared_at = case when p_decision = 'accepted' then now() else null end
  where id = v_request.id;

  insert into public.candidate_contact_request_events(request_id, actor_id, event_type, note)
  values (v_request.id, v_uid, p_decision, nullif(trim(coalesce(p_response_note,'')), ''));

  select ep.company_name into v_company_name
  from public.employer_profiles ep where ep.user_id = v_request.employer_id;
  select j.title into v_job_title from public.jobs j where j.id = v_request.job_id;

  v_event_type := case p_decision
    when 'accepted' then 'intro_accepted'
    when 'declined' then 'intro_declined'
    else 'intro_revoked'
  end;
  v_title := case p_decision
    when 'accepted' then 'Candidate accepted your introduction'
    when 'declined' then 'Candidate declined your introduction'
    else 'Candidate revoked contact sharing'
  end;
  v_body := case p_decision
    when 'accepted' then 'The candidate accepted your request for ' || coalesce(v_job_title,'the role') || '.'
    when 'declined' then 'The candidate declined your request for ' || coalesce(v_job_title,'the role') || '.'
    else 'The candidate withdrew permission to share contact details for ' || coalesce(v_job_title,'the role') || '.'
  end;

  insert into public.user_notifications(
    recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
  ) values (
    v_request.employer_id, v_uid, v_event_type, v_title,
    coalesce(v_company_name,'Your company') || ': ' || v_body,
    '/employer/dashboard#talent', 'candidate_contact_request', v_request.id
  );

  return jsonb_build_object('requestId', v_request.id, 'status', p_decision);
end;
$$;

create or replace function public.candidate_list_contact_requests()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_requests jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'candidate'
  ) then
    raise exception 'Candidate access required';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id,
    'status', r.status,
    'message', r.message,
    'responseNote', r.response_note,
    'createdAt', r.created_at,
    'respondedAt', r.responded_at,
    'jobTitle', j.title,
    'jobLocation', j.location,
    'companyName', ep.company_name
  ) order by r.created_at desc), '[]'::jsonb)
  into v_requests
  from public.candidate_contact_requests r
  join public.jobs j on j.id = r.job_id
  join public.employer_profiles ep on ep.user_id = r.employer_id
  where r.candidate_id = v_uid;

  return jsonb_build_object('requests', v_requests);
end;
$$;

create or replace function public.employer_list_candidate_introductions(p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_requests jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'employer'
  ) then
    raise exception 'Employer access required';
  end if;
  if not exists (
    select 1 from public.employer_profiles ep
    where ep.user_id = v_uid and ep.verification_status = 'verified'
  ) then raise exception 'Company verification is required'; end if;
  if not exists (
    select 1 from public.jobs j where j.id = p_job_id and j.employer_id = v_uid
  ) then raise exception 'Job not found'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'requestId', r.id,
    'candidateId', r.candidate_id,
    'status', r.status,
    'contactEmail', case
      when r.status = 'accepted' and cp.is_discoverable = true then candidate.email
      else null
    end
  )), '[]'::jsonb)
  into v_requests
  from public.candidate_contact_requests r
  join public.profiles candidate on candidate.id = r.candidate_id
  join public.candidate_profiles cp on cp.user_id = r.candidate_id
  where r.job_id = p_job_id and r.employer_id = v_uid;

  return jsonb_build_object('requests', v_requests);
end;
$$;

revoke all on function public.employer_request_candidate_introduction(uuid,uuid,text) from public, anon;
revoke all on function public.candidate_respond_to_contact_request(uuid,text,text) from public, anon;
revoke all on function public.candidate_list_contact_requests() from public, anon;
revoke all on function public.employer_list_candidate_introductions(uuid) from public, anon;
grant execute on function public.employer_request_candidate_introduction(uuid,uuid,text) to authenticated;
grant execute on function public.candidate_respond_to_contact_request(uuid,text,text) to authenticated;
grant execute on function public.candidate_list_contact_requests() to authenticated;
grant execute on function public.employer_list_candidate_introductions(uuid) to authenticated;

comment on table public.candidate_contact_requests is
  'Private employer introduction requests. Candidate acceptance is required before contact email can be returned to an employer.';
comment on table public.candidate_contact_request_events is
  'Private audit history for candidate-controlled introduction and contact-sharing decisions.';
