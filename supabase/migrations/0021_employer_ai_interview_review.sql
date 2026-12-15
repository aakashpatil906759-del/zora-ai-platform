-- Human reviewer scorecard for submitted job AI interviews.
alter table public.job_ai_interviews
  add column if not exists employer_review jsonb,
  add column if not exists employer_reviewed_by uuid references public.profiles(id),
  add column if not exists employer_reviewed_at timestamptz;

create or replace function public.employer_save_job_ai_interview_review(
 p_interview_id uuid,
 p_notes text,
 p_scores jsonb
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.job_ai_interviews; v_key text;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;
 if coalesce(length(trim(p_notes)),0)<10 or length(p_notes)>3000 then raise exception 'Reviewer notes must be 10 to 3000 characters'; end if;
 if jsonb_typeof(p_scores)<>'object' then raise exception 'Competency scores are required'; end if;
 foreach v_key in array array['technical_reasoning','practical_execution','tradeoff_judgment'] loop
   if not (p_scores ? v_key) or (p_scores->>v_key) !~ '^[1-5]$' then raise exception 'Each competency score must be an integer from 1 to 5'; end if;
 end loop;
 if (select count(*) from jsonb_object_keys(p_scores))<>3 then raise exception 'Unexpected competency score'; end if;
 select * into v_row from public.job_ai_interviews i where i.id=p_interview_id and i.employer_id=v_uid for update;
 if not found then raise exception 'Interview not found'; end if;
 if v_row.status<>'submitted' then raise exception 'Interview must be submitted before review'; end if;
 update public.job_ai_interviews set employer_review=jsonb_build_object('notes',trim(p_notes),'scores',p_scores),
   employer_reviewed_by=v_uid,employer_reviewed_at=now(),updated_at=now()
 where id=p_interview_id returning * into v_row;
 return jsonb_build_object('notes',v_row.employer_review->>'notes','scores',v_row.employer_review->'scores','reviewedAt',v_row.employer_reviewed_at);
end;
$$;
revoke all on function public.employer_save_job_ai_interview_review(uuid,text,jsonb) from public,anon;
grant execute on function public.employer_save_job_ai_interview_review(uuid,text,jsonb) to authenticated;
