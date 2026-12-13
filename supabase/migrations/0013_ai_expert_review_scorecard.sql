-- Human-reviewed scorecard for the short, high-difficulty AI expert assessment.
alter table public.ai_expert_assessment_attempts
  add column if not exists reviewer_scores jsonb not null default '{}'::jsonb
  check (jsonb_typeof(reviewer_scores)='object');

create or replace function public.review_ai_expert_assessment(
  p_attempt_id uuid,
  p_decision text,
  p_notes text,
  p_scores jsonb
)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare
  v_uid uuid:=auth.uid();
  v_attempt public.ai_expert_assessment_attempts%rowtype;
  v_key text;
  v_score integer;
begin
  if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then
    raise exception 'Administrator access required';
  end if;
  if p_decision not in ('qualified','rejected') then raise exception 'Invalid decision'; end if;
  if p_notes is null or length(trim(p_notes)) not between 10 and 3000 then
    raise exception 'Reviewer notes must be 10-3000 characters';
  end if;
  if jsonb_typeof(p_scores)<>'object'
     or not (p_scores ? 'model_judgment' and p_scores ? 'factuality_safety' and p_scores ? 'evaluation_design')
     or (select count(*) from jsonb_object_keys(p_scores))<>3 then
    raise exception 'Score all three competencies';
  end if;
  for v_key in select jsonb_object_keys(p_scores) loop
    if jsonb_typeof(p_scores->v_key)<>'number' then raise exception 'Scores must be whole numbers from 1 to 5'; end if;
    v_score:=(p_scores->>v_key)::integer;
    if v_score<1 or v_score>5 or (p_scores->>v_key)::numeric<>v_score then
      raise exception 'Scores must be whole numbers from 1 to 5';
    end if;
  end loop;
  if p_decision='qualified' and (
    (p_scores->>'model_judgment')::integer<4
    or (p_scores->>'factuality_safety')::integer<4
    or (p_scores->>'evaluation_design')::integer<4
  ) then
    raise exception 'Qualification requires a score of at least 4 out of 5 in every competency';
  end if;
  select * into v_attempt from public.ai_expert_assessment_attempts where id=p_attempt_id for update;
  if v_attempt.id is null or v_attempt.status<>'pending_review' then raise exception 'Pending assessment not found'; end if;
  update public.ai_expert_assessment_attempts
  set status=p_decision,reviewer_id=v_uid,reviewer_notes=trim(p_notes),
      reviewer_decision=p_decision,reviewer_scores=p_scores,reviewed_at=now(),updated_at=now()
  where id=p_attempt_id;
  return jsonb_build_object('attemptId',p_attempt_id,'status',p_decision,'scores',p_scores);
end; $$;

revoke all on function public.review_ai_expert_assessment(uuid,text,text) from public,anon,authenticated;
revoke all on function public.review_ai_expert_assessment(uuid,text,text,jsonb) from public,anon;
grant execute on function public.review_ai_expert_assessment(uuid,text,text,jsonb) to authenticated;
