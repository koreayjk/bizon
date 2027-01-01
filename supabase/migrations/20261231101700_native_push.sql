-- Migration 24: push notifications for the iPhone app (APNs). See docs/push-native.md.
--   * device_tokens: the phones (app installs) a person allowed push on. Nobody reads or writes the table
--     directly: the app calls register_device_token() / unregister_device_token(), the server sender uses service_role.
--   * claim_notification_deliveries() now also returns the person's device tokens ("devices").
-- Changes a function that is only callable by the server (service_role); adds two functions callable by signed-in users.

create table public.device_tokens (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,  -- deleting the account removes the tokens
  platform    text not null check (platform = 'ios'),
  token       text not null check (token ~ '^[0-9a-fA-F]{32,200}$'),       -- APNs device tokens are hex strings
  -- Xcode runs use Apple's sandbox, TestFlight and App Store builds use production: the sender finds out and remembers.
  environment text not null default 'production' check (environment in ('sandbox', 'production')),
  created_at  timestamptz not null default now(),
  unique (platform, token)
);

create index device_tokens_user_idx on public.device_tokens (user_id);

alter table public.device_tokens enable row level security;
-- No policies and no grants for anon/authenticated: all access goes through the functions below.
revoke all on public.device_tokens from anon, authenticated;
grant select, update, delete on public.device_tokens to service_role;

-- The signed-in person's phone registers its token. A token that is already known moves to this person:
-- the same phone signed into another account must not keep receiving the first account's notifications.
create function public.register_device_token(p_token text, p_platform text default 'ios')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if p_platform is distinct from 'ios' or p_token is null or p_token !~ '^[0-9a-fA-F]{32,200}$' then
    raise exception 'invalid_device_token' using errcode = '22023';
  end if;

  insert into public.device_tokens (user_id, platform, token)
  values (v_user, p_platform, p_token)
  on conflict (platform, token) do update set user_id = excluded.user_id, created_at = now();

  -- At most 10 phones per person: the oldest registrations go first.
  delete from public.device_tokens d
  where d.user_id = v_user
    and d.id not in (select x.id from public.device_tokens x where x.user_id = v_user order by x.created_at desc, x.id desc limit 10);
end;
$$;

-- Signing out (or turning push off) removes this phone, for the signed-in person only.
create function public.unregister_device_token(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.device_tokens where token = p_token and user_id = (select auth.uid());
end;
$$;

revoke all on function public.register_device_token(text, text) from public, anon;
revoke all on function public.unregister_device_token(text) from public, anon;
grant execute on function public.register_device_token(text, text) to authenticated;
grant execute on function public.unregister_device_token(text) to authenticated;

-- The sender's claim function: same as before plus "devices". The return type changes, so it is dropped and recreated.
drop function public.claim_notification_deliveries(integer);

create function public.claim_notification_deliveries(p_limit integer default 50)
returns table (
  id            bigint,
  type          text,
  payload       jsonb,
  locale        text,
  email         text,
  email_enabled boolean,
  push_enabled  boolean,
  subscriptions jsonb,
  devices       jsonb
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
                   from public.push_subscriptions s where s.user_id = m.user_id), '[]'::jsonb),
         coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'environment', d.environment))
                   from public.device_tokens d where d.user_id = m.user_id), '[]'::jsonb)
  from marked m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  left join public.notification_preferences np on np.user_id = m.user_id
  order by m.created_at;
end;
$$;

revoke all on function public.claim_notification_deliveries(integer) from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(integer) to service_role;
