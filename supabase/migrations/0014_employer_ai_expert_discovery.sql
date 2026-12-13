-- Verified-employer AI expert discovery with explicit candidate opt-in and access audit.
create table if not exists public.employer_candidate_profile_views (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.profiles(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now()
);
create index if not exists employer_candidate_views_employer_idx
  on public.employer_candidate_profile_views(employer_id, viewed_at desc);
alter table public.employer_candidate_profile_views enable row level security;
revoke all on public.employer_candidate_profile_views from anon, authenticated;

create or replace function public.search_discoverable_ai_experts(
  p_query text default null,
  p_city text default null,
  p_limit integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_query text := nullif(trim(coalesce(p_query,'')), '');
  v_city text := nullif(trim(coalesce(p_city,'')), '');
  v_limit integer := greatest(1, least(coalesce(p_limit,30),50));
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=v_uid and role='employer') then
    raise exception 'Employer access required';
  end if;
  if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then
    raise exception 'Company verification must be approved before talent discovery';
  end if;

  with eligible as (
    select p.id as candidate_id, p.full_name,
      cp.city, cp.headline, cp.experience_years, cp.skills,
      cp.availability, cp.portfolio_url, cp.linkedin_url, cp.github_url,
      a.reviewer_scores, a.reviewed_at
    from public.ai_expert_assessment_attempts a
    join public.profiles p on p.id=a.candidate_id and p.role='candidate'
    join public.candidate_profiles cp on cp.user_id=p.id
    where a.status='qualified'
      and cp.is_discoverable=true
      and (v_city is null or lower(coalesce(cp.city,'')) like '%'||lower(v_city)||'%')
      and (v_query is null or
        lower(concat_ws(' ',cp.headline,cp.city,array_to_string(cp.skills,' '))) like '%'||lower(v_query)||'%')
      and a.reviewed_at is not null
      and a.id = (
        select a2.id from public.ai_expert_assessment_attempts a2
        where a2.candidate_id=a.candidate_id and a2.status='qualified'
        order by a2.reviewed_at desc limit 1
      )
    order by a.reviewed_at desc
    limit v_limit
  ), logged as (
    insert into public.employer_candidate_profile_views(employer_id,candidate_id)
    select v_uid,candidate_id from eligible
    returning candidate_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'candidateId',e.candidate_id,
    'fullName',e.full_name,
    'city',e.city,
    'headline',e.headline,
    'experienceYears',e.experience_years,
    'skills',coalesce(to_jsonb(e.skills),'[]'::jsonb),
    'availability',e.availability,
    'portfolioUrl',e.portfolio_url,
    'linkedinUrl',e.linkedin_url,
    'githubUrl',e.github_url,
    'reviewerScores',e.reviewer_scores,
    'qualifiedAt',e.reviewed_at
  ) order by e.reviewed_at desc),'[]'::jsonb)
  into v_rows
  from eligible e;
  return jsonb_build_object('candidates',v_rows,'count',jsonb_array_length(v_rows));
end;
$$;

revoke all on function public.search_discoverable_ai_experts(text,text,integer) from public,anon;
grant execute on function public.search_discoverable_ai_experts(text,text,integer) to authenticated;
