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
