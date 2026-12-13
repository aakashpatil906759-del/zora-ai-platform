-- Zora AI Training & Evaluation Specialist practical assessment v1.
create table if not exists public.ai_expert_assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  track_slug text not null default 'ai-training-evaluation',
  assessment_version integer not null default 1,
  status text not null default 'in_progress' check (status in ('in_progress','pending_review','qualified','rejected','expired')),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers)='object'),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '20 minutes'),
  submitted_at timestamptz,
  reviewer_id uuid references public.profiles(id),
  reviewer_notes text,
  reviewer_decision text check (reviewer_decision in ('qualified','rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_expert_attempt_candidate_idx on public.ai_expert_assessment_attempts(candidate_id,created_at desc);
create index if not exists ai_expert_attempt_queue_idx on public.ai_expert_assessment_attempts(status,submitted_at) where status='pending_review';
alter table public.ai_expert_assessment_attempts enable row level security;
revoke all on public.ai_expert_assessment_attempts from anon,authenticated;
grant select on public.ai_expert_assessment_attempts to authenticated;
drop policy if exists "Candidates read own AI expert attempts" on public.ai_expert_assessment_attempts;
create policy "Candidates read own AI expert attempts" on public.ai_expert_assessment_attempts
for select to authenticated using(candidate_id=(select auth.uid()));

create or replace function public.get_my_ai_expert_attempt()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_attempt public.ai_expert_assessment_attempts%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='candidate') then raise exception 'Candidate access required'; end if;
 select * into v_attempt from public.ai_expert_assessment_attempts where candidate_id=v_uid order by created_at desc limit 1;
 if v_attempt.id is null then return jsonb_build_object('attempt',null); end if;
 if v_attempt.status='in_progress' and v_attempt.expires_at<=now() then
   update public.ai_expert_assessment_attempts set status='expired',updated_at=now() where id=v_attempt.id returning * into v_attempt;
 end if;
 return jsonb_build_object('attempt',jsonb_build_object('id',v_attempt.id,'status',v_attempt.status,'startedAt',v_attempt.started_at,'expiresAt',v_attempt.expires_at,'submittedAt',v_attempt.submitted_at,'answers',case when v_attempt.status='in_progress' then v_attempt.answers else '{}'::jsonb end,'reviewerNotes',case when v_attempt.status in ('qualified','rejected') then v_attempt.reviewer_notes else null end));
end; $$;

create or replace function public.start_ai_expert_assessment()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_attempt public.ai_expert_assessment_attempts%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='candidate') then raise exception 'Candidate access required'; end if;
 select * into v_attempt from public.ai_expert_assessment_attempts where candidate_id=v_uid order by created_at desc limit 1;
 if v_attempt.id is not null and v_attempt.status in ('in_progress','pending_review','qualified') then raise exception 'An active or completed assessment already exists'; end if;
 insert into public.ai_expert_assessment_attempts(candidate_id,expires_at) values(v_uid,now()+interval '20 minutes') returning * into v_attempt;
 return jsonb_build_object('id',v_attempt.id,'status',v_attempt.status,'startedAt',v_attempt.started_at,'expiresAt',v_attempt.expires_at);
end; $$;

create or replace function public.submit_ai_expert_assessment(p_attempt_id uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_attempt public.ai_expert_assessment_attempts%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='candidate') then raise exception 'Candidate access required'; end if;
 if jsonb_typeof(p_answers)<>'object' or length(p_answers::text)>30000 then raise exception 'Invalid assessment response'; end if;
 if not (p_answers ? 'comparison' and p_answers ? 'fact_check' and p_answers ? 'edge_cases') or (p_answers ? 'rubric') then raise exception 'Submit exactly the three required practical exercises'; end if;
 if exists(select 1 from jsonb_each_text(p_answers) e where length(trim(e.value))<50 or length(e.value)>8000) then raise exception 'Each answer must contain at least 30 characters and no more than 8000'; end if;
 select * into v_attempt from public.ai_expert_assessment_attempts where id=p_attempt_id and candidate_id=v_uid for update;
 if v_attempt.id is null then raise exception 'Assessment attempt not found'; end if;
 if v_attempt.status<>'in_progress' then raise exception 'Assessment is not open'; end if;
 if v_attempt.expires_at<=now() then update public.ai_expert_assessment_attempts set status='expired',updated_at=now() where id=v_attempt.id; raise exception 'Assessment time expired'; end if;
 update public.ai_expert_assessment_attempts set answers=p_answers,status='pending_review',submitted_at=now(),updated_at=now() where id=v_attempt.id;
 return jsonb_build_object('id',v_attempt.id,'status','pending_review','submittedAt',now());
end; $$;

create or replace function public.get_pending_ai_expert_reviews()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_rows jsonb;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then raise exception 'Administrator access required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('attemptId',a.id,'candidateId',a.candidate_id,'candidateName',p.full_name,'candidateEmail',p.email,'answers',a.answers,'submittedAt',a.submitted_at,'assessmentVersion',a.assessment_version) order by a.submitted_at),'[]'::jsonb)
 into v_rows from public.ai_expert_assessment_attempts a join public.profiles p on p.id=a.candidate_id where a.status='pending_review';
 return jsonb_build_object('reviews',v_rows,'pendingCount',jsonb_array_length(v_rows));
end; $$;

create or replace function public.review_ai_expert_assessment(p_attempt_id uuid,p_decision text,p_notes text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_attempt public.ai_expert_assessment_attempts%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then raise exception 'Administrator access required'; end if;
 if p_decision not in ('qualified','rejected') then raise exception 'Invalid decision'; end if;
 if p_notes is null or length(trim(p_notes))<10 or length(p_notes)>3000 then raise exception 'Reviewer notes must be 10-3000 characters'; end if;
 select * into v_attempt from public.ai_expert_assessment_attempts where id=p_attempt_id for update;
 if v_attempt.id is null or v_attempt.status<>'pending_review' then raise exception 'Pending assessment not found'; end if;
 update public.ai_expert_assessment_attempts set status=p_decision,reviewer_id=v_uid,reviewer_notes=trim(p_notes),reviewer_decision=p_decision,reviewed_at=now(),updated_at=now() where id=p_attempt_id;
 return jsonb_build_object('attemptId',p_attempt_id,'status',p_decision);
end; $$;
revoke all on function public.get_my_ai_expert_attempt() from public,anon;
revoke all on function public.start_ai_expert_assessment() from public,anon;
revoke all on function public.submit_ai_expert_assessment(uuid,jsonb) from public,anon;
revoke all on function public.get_pending_ai_expert_reviews() from public,anon;
revoke all on function public.review_ai_expert_assessment(uuid,text,text) from public,anon;
grant execute on function public.get_my_ai_expert_attempt() to authenticated;
grant execute on function public.start_ai_expert_assessment() to authenticated;
grant execute on function public.submit_ai_expert_assessment(uuid,jsonb) to authenticated;
grant execute on function public.get_pending_ai_expert_reviews() to authenticated;
grant execute on function public.review_ai_expert_assessment(uuid,text,text) to authenticated;
