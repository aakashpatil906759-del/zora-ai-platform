-- Store a candidate-authored or candidate-approved professional summary.
-- This field is never marked as verified skill evidence.

alter table public.candidate_profiles
  add column if not exists profile_summary text;

revoke update on public.candidate_profiles from authenticated;
grant update (
  city,
  headline,
  profile_summary,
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
