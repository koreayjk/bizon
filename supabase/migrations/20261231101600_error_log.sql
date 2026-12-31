-- 23  Error monitoring without an outside service: the app reports server and browser errors here,
--     identical errors are grouped (one row with a counter), and administrators read them in the app.
--     Nothing personal is stored beyond the signed-in account id; the app also scrubs e-mail addresses
--     and long numbers from messages before sending them.

create table public.error_logs (
  id           uuid primary key default gen_random_uuid(),
  fingerprint  text not null unique,
  source       text not null check (source in ('server', 'client')),
  message      text not null,
  stack        text,
  path         text,
  occurrences  integer not null default 1,
  last_user_id uuid references auth.users (id) on delete set null,
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now(),
  resolved_at  timestamptz,
  resolved_by  uuid references auth.users (id) on delete set null
);

create index error_logs_open_idx on public.error_logs (last_seen desc) where resolved_at is null;

alter table public.error_logs enable row level security;

create policy error_logs_admin_select on public.error_logs
  for select to authenticated using (public.is_admin());

revoke all on public.error_logs from anon, authenticated;
grant select on public.error_logs to authenticated;

-- Anyone (also signed-out visitors) can report an error; nobody can read or change rows this way.
-- Limits: text is cut to a safe size, at most 2000 distinct errors are kept, and a flood of new
-- error types in one minute (200) is ignored, so reports cannot fill the database.
create function public.log_error(p_source text, p_message text, p_stack text default null, p_path text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_msg  text := left(btrim(coalesce(p_message, '')), 500);
  v_path text := left(nullif(btrim(coalesce(p_path, '')), ''), 300);
  v_fp   text;
begin
  if p_source not in ('server', 'client') or v_msg = '' then return; end if;
  v_fp := md5(p_source || '|' || left(v_msg, 200) || '|' || coalesce(v_path, ''));

  update public.error_logs
     set occurrences = occurrences + 1,
         last_seen = now(),
         last_user_id = coalesce((select auth.uid()), last_user_id),
         resolved_at = null,            -- it happened again, so it is open again
         resolved_by = null
   where fingerprint = v_fp;
  if found then return; end if;

  if (select count(*) from public.error_logs) >= 2000 then return; end if;
  if (select count(*) from public.error_logs where first_seen > now() - interval '1 minute') >= 200 then return; end if;

  insert into public.error_logs (fingerprint, source, message, stack, path, last_user_id)
  values (v_fp, p_source, v_msg, left(p_stack, 4000), v_path, (select auth.uid()))
  on conflict (fingerprint) do update set occurrences = public.error_logs.occurrences + 1, last_seen = now();

  -- housekeeping, now and then: resolved for 30 days, or not seen for 90 days
  if random() < 0.02 then
    delete from public.error_logs
     where (resolved_at is not null and resolved_at < now() - interval '30 days')
        or last_seen < now() - interval '90 days';
  end if;
end;
$$;

revoke all on function public.log_error(text, text, text, text) from public;
grant execute on function public.log_error(text, text, text, text) to anon, authenticated;

create function public.resolve_error(p_id uuid, p_resolved boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  update public.error_logs
     set resolved_at = case when p_resolved then now() end,
         resolved_by = case when p_resolved then (select auth.uid()) end
   where id = p_id;
  if not found then raise exception 'error_not_found'; end if;
end;
$$;

revoke all on function public.resolve_error(uuid, boolean) from public, anon;
grant execute on function public.resolve_error(uuid, boolean) to authenticated;
