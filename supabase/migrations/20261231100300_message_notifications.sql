-- 10  Notify the other company when a chat message arrives.
--     One unread "message_received" per person and conversation: further messages do not pile up
--     until it has been read.

create function public.notify_message_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conv public.conversations%rowtype;
  v_other uuid;
begin
  select * into v_conv from public.conversations c where c.id = new.conversation_id;
  if not found then
    return new;
  end if;
  v_other := case when new.sender_company_id = v_conv.buyer_company_id
                  then v_conv.seller_company_id else v_conv.buyer_company_id end;

  insert into public.notifications (user_id, type, payload)
  select m.user_id, 'message_received',
         jsonb_build_object('conversation_id', v_conv.id, 'deal_id', v_conv.deal_id)
  from public.company_members m
  where m.company_id = v_other
    and not exists (
      select 1 from public.notifications n
      where n.user_id = m.user_id
        and n.type = 'message_received'
        and n.read_at is null
        and n.payload ->> 'conversation_id' = v_conv.id::text
    );
  return new;
end;
$$;

revoke all on function public.notify_message_received() from public, anon, authenticated;

create trigger messages_notify
  after insert on public.messages
  for each row execute function public.notify_message_received();
