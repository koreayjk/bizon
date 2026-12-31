-- 9  Quote terms are readable before a deal exists, so they follow the same contact-info rule as
--    posts, listings and requests. Contact details are shared only after a quote is accepted.

create function public.reject_contact_info_quote()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.contains_contact_info(new.terms) then
    raise exception 'contact_info_not_allowed';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_contact_info_quote() from public, anon, authenticated;

create trigger quotes_reject_contact_info
  before insert or update of terms on public.quotes
  for each row execute function public.reject_contact_info_quote();
