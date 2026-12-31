-- 12  Finishing a deal and reviewing the other company.
--     complete_deal(): the buyer confirms the deal is done. cancel_deal(): either side may call it off
--     while it is still active. Reviews then open up (see deal_allows_review) and carry the same
--     contact-info rule as every other public text.

create function public.complete_deal(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_deal public.deals%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_deal from public.deals d where d.id = p_deal_id for update;
  if not found then
    raise exception 'deal_not_found';
  end if;
  if not public.is_company_member(v_deal.buyer_company_id) then
    raise exception 'not_allowed';
  end if;
  if v_deal.status <> 'active' then
    raise exception 'deal_not_active';
  end if;

  update public.deals set status = 'completed', completed_at = now() where id = p_deal_id;

  insert into public.notifications (user_id, type, payload)
  select m.user_id, 'deal_completed', jsonb_build_object('deal_id', p_deal_id)
  from public.company_members m where m.company_id = v_deal.seller_company_id;
end;
$$;

create function public.cancel_deal(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_deal  public.deals%rowtype;
  v_other uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_deal from public.deals d where d.id = p_deal_id for update;
  if not found then
    raise exception 'deal_not_found';
  end if;
  if public.is_company_member(v_deal.buyer_company_id) then
    v_other := v_deal.seller_company_id;
  elsif public.is_company_member(v_deal.seller_company_id) then
    v_other := v_deal.buyer_company_id;
  else
    raise exception 'not_allowed';
  end if;
  if v_deal.status <> 'active' then
    raise exception 'deal_not_active';
  end if;

  update public.deals set status = 'cancelled' where id = p_deal_id;

  insert into public.notifications (user_id, type, payload)
  select m.user_id, 'deal_cancelled', jsonb_build_object('deal_id', p_deal_id)
  from public.company_members m where m.company_id = v_other;
end;
$$;

revoke all on function public.complete_deal(uuid) from public, anon;
revoke all on function public.cancel_deal(uuid) from public, anon;
grant execute on function public.complete_deal(uuid) to authenticated;
grant execute on function public.cancel_deal(uuid) to authenticated;

-- Review comments are public text.
create function public.reject_contact_info_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.contains_contact_info(new.comment) then
    raise exception 'contact_info_not_allowed';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_contact_info_review() from public, anon, authenticated;

create trigger reviews_reject_contact_info
  before insert on public.reviews
  for each row execute function public.reject_contact_info_review();

-- Tell the reviewed company.
create function public.notify_review_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, payload)
  select m.user_id, 'review_received', jsonb_build_object('deal_id', new.deal_id)
  from public.company_members m where m.company_id = new.reviewee_company_id;
  return new;
end;
$$;

revoke all on function public.notify_review_received() from public, anon, authenticated;

create trigger reviews_notify
  after insert on public.reviews
  for each row execute function public.notify_review_received();
