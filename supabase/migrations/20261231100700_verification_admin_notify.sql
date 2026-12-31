-- 14  Tell the admins when a verification application arrives (the review screen links from the bell).

create function public.notify_verification_submitted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, payload)
  select p.id, 'verification_submitted',
         jsonb_build_object('verification_id', new.id, 'company_id', new.company_id)
  from public.profiles p where p.is_admin;
  return new;
end;
$$;

revoke all on function public.notify_verification_submitted() from public, anon, authenticated;

create trigger verifications_notify_admins
  after insert on public.verifications
  for each row execute function public.notify_verification_submitted();
