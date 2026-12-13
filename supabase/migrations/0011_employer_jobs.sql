-- Zora employer job management v0.1.
-- Employers can create jobs only after company verification.
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 5 and 140),
  role_family text not null check (role_family in ('Python Backend Developer','Full Stack Developer')),
  employment_type text not null check (employment_type in ('full_time','contract')),
  workplace_type text not null check (workplace_type in ('remote','hybrid','onsite')),
  location text not null check (length(trim(location)) between 2 and 120),
  description text not null check (length(trim(description)) between 80 and 10000),
  requirements text[] not null default '{}',
  salary_min bigint,
  salary_max bigint,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (salary_min is null or salary_min >= 0),
  check (salary_max is null or salary_max >= 0),
  check (salary_min is null or salary_max is null or salary_max >= salary_min)
);
create index if not exists jobs_status_published_idx on public.jobs(status,published_at desc);
create index if not exists jobs_employer_created_idx on public.jobs(employer_id,created_at desc);
alter table public.jobs enable row level security;
revoke all on public.jobs from anon;
grant select,insert,update on public.jobs to authenticated;
drop policy if exists "Candidates and employers can read visible jobs" on public.jobs;
create policy "Candidates and employers can read visible jobs" on public.jobs
for select to authenticated using (
  status='published'
  or employer_id=(select auth.uid())
);
drop policy if exists "Verified employers can create jobs" on public.jobs;
create policy "Verified employers can create jobs" on public.jobs
for insert to authenticated with check (
  employer_id=(select auth.uid())
  and exists (
    select 1 from public.profiles p
    join public.employer_profiles e on e.user_id=p.id
    where p.id=(select auth.uid()) and p.role='employer'
      and e.verification_status='verified'
  )
);
drop policy if exists "Verified employers can update own jobs" on public.jobs;
create policy "Verified employers can update own jobs" on public.jobs
for update to authenticated
using (
  employer_id=(select auth.uid())
  and exists(select 1 from public.employer_profiles e where e.user_id=(select auth.uid()) and e.verification_status='verified')
)
with check (
  employer_id=(select auth.uid())
  and exists(select 1 from public.employer_profiles e where e.user_id=(select auth.uid()) and e.verification_status='verified')
);
