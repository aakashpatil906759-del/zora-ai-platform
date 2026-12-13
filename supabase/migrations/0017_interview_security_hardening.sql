-- Tighten interview writes and expose only the employer-owned application needed for scheduling.
revoke update on public.job_interviews from authenticated;
grant update(status,response_note,responded_at,updated_at) on public.job_interviews to authenticated;

create or replace function public.employer_get_interview_application(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_row record;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then raise exception 'Company verification is required'; end if;
 select a.id,a.job_id,a.candidate_id,a.status into v_row
 from public.job_applications a join public.jobs j on j.id=a.job_id
 where a.id=p_application_id and j.employer_id=v_uid;
 if not found then raise exception 'Application not found'; end if;
 if v_row.status not in ('shortlisted','interview') then raise exception 'Only shortlisted candidates can be invited to interview'; end if;
 return jsonb_build_object('id',v_row.id,'jobId',v_row.job_id,'candidateId',v_row.candidate_id,'status',v_row.status);
end; $$;
revoke all on function public.employer_get_interview_application(uuid) from public,anon;
grant execute on function public.employer_get_interview_application(uuid) to authenticated;
