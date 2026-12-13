-- General hiring marketplace: broad role taxonomy, candidate applications and consent-gated employer review.
alter table public.jobs add column if not exists employer_company_name text;
alter table public.jobs drop constraint if exists jobs_role_family_check;
alter table public.jobs add constraint jobs_role_family_check
  check (length(trim(role_family)) between 2 and 100);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  cover_note text not null default '' check (length(cover_note) <= 3000),
  status text not null default 'applied'
    check (status in ('applied','shortlisted','interview','rejected','hired','withdrawn')),
  candidate_consent_at timestamptz not null default now(),
  employer_viewed_at timestamptz,
  status_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(job_id,candidate_id)
);
create index if not exists job_applications_candidate_idx on public.job_applications(candidate_id,created_at desc);
create index if not exists job_applications_job_idx on public.job_applications(job_id,status,created_at desc);
alter table public.job_applications enable row level security;
revoke all on public.job_applications from anon, authenticated;
grant select,insert,update on public.job_applications to authenticated;
create policy "Candidates read own applications" on public.job_applications
 for select to authenticated using(candidate_id=(select auth.uid()));
create policy "Candidates apply to published jobs" on public.job_applications
 for insert to authenticated with check (
   candidate_id=(select auth.uid())
   and status='applied'
   and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='candidate')
   and exists(select 1 from public.jobs j where j.id=job_id and j.status='published')
 );
create policy "Candidates withdraw own applications" on public.job_applications
 for update to authenticated using(candidate_id=(select auth.uid()) and status in ('applied','shortlisted'))
 with check(candidate_id=(select auth.uid()) and status='withdrawn');

create table if not exists public.job_application_access_log (
 id uuid primary key default gen_random_uuid(),
 application_id uuid not null references public.job_applications(id) on delete cascade,
 employer_id uuid not null references public.profiles(id) on delete cascade,
 accessed_at timestamptz not null default now()
);
alter table public.job_application_access_log enable row level security;
revoke all on public.job_application_access_log from public,anon,authenticated;

create or replace function public.employer_list_job_applications(p_job_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth
as $$
declare v_uid uuid:=auth.uid(); v_result jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then raise exception 'Company verification required'; end if;
 if not exists(select 1 from public.jobs where id=p_job_id and employer_id=v_uid) then raise exception 'Job not found'; end if;
 insert into public.job_application_access_log(application_id,employer_id)
 select id,v_uid from public.job_applications where job_id=p_job_id;
 update public.job_applications set employer_viewed_at=now()
 where job_id=p_job_id and employer_viewed_at is null;
 select coalesce(jsonb_agg(jsonb_build_object(
  'applicationId',a.id,'candidateId',p.id,'candidateName',p.full_name,
  'candidateEmail',p.email,'headline',cp.headline,'city',cp.city,
  'experienceYears',cp.experience_years,'skills',coalesce(to_jsonb(cp.skills),'[]'::jsonb),
  'portfolioUrl',cp.portfolio_url,'linkedinUrl',cp.linkedin_url,'githubUrl',cp.github_url,
  'availability',cp.availability,'coverNote',a.cover_note,'status',a.status,
  'appliedAt',a.created_at
 ) order by a.created_at desc),'[]'::jsonb)
 into v_result
 from public.job_applications a
 join public.profiles p on p.id=a.candidate_id
 left join public.candidate_profiles cp on cp.user_id=p.id
 where a.job_id=p_job_id;
 return jsonb_build_object('applications',v_result,'count',jsonb_array_length(v_result));
end; $$;

create or replace function public.employer_update_application_status(
 p_application_id uuid,p_status text
) returns jsonb language plpgsql security definer set search_path=public,auth
as $$
declare v_uid uuid:=auth.uid(); v_row public.job_applications;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then raise exception 'Company verification required'; end if;
 if p_status not in ('shortlisted','interview','rejected','hired') then raise exception 'Invalid application status'; end if;
 update public.job_applications a set status=p_status,status_updated_at=now()
 from public.jobs j where a.id=p_application_id and j.id=a.job_id and j.employer_id=v_uid
 returning a.* into v_row;
 if not found then raise exception 'Application not found'; end if;
 return jsonb_build_object('applicationId',v_row.id,'status',v_row.status);
end; $$;

revoke all on function public.employer_list_job_applications(uuid) from public,anon;
revoke all on function public.employer_update_application_status(uuid,text) from public,anon;
grant execute on function public.employer_list_job_applications(uuid) to authenticated;
grant execute on function public.employer_update_application_status(uuid,text) to authenticated;
