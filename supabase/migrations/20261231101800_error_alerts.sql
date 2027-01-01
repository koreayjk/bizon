-- 25  Tell the admins when a new kind of error is reported (the error list itself is migration 23).
--     Replaces log_error() with the same function plus the alert: one notification per admin at most every
--     30 minutes. A repeat of a known error does not alert. Same signature, same permissions as before.

create or replace function public.log_error(p_source text, p_message text, p_stack text default null, p_path text default null)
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

  -- A brand-new kind of error tells the admins (the bell links to the error list). At most one alert per admin
  -- every 30 minutes, so a burst of new errors is one notification, not a hundred.
  insert into public.notifications (user_id, type, payload)
  select p.id, 'error_reported', '{}'::jsonb
  from public.profiles p
  where p.is_admin
    and not exists (
      select 1 from public.notifications n
      where n.user_id = p.id and n.type = 'error_reported' and n.created_at > now() - interval '30 minutes'
    );

  -- housekeeping, now and then: resolved for 30 days, or not seen for 90 days
  if random() < 0.02 then
    delete from public.error_logs
     where (resolved_at is not null and resolved_at < now() - interval '30 days')
        or last_seen < now() - interval '90 days';
  end if;
end;
$$;
