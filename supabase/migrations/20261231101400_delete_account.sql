-- 21  Account deletion (required by the app stores).
--     delete_my_account() removes the signed-in person and, if they were the LAST member of their company,
--     the company's public content (listings, posts, open requests, quotes that did not win, contact details).
--     * With active deals: refused (account_has_active_deals) - finish or cancel them first.
--     * Companies with deal history are kept as a blank "deleted company", because the other side's deals,
--       reviews and chat belong to them too. Companies without any deal are deleted completely.
--     * Chat messages the person wrote go with the account (messages.sender_user_id cascades).
--     Files in Storage are removed by the app (it knows the paths); see deleteAccountAction.

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_co   uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select m.company_id into v_co from public.company_members m where m.user_id = v_user;

  -- Only the last member takes the company with them; otherwise just this person leaves.
  if v_co is not null and not exists (
       select 1 from public.company_members m where m.company_id = v_co and m.user_id <> v_user) then

    if exists (
         select 1 from public.deals d
         where d.status = 'active' and v_co in (d.buyer_company_id, d.seller_company_id)) then
      raise exception 'account_has_active_deals';
    end if;

    delete from public.posts    where company_id = v_co;
    delete from public.products where company_id = v_co;
    delete from public.quotes q
      where q.seller_company_id = v_co
        and not exists (select 1 from public.deals d where d.quote_id = q.id);
    delete from public.rfqs r
      where r.buyer_company_id = v_co
        and not exists (select 1 from public.deals d where d.rfq_id = r.id);

    if exists (select 1 from public.deals d where v_co in (d.buyer_company_id, d.seller_company_id)) then
      -- Keep the shell for the other side's records, with nothing personal left in it.
      delete from public.company_contacts   where company_id = v_co;
      delete from public.company_categories where company_id = v_co;
      delete from public.company_tags       where company_id = v_co;
      delete from public.verifications      where company_id = v_co;
      delete from public.credit_ledger      where company_id = v_co;
      update public.companies
         set name = 'Deleted company (탈퇴한 업체)',
             slug = 'deleted-' || replace(id::text, '-', ''),
             description = null,
             website = null,
             logo_path = null
       where id = v_co;
    else
      delete from public.companies where id = v_co;
    end if;
  end if;

  delete from auth.users where id = v_user;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
