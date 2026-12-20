-- General qualified-talent discovery v1.
-- Search is scoped to one published job and requires a verified employer,
-- a current human-reviewed qualification for the exact role family, and candidate opt-in.

alter table public.employer_candidate_profile_views
  add column if not exists job_id uuid references public.jobs(id) on delete set null,
  add column if not exists search_query text;

create index if not exists employer_candidate_views_job_idx
  on public.employer_candidate_profile_views(employer_id, job_id, viewed_at desc);

create table if not exists public.candidate_discovery_consent_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  opted_in boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists candidate_discovery_consent_events_candidate_idx
  on public.candidate_discovery_consent_events(candidate_id, created_at desc);
alter table public.candidate_discovery_consent_events enable row level security;
revoke all on public.candidate_discovery_consent_events from public, anon, authenticated;

create or replace function public.record_candidate_discovery_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_discoverable is distinct from new.is_discoverable then
    insert into public.candidate_discovery_consent_events(candidate_id, actor_id, opted_in)
    values (new.user_id, auth.uid(), new.is_discoverable);
  end if;
  return new;
end;
$$;
revoke all on function public.record_candidate_discovery_consent() from public, anon, authenticated;

drop trigger if exists candidate_discovery_consent_audit on public.candidate_profiles;
create trigger candidate_discovery_consent_audit
after update of is_discoverable on public.candidate_profiles
for each row execute function public.record_candidate_discovery_consent();

create or replace function public.search_qualified_candidates(
  p_job_id uuid,
  p_query text default null,
  p_city text default null,
  p_limit integer default 30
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
  v_query text := nullif(trim(coalesce(p_query, '')), '');
  v_city text := nullif(trim(coalesce(p_city, '')), '');
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 50));
  v_candidates jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'employer'
  ) then
    raise exception 'Employer access required';
  end if;

  if not exists (
    select 1 from public.employer_profiles ep
    where ep.user_id = v_uid and ep.verification_status = 'verified'
  ) then
    raise exception 'Company verification is required before talent discovery';
  end if;

  select j.* into v_job
  from public.jobs j
  where j.id = p_job_id and j.employer_id = v_uid and j.status = 'published';

  if not found then
    raise exception 'Published job not found';
  end if;

  select rf.slug into v_role_slug
  from public.role_families rf
  where lower(trim(rf.name)) = lower(trim(v_job.role_family))
  limit 1;

  if v_role_slug is null then
    return jsonb_build_object(
      'jobTitle', v_job.title,
      'roleFamily', v_job.role_family,
      'qualificationAvailable', false,
      'message', 'Zora does not yet have an official human-reviewed assessment for this role family.',
      'candidates', '[]'::jsonb,
      'count', 0
    );
  end if;

  with eligible as materialized (
    select
      candidate.id as candidate_id,
      candidate.full_name,
      cp.city,
      cp.headline,
      cp.profile_summary,
      cp.experience_years,
      cp.skills,
      cp.availability,
      cp.portfolio_url,
      cp.linkedin_url,
      cp.github_url,
      attempt.feedback,
      eligibility.passed_at as qualified_at
    from public.candidate_role_eligibility eligibility
    join public.assessment_attempts attempt
      on attempt.id = eligibility.latest_attempt_id
      and attempt.candidate_id = eligibility.candidate_id
      and attempt.assessment_slug = eligibility.role_family_slug
      and attempt.status = 'reviewed'
    join public.profiles candidate
      on candidate.id = eligibility.candidate_id
      and candidate.role = 'candidate'
    join public.candidate_profiles cp
      on cp.user_id = candidate.id
    where eligibility.role_family_slug = v_role_slug
      and eligibility.status = 'qualified'
      and eligibility.passed_at is not null
      and cp.is_discoverable = true
      and exists (
        select 1
        from public.assessment_review_audit audit
        where audit.attempt_id = attempt.id
          and audit.candidate_id = candidate.id
          and audit.decision = 'qualified'
      )
      and (
        v_city is null
        or position(lower(v_city) in lower(coalesce(cp.city, ''))) > 0
      )
      and (
        v_query is null
        or position(lower(v_query) in lower(concat_ws(
          ' ', cp.headline, cp.profile_summary, cp.city, array_to_string(cp.skills, ' ')
        ))) > 0
      )
    order by eligibility.passed_at desc, candidate.id
    limit v_limit
  ),
  logged as (
    insert into public.employer_candidate_profile_views(employer_id, candidate_id, job_id, search_query)
    select v_uid, eligible.candidate_id, p_job_id, v_query
    from eligible
    returning candidate_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'candidateId', e.candidate_id,
    'fullName', e.full_name,
    'city', e.city,
    'headline', e.headline,
    'profileSummary', e.profile_summary,
    'experienceYears', e.experience_years,
    'skills', coalesce(to_jsonb(e.skills), '[]'::jsonb),
    'availability', e.availability,
    'portfolioUrl', e.portfolio_url,
    'linkedinUrl', e.linkedin_url,
    'githubUrl', e.github_url,
    'qualifiedAt', e.qualified_at,
    'competencies', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', competency.name,
        'earned', competency.earned,
        'available', competency.available
      ) order by competency.name), '[]'::jsonb)
      from (
        select
          item ->> 'competency' as name,
          sum(coalesce((item ->> 'pointsEarned')::integer, 0))::integer as earned,
          sum(coalesce((item ->> 'pointsAvailable')::integer, 0))::integer as available
        from jsonb_array_elements(coalesce(e.feedback, '[]'::jsonb)) item
        group by item ->> 'competency'
      ) competency
      where competency.name is not null
    )
  ) order by e.qualified_at desc, e.candidate_id), '[]'::jsonb)
  into v_candidates
  from eligible e;

  return jsonb_build_object(
    'jobTitle', v_job.title,
    'roleFamily', v_job.role_family,
    'qualificationAvailable', true,
    'candidates', v_candidates,
    'count', jsonb_array_length(v_candidates)
  );
end;
$$;

revoke all on function public.search_qualified_candidates(uuid, text, text, integer) from public, anon;
grant execute on function public.search_qualified_candidates(uuid, text, text, integer) to authenticated;

comment on function public.search_qualified_candidates(uuid, text, text, integer) is
  'Returns only opted-in candidates with a current human-reviewed qualification for the selected published job role. Does not expose email or private resume paths.';
comment on table public.candidate_discovery_consent_events is
  'Append-only audit of candidate opt-in/out changes for employer discovery.';
