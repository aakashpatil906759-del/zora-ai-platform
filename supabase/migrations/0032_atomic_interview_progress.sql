-- Serialize interview progress validation and persistence.
-- Existing function signature and other behavior remain unchanged.
create or replace function public.candidate_save_job_ai_interview(
 p_interview_id uuid,
 p_transcript jsonb,
 p_answer_count integer,
 p_start boolean,
 p_complete boolean,
 p_consent_version text,
 p_report jsonb
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.job_ai_interviews;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_transcript) <> 'array' or jsonb_array_length(p_transcript) > 13 then raise exception 'Invalid transcript'; end if;
 if p_answer_count < 0 or p_answer_count > 6 then raise exception 'Invalid answer count'; end if;
 if p_complete and (jsonb_typeof(p_report) <> 'object' or coalesce(length(p_report->>'summary'),0)=0) then raise exception 'Completed interview report is required'; end if;
 if not p_complete and p_report is not null then raise exception 'Report is only accepted on completion'; end if;
 select * into v_row from public.job_ai_interviews i where i.id=p_interview_id and i.candidate_id=v_uid for update;
 if not found then raise exception 'Interview not found'; end if;
 if v_row.status in ('submitted','cancelled') then raise exception 'Interview is no longer active'; end if;
 if p_start and v_row.status not in ('invited','in_progress') then raise exception 'Interview cannot be started'; end if;
 if not p_start and v_row.status <> 'in_progress' then raise exception 'Interview has not started'; end if;
 if p_start and v_row.consent_at is null and coalesce(length(trim(p_consent_version)),0)=0 then raise exception 'Consent is required'; end if;
 -- The row is already locked. Check progress under that same lock before writing.
 if p_start then
   if p_answer_count is distinct from 0 or v_row.answer_count is distinct from 0
      or v_row.transcript is distinct from '[]'::jsonb then
     raise exception 'INTERVIEW_PROGRESS_CONFLICT';
   end if;
 else
   if p_answer_count is distinct from (v_row.answer_count + 1) then
     raise exception 'INTERVIEW_PROGRESS_CONFLICT';
   end if;
 end if;
 update public.job_ai_interviews set
   status=case when p_complete then 'submitted' when p_start then 'in_progress' else status end,
   consent_at=case when p_start then coalesce(consent_at,now()) else consent_at end,
   consent_version=case when p_start then coalesce(consent_version,p_consent_version) else consent_version end,
   started_at=case when p_start then coalesce(started_at,now()) else started_at end,
   transcript=p_transcript, answer_count=p_answer_count,
   ai_report=case when p_complete then p_report else ai_report end,
   submitted_at=case when p_complete then now() else submitted_at end,
   updated_at=now()
 where id=p_interview_id returning * into v_row;
 return jsonb_build_object('id',v_row.id,'status',v_row.status,'answerCount',v_row.answer_count);
end;
$$;
