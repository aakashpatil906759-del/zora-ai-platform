-- In-app notifications and candidate application lifecycle actions.
-- Email/SMS/push delivery is intentionally not part of this migration.

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in (
    'application_received',
    'application_stage_changed',
    'application_withdrawn',
    'application_reapplied',
    'interview_scheduled',
    'interview_accepted',
    'interview_declined',
    'interview_cancelled',
    'ai_interview_invited',
    'ai_interview_submitted',
    'ai_interview_cancelled'
  )),
  title text not null check (length(title) between 1 and 120),
  body text not null default '' check (length(body) <= 500),
  href text not null default '/',
  resource_type text not null,
  resource_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists user_notifications_recipient_created_idx
  on public.user_notifications(recipient_id, created_at desc);
create index if not exists user_notifications_unread_idx
  on public.user_notifications(recipient_id, created_at desc)
  where read_at is null;

alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from public, anon, authenticated;
grant select on public.user_notifications to authenticated;
grant update (read_at) on public.user_notifications to authenticated;

drop policy if exists "Users read their own notifications" on public.user_notifications;
create policy "Users read their own notifications" on public.user_notifications
  for select to authenticated using (recipient_id = (select auth.uid()));

drop policy if exists "Users mark their own notifications read" on public.user_notifications;
create policy "Users mark their own notifications read" on public.user_notifications
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

create or replace function public.notify_job_application_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employer_id uuid;
  v_job_title text;
  v_candidate_name text;
begin
  select j.employer_id, j.title into v_employer_id, v_job_title
  from public.jobs j where j.id = new.job_id;

  select p.full_name into v_candidate_name
  from public.profiles p where p.id = new.candidate_id;

  if v_employer_id is not null then
    insert into public.user_notifications(
      recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
    ) values (
      v_employer_id, new.candidate_id, 'application_received',
      'New job application',
      coalesce(v_candidate_name, 'A candidate') || ' applied for ' || coalesce(v_job_title, 'your job') || '.',
      '/employer/dashboard#jobs', 'job_application', new.id
    );
  end if;
  return new;
end;
$$;
revoke all on function public.notify_job_application_created() from public, anon, authenticated;

create or replace function public.notify_job_application_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employer_id uuid;
  v_job_title text;
  v_actor_id uuid := auth.uid();
  v_actor_name text;
  v_recipient_id uuid;
  v_event_type text;
  v_title text;
  v_body text;
  v_href text;
begin
  if new.status is not distinct from old.status then return new; end if;

  select j.employer_id, j.title into v_employer_id, v_job_title
  from public.jobs j where j.id = new.job_id;

  if v_actor_id is not null and v_actor_id = new.candidate_id then
    v_recipient_id := v_employer_id;
    select p.full_name into v_actor_name from public.profiles p where p.id = new.candidate_id;
    v_href := '/employer/dashboard#jobs';
    if new.status = 'withdrawn' then
      v_event_type := 'application_withdrawn';
      v_title := 'Candidate withdrew';
      v_body := coalesce(v_actor_name, 'A candidate') || ' withdrew from ' || coalesce(v_job_title, 'your job') || '.';
    elsif new.status = 'applied' and old.status = 'withdrawn' then
      v_event_type := 'application_reapplied';
      v_title := 'Candidate reapplied';
      v_body := coalesce(v_actor_name, 'A candidate') || ' reapplied for ' || coalesce(v_job_title, 'your job') || '.';
    else
      v_event_type := 'application_stage_changed';
      v_title := 'Application updated';
      v_body := 'A candidate changed an application status for ' || coalesce(v_job_title, 'your job') || '.';
    end if;
  else
    v_recipient_id := new.candidate_id;
    v_href := '/candidate/dashboard#applications';
    v_event_type := 'application_stage_changed';
    v_title := 'Application status updated';
    v_body := 'Your application for ' || coalesce(v_job_title, 'a job') || ' is now ' || replace(new.status, '_', ' ') || '.';
  end if;

  if v_recipient_id is not null and v_recipient_id <> coalesce(v_actor_id, '00000000-0000-0000-0000-000000000000'::uuid) then
    insert into public.user_notifications(
      recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
    ) values (
      v_recipient_id, v_actor_id, v_event_type, v_title, v_body, v_href, 'job_application', new.id
    );
  end if;
  return new;
end;
$$;
revoke all on function public.notify_job_application_status() from public, anon, authenticated;

drop trigger if exists job_application_notify_created on public.job_applications;
create trigger job_application_notify_created
after insert on public.job_applications
for each row execute function public.notify_job_application_created();

drop trigger if exists job_application_notify_status on public.job_applications;
create trigger job_application_notify_status
after update of status on public.job_applications
for each row when (old.status is distinct from new.status)
execute function public.notify_job_application_status();

create or replace function public.notify_job_interview_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_title text;
begin
  select j.title into v_job_title from public.jobs j where j.id = new.job_id;
  insert into public.user_notifications(
    recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
  ) values (
    new.candidate_id, new.employer_id, 'interview_scheduled',
    'Interview invitation',
    'An interview has been scheduled for ' || coalesce(v_job_title, 'your application') || '.',
    '/candidate/dashboard#interviews', 'job_interview', new.id
  );
  return new;
end;
$$;
revoke all on function public.notify_job_interview_created() from public, anon, authenticated;

create or replace function public.notify_job_interview_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_title text;
  v_recipient_id uuid;
  v_actor_id uuid := auth.uid();
  v_event_type text;
  v_title text;
  v_body text;
  v_href text;
begin
  if new.status is not distinct from old.status then return new; end if;
  select j.title into v_job_title from public.jobs j where j.id = new.job_id;

  if new.status = 'accepted' then
    v_recipient_id := new.employer_id;
    v_event_type := 'interview_accepted';
    v_title := 'Interview accepted';
    v_body := 'The candidate accepted the interview for ' || coalesce(v_job_title, 'your job') || '.';
    v_href := '/employer/dashboard#jobs';
  elsif new.status = 'declined' then
    v_recipient_id := new.employer_id;
    v_event_type := 'interview_declined';
    v_title := 'Interview declined';
    v_body := 'The candidate declined the interview for ' || coalesce(v_job_title, 'your job') || '.';
    v_href := '/employer/dashboard#jobs';
  elsif new.status = 'cancelled' then
    if v_actor_id = new.candidate_id then
      v_recipient_id := new.employer_id;
      v_title := 'Candidate cancelled interview';
      v_body := 'The candidate cancelled the interview for ' || coalesce(v_job_title, 'your job') || '.';
      v_href := '/employer/dashboard#jobs';
    else
      v_recipient_id := new.candidate_id;
      v_title := 'Interview cancelled';
      v_body := 'The interview for ' || coalesce(v_job_title, 'your application') || ' was cancelled.';
      v_href := '/candidate/dashboard#interviews';
    end if;
    v_event_type := 'interview_cancelled';
  else
    return new;
  end if;

  if v_recipient_id is not null and v_recipient_id <> coalesce(v_actor_id, '00000000-0000-0000-0000-000000000000'::uuid) then
    insert into public.user_notifications(
      recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
    ) values (
      v_recipient_id, v_actor_id, v_event_type, v_title, v_body, v_href, 'job_interview', new.id
    );
  end if;
  return new;
end;
$$;
revoke all on function public.notify_job_interview_status() from public, anon, authenticated;

drop trigger if exists job_interview_notify_created on public.job_interviews;
create trigger job_interview_notify_created
after insert on public.job_interviews
for each row execute function public.notify_job_interview_created();

drop trigger if exists job_interview_notify_status on public.job_interviews;
create trigger job_interview_notify_status
after update of status on public.job_interviews
for each row when (old.status is distinct from new.status)
execute function public.notify_job_interview_status();

create or replace function public.notify_job_ai_interview_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_title text;
begin
  select j.title into v_job_title from public.jobs j where j.id = new.job_id;
  insert into public.user_notifications(
    recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
  ) values (
    new.candidate_id, new.employer_id, 'ai_interview_invited',
    'AI interview invitation',
    'You have been invited to an AI interview for ' || coalesce(v_job_title, 'a job') || '.',
    '/candidate/ai-interviews', 'job_ai_interview', new.id
  );
  return new;
end;
$$;
revoke all on function public.notify_job_ai_interview_created() from public, anon, authenticated;

create or replace function public.notify_job_ai_interview_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_title text;
  v_recipient_id uuid;
  v_actor_id uuid := auth.uid();
  v_event_type text;
  v_title text;
  v_body text;
  v_href text;
begin
  if new.status is not distinct from old.status then return new; end if;
  select j.title into v_job_title from public.jobs j where j.id = new.job_id;

  if new.status = 'submitted' then
    v_recipient_id := new.employer_id;
    v_event_type := 'ai_interview_submitted';
    v_title := 'AI interview completed';
    v_body := 'The candidate submitted the AI interview for ' || coalesce(v_job_title, 'your job') || '.';
    v_href := '/employer/dashboard#jobs';
  elsif new.status = 'cancelled' then
    if v_actor_id = new.candidate_id then
      v_recipient_id := new.employer_id;
      v_title := 'Candidate cancelled AI interview';
      v_body := 'The candidate cancelled the AI interview for ' || coalesce(v_job_title, 'your job') || '.';
      v_href := '/employer/dashboard#jobs';
    else
      v_recipient_id := new.candidate_id;
      v_title := 'AI interview invitation cancelled';
      v_body := 'The AI interview invitation for ' || coalesce(v_job_title, 'your application') || ' was cancelled.';
      v_href := '/candidate/ai-interviews';
    end if;
    v_event_type := 'ai_interview_cancelled';
  else
    return new;
  end if;

  if v_recipient_id is not null and v_recipient_id <> coalesce(v_actor_id, '00000000-0000-0000-0000-000000000000'::uuid) then
    insert into public.user_notifications(
      recipient_id, actor_id, event_type, title, body, href, resource_type, resource_id
    ) values (
      v_recipient_id, v_actor_id, v_event_type, v_title, v_body, v_href, 'job_ai_interview', new.id
    );
  end if;
  return new;
end;
$$;
revoke all on function public.notify_job_ai_interview_status() from public, anon, authenticated;

drop trigger if exists job_ai_interview_notify_created on public.job_ai_interviews;
create trigger job_ai_interview_notify_created
after insert on public.job_ai_interviews
for each row execute function public.notify_job_ai_interview_created();

drop trigger if exists job_ai_interview_notify_status on public.job_ai_interviews;
create trigger job_ai_interview_notify_status
after update of status on public.job_ai_interviews
for each row when (old.status is distinct from new.status)
execute function public.notify_job_ai_interview_status();

create or replace function public.candidate_withdraw_job_application(p_application_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_application public.job_applications%rowtype;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'candidate'
  ) then
    raise exception 'Candidate access required';
  end if;

  select a.* into v_application
  from public.job_applications a
  where a.id = p_application_id and a.candidate_id = v_uid
  for update;

  if not found then raise exception 'Application not found'; end if;
  if v_application.status not in ('applied', 'shortlisted', 'interview') then
    raise exception 'This application can no longer be withdrawn';
  end if;

  update public.job_applications
  set status = 'withdrawn', status_updated_at = now()
  where id = v_application.id;

  -- A withdrawn application must not leave pending interviews or AI invitations active.
  update public.job_interviews
  set status = 'cancelled', updated_at = now()
  where application_id = v_application.id and status in ('pending', 'accepted');

  update public.job_ai_interviews
  set status = 'cancelled', updated_at = now()
  where application_id = v_application.id and status in ('invited', 'in_progress');

  insert into public.job_application_events(
    application_id, actor_id, actor_role, from_status, to_status, note
  ) values (
    v_application.id, v_uid, 'candidate', v_application.status, 'withdrawn', 'Candidate withdrew the application.'
  );

  return jsonb_build_object('applicationId', v_application.id, 'status', 'withdrawn');
end;
$$;

create or replace function public.candidate_reapply_job_application(
  p_application_id uuid,
  p_cover_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_application public.job_applications%rowtype;
  v_job_status text;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles p where p.id = v_uid and p.role = 'candidate'
  ) then
    raise exception 'Candidate access required';
  end if;

  if p_cover_note is not null and length(p_cover_note) > 3000 then
    raise exception 'Cover note must be 3,000 characters or fewer';
  end if;

  select a.* into v_application
  from public.job_applications a
  where a.id = p_application_id and a.candidate_id = v_uid
  for update;

  if not found then raise exception 'Application not found'; end if;
  if v_application.status <> 'withdrawn' then
    raise exception 'Only a withdrawn application can be submitted again';
  end if;

  select j.status into v_job_status
  from public.jobs j where j.id = v_application.job_id;

  if v_job_status <> 'published' then
    raise exception 'This job is no longer accepting applications';
  end if;

  update public.job_applications
  set status = 'applied',
      cover_note = coalesce(trim(p_cover_note), ''),
      candidate_consent_at = now(),
      employer_viewed_at = null,
      created_at = now(),
      status_updated_at = now()
  where id = v_application.id;

  insert into public.job_application_events(
    application_id, actor_id, actor_role, from_status, to_status, note
  ) values (
    v_application.id, v_uid, 'candidate', 'withdrawn', 'applied', 'Candidate reapplied to the role.'
  );

  return jsonb_build_object('applicationId', v_application.id, 'status', 'applied');
end;
$$;

revoke all on function public.candidate_withdraw_job_application(uuid) from public, anon;
revoke all on function public.candidate_reapply_job_application(uuid, text) from public, anon;
grant execute on function public.candidate_withdraw_job_application(uuid) to authenticated;
grant execute on function public.candidate_reapply_job_application(uuid, text) to authenticated;

comment on table public.user_notifications is
  'Private in-app hiring notifications. Trigger-created and visible only to the recipient.';
