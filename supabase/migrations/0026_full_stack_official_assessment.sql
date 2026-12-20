-- Official Full Stack work-sample assessment.
-- It reuses the existing attempt, eligibility and administrator review/audit infrastructure.
-- No automatic score or qualification decision is produced.

create or replace function public.start_full_stack_assessment()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_eligibility_status text;
  v_attempt public.assessment_attempts%rowtype;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'candidate'
  ) then
    raise exception 'Candidate access required';
  end if;

  insert into public.candidate_role_eligibility(candidate_id, role_family_slug, status)
  values (v_uid, 'full-stack', 'not_started')
  on conflict (candidate_id, role_family_slug) do nothing;

  select e.status into v_eligibility_status
  from public.candidate_role_eligibility e
  where e.candidate_id = v_uid and e.role_family_slug = 'full-stack'
  for update;

  if v_eligibility_status in ('pending_review', 'qualified') then
    raise exception 'Your Full Stack assessment is awaiting review or you are already qualified';
  end if;

  update public.assessment_attempts
  set status = 'expired'
  where candidate_id = v_uid
    and assessment_slug = 'full-stack'
    and status = 'in_progress'
    and expires_at <= now();

  select a.* into v_attempt
  from public.assessment_attempts a
  where a.candidate_id = v_uid
    and a.assessment_slug = 'full-stack'
    and a.status = 'in_progress'
    and a.expires_at > now()
  order by a.started_at desc
  limit 1;

  if v_attempt.id is null then
    insert into public.assessment_attempts(
      candidate_id, assessment_slug, assessment_version, expires_at
    )
    values (v_uid, 'full-stack', 1, now() + interval '25 minutes')
    returning * into v_attempt;
  end if;

  update public.candidate_role_eligibility
  set latest_attempt_id = v_attempt.id, updated_at = now()
  where candidate_id = v_uid and role_family_slug = 'full-stack';

  return jsonb_build_object(
    'id', v_attempt.id,
    'startedAt', v_attempt.started_at,
    'expiresAt', v_attempt.expires_at,
    'status', v_attempt.status
  );
end;
$$;

create or replace function public.submit_full_stack_assessment(
  p_attempt_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_attempt public.assessment_attempts%rowtype;
  v_feedback jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'candidate'
  ) then
    raise exception 'Candidate access required';
  end if;

  if jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Answers must be an object';
  end if;

  if exists (
    select 1 from jsonb_object_keys(p_answers) as answer_key(key)
    where answer_key.key not in ('ui-state', 'api-reliability', 'data-consistency', 'incident-response')
  ) then
    raise exception 'Submission contains an unknown work sample';
  end if;

  if exists (
    select 1 from (values
      ('ui-state'), ('api-reliability'), ('data-consistency'), ('incident-response')
    ) as required(task_id)
    where jsonb_typeof(p_answers -> required.task_id) <> 'string'
       or length(trim(coalesce(p_answers ->> required.task_id, ''))) < 40
       or length(coalesce(p_answers ->> required.task_id, '')) > 8000
  ) then
    raise exception 'Each work sample response must contain at least 40 and no more than 8000 characters';
  end if;

  select a.* into v_attempt
  from public.assessment_attempts a
  where a.id = p_attempt_id
    and a.candidate_id = v_uid
    and a.assessment_slug = 'full-stack'
    and a.assessment_version = 1
  for update;

  if v_attempt.id is null then
    raise exception 'Assessment attempt not found';
  end if;

  if v_attempt.status in ('pending_review', 'reviewed') then
    return jsonb_build_object(
      'attemptId', v_attempt.id,
      'status', v_attempt.status,
      'message', 'This work sample has already been submitted.'
    );
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'Assessment is no longer active';
  end if;

  if v_attempt.expires_at <= now() then
    update public.assessment_attempts set status = 'expired' where id = v_attempt.id;
    update public.candidate_role_eligibility
      set status = 'expired', updated_at = now()
      where candidate_id = v_uid and role_family_slug = 'full-stack'
        and status <> 'qualified';
    return jsonb_build_object('attemptId', v_attempt.id, 'status', 'expired');
  end if;

  v_feedback := jsonb_build_array(
    jsonb_build_object(
      'questionId', 'ui-state',
      'competency', 'Frontend state and asynchronous behavior',
      'prompt', 'A product page lets a buyer select a delivery postcode. Each selection requests an availability estimate. A buyer selects postcode A, quickly changes to postcode B, and the slower response for A arrives last. The page now shows A''s estimate beside B. Explain a component-level design that prevents stale state, handles unmount/navigation, and keeps loading and error states understandable. Name the tests you would add.',
      'candidateResponse', p_answers ->> 'ui-state',
      'reviewerGuidance', 'Look for cancellation or request versioning, stale-response protection, lifecycle-safe cleanup, explicit loading/error behavior, and a reproducible race-condition test.'
    ),
    jsonb_build_object(
      'questionId', 'api-reliability',
      'competency', 'Backend reliability and API design',
      'prompt', 'A payment provider may deliver the same payment.succeeded webhook multiple times and may retry after your server times out. Today Zora-like systems sometimes send duplicate receipts or apply the payment twice. Design the endpoint, persistence constraints and transaction boundaries. Explain how you handle concurrent duplicate deliveries, side effects and a failure after the database commit.',
      'candidateResponse', p_answers ->> 'api-reliability',
      'reviewerGuidance', 'Look for event identity and idempotency, a unique database constraint, transactional state change, safe handling of concurrent retries, and an outbox or equivalent for side effects.'
    ),
    jsonb_build_object(
      'questionId', 'data-consistency',
      'competency', 'Database design and migration safety',
      'prompt', 'A production table stores 40 million customer records. You must split one address field into structured address columns while the application continues serving traffic and older application instances may run during deployment. Propose a safe rollout and backfill sequence, how writes remain consistent during the transition, what indexes you would add, and how you would verify and roll back the change.',
      'candidateResponse', p_answers ->> 'data-consistency',
      'reviewerGuidance', 'Look for an expand-and-contract rollout, backward-compatible reads/writes, bounded backfill batches, consistency checks, suitable indexes, monitoring and a credible rollback path.'
    ),
    jsonb_build_object(
      'questionId', 'incident-response',
      'competency', 'Production debugging and operational judgment',
      'prompt', 'After a release, checkout failures rise from 0.3% to 4%. Median API latency is stable, but p99 latency increases. Database CPU and error rates look normal, while one external tax service has intermittent timeouts. Give a prioritised investigation, the metrics and traces you would inspect, the mitigations you would consider, and the evidence that would make you roll back or keep the release.',
      'candidateResponse', p_answers ->> 'incident-response',
      'reviewerGuidance', 'Look for evidence-led isolation, tracing across dependencies, timeouts/retry budgets/circuit breaking or graceful degradation, careful mitigation, and explicit rollback criteria.'
    )
  );

  update public.assessment_attempts
  set status = 'pending_review',
      submitted_at = now(),
      answers = p_answers,
      score = null,
      max_score = null,
      feedback = v_feedback
  where id = v_attempt.id;

  insert into public.candidate_role_eligibility(
    candidate_id, role_family_slug, status, latest_attempt_id, updated_at
  )
  values (v_uid, 'full-stack', 'pending_review', v_attempt.id, now())
  on conflict (candidate_id, role_family_slug) do update
    set status = case
          when public.candidate_role_eligibility.status = 'qualified' then 'qualified'
          else 'pending_review'
        end,
        latest_attempt_id = excluded.latest_attempt_id,
        updated_at = now();

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'status', 'pending_review',
    'message', 'Your Full Stack work sample has been submitted. A human reviewer must assess the evidence before qualification.'
  );
end;
$$;

revoke all on function public.start_full_stack_assessment() from public, anon;
revoke all on function public.submit_full_stack_assessment(uuid, jsonb) from public, anon;
grant execute on function public.start_full_stack_assessment() to authenticated;
grant execute on function public.submit_full_stack_assessment(uuid, jsonb) to authenticated;

comment on function public.submit_full_stack_assessment(uuid, jsonb) is
  'Stores candidate-written Full Stack work samples for administrator review. Does not score or qualify automatically.';
