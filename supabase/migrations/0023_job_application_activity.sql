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
