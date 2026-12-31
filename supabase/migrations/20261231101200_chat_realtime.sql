-- 19  Realtime chat: make sure `messages` is published to Supabase Realtime (safe to run again).
--     Realtime delivers a row only to users who can read it under RLS (messages_select), so only the
--     two companies of a deal ever receive its messages.

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
