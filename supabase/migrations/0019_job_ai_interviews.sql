-- Employer-invited, job-specific AI interviews. Candidate consent is required.
create table if not exists public.job_ai_interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.job_applications(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','in_progress','submitted','cancelled')),
  consent_at timestamptz,
  consent_version text,
  transcript jsonb not null default '[]'::jsonb check (jsonb_typeof(transcript) = 'array'),
  answer_count integer not null default 0 check (answer_count between 0 and 6),
  started_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_ai_interviews_candidate_idx on public.job_ai_interviews(candidate_id,created_at desc);
create index if not exists job_ai_interviews_employer_idx on public.job_ai_interviews(employer_id,job_id,status);
alter table public.job_ai_interviews enable row level security;
revoke all on public.job_ai_interviews from public,anon,authenticated;
grant select on public.job_ai_interviews to authenticated;
create policy "Candidates read own job AI interviews" on public.job_ai_interviews
 for select to authenticated using (candidate_id = (select auth.uid()));
create policy "Verified employers read own job AI interviews" on public.job_ai_interviews
 for select to authenticated using (
   employer_id = (select auth.uid())
   and exists(select 1 from public.employer_profiles ep where ep.user_id = (select auth.uid()) and ep.verification_status = 'verified')
);

create or replace function public.employer_invite_job_ai_interview(p_application_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_application public.job_applications; v_job public.jobs; v_interview public.job_ai_interviews;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_uid and p.role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles ep where ep.user_id=v_uid and ep.verification_status='verified') then raise exception 'Company verification required'; end if;
 select * into v_application from public.job_applications a where a.id=p_application_id;
 if not found then raise exception 'Application not found'; end if;
 select * into v_job from public.jobs j where j.id=v_application.job_id and j.employer_id=v_uid;
 if not found then raise exception 'Application not owned by employer'; end if;
 if v_application.status not in ('shortlisted','interview') then raise exception 'Candidate must be shortlisted first'; end if;
 insert into public.job_ai_interviews(application_id,job_id,employer_id,candidate_id)
 values(p_application_id,v_job.id,v_uid,v_application.candidate_id)
 on conflict(application_id) do update set updated_at=now()
 returning * into v_interview;
 return jsonb_build_object('id',v_interview.id,'status',v_interview.status);
end;
$$;

create or replace function public.candidate_save_job_ai_interview(
 p_interview_id uuid,
 p_transcript jsonb,
 p_answer_count integer,
 p_start boolean,
 p_complete boolean,
 p_consent_version text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.job_ai_interviews;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_transcript) <> 'array' or jsonb_array_length(p_transcript) > 13 then raise exception 'Invalid transcript'; end if;
 if p_answer_count < 0 or p_answer_count > 6 then raise exception 'Invalid answer count'; end if;
 select * into v_row from public.job_ai_interviews i where i.id=p_interview_id and i.candidate_id=v_uid for update;
 if not found then raise exception 'Interview not found'; end if;
 if v_row.status in ('submitted','cancelled') then raise exception 'Interview is no longer active'; end if;
 if p_start and v_row.status not in ('invited','in_progress') then raise exception 'Interview cannot be started'; end if;
 if not p_start and v_row.status <> 'in_progress' then raise exception 'Interview has not started'; end if;
 if p_start and v_row.consent_at is null and coalesce(length(trim(p_consent_version)),0)=0 then raise exception 'Consent is required'; end if;
 update public.job_ai_interviews set
   status=case when p_complete then 'submitted' when p_start then 'in_progress' else status end,
   consent_at=case when p_start then coalesce(consent_at,now()) else consent_at end,
   consent_version=case when p_start then coalesce(consent_version,p_consent_version) else consent_version end,
   started_at=case when p_start then coalesce(started_at,now()) else started_at end,
   transcript=p_transcript, answer_count=p_answer_count,
   submitted_at=case when p_complete then now() else submitted_at end,
   updated_at=now()
 where id=p_interview_id returning * into v_row;
 return jsonb_build_object('id',v_row.id,'status',v_row.status,'answerCount',v_row.answer_count);
end;
$$;
revoke all on function public.employer_invite_job_ai_interview(uuid) from public,anon;
revoke all on function public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text) from public,anon;
grant execute on function public.employer_invite_job_ai_interview(uuid) to authenticated;
grant execute on function public.candidate_save_job_ai_interview(uuid,jsonb,integer,boolean,boolean,text) to authenticated;
