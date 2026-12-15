-- Employer-controlled cancellation and safe repeat-invite behavior for job AI interviews.
create or replace function public.employer_invite_job_ai_interview(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_application public.job_applications;
  v_job public.jobs;
  v_interview public.job_ai_interviews;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
  if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;

  select * into v_application from public.job_applications a where a.id=p_application_id;
  if not found then raise exception 'Application not found'; end if;
  select * into v_job from public.jobs j where j.id=v_application.job_id and j.employer_id=v_uid;
  if not found then raise exception 'Application not owned by employer'; end if;
  if v_application.status not in ('shortlisted','interview') then raise exception 'Candidate must be shortlisted first'; end if;

  select * into v_interview from public.job_ai_interviews i where i.application_id=p_application_id for update;
  if found then
    if v_interview.status <> 'invited' then
      raise exception 'An interview already exists and cannot be re-invited';
    end if;
    return jsonb_build_object('id',v_interview.id,'status',v_interview.status,'alreadyInvited',true);
  end if;

  insert into public.job_ai_interviews(application_id,job_id,employer_id,candidate_id)
  values(p_application_id,v_job.id,v_uid,v_application.candidate_id)
  returning * into v_interview;
  return jsonb_build_object('id',v_interview.id,'status',v_interview.status,'alreadyInvited',false);
end;
$$;

create or replace function public.employer_cancel_job_ai_interview(p_interview_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.job_ai_interviews;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
  if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;

  update public.job_ai_interviews
  set status='cancelled',updated_at=now()
  where id=p_interview_id and employer_id=v_uid and status in ('invited','in_progress')
  returning * into v_row;

  if not found then raise exception 'Interview not found or no longer cancellable'; end if;
  return jsonb_build_object('id',v_row.id,'status',v_row.status);
end;
$$;

revoke all on function public.employer_invite_job_ai_interview(uuid) from public,anon;
grant execute on function public.employer_invite_job_ai_interview(uuid) to authenticated;
revoke all on function public.employer_cancel_job_ai_interview(uuid) from public,anon;
grant execute on function public.employer_cancel_job_ai_interview(uuid) to authenticated;
