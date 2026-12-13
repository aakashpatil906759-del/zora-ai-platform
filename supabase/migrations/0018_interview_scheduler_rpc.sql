-- Schedule interviews through a verified, ownership-checking function; avoid client-side table inserts.
revoke insert on public.job_interviews from authenticated;

create or replace function public.employer_schedule_interview(
 p_application_id uuid,
 p_starts_at timestamptz,
 p_duration_minutes integer,
 p_timezone text,
 p_meeting_url text,
 p_message text
) returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_app record; v_interview public.job_interviews%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer access required'; end if;
 if not exists(select 1 from public.employer_profiles where user_id=v_uid and verification_status='verified') then raise exception 'Company verification is required'; end if;
 if p_starts_at is null or p_starts_at<now()+interval '5 minutes' then raise exception 'Choose a future interview time'; end if;
 if p_duration_minutes not in (15,30,45,60,90) then raise exception 'Invalid interview duration'; end if;
 if p_timezone is null or length(p_timezone) not between 3 and 80 then raise exception 'Invalid timezone'; end if;
 if length(coalesce(p_meeting_url,''))>2000 or length(coalesce(p_message,''))>2000 then raise exception 'Interview details are too long'; end if;
 select a.id,a.job_id,a.candidate_id,a.status into v_app
 from public.job_applications a join public.jobs j on j.id=a.job_id
 where a.id=p_application_id and j.employer_id=v_uid;
 if not found then raise exception 'Application not found'; end if;
 if v_app.status not in ('shortlisted','interview') then raise exception 'Only shortlisted candidates can be invited to interview'; end if;
 insert into public.job_interviews(application_id,job_id,employer_id,candidate_id,starts_at,duration_minutes,timezone,meeting_url,message)
 values(v_app.id,v_app.job_id,v_uid,v_app.candidate_id,p_starts_at,p_duration_minutes,p_timezone,coalesce(trim(p_meeting_url),''),coalesce(trim(p_message),'')) returning * into v_interview;
 return jsonb_build_object('id',v_interview.id,'status',v_interview.status,'startsAt',v_interview.starts_at);
end; $$;
revoke all on function public.employer_schedule_interview(uuid,timestamptz,integer,text,text,text) from public,anon;
grant execute on function public.employer_schedule_interview(uuid,timestamptz,integer,text,text,text) to authenticated;
