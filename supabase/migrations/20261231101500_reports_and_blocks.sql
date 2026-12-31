-- 22  Reporting and blocking (required for apps with user-generated content).
--     * blocks: a company hides another company's content, both ways. Hidden: its feed posts, comments,
--       listings and OPEN requests; it can no longer send quotes to the blocker. Deals that already exist
--       (and their chat) are not touched.
--     * reports: anyone can report a post, comment, listing or company. Admins are notified and decide:
--       dismiss, or remove the content.

-- ---------------------------------------------------------------------------
-- blocks
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker_company_id uuid not null references public.companies (id) on delete cascade,
  blocked_company_id uuid not null references public.companies (id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (blocker_company_id, blocked_company_id),
  constraint blocks_not_self check (blocker_company_id <> blocked_company_id)
);

create index blocks_blocked_idx on public.blocks (blocked_company_id);

alter table public.blocks enable row level security;

create policy blocks_select_own on public.blocks
  for select to authenticated using (public.is_company_member(blocker_company_id));
create policy blocks_insert_own on public.blocks
  for insert to authenticated with check (public.is_company_member(blocker_company_id));
create policy blocks_delete_own on public.blocks
  for delete to authenticated using (public.is_company_member(blocker_company_id));

revoke all on public.blocks from anon, authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocker_company_id, blocked_company_id) on public.blocks to authenticated;

-- True when the signed-in company and p_company_id have blocked each other in either direction.
-- SECURITY DEFINER so a blocked company can be hidden without being able to read who blocked it.
create function public.is_blocked_with(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_company_id = public.current_company_id() and b.blocked_company_id = p_company_id)
       or (b.blocked_company_id = public.current_company_id() and b.blocker_company_id = p_company_id)
  );
$$;

revoke all on function public.is_blocked_with(uuid) from public, anon;
grant execute on function public.is_blocked_with(uuid) to authenticated;

-- Restrictive policies are added on top of the existing ones: a row must pass both.
create policy posts_hide_blocked on public.posts
  as restrictive for select to authenticated using (not public.is_blocked_with(company_id));
create policy post_comments_hide_blocked on public.post_comments
  as restrictive for select to authenticated using (not public.is_blocked_with(company_id));
create policy products_hide_blocked on public.products
  as restrictive for select to authenticated using (not public.is_blocked_with(company_id));
-- Only OPEN requests are hidden: requests with a quote or deal keep working for both sides.
create policy rfqs_hide_blocked_open on public.rfqs
  as restrictive for select to authenticated using (status <> 'open' or not public.is_blocked_with(buyer_company_id));

-- A blocked company cannot send quotes to the company that blocked it (or the other way round).
create function public.reject_quote_when_blocked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_buyer uuid;
begin
  select r.buyer_company_id into v_buyer from public.rfqs r where r.id = new.rfq_id;
  if v_buyer is not null and public.is_blocked_with(v_buyer) then
    raise exception 'blocked';
  end if;
  return new;
end;
$$;

revoke all on function public.reject_quote_when_blocked() from public, anon, authenticated;

create trigger quotes_reject_when_blocked
  before insert on public.quotes
  for each row execute function public.reject_quote_when_blocked();

-- ---------------------------------------------------------------------------
-- reports
-- ---------------------------------------------------------------------------
create type public.report_target as enum ('post', 'comment', 'listing', 'company');
create type public.report_reason as enum ('spam', 'scam', 'inappropriate', 'contact_info', 'other');
create type public.report_status as enum ('open', 'removed', 'dismissed');

create table public.reports (
  id                  uuid primary key default gen_random_uuid(),
  reporter_company_id uuid not null references public.companies (id) on delete cascade,
  reporter_user_id    uuid references auth.users (id) on delete set null,
  target_type         public.report_target not null,
  target_id           uuid not null,
  target_company_id   uuid references public.companies (id) on delete cascade,
  reason              public.report_reason not null,
  note                text check (char_length(note) <= 500),
  status              public.report_status not null default 'open',
  created_at          timestamptz not null default now(),
  resolved_at         timestamptz,
  resolved_by         uuid references auth.users (id) on delete set null
);

create unique index reports_one_open_per_reporter_target
  on public.reports (reporter_company_id, target_type, target_id) where status = 'open';
create index reports_status_idx on public.reports (status, created_at desc);

alter table public.reports enable row level security;

create policy reports_select on public.reports
  for select to authenticated
  using (public.is_company_member(reporter_company_id) or public.is_admin());

revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;

create function public.submit_report(p_type public.report_target, p_target uuid, p_reason public.report_reason, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me     uuid := public.current_company_id();
  v_owner  uuid;
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
  v_id     uuid;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if v_me is null then raise exception 'not_allowed'; end if;
  if v_note is not null and char_length(v_note) > 500 then raise exception 'invalid_note'; end if;

  v_owner := case p_type
    when 'post'    then (select company_id from public.posts where id = p_target)
    when 'comment' then (select company_id from public.post_comments where id = p_target)
    when 'listing' then (select company_id from public.products where id = p_target)
    when 'company' then (select id from public.companies where id = p_target)
  end;
  if v_owner is null then raise exception 'target_not_found'; end if;
  if v_owner = v_me then raise exception 'cannot_report_self'; end if;
  if (select count(*) from public.reports r
      where r.reporter_company_id = v_me and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_reports';
  end if;

  insert into public.reports (reporter_company_id, reporter_user_id, target_type, target_id, target_company_id, reason, note)
  values (v_me, (select auth.uid()), p_type, p_target, v_owner, p_reason, v_note)
  returning id into v_id;
  return v_id;
exception
  when unique_violation then raise exception 'already_reported';
end;
$$;

revoke all on function public.submit_report(public.report_target, uuid, public.report_reason, text) from public, anon;
grant execute on function public.submit_report(public.report_target, uuid, public.report_reason, text) to authenticated;

-- Admins are told about each new report (the bell links to the review list).
create function public.notify_report_submitted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, payload)
  select p.id, 'report_submitted', jsonb_build_object('report_id', new.id)
  from public.profiles p where p.is_admin;
  return new;
end;
$$;

revoke all on function public.notify_report_submitted() from public, anon, authenticated;

create trigger reports_notify_admins
  after insert on public.reports
  for each row execute function public.notify_report_submitted();

-- Admin decision: 'dismiss' keeps the content; 'remove' deletes a post / comment, or takes a listing off the market.
create function public.resolve_report(p_report uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports%rowtype;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if p_action not in ('dismiss', 'remove') then raise exception 'invalid_action'; end if;

  select * into r from public.reports where id = p_report for update;
  if not found then raise exception 'report_not_found'; end if;
  if r.status <> 'open' then raise exception 'already_resolved'; end if;

  if p_action = 'remove' then
    case r.target_type
      when 'post'    then delete from public.posts where id = r.target_id;
      when 'comment' then delete from public.post_comments where id = r.target_id;
      when 'listing' then update public.products set status = 'archived' where id = r.target_id;
      else raise exception 'not_removable';
    end case;
  end if;

  update public.reports
     set status = case when p_action = 'remove' then 'removed'::public.report_status else 'dismissed'::public.report_status end,
         resolved_at = now(), resolved_by = (select auth.uid())
   where id = p_report;
end;
$$;

revoke all on function public.resolve_report(uuid, text) from public, anon;
grant execute on function public.resolve_report(uuid, text) to authenticated;
