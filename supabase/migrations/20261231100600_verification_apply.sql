-- 13  Applying for verification.
--     submit_verification() is the only way to apply: it enforces the order (Business first, then
--     Advanced), one open application per level, and that every document sits in the company's own
--     folder of the private 'verification-docs' bucket. Direct inserts are no longer allowed.

insert into public.app_settings (key, value, description) values
  ('verification.max_documents', '5', 'Maximum number of documents in one verification application.')
on conflict (key) do nothing;

create function public.submit_verification(
  p_level          public.verification_level,
  p_document_paths text[],
  p_note           text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_company uuid;
  v_current public.verification_level;
  v_docs    text[] := coalesce((select array_agg(distinct d) from unnest(p_document_paths) as d), '{}');
  v_note    text := nullif(btrim(coalesce(p_note, '')), '');
  v_id      uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select m.company_id into v_company from public.company_members m where m.user_id = v_uid;
  if v_company is null then
    raise exception 'company_required';
  end if;
  select c.verification_level into v_current from public.companies c where c.id = v_company;

  if p_level not in ('business_verified', 'advanced_verified') then
    raise exception 'invalid_level';
  end if;
  if p_level <= v_current then
    raise exception 'already_verified';
  end if;
  if p_level = 'advanced_verified' and v_current = 'unverified' then
    raise exception 'business_required';
  end if;

  if cardinality(v_docs) = 0 then
    raise exception 'documents_required';
  end if;
  if cardinality(v_docs) > public.app_setting_int('verification.max_documents', 5) then
    raise exception 'too_many_documents';
  end if;
  if exists (
    select 1 from unnest(v_docs) d
    where char_length(d) > 300 or left(d, 37) <> v_company::text || '/' or d like '%..%'
  ) then
    raise exception 'invalid_document';
  end if;
  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'invalid_note';
  end if;

  if exists (
    select 1 from public.verifications v
    where v.company_id = v_company and v.requested_level = p_level and v.status = 'pending'
  ) then
    raise exception 'already_pending';
  end if;

  insert into public.verifications (company_id, requested_level, document_paths, applicant_note)
  values (v_company, p_level, v_docs, v_note)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.submit_verification(public.verification_level, text[], text) from public, anon;
grant execute on function public.submit_verification(public.verification_level, text[], text) to authenticated;

-- Applications now go through the function only.
revoke insert on public.verifications from authenticated;
drop policy verifications_member_insert on public.verifications;
