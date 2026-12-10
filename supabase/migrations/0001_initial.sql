-- Zora Sprint 1 foundation
-- Apply this migration in the Supabase SQL Editor.
-- Public signup can create candidate or employer accounts only. Admin is manual.

create type public.user_role as enum ('candidate', 'employer', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'candidate',
  full_name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.candidate_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  city text,
  headline text,
  experience_years numeric(4,1),
  resume_path text,
  portfolio_url text,
  linkedin_url text,
  github_url text,
  expected_salary_min bigint,
  expected_salary_max bigint,
  availability text,
  is_discoverable boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  company_name text,
  website text,
  industry text,
  company_size text,
  description text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'under_review', 'verified', 'rejected', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create a user profile on Supabase Auth signup. Role is allow-listed;
-- callers cannot create admin accounts by setting user metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
  safe_role public.user_role;
  name_value text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'candidate');
  if requested_role = 'employer' then
    safe_role := 'employer'::public.user_role;
  else
    safe_role := 'candidate'::public.user_role;
  end if;

  name_value := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if name_value is null then
    name_value := split_part(coalesce(new.email, 'New user'), '@', 1);
  end if;

  insert into public.profiles (id, role, full_name, email)
  values (new.id, safe_role, name_value, coalesce(new.email, ''));

  if safe_role = 'candidate'::public.user_role then
    insert into public.candidate_profiles (user_id) values (new.id);
  else
    insert into public.employer_profiles (user_id) values (new.id);
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Prevent normal authenticated users from changing their own role or email.
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.candidate_profiles enable row level security;
alter table public.employer_profiles enable row level security;

create policy "Users can read own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update own name"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Candidates can read own candidate profile"
  on public.candidate_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Candidates can update own candidate profile"
  on public.candidate_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Employers can read own employer profile"
  on public.employer_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Employers can update own employer profile"
  on public.employer_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Grant profile edits only to safe columns; account roles and verification state remain server-controlled.
revoke update on public.candidate_profiles from authenticated;
grant update (city, headline, experience_years, resume_path, portfolio_url,
  linkedin_url, github_url, expected_salary_min, expected_salary_max,
  availability, is_discoverable) on public.candidate_profiles to authenticated;

revoke update on public.employer_profiles from authenticated;
grant update (company_name, website, industry, company_size, description)
  on public.employer_profiles to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- This starter deliberately has no public policy for browsing other candidates,
-- changing employer verification, or reading admin data. Add those only with
-- verified-employer + assessment-eligibility + candidate-consent checks.
