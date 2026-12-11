-- Zora role-specific assessment engine v0.1.
-- Scores are objective feedback only. Every attempt requires human review.
create table if not exists public.role_families (
  slug text primary key,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);
insert into public.role_families(slug,name,description) values
('python-backend','Python Backend Developer','Python, APIs, databases, testing and production debugging.'),
('full-stack','Full Stack Developer','Frontend and backend product engineering.')
on conflict (slug) do nothing;

create table if not exists public.assessment_questions (
  id text primary key,
  assessment_slug text not null,
  version integer not null,
  competency text not null,
  prompt text not null,
  options jsonb not null check(jsonb_typeof(options)='array'),
  correct_option text not null,
  explanation text not null,
  points integer not null default 1 check(points>0),
  sort_order integer not null,
  is_active boolean not null default true,
  unique(assessment_slug,version,sort_order)
);

insert into public.assessment_questions(id,assessment_slug,version,competency,prompt,options,correct_option,explanation,points,sort_order) values
('pyb-001','python-backend',1,'Python correctness','A function collects tags across many requests. Which implementation avoids sharing one mutable list between calls?','["def add_tag(tag, tags=[]): tags.append(tag); return tags","def add_tag(tag, tags=None):\n    if tags is None: tags=[]\n    tags.append(tag)\n    return tags","tags=[]; def add_tag(tag): tags.append(tag); return tags","def add_tag(tag, tags=list()): tags.append(tag); return tags"]'::jsonb,'B','Mutable default arguments are created once when the function is defined. Use None and create a fresh list inside the call.',1,1),
('pyb-002','python-backend',1,'Async Python','An async FastAPI endpoint calls a synchronous HTTP client taking two seconds. Under concurrent traffic, what is the main risk?','["The event loop can be blocked while the synchronous call runs","Python automatically converts the call into non-blocking I/O","Only the current database transaction is blocked","The endpoint must return HTTP 500"]'::jsonb,'A','A blocking call inside an async endpoint can block the event loop. Use an async client or deliberately offload blocking work.',1,2),
('pyb-003','python-backend',1,'Transactions','A request inserts an order row, then fails while inserting its items. What prevents a partially-created order?','["Commit after each insert","Wrap both writes in one transaction and roll back on failure","Catch the exception and return HTTP 200","Retry only the second insert without checking the first"]'::jsonb,'B','The order and its items form one logical unit. A transaction makes all writes commit or none commit.',1,3),
('pyb-004','python-backend',1,'API reliability','A client retries a create-payment request after a timeout. The first request may have succeeded but its response was lost. What is the safest design?','["Retry with a new random request ID","Use an idempotency key and persist the result associated with it","Disable all retries","Return success before storing the payment"]'::jsonb,'B','An idempotency key lets the server recognize a retry of the same logical operation and return its original result.',1,4),
('pyb-005','python-backend',1,'Database performance','A large orders query filters by tenant_id and status, then sorts by created_at descending. Which index best matches this query?','["Index created_at only","Composite index on (tenant_id, status, created_at DESC)","Index customer name","No index; indexes never help filtered queries"]'::jsonb,'B','A composite index beginning with equality filters and then the sort column may support this access pattern. Confirm with EXPLAIN.',1,5),
('pyb-006','python-backend',1,'ORM query design','An endpoint lists 100 orders and separately loads each order customer. Logs show 101 queries. What is the likely issue and remedy?','["N+1 query pattern; use a join or eager loading","Connection pooling is disabled; only increase pool size","JSON serialization always creates SQL queries","The endpoint needs a larger HTTP response buffer"]'::jsonb,'A','One list query plus one query per row creates an N+1 pattern. A join or eager-loading strategy can reduce round trips.',1,6),
('pyb-007','python-backend',1,'Input validation','An API accepts sort_by from the client and uses it to build SQL ORDER BY. What is safest?','["Concatenate the raw value after escaping quotes","Allow-list known column names and map them to fixed SQL fragments","Base64 encode before concatenating","Trust it because it is not in WHERE"]'::jsonb,'B','SQL parameters generally cannot bind identifiers. Map client choices to a fixed allow-list of trusted identifiers.',1,7),
('pyb-008','python-backend',1,'HTTP semantics','JSON is syntactically valid but a required field has the wrong type. What response is generally appropriate?','["500 Internal Server Error","A validation error such as 422","204 No Content","301 Moved Permanently"]'::jsonb,'B','Invalid client input should produce a clear 4xx validation response. A 500 represents an unexpected server failure.',1,8),
('pyb-009','python-backend',1,'Authorization','A user requests an invoice that belongs to another customer. What must the backend do?','["Return it because the ID is difficult to guess","Check authorization against the authenticated user and tenant before returning it","Hide the button in the frontend","Trust customer_id sent by the browser"]'::jsonb,'B','Authorization must be enforced server-side using authenticated identity and resource ownership. Frontend hiding is not security.',1,9),
('pyb-010','python-backend',1,'Concurrency','Two requests concurrently withdraw from one account. Which pattern best prevents a negative balance?','["Read the balance in Python then update in a separate unprotected query","Use an atomic conditional UPDATE where balance >= amount and check affected rows","Cache the balance in process memory","Disable database transactions"]'::jsonb,'B','An atomic conditional update makes the check and modification one database operation.',1,10),
('pyb-011','python-backend',1,'Testing','Unit tests cover helpers, but bugs appear when API, database and authentication interact. What test adds the most direct coverage?','["More snapshots of rendered HTML","Integration tests exercising the API with a test database and authenticated requests","Remove unit tests","Manually test only the production database"]'::jsonb,'B','Integration tests cover boundaries between routing, persistence and authorization. They complement unit tests.',1,11),
('pyb-012','python-backend',1,'Caching','A cached profile remains stale after a successful user update. What is the appropriate fix?','["Increase cache size","Define cache invalidation or versioning tied to successful updates","Disable database constraints","Randomize each response"]'::jsonb,'B','Caching needs a freshness strategy. Invalidate or version relevant cache entries after the source-of-truth update succeeds.',1,12)
on conflict(id) do nothing;

create table if not exists public.assessment_attempts (
 id uuid primary key default gen_random_uuid(),
 candidate_id uuid not null references public.profiles(id) on delete cascade,
 assessment_slug text not null,
 assessment_version integer not null,
 status text not null default 'in_progress' check(status in ('in_progress','pending_review','reviewed','expired')),
 started_at timestamptz not null default now(),
 expires_at timestamptz not null,
 submitted_at timestamptz,
 answers jsonb,
 score integer,
 max_score integer,
 feedback jsonb,
 created_at timestamptz not null default now()
);
create index if not exists assessment_attempts_candidate_idx on public.assessment_attempts(candidate_id,created_at desc);
create unique index if not exists assessment_attempts_one_active on public.assessment_attempts(candidate_id,assessment_slug) where status='in_progress';

create table if not exists public.candidate_role_eligibility (
 candidate_id uuid not null references public.profiles(id) on delete cascade,
 role_family_slug text not null references public.role_families(slug),
 status text not null default 'not_started' check(status in ('not_started','pending_review','qualified','rejected','expired')),
 latest_attempt_id uuid references public.assessment_attempts(id),
 reviewed_by uuid references public.profiles(id),
 review_notes text,
 passed_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(candidate_id,role_family_slug)
);

alter table public.assessment_questions enable row level security;
alter table public.assessment_attempts enable row level security;
alter table public.candidate_role_eligibility enable row level security;
revoke all on public.assessment_questions from anon,authenticated;
revoke all on public.assessment_attempts from anon,authenticated;
revoke all on public.candidate_role_eligibility from anon,authenticated;
grant select on public.assessment_attempts to authenticated;
grant select on public.candidate_role_eligibility to authenticated;

drop policy if exists "Candidates read own attempts" on public.assessment_attempts;
create policy "Candidates read own attempts" on public.assessment_attempts for select to authenticated using(candidate_id=(select auth.uid()));
drop policy if exists "Candidates read own eligibility" on public.candidate_role_eligibility;
create policy "Candidates read own eligibility" on public.candidate_role_eligibility for select to authenticated using(candidate_id=(select auth.uid()));

create or replace function public.get_python_backend_assessment()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_assessment jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles where id=v_uid and role='candidate') then raise exception 'Candidate account required'; end if;
 insert into public.candidate_role_eligibility(candidate_id,role_family_slug,status)
 values(v_uid,'python-backend','not_started') on conflict(candidate_id,role_family_slug) do nothing;
 select jsonb_build_object(
  'slug','python-backend','title','Python Backend Developer — Technical Screen','version',1,
  'durationMinutes',30,'questionCount',count(*),
  'instructions',jsonb_build_array(
   'This is a role-specific technical screen, not a general knowledge quiz.',
   'Choose the strongest engineering response for each scenario.',
   'You have 30 minutes. Unanswered questions receive zero points.',
   'Do not use another person to complete the assessment.',
   'Your objective result is sent for human review; it does not automatically qualify you.'
  ),
  'questions',coalesce(jsonb_agg(jsonb_build_object('id',q.id,'competency',q.competency,'prompt',q.prompt,'options',q.options,'points',q.points,'sortOrder',q.sort_order) order by q.sort_order),'[]'::jsonb)
 ) into v_assessment
 from public.assessment_questions q where q.assessment_slug='python-backend' and q.version=1 and q.is_active=true;
 return jsonb_build_object(
  'assessment',v_assessment,
  'activeAttempt',(select jsonb_build_object('id',a.id,'startedAt',a.started_at,'expiresAt',a.expires_at,'status',a.status) from public.assessment_attempts a where a.candidate_id=v_uid and a.assessment_slug='python-backend' and a.status='in_progress' and a.expires_at>now() order by a.started_at desc limit 1),
  'eligibility',(select jsonb_build_object('status',e.status,'updatedAt',e.updated_at) from public.candidate_role_eligibility e where e.candidate_id=v_uid and e.role_family_slug='python-backend')
 );
end; $$;

create or replace function public.start_python_backend_assessment()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_attempt public.assessment_attempts%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles where id=v_uid and role='candidate') then raise exception 'Candidate account required'; end if;
 if exists(select 1 from public.candidate_role_eligibility where candidate_id=v_uid and role_family_slug='python-backend' and status in ('pending_review','qualified')) then raise exception 'Your current assessment is awaiting review or you are already qualified'; end if;
 if not exists(select 1 from public.assessment_questions where assessment_slug='python-backend' and version=1 and is_active=true) then raise exception 'Assessment is not configured'; end if;
 update public.assessment_attempts set status='expired' where candidate_id=v_uid and assessment_slug='python-backend' and status='in_progress' and expires_at<=now();
 select * into v_attempt from public.assessment_attempts where candidate_id=v_uid and assessment_slug='python-backend' and status='in_progress' and expires_at>now() order by started_at desc limit 1;
 if v_attempt.id is null then
  insert into public.assessment_attempts(candidate_id,assessment_slug,assessment_version,expires_at)
  values(v_uid,'python-backend',1,now()+interval '30 minutes') returning * into v_attempt;
 end if;
 return jsonb_build_object('id',v_attempt.id,'startedAt',v_attempt.started_at,'expiresAt',v_attempt.expires_at,'status',v_attempt.status);
end; $$;

create or replace function public.submit_python_backend_assessment(p_attempt_id uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_attempt public.assessment_attempts%rowtype; v_score integer; v_max integer; v_feedback jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if jsonb_typeof(p_answers)<>'object' then raise exception 'Answers must be a JSON object'; end if;
 select * into v_attempt from public.assessment_attempts where id=p_attempt_id and candidate_id=v_uid and assessment_slug='python-backend' for update;
 if v_attempt.id is null then raise exception 'Assessment attempt not found'; end if;
 if v_attempt.status in ('pending_review','reviewed') then
  return jsonb_build_object('attemptId',v_attempt.id,'status',v_attempt.status,'score',v_attempt.score,'maxScore',v_attempt.max_score,'feedback',v_attempt.feedback);
 end if;
 if v_attempt.status<>'in_progress' then raise exception 'Assessment is no longer active'; end if;
 if v_attempt.expires_at<=now() then
  update public.assessment_attempts set status='expired' where id=v_attempt.id;
  raise exception 'Assessment time has expired';
 end if;
 if exists(select 1 from jsonb_object_keys(p_answers) as k(key) where not exists(select 1 from public.assessment_questions q where q.id=k.key and q.assessment_slug='python-backend' and q.version=v_attempt.assessment_version and q.is_active=true)) then
  raise exception 'Submission contains an unknown question';
 end if;
 select coalesce(sum(case when p_answers->>q.id=q.correct_option then q.points else 0 end),0)::integer,
        coalesce(sum(q.points),0)::integer
 into v_score,v_max from public.assessment_questions q
 where q.assessment_slug='python-backend' and q.version=v_attempt.assessment_version and q.is_active=true;
 select coalesce(jsonb_agg(jsonb_build_object(
  'questionId',q.id,'competency',q.competency,'selectedOption',p_answers->>q.id,
  'correctOption',q.correct_option,'isCorrect',(p_answers->>q.id=q.correct_option),
  'explanation',q.explanation,'pointsEarned',case when p_answers->>q.id=q.correct_option then q.points else 0 end,
  'pointsAvailable',q.points
 ) order by q.sort_order),'[]'::jsonb) into v_feedback
 from public.assessment_questions q where q.assessment_slug='python-backend' and q.version=v_attempt.assessment_version and q.is_active=true;
 update public.assessment_attempts set status='pending_review',submitted_at=now(),answers=p_answers,score=v_score,max_score=v_max,feedback=v_feedback where id=v_attempt.id;
 insert into public.candidate_role_eligibility(candidate_id,role_family_slug,status,latest_attempt_id,updated_at)
 values(v_uid,'python-backend','pending_review',v_attempt.id,now())
 on conflict(candidate_id,role_family_slug) do update set
 status=case when public.candidate_role_eligibility.status='qualified' then 'qualified' else 'pending_review' end,
 latest_attempt_id=excluded.latest_attempt_id,updated_at=now();
 return jsonb_build_object('attemptId',v_attempt.id,'status','pending_review','score',v_score,'maxScore',v_max,'feedback',v_feedback,
 'message','Your objective result is ready. A human reviewer must review the evidence before qualification.');
end; $$;

revoke all on function public.get_python_backend_assessment() from public,anon;
revoke all on function public.start_python_backend_assessment() from public,anon;
revoke all on function public.submit_python_backend_assessment(uuid,jsonb) from public,anon;
grant execute on function public.get_python_backend_assessment() to authenticated;
grant execute on function public.start_python_backend_assessment() to authenticated;
grant execute on function public.submit_python_backend_assessment(uuid,jsonb) to authenticated;

comment on table public.assessment_questions is 'Private answer keys. Candidates receive sanitized prompts/options through a security-definer RPC.';
comment on table public.candidate_role_eligibility is 'Role qualification state. Only a trusted human-review workflow may set qualified.';
