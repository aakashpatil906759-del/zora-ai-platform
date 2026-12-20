-- Versioned human-reviewed assessments for common technology roles.
-- Python Backend and Full Stack retain dedicated official implementations.

insert into public.role_families(slug,name,description) values
('frontend-developer','Frontend Developer','Short, human-reviewed Frontend Developer role assessment.'),
('backend-developer','Backend Developer','Short, human-reviewed Backend Developer role assessment.'),
('data-analyst','Data Analyst','Short, human-reviewed Data Analyst role assessment.'),
('devops-engineer','DevOps Engineer','Short, human-reviewed DevOps Engineer role assessment.'),
('machine-learning-engineer','Machine Learning Engineer','Short, human-reviewed Machine Learning Engineer role assessment.'),
('qa-engineer','QA Engineer','Short, human-reviewed QA Engineer role assessment.')
on conflict (slug) do update set name=excluded.name, description=excluded.description;

create table if not exists public.role_work_sample_definitions (
  role_family_slug text not null references public.role_families(slug) on delete restrict,
  version integer not null check(version>0),
  title text not null check(length(trim(title)) between 3 and 160),
  duration_minutes integer not null check(duration_minutes between 10 and 60),
  instructions jsonb not null check(jsonb_typeof(instructions)='array'),
  tasks jsonb not null check(jsonb_typeof(tasks)='array' and jsonb_array_length(tasks) between 2 and 8),
  reviewer_rubric jsonb not null check(jsonb_typeof(reviewer_rubric)='array'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  primary key(role_family_slug,version)
);
alter table public.role_work_sample_definitions enable row level security;
revoke all on public.role_work_sample_definitions from public,anon,authenticated;

insert into public.role_work_sample_definitions(role_family_slug,version,title,duration_minutes,instructions,tasks,reviewer_rubric,is_published)
values
  ('frontend-developer',1,'Frontend Developer — Technical Work Sample',25,$json$["Complete all four scenarios independently. Short, precise, evidence-led answers are welcome.","Explain your implementation or analysis, trade-offs and how you would verify it.","Do not include private employer, customer or personal information.","A human reviewer evaluates each response. There is no automatic score or pass/fail."]$json$::jsonb,$json$[{"id":"async-state","title":"Prevent stale search results","competency":"Frontend state and asynchronous behavior","prompt":"A job-search page requests results as the user types. An older query sometimes arrives after a newer query and replaces the correct results. Propose a lifecycle-safe React design that prevents stale updates, handles loading and errors, and behaves correctly when the user navigates away. Describe a test that reproduces the race.","minimumCharacters":40},{"id":"accessibility","title":"Make a complex form usable","competency":"Accessibility and interaction design","prompt":"A multi-step application form works with a mouse but keyboard users cannot tell which field has an error, and screen readers do not announce validation messages. Explain the semantic HTML, focus management, error association and submission behavior you would implement. Describe how you would verify it.","minimumCharacters":40},{"id":"performance","title":"Investigate a slow product page","competency":"Browser performance and rendering","prompt":"A product listing has a good server response time but users report slow interaction on low-end mobile devices. Explain how you would investigate browser work, identify whether rendering, JavaScript, images or network requests dominate, and prioritize changes. Name measurements to compare before and after.","minimumCharacters":40},{"id":"security","title":"Render user-generated content safely","competency":"Client-side security","prompt":"A profile page allows candidates to add project descriptions. A developer proposes rendering submitted descriptions as raw HTML so formatting is preserved. Explain the risks and propose a safe rendering and sanitization strategy. Include validation boundaries and tests.","minimumCharacters":40}]$json$::jsonb,$json$[{"id":"async-state","guidance":"Look for cancellation or request versioning, stale-response protection, unmount cleanup, explicit state and a deterministic test."},{"id":"accessibility","guidance":"Look for labels, associated errors, live announcements, focus on error summary and keyboard/screen-reader tests."},{"id":"performance","guidance":"Look for user and lab measurements, profiling, bundle/image analysis, prioritised fixes and regression measurement."},{"id":"security","guidance":"Look for untrusted-content handling, escaping by default, strict allow-list sanitizer only when needed, URL/protocol checks and security tests."}]$json$::jsonb,true),
  ('backend-developer',1,'Backend Developer — Technical Work Sample',25,$json$["Complete all four scenarios independently. Short, precise, evidence-led answers are welcome.","Explain your implementation or analysis, trade-offs and how you would verify it.","Do not include private employer, customer or personal information.","A human reviewer evaluates each response. There is no automatic score or pass/fail."]$json$::jsonb,$json$[{"id":"idempotency","title":"Make a payment endpoint safe to retry","competency":"API reliability and idempotency","prompt":"A client calls POST /payments and times out. The server may have completed the payment even though the client did not receive a response. Retrying can create a second payment. Design the API contract and persistence strategy for retries and concurrent requests. Explain how the client discovers the original result.","minimumCharacters":40},{"id":"authorization","title":"Protect tenant-owned data","competency":"Authorization and data isolation","prompt":"A multi-tenant API receives an invoice ID from the browser. A developer checks that the user is signed in but does not check which company owns the invoice. Explain authorization checks at API and database layers, how to prevent insecure direct object references, and tests that prove tenant isolation.","minimumCharacters":40},{"id":"transactions","title":"Prevent inconsistent order creation","competency":"Transactions and data integrity","prompt":"An endpoint creates an order, reserves inventory and writes order items. A failure halfway through can leave inventory reduced without a complete order. Explain transaction boundaries, locking or conditional updates, idempotency and recovery. Include behavior when inventory is insufficient.","minimumCharacters":40},{"id":"reliability","title":"Handle a failing downstream service","competency":"Resilient service design","prompt":"Your API depends on a shipping-rate service that sometimes takes 12 seconds or returns intermittent errors. The API holds connections open and retries immediately. Propose timeouts, bounded retries, backoff, circuit breaking or graceful degradation. Explain how to observe failure and avoid duplicate side effects.","minimumCharacters":40}]$json$::jsonb,$json$[{"id":"idempotency","guidance":"Look for client idempotency keys, durable uniqueness, atomic state transitions, concurrency handling and returning the original result."},{"id":"authorization","guidance":"Look for deriving identity from session, checking ownership server-side, least privilege and negative cross-tenant tests."},{"id":"transactions","guidance":"Look for atomic commits, conditional inventory updates/locking, constraints, rollback, idempotent retries and explicit insufficient-stock behavior."},{"id":"reliability","guidance":"Look for time budgets, bounded retries with jitter, safe retry semantics, circuit breaking/fallbacks and metrics/traces."}]$json$::jsonb,true),
  ('data-analyst',1,'Data Analyst — Technical Work Sample',25,$json$["Complete all four scenarios independently. Short, precise, evidence-led answers are welcome.","Explain your implementation or analysis, trade-offs and how you would verify it.","Do not include private employer, customer or personal information.","A human reviewer evaluates each response. There is no automatic score or pass/fail."]$json$::jsonb,$json$[{"id":"sql-metrics","title":"Define a reliable conversion metric","competency":"SQL and metric definitions","prompt":"A report joins page views, sessions and orders. One session can have many page views and an order can join to multiple events, so reported conversion changes when another event table is added. Explain how you define numerator and denominator, model joins and avoid double counting. Describe validation checks.","minimumCharacters":40},{"id":"data-quality","title":"Investigate a broken daily pipeline","competency":"Data quality and pipeline reliability","prompt":"A daily customer table suddenly contains fewer records. The upstream source added a nullable field and sometimes sends late corrections. Explain how you isolate whether the issue is source, ingestion, schema or transformation. Propose quality checks and an idempotent backfill strategy.","minimumCharacters":40},{"id":"experimentation","title":"Interpret an experiment carefully","competency":"Experimentation and statistical reasoning","prompt":"A product team says a new onboarding flow increased activation by 6% after a one-week experiment. Treatment and control groups were not assigned consistently across devices, and some users saw both versions. Explain what conclusions can and cannot be drawn, how to investigate bias and contamination, and how to design a reliable follow-up.","minimumCharacters":40},{"id":"communication","title":"Explain a conflicting dashboard","competency":"Analytical communication and root-cause analysis","prompt":"Sales and finance dashboards show different monthly revenue totals. Both teams believe their dashboard is correct. Describe how you reconcile metric definitions, refunds, time zones, currency, late records and data freshness. Explain how you communicate the source of truth.","minimumCharacters":40}]$json$::jsonb,$json$[{"id":"sql-metrics","guidance":"Look for a precise metric definition, stable grain, deduplication, safe joins and reconciliation against source totals."},{"id":"data-quality","guidance":"Look for freshness/volume/schema checks, null and uniqueness checks, lineage, late data handling and repeatable backfills."},{"id":"experimentation","guidance":"Look for randomization, exposure logging, contamination checks, pre-defined metrics/windows and uncertainty rather than unsupported causal claims."},{"id":"communication","guidance":"Look for shared definitions, reconciliation, careful handling of refunds/time/currency, reproducible evidence and clear communication."}]$json$::jsonb,true),
  ('devops-engineer',1,'DevOps Engineer — Technical Work Sample',25,$json$["Complete all four scenarios independently. Short, precise, evidence-led answers are welcome.","Explain your implementation or analysis, trade-offs and how you would verify it.","Do not include private employer, customer or personal information.","A human reviewer evaluates each response. There is no automatic score or pass/fail."]$json$::jsonb,$json$[{"id":"deployment","title":"Deploy a database change without downtime","competency":"Release engineering and compatibility","prompt":"A service must rename and split a database column while old and new application instances may run simultaneously. Describe an expand-and-contract plan, how reads and writes remain compatible, how you backfill safely and how you decide when the old column can be removed.","minimumCharacters":40},{"id":"incident","title":"Respond to a latency incident","competency":"Incident response and observability","prompt":"After a deployment, p95 latency rises from 700 ms to 4 seconds while median latency is stable. Database CPU is normal and one external dependency is intermittently slow. Outline the first 15 minutes of investigation, the metrics/traces needed, safe mitigations and evidence that triggers rollback.","minimumCharacters":40},{"id":"security","title":"Secure infrastructure credentials","competency":"Infrastructure security and secrets","prompt":"A deployment pipeline stores a long-lived cloud administrator credential as a repository secret and uses it for every environment. Propose a safer identity and secret-management design, environment separation, least privilege, rotation and audit controls. Explain how to migrate safely.","minimumCharacters":40},{"id":"capacity","title":"Design useful operational alerts","competency":"Capacity planning and observability","prompt":"A worker queue grows during peak hours. CPU alerts fire frequently but do not predict delayed customer jobs, and some retries create duplicate work. Propose service-level signals, queue-age and saturation alerts, capacity controls and idempotent worker behavior. Explain how you test alert quality.","minimumCharacters":40}]$json$::jsonb,$json$[{"id":"deployment","guidance":"Look for backward-compatible rollout, bounded backfill, dual-read/write strategy where needed, validation and rollback."},{"id":"incident","guidance":"Look for impact assessment, dependency tracing, percentiles, error budgets, mitigation and explicit rollback criteria."},{"id":"security","guidance":"Look for short-lived workload identity, least privilege, environment-scoped permissions, secret manager, rotation and auditability."},{"id":"capacity","guidance":"Look for queue age/throughput/failure metrics, customer-impact objectives, backpressure, idempotent workers and alert tuning."}]$json$::jsonb,true),
  ('machine-learning-engineer',1,'Machine Learning Engineer — Technical Work Sample',25,$json$["Complete all four scenarios independently. Short, precise, evidence-led answers are welcome.","Explain your implementation or analysis, trade-offs and how you would verify it.","Do not include private employer, customer or personal information.","A human reviewer evaluates each response. There is no automatic score or pass/fail."]$json$::jsonb,$json$[{"id":"leakage","title":"Build a trustworthy validation split","competency":"Data leakage and evaluation design","prompt":"A model predicts whether a customer will renew next month. The training data contains multiple rows per customer, and some features use events after the prediction date. Explain how to redesign feature and split strategy to avoid leakage, preserve realistic evaluation and check that validation represents production.","minimumCharacters":40},{"id":"serving","title":"Make model serving reliable","competency":"Model serving and performance","prompt":"A model endpoint has variable latency and returns errors during peak traffic. The model artifact is large and preprocessing happens inside every request. Propose architecture and operational controls for predictable latency, bounded resource use and graceful failure. Explain what to monitor.","minimumCharacters":40},{"id":"evaluation","title":"Design an evaluation that reflects user impact","competency":"Evaluation methodology and error analysis","prompt":"An offline accuracy score improves after a new model release, but support reports more harmful edge-case responses. Explain how to build a representative evaluation set, segment errors, define task-specific quality and safety measures, and combine offline review with production monitoring. Explain limits of a single aggregate score.","minimumCharacters":40},{"id":"deployment","title":"Roll out and roll back a model safely","competency":"Model lifecycle and release engineering","prompt":"A new model version performs well offline but has different confidence distributions and higher inference cost. Describe a staged deployment, shadow or canary evaluation, rollback signals, model/data version tracking and how to distinguish quality regressions from infrastructure problems.","minimumCharacters":40}]$json$::jsonb,$json$[{"id":"leakage","guidance":"Look for time-aware splits, entity grouping, feature availability timestamps, leakage audits and production-representative validation."},{"id":"serving","guidance":"Look for profiling, preprocessing strategy, batching/caching when appropriate, timeouts, concurrency/resource controls, fallbacks and latency/error monitoring."},{"id":"evaluation","guidance":"Look for representative versioned data, slice-based evaluation, human-reviewed edge cases, calibrated measures, monitoring and limitations."},{"id":"deployment","guidance":"Look for versioned artifacts/data, staged exposure, quality/cost/latency guardrails, comparison and a fast rollback plan."}]$json$::jsonb,true),
  ('qa-engineer',1,'QA Engineer — Technical Work Sample',25,$json$["Complete all four scenarios independently. Short, precise, evidence-led answers are welcome.","Explain your implementation or analysis, trade-offs and how you would verify it.","Do not include private employer, customer or personal information.","A human reviewer evaluates each response. There is no automatic score or pass/fail."]$json$::jsonb,$json$[{"id":"test-strategy","title":"Build a risk-based test strategy","competency":"Test design and risk prioritization","prompt":"A hiring marketplace releases an application flow involving candidate consent, employer permissions, database writes and notifications. You have limited test time. Describe a risk-based plan across unit, integration, end-to-end and exploratory testing. Prioritize high-impact failures and explain your release gate.","minimumCharacters":40},{"id":"api-tests","title":"Test an authenticated API boundary","competency":"API and integration testing","prompt":"An endpoint returns a candidate profile by ID. Candidates should read only their own profile; verified employers may see a limited public profile only when the candidate opts in. Design positive and negative API tests, including role changes, missing consent, invalid IDs, concurrent changes and database errors.","minimumCharacters":40},{"id":"flaky-tests","title":"Diagnose a flaky end-to-end test","competency":"Reliability of test automation","prompt":"A browser test intermittently fails because it clicks a button before an asynchronous save finishes. Increasing a fixed sleep makes it pass locally but remains flaky in CI. Explain how to diagnose and fix synchronization, isolate test data and determine whether the issue is in the test or product.","minimumCharacters":40},{"id":"release-risk","title":"Decide whether a release is safe","competency":"Defect triage and release judgment","prompt":"Two hours before release, a low-frequency defect appears in a payment retry path. It affects few users but can create duplicate charges. Describe how to reproduce, assess severity and blast radius, gather evidence, recommend ship/hold/mitigate, and communicate the decision.","minimumCharacters":40}]$json$::jsonb,$json$[{"id":"test-strategy","guidance":"Look for authorization and consent risks, test-pyramid balance, critical-path coverage, negative cases and measurable release criteria."},{"id":"api-tests","guidance":"Look for role/ownership/consent matrix, server-side authorization tests, data minimization, boundary cases and isolated test data."},{"id":"flaky-tests","guidance":"Look for condition-based waits, observable state, deterministic fixtures, cleanup, logs/traces and avoiding arbitrary sleeps."},{"id":"release-risk","guidance":"Look for impact-based severity, reproducibility, data integrity/user harm, mitigation/rollback, clear communication and documented rationale."}]$json$::jsonb,true)

on conflict(role_family_slug,version) do nothing;

create or replace function public.get_role_work_sample(p_role_slug text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_definition public.role_work_sample_definitions%rowtype;
  v_eligibility public.candidate_role_eligibility%rowtype;
  v_attempt public.assessment_attempts%rowtype;
begin
  if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and p.role='candidate') then
    raise exception 'Candidate access required';
  end if;
  select d.* into v_definition from public.role_work_sample_definitions d
    where d.role_family_slug=p_role_slug and d.is_published=true order by d.version desc limit 1;
  if not found then raise exception 'This role assessment is not available'; end if;
  select e.* into v_eligibility from public.candidate_role_eligibility e
    where e.candidate_id=v_uid and e.role_family_slug=p_role_slug;
  select a.* into v_attempt from public.assessment_attempts a
    where a.candidate_id=v_uid and a.assessment_slug=p_role_slug and a.assessment_version=v_definition.version
      and a.status='in_progress' and a.expires_at>now() order by a.started_at desc limit 1;
  return jsonb_build_object(
    'assessment',jsonb_build_object(
      'slug',v_definition.role_family_slug,'version',v_definition.version,'title',v_definition.title,
      'durationMinutes',v_definition.duration_minutes,'instructions',v_definition.instructions,
      'tasks',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',task->>'id','title',task->>'title','competency',task->>'competency',
        'prompt',task->>'prompt','minimumCharacters',coalesce((task->>'minimumCharacters')::integer,40)
      ) order by ord),'[]'::jsonb)
      from jsonb_array_elements(v_definition.tasks) with ordinality as t(task,ord))
    ),
    'eligibility',case when v_eligibility.candidate_id is null then null else
      jsonb_build_object('status',v_eligibility.status,'updatedAt',v_eligibility.updated_at,'reviewNotes',v_eligibility.review_notes) end,
    'activeAttempt',case when v_attempt.id is null then null else
      jsonb_build_object('id',v_attempt.id,'startedAt',v_attempt.started_at,'expiresAt',v_attempt.expires_at,'status',v_attempt.status) end
  );
end;
$$;

create or replace function public.start_role_work_sample(p_role_slug text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_definition public.role_work_sample_definitions%rowtype;
  v_eligibility_status text;
  v_attempt public.assessment_attempts%rowtype;
begin
  if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and p.role='candidate') then
    raise exception 'Candidate access required';
  end if;
  select d.* into v_definition from public.role_work_sample_definitions d
    where d.role_family_slug=p_role_slug and d.is_published=true order by d.version desc limit 1;
  if not found then raise exception 'This role assessment is not available'; end if;
  insert into public.candidate_role_eligibility(candidate_id,role_family_slug,status)
    values(v_uid,p_role_slug,'not_started') on conflict(candidate_id,role_family_slug) do nothing;
  select e.status into v_eligibility_status from public.candidate_role_eligibility e
    where e.candidate_id=v_uid and e.role_family_slug=p_role_slug for update;
  if v_eligibility_status in ('pending_review','qualified') then
    raise exception 'This assessment is awaiting review or the role is already qualified';
  end if;
  update public.assessment_attempts set status='expired'
    where candidate_id=v_uid and assessment_slug=p_role_slug and status='in_progress'
      and (expires_at<=now() or assessment_version<>v_definition.version);
  select a.* into v_attempt from public.assessment_attempts a
    where a.candidate_id=v_uid and a.assessment_slug=p_role_slug and a.assessment_version=v_definition.version
      and a.status='in_progress' and a.expires_at>now() order by a.started_at desc limit 1;
  if v_attempt.id is null then
    insert into public.assessment_attempts(candidate_id,assessment_slug,assessment_version,expires_at)
    values(v_uid,p_role_slug,v_definition.version,now()+make_interval(mins=>v_definition.duration_minutes))
    returning * into v_attempt;
  end if;
  update public.candidate_role_eligibility set latest_attempt_id=v_attempt.id,updated_at=now()
    where candidate_id=v_uid and role_family_slug=p_role_slug;
  return jsonb_build_object('id',v_attempt.id,'startedAt',v_attempt.started_at,'expiresAt',v_attempt.expires_at,'status',v_attempt.status);
end;
$$;

create or replace function public.submit_role_work_sample(p_role_slug text,p_attempt_id uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_definition public.role_work_sample_definitions%rowtype;
  v_attempt public.assessment_attempts%rowtype;
  v_task jsonb;
  v_task_id text;
  v_feedback jsonb:='[]'::jsonb;
  v_expected_count integer;
begin
  if v_uid is null or not exists(select 1 from public.profiles p where p.id=v_uid and p.role='candidate') then
    raise exception 'Candidate access required';
  end if;
  if jsonb_typeof(p_answers)<>'object' then raise exception 'Answers must be an object'; end if;
  select d.* into v_definition from public.role_work_sample_definitions d
    where d.role_family_slug=p_role_slug and d.is_published=true order by d.version desc limit 1;
  if not found then raise exception 'This role assessment is not available'; end if;
  v_expected_count:=jsonb_array_length(v_definition.tasks);
  if (select count(*) from jsonb_object_keys(p_answers))<>v_expected_count then
    raise exception 'Complete every work sample and do not submit unknown response fields';
  end if;
  for v_task in select value from jsonb_array_elements(v_definition.tasks) loop
    v_task_id:=v_task->>'id';
    if v_task_id is null or jsonb_typeof(p_answers->v_task_id)<>'string'
      or length(trim(coalesce(p_answers->>v_task_id,'')))<coalesce((v_task->>'minimumCharacters')::integer,40)
      or length(coalesce(p_answers->>v_task_id,''))>8000 then
      raise exception 'Each work sample must meet its minimum response length and remain under 8,000 characters';
    end if;
    v_feedback:=v_feedback||jsonb_build_array(jsonb_build_object(
      'questionId',v_task_id,'competency',v_task->>'competency','prompt',v_task->>'prompt',
      'candidateResponse',p_answers->>v_task_id,
      'reviewerGuidance',(select rubric->>'guidance' from jsonb_array_elements(v_definition.reviewer_rubric) rubric
        where rubric->>'id'=v_task_id limit 1)
    ));
  end loop;
  select a.* into v_attempt from public.assessment_attempts a
    where a.id=p_attempt_id and a.candidate_id=v_uid and a.assessment_slug=p_role_slug
      and a.assessment_version=v_definition.version for update;
  if v_attempt.id is null then raise exception 'Assessment attempt not found'; end if;
  if v_attempt.status in ('pending_review','reviewed') then
    return jsonb_build_object('attemptId',v_attempt.id,'status',v_attempt.status,'message','This work sample has already been submitted.');
  end if;
  if v_attempt.status<>'in_progress' then raise exception 'Assessment is no longer active'; end if;
  if v_attempt.expires_at<=now() then
    update public.assessment_attempts set status='expired' where id=v_attempt.id;
    update public.candidate_role_eligibility set status='expired',updated_at=now()
      where candidate_id=v_uid and role_family_slug=p_role_slug and status<>'qualified';
    return jsonb_build_object('attemptId',v_attempt.id,'status','expired');
  end if;
  update public.assessment_attempts set status='pending_review',submitted_at=now(),answers=p_answers,
    score=null,max_score=null,feedback=v_feedback where id=v_attempt.id;
  update public.candidate_role_eligibility set status='pending_review',latest_attempt_id=v_attempt.id,updated_at=now()
    where candidate_id=v_uid and role_family_slug=p_role_slug;
  return jsonb_build_object('attemptId',v_attempt.id,'status','pending_review','message','Your work sample has been submitted for human review.');
end;
$$;

revoke all on function public.get_role_work_sample(text) from public,anon;
revoke all on function public.start_role_work_sample(text) from public,anon;
revoke all on function public.submit_role_work_sample(text,uuid,jsonb) from public,anon;
grant execute on function public.get_role_work_sample(text) to authenticated;
grant execute on function public.start_role_work_sample(text) to authenticated;
grant execute on function public.submit_role_work_sample(text,uuid,jsonb) to authenticated;

comment on table public.role_work_sample_definitions is
  'Versioned role assessment prompts and private human-review rubrics. Candidate RPC exposes prompts only.';
