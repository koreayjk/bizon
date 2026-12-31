-- 20  E-mail and browser push for notifications.
--     * notification_preferences: per person, e-mail / push on or off (no row = both on).
--     * push_subscriptions: the browsers a person allowed push on.
--     * notifications.dispatched_at: set when the sender picked a notification up, so it is sent once.
--     * claim_notification_deliveries(): used ONLY by the server-side sender (service role). It marks a
--       batch as picked up and returns what is needed to send it. Browsers cannot call it.

create table public.notification_preferences (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled  boolean not null default true,
  updated_at    timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

create policy notification_preferences_select_own on public.notification_preferences
  for select to authenticated using (user_id = (select auth.uid()));
create policy notification_preferences_insert_own on public.notification_preferences
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy notification_preferences_update_own on public.notification_preferences
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.notification_preferences from anon, authenticated;
grant select on public.notification_preferences to authenticated;
grant insert (user_id, email_enabled, push_enabled) on public.notification_preferences to authenticated;
grant update (email_enabled, push_enabled, updated_at) on public.notification_preferences to authenticated;

create table public.push_subscriptions (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null unique check (length(endpoint) between 10 and 2000 and endpoint like 'https://%'),
  p256dh     text not null check (length(p256dh) between 10 and 200),
  auth       text not null check (length(auth) between 10 and 100),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_insert_own on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant insert (user_id, endpoint, p256dh, auth) on public.push_subscriptions to authenticated;

-- Existing notifications were never meant to be mailed: mark them as handled.
alter table public.notifications add column dispatched_at timestamptz;
update public.notifications set dispatched_at = now();
create index notifications_undispatched_idx on public.notifications (created_at) where dispatched_at is null;

create function public.claim_notification_deliveries(p_limit integer default 50)
returns table (
  id            bigint,
  type          text,
  payload       jsonb,
  locale        text,
  email         text,
  email_enabled boolean,
  push_enabled  boolean,
  subscriptions jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with picked as (
    select n.id
    from public.notifications n
    where n.dispatched_at is null
    order by n.created_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
    for update skip locked
  ), marked as (
    update public.notifications n
    set dispatched_at = now()
    from picked
    where n.id = picked.id
    returning n.id, n.user_id, n.type, n.payload, n.created_at
  )
  select m.id, m.type, m.payload,
         coalesce(p.locale, 'en'),
         u.email::text,
         coalesce(np.email_enabled, true),
         coalesce(np.push_enabled, true),
         coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                   from public.push_subscriptions s where s.user_id = m.user_id), '[]'::jsonb)
  from marked m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  left join public.notification_preferences np on np.user_id = m.user_id
  order by m.created_at;
end;
$$;

revoke all on function public.claim_notification_deliveries(integer) from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(integer) to service_role;
