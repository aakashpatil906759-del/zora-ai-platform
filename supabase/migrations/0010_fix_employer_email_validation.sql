-- Fix email validation in employer verification.
-- The previous regex used a double-escaped dot, which PostgreSQL's regex
-- engine interpreted incorrectly under standard_conforming_strings.
-- [.] matches a literal dot without backslash escaping.
create or replace function public.submit_employer_verification(
  p_legal_company_name text,
  p_business_email text,
  p_website text,
  p_industry text,
  p_company_size text,
  p_gstin text,
  p_document_path text
)
returns jsonb
language plpgsql
security definer
set search_path=public,auth
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles where id=v_uid and role='employer'
  ) then
    raise exception 'Employer account required';
  end if;

  if length(trim(coalesce(p_legal_company_name,''))) not between 2 and 180 then
    raise exception 'Enter the legal company name';
  end if;

  if p_business_email is null or p_business_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$' then
    raise exception 'Enter a valid business email';
  end if;

  if length(trim(coalesce(p_industry,''))) not between 2 and 100 then
    raise exception 'Enter the company industry';
  end if;

  if p_company_size is null or p_company_size not in ('1-10','11-50','51-200','201-500','501-1000','1000+') then
    raise exception 'Choose a valid company size';
  end if;

  if p_document_path is null or (storage.foldername(p_document_path))[1]<>v_uid::text then
    raise exception 'Upload a company document to your private folder';
  end if;

  if p_gstin is not null and trim(p_gstin)<>'' and p_gstin !~* '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then
    raise exception 'GSTIN format is invalid';
  end if;

  select verification_status into v_status
  from public.employer_profiles where user_id=v_uid for update;

  if v_status is null then
    raise exception 'Employer profile not found';
  end if;
  if v_status='verified' then
    raise exception 'This company is already verified';
  end if;

  update public.employer_profiles
  set legal_company_name=trim(p_legal_company_name),
      business_email=lower(trim(p_business_email)),
      website=nullif(trim(p_website),''),
      industry=trim(p_industry),
      company_size=p_company_size,
      gstin=nullif(upper(trim(coalesce(p_gstin,''))),''),
      verification_document_path=p_document_path,
      verification_status='under_review',
      verification_submitted_at=now(),
      verification_reviewed_at=null,
      verification_reviewed_by=null,
      verification_notes=null,
      updated_at=now()
  where user_id=v_uid;

  return jsonb_build_object('status','under_review','submittedAt',now());
end
$$;
