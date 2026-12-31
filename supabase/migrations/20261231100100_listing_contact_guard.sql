-- 8  Contact details must not leak through public listings either.
--    Same rule as posts and comments: e-mail, phone numbers and messenger ids are rejected in
--    product/service listings and requests; they are shared only when a quote is accepted.

create function public.reject_contact_info_listing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- price_note exists on products only; to_jsonb() lets one function serve both tables.
  if public.contains_contact_info(new.title)
     or public.contains_contact_info(new.description)
     or public.contains_contact_info(to_jsonb(new) ->> 'price_note') then
    raise exception 'contact_info_not_allowed';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_contact_info_listing() from public, anon, authenticated;

create trigger products_reject_contact_info
  before insert or update of title, description, price_note on public.products
  for each row execute function public.reject_contact_info_listing();

create trigger rfqs_reject_contact_info
  before insert or update of title, description on public.rfqs
  for each row execute function public.reject_contact_info_listing();
