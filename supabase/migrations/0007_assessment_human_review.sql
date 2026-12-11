-- Zora Sprint 4: human assessment review and auditable qualification decisions.
create table if not exists public.assessment_review_audit (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.assessment_attempts(id) on delete restrict,
  candidate_id uuid not null references public.profiles(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  decision text not null check (decision in ('qualified','rejected')),
  notes text not null check (length(trim(notes)) between 10 and 3000),
  previous_status text not null,
  new_status text not null,
  created_at timestamptz not null default now()
);
create index if not exists assessment_review_audit_attempt_idx on public.assessment_review_audit(attempt_id,created_at desc);
create index if not exists assessment_review_audit_reviewer_idx on public.assessment_review_audit(reviewer_id,created_at desc);
alter table public.assessment_review_audit enable row level security;
revoke all on public.assessment_review_audit from anon,authenticated;

create or replace function public.get_pending_assessment_reviews()
returns jsonb
language plpgsql
security definer
set search_path=public,auth
as $$
declare v_uid uuid:=auth.uid(); v_reviews jsonb;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then
  raise exception 'Administrator access required';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'attemptId',a.id,
  'candidateId',a.candidate_id,
  'candidateName',p.full_name,
  'candidateEmail',p.email,
  'assessmentSlug',a.assessment_slug,
  'assessmentVersion',a.assessment_version,
  'startedAt',a.started_at,
  'submittedAt',a.submitted_at,
  'score',a.score,
  'maxScore',a.max_score,
  'feedback',a.feedback
 ) order by a.submitted_at asc),'[]'::jsonb)
 into v_reviews
 from public.assessment_attempts a
 join public.profiles p on p.id=a.candidate_id
 where a.status='pending_review';
 return jsonb_build_object('reviews',v_reviews,'pendingCount',jsonb_array_length(v_reviews));
end;
$$;

create or replace function public.review_assessment_attempt(
 p_attempt_id uuid,
 p_decision text,
 p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path=public,auth
as $$
declare
 v_uid uuid:=auth.uid();
 v_attempt public.assessment_attempts%rowtype;
 v_previous text;
 v_new_status text;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then
  raise exception 'Administrator access required';
 end if;
 if p_decision not in ('qualified','rejected') then raise exception 'Decision must be qualified or rejected'; end if;
 if p_notes is null or length(trim(p_notes))<10 or length(p_notes)>3000 then
  raise exception 'Reviewer notes must be between 10 and 3000 characters';
 end if;
 select * into v_attempt from public.assessment_attempts where id=p_attempt_id for update;
 if v_attempt.id is null then raise exception 'Assessment attempt not found'; end if;
 if v_attempt.status<>'pending_review' then raise exception 'This attempt has already been reviewed'; end if;
 v_previous:=v_attempt.status;
 v_new_status:=case when p_decision='qualified' then 'qualified' else 'rejected' end;
 update public.assessment_attempts set status='reviewed' where id=v_attempt.id;
 update public.candidate_role_eligibility
 set status=v_new_status,
     reviewed_by=v_uid,
     review_notes=trim(p_notes),
     passed_at=case when p_decision='qualified' then now() else null end,
     updated_at=now()
 where candidate_id=v_attempt.candidate_id and role_family_slug=v_attempt.assessment_slug;
 insert into public.assessment_review_audit(attempt_id,candidate_id,reviewer_id,decision,notes,previous_status,new_status)
 values(v_attempt.id,v_attempt.candidate_id,v_uid,p_decision,trim(p_notes),v_previous,v_new_status);
 return jsonb_build_object('attemptId',v_attempt.id,'decision',p_decision,'status','reviewed','eligibilityStatus',v_new_status);
end;
$$;

revoke all on function public.get_pending_assessment_reviews() from public,anon;
revoke all on function public.review_assessment_attempt(uuid,text,text) from public,anon;
grant execute on function public.get_pending_assessment_reviews() to authenticated;
grant execute on function public.review_assessment_attempt(uuid,text,text) to authenticated;

comment on table public.assessment_review_audit is 'Append-only record of human role-qualification decisions; never exposed to candidates or employers.';
