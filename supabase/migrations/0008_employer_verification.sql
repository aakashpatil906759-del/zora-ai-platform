-- Zora Sprint 5: employer company verification with private evidence and human review.
alter table public.employer_profiles
  add column if not exists legal_company_name text,
  add column if not exists business_email text,
  add column if not exists gstin text,
  add column if not exists verification_document_path text,
  add column if not exists verification_submitted_at timestamptz,
  add column if not exists verification_reviewed_at timestamptz,
  add column if not exists verification_reviewed_by uuid references public.profiles(id),
  add column if not exists verification_notes text;

create table if not exists public.company_verification_audit (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.profiles(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  decision text not null check (decision in ('verified','rejected')),
  notes text not null check (length(trim(notes)) between 10 and 3000),
  previous_status text not null, new_status text not null, created_at timestamptz not null default now()
);
create index if not exists company_verification_audit_employer_idx on public.company_verification_audit(employer_id,created_at desc);
alter table public.company_verification_audit enable row level security;
revoke all on public.company_verification_audit from anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('employer-verification-docs','employer-verification-docs',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['application/pdf','image/jpeg','image/png'];

drop policy if exists "Employers upload own verification documents" on storage.objects;
create policy "Employers upload own verification documents" on storage.objects for insert to authenticated
with check(bucket_id='employer-verification-docs' and (storage.foldername(name))[1]=(select auth.uid())::text
and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='employer'));
drop policy if exists "Employers and admins read verification documents" on storage.objects;
create policy "Employers and admins read verification documents" on storage.objects for select to authenticated
using(bucket_id='employer-verification-docs' and ((storage.foldername(name))[1]=(select auth.uid())::text
or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')));

create or replace function public.submit_employer_verification(p_legal_company_name text,p_business_email text,p_website text,p_industry text,p_company_size text,p_gstin text,p_document_path text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_status text;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='employer') then raise exception 'Employer account required'; end if;
 if length(trim(coalesce(p_legal_company_name,''))) not between 2 and 180 then raise exception 'Enter the legal company name'; end if;
 if p_business_email is null or p_business_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$' then raise exception 'Enter a valid business email'; end if;
 if length(trim(coalesce(p_industry,''))) not between 2 and 100 then raise exception 'Enter the company industry'; end if;
 if p_company_size is null or p_company_size not in ('1-10','11-50','51-200','201-500','501-1000','1000+') then raise exception 'Choose a valid company size'; end if;
 if p_document_path is null or (storage.foldername(p_document_path))[1]<>v_uid::text then raise exception 'Upload a company document to your private folder'; end if;
 if p_gstin is not null and trim(p_gstin)<>'' and p_gstin !~* '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then raise exception 'GSTIN format is invalid'; end if;
 select verification_status into v_status from public.employer_profiles where user_id=v_uid for update;
 if v_status is null then raise exception 'Employer profile not found'; end if;
 if v_status='verified' then raise exception 'This company is already verified'; end if;
 update public.employer_profiles set legal_company_name=trim(p_legal_company_name),business_email=lower(trim(p_business_email)),
 website=nullif(trim(p_website),''),industry=trim(p_industry),company_size=p_company_size,gstin=nullif(upper(trim(coalesce(p_gstin,''))),''),
 verification_document_path=p_document_path,verification_status='under_review',verification_submitted_at=now(),
 verification_reviewed_at=null,verification_reviewed_by=null,verification_notes=null,updated_at=now() where user_id=v_uid;
 return jsonb_build_object('status','under_review','submittedAt',now());
end $$;

create or replace function public.get_pending_employer_verifications()
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_items jsonb;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then raise exception 'Administrator access required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('employerId',e.user_id,'contactName',p.full_name,'accountEmail',p.email,
 'legalCompanyName',e.legal_company_name,'businessEmail',e.business_email,'website',e.website,'industry',e.industry,
 'companySize',e.company_size,'gstin',e.gstin,'documentPath',e.verification_document_path,'submittedAt',e.verification_submitted_at)
 order by e.verification_submitted_at asc),'[]'::jsonb) into v_items
 from public.employer_profiles e join public.profiles p on p.id=e.user_id where e.verification_status='under_review';
 return jsonb_build_object('items',v_items,'pendingCount',jsonb_array_length(v_items));
end $$;

create or replace function public.review_employer_verification(p_employer_id uuid,p_decision text,p_notes text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid(); v_previous text; v_new text;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and role='admin') then raise exception 'Administrator access required'; end if;
 if p_decision not in ('verified','rejected') then raise exception 'Decision must be verified or rejected'; end if;
 if p_notes is null or length(trim(p_notes)) not between 10 and 3000 then raise exception 'Reviewer notes must be between 10 and 3000 characters'; end if;
 select verification_status into v_previous from public.employer_profiles where user_id=p_employer_id for update;
 if v_previous is distinct from 'under_review' then raise exception 'This company is not awaiting review'; end if;
 v_new:=p_decision;
 update public.employer_profiles set verification_status=v_new,verification_reviewed_at=now(),verification_reviewed_by=v_uid,verification_notes=trim(p_notes),updated_at=now() where user_id=p_employer_id;
 insert into public.company_verification_audit(employer_id,reviewer_id,decision,notes,previous_status,new_status) values(p_employer_id,v_uid,p_decision,trim(p_notes),v_previous,v_new);
 return jsonb_build_object('employerId',p_employer_id,'status',v_new);
end $$;

revoke all on function public.submit_employer_verification(text,text,text,text,text,text,text) from public,anon;
revoke all on function public.get_pending_employer_verifications() from public,anon;
revoke all on function public.review_employer_verification(uuid,text,text) from public,anon;
grant execute on function public.submit_employer_verification(text,text,text,text,text,text,text) to authenticated;
grant execute on function public.get_pending_employer_verifications() to authenticated;
grant execute on function public.review_employer_verification(uuid,text,text) to authenticated;
comment on table public.company_verification_audit is 'Append-only human review decisions for employer verification.';
