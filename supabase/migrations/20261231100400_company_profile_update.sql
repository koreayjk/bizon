-- 11  Editing the company profile.
--     update_company_profile() changes everything in one transaction, like create_company() does,
--     and the public name/description follow the same contact-info rule as every other public text.

create function public.reject_contact_info_company()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.contains_contact_info(new.name) or public.contains_contact_info(new.description) then
    raise exception 'contact_info_not_allowed';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_contact_info_company() from public, anon, authenticated;

create trigger companies_reject_contact_info
  before insert or update of name, description on public.companies
  for each row execute function public.reject_contact_info_company();

create function public.update_company_profile(
  p_name          text,
  p_country_code  text,
  p_description   text default null,
  p_website       text default null,
  p_logo_path     text default null,
  p_size_tier     public.company_size_tier default 'scout',
  p_category_ids  uuid[] default '{}',
  p_tags          text[] default '{}',
  p_phone         text default null,
  p_contact_email text default null,
  p_address_line1 text default null,
  p_address_line2 text default null,
  p_city          text default null,
  p_region        text default null,
  p_postal_code   text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := (select auth.uid());
  v_company     uuid;
  v_name        text := btrim(coalesce(p_name, ''));
  v_country     text := upper(btrim(coalesce(p_country_code, '')));
  v_website     text := nullif(btrim(coalesce(p_website, '')), '');
  v_logo        text := nullif(btrim(coalesce(p_logo_path, '')), '');
  v_categories  uuid[] := coalesce((select array_agg(distinct c) from unnest(p_category_ids) as c), '{}');
  v_tags        text[] := coalesce((select array_agg(distinct t) from unnest(p_tags) as t), '{}');
  v_valid_count integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select m.company_id into v_company from public.company_members m where m.user_id = v_uid;
  if v_company is null then
    raise exception 'company_required';
  end if;
  if char_length(v_name) not between 2 and 120 then
    raise exception 'invalid_name';
  end if;
  if v_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid_country';
  end if;
  if v_website is not null and v_website !~* '^https?://[^[:space:]]+\.[^[:space:]]+$' then
    raise exception 'invalid_website';
  end if;
  -- A logo must sit in this company's own folder of the logo bucket.
  if v_logo is not null and (left(v_logo, 37) <> v_company::text || '/' or v_logo like '%..%') then
    raise exception 'invalid_logo';
  end if;

  if cardinality(v_categories) = 0 then
    raise exception 'category_required';
  end if;
  if cardinality(v_categories) > public.app_setting_int('profile.max_categories', 5) then
    raise exception 'too_many_categories';
  end if;
  select count(*) into v_valid_count
  from public.categories c where c.id = any (v_categories) and c.is_active;
  if v_valid_count <> cardinality(v_categories) then
    raise exception 'invalid_category';
  end if;

  if exists (select 1 from unnest(v_tags) t where public.company_tag_kind(t) is null) then
    raise exception 'invalid_tag';
  end if;
  if not exists (select 1 from unnest(v_tags) t where public.company_tag_kind(t) = 'role') then
    raise exception 'role_required';
  end if;

  update public.companies
  set name = v_name,
      country_code = v_country,
      description = nullif(btrim(coalesce(p_description, '')), ''),
      website = v_website,
      logo_path = v_logo,
      size_tier = coalesce(p_size_tier, 'scout')
  where id = v_company;

  delete from public.company_categories where company_id = v_company and category_id <> all (v_categories);
  insert into public.company_categories (company_id, category_id)
  select v_company, c from unnest(v_categories) as c
  on conflict do nothing;

  delete from public.company_tags where company_id = v_company and tag <> all (v_tags);
  insert into public.company_tags (company_id, tag)
  select v_company, t from unnest(v_tags) as t
  on conflict do nothing;

  insert into public.company_contacts
    (company_id, phone, email, address_line1, address_line2, city, region, postal_code)
  values (
    v_company,
    nullif(btrim(coalesce(p_phone, '')), ''),
    nullif(btrim(coalesce(p_contact_email, '')), ''),
    nullif(btrim(coalesce(p_address_line1, '')), ''),
    nullif(btrim(coalesce(p_address_line2, '')), ''),
    nullif(btrim(coalesce(p_city, '')), ''),
    nullif(btrim(coalesce(p_region, '')), ''),
    nullif(btrim(coalesce(p_postal_code, '')), '')
  )
  on conflict (company_id) do update
  set phone = excluded.phone,
      email = excluded.email,
      address_line1 = excluded.address_line1,
      address_line2 = excluded.address_line2,
      city = excluded.city,
      region = excluded.region,
      postal_code = excluded.postal_code;
end;
$$;

revoke all on function public.update_company_profile(text, text, text, text, text, public.company_size_tier,
  uuid[], text[], text, text, text, text, text, text, text) from public, anon;
grant execute on function public.update_company_profile(text, text, text, text, text, public.company_size_tier,
  uuid[], text[], text, text, text, text, text, text, text) to authenticated;
