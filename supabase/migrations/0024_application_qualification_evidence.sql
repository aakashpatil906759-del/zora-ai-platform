-- Optional, application-specific sharing of human reviewed qualification evidence.
-- Existing applications remain unshared.
alter table public.job_applications
  add column if not exists qualification_sharing_consent_at timestamptz;

create or replace function public.employer_application_qualification_evidence(p_job_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id=v_uid and p.role='employer'
  ) or not exists (
    select 1 from public.employer_profiles e where e.user_id=v_uid and e.verification_status='verified'
  ) or not exists (
    select 1 from public.jobs j where j.id=p_job_id and j.employer_id=v_uid
  ) then raise exception 'Job access required'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'applicationId',app.id,
    'role',family.name,
    'reviewedAt',review.created_at,
    'score',attempt.score,
    'maxScore',attempt.max_score,
    'competencies',coalesce((
      select jsonb_agg(jsonb_build_object('name',c.name,'earned',c.earned,'available',c.available) order by c.name)
      from (
        select item->>'competency' as name,
          sum((item->>'pointsEarned')::integer) as earned,
          sum((item->>'pointsAvailable')::integer) as available
        from jsonb_array_elements(coalesce(attempt.feedback,'[]'::jsonb)) item
        group by item->>'competency'
      ) c where c.name is not null
    ),'[]'::jsonb)
  )),'[]'::jsonb) into v_result
  from public.job_applications app
  join public.jobs job on job.id=app.job_id
  join public.role_families family on lower(trim(family.name))=lower(trim(job.role_family))
  join public.candidate_role_eligibility eligibility on eligibility.candidate_id=app.candidate_id
    and eligibility.role_family_slug=family.slug and eligibility.status='qualified'
  join lateral (
    select r.attempt_id,r.created_at from public.assessment_review_audit r
    where r.candidate_id=app.candidate_id and r.decision='qualified'
      and r.attempt_id in (select a.id from public.assessment_attempts a
        where a.candidate_id=app.candidate_id and a.assessment_slug=family.slug and a.status='reviewed')
    order by r.created_at desc limit 1
  ) review on true
  join public.assessment_attempts attempt on attempt.id=review.attempt_id
  where app.job_id=p_job_id and app.qualification_sharing_consent_at is not null;
  return v_result;
end;
$$;
revoke all on function public.employer_application_qualification_evidence(uuid) from public,anon;
grant execute on function public.employer_application_qualification_evidence(uuid) to authenticated;
