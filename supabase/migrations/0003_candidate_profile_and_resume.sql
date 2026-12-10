-- Zora candidate profile and private resume storage.
-- Apply after migrations 0001 and 0002.

alter table public.candidate_profiles
  add column if not exists skills text[] not null default '{}';

revoke update on public.candidate_profiles from authenticated;
grant update (
  city,
  headline,
  experience_years,
  resume_path,
  portfolio_url,
  linkedin_url,
  github_url,
  expected_salary_min,
  expected_salary_max,
  availability,
  is_discoverable,
  skills,
  updated_at
) on public.candidate_profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-resumes',
  'candidate-resumes',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Candidates upload own resumes" on storage.objects;
drop policy if exists "Candidates read own resumes" on storage.objects;
drop policy if exists "Candidates update own resumes" on storage.objects;
drop policy if exists "Candidates delete own resumes" on storage.objects;

create policy "Candidates upload own resumes"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Candidates read own resumes"
on storage.objects for select to authenticated
using (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Candidates update own resumes"
on storage.objects for update to authenticated
using (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Candidates delete own resumes"
on storage.objects for delete to authenticated
using (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
