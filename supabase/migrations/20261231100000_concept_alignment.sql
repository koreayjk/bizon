-- 7  Concept alignment (docs/concept.md): products AND services, and the feed foundation.
--    Feed = posts (5 kinds) + interest + saves + public Q&A comments. Groups and stories come later.

-- ---------------------------------------------------------------------------
-- Products and requests may be goods or services.
-- ---------------------------------------------------------------------------
create type public.listing_kind as enum ('product', 'service');

alter table public.products
  add column kind       public.listing_kind not null default 'product',
  add column price_note text check (char_length(price_note) <= 200);   -- e.g. "per hour", "per project"

alter table public.rfqs
  add column kind public.listing_kind not null default 'product',
  alter column quantity drop not null;                                  -- services often have no quantity

-- rfqs uses column-level grants, so the new column must be granted explicitly.
grant insert (kind), update (kind) on public.rfqs to authenticated;

-- ---------------------------------------------------------------------------
-- Contact details must not leak through public text. They are shared only when a quote is accepted.
-- Flags: e-mail addresses, 9+ digit numbers (phone), and "messenger name + id" patterns.
-- ---------------------------------------------------------------------------
create function public.contains_contact_info(p_text text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_text is not null and (
       p_text ~* '[a-z0-9._%+-]+\s*(@|\[at\]|\(at\))\s*[a-z0-9.-]+\s*(\.|\[dot\]|\(dot\))\s*[a-z]{2,}'
    or p_text ~  '\d([\s.\-()]?\d){8,}'
    or p_text ~* '(whats\s*app|telegram|kakao(talk)?|카카오톡?|line\s*id|wechat|we\s*chat|위챗|텔레그램|왓츠앱|signal|viber)\s*[:：@]?\s*[a-z0-9_.\-]{3,}'
  );
$$;

create function public.reject_contact_info()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.contains_contact_info(new.body) then
    raise exception 'contact_info_not_allowed';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- posts: five fixed kinds, each ends in a trade action in the UI.
--   sell = 팝니다, buy = 구합니다, deal = 특가 (needs expires_at), news = 소식, done = 거래 완료 (needs deal_id)
-- ---------------------------------------------------------------------------
create type public.post_kind as enum ('sell', 'buy', 'deal', 'news', 'done');

create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies (id) on delete cascade,
  kind        public.post_kind not null,
  body        text not null check (char_length(btrim(body)) between 1 and 3000),
  image_paths text[] not null default '{}' check (cardinality(image_paths) <= 10),
  product_id  uuid references public.products (id) on delete set null,
  rfq_id      uuid references public.rfqs (id) on delete set null,
  deal_id     uuid references public.deals (id) on delete set null,
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint posts_deal_needs_deadline check (kind <> 'deal' or expires_at is not null),
  constraint posts_done_needs_deal    check (kind <> 'done' or deal_id is not null)
);

create index posts_feed_idx on public.posts (created_at desc);
create index posts_company_idx on public.posts (company_id, created_at desc);

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

create trigger posts_reject_contact_info
  before insert or update of body on public.posts
  for each row execute function public.reject_contact_info();

-- Helper: which company wrote a post (security definer so child tables avoid policy recursion).
create function public.post_company_id(p_post_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.company_id from public.posts p where p.id = p_post_id;
$$;

alter table public.posts enable row level security;

-- Signed-in users read the feed. Identity is public; contact details are not in this table.
create policy posts_select on public.posts
  for select to authenticated
  using (true);

create policy posts_member_insert on public.posts
  for insert to authenticated
  with check (
    public.is_company_member(company_id)
    and (product_id is null or exists (
          select 1 from public.products p where p.id = product_id and p.company_id = posts.company_id))
    and (rfq_id is null or exists (
          select 1 from public.rfqs r where r.id = rfq_id and r.buyer_company_id = posts.company_id))
    and (deal_id is null or exists (
          select 1 from public.deals d
          where d.id = deal_id and posts.company_id in (d.buyer_company_id, d.seller_company_id)))
  );

create policy posts_member_update on public.posts
  for update to authenticated
  using (public.is_company_member(company_id))
  with check (public.is_company_member(company_id));

create policy posts_member_delete on public.posts
  for delete to authenticated
  using (public.is_company_member(company_id));

revoke all on public.posts from anon, authenticated;
grant select on public.posts to authenticated;
grant insert (company_id, kind, body, image_paths, product_id, rfq_id, deal_id, expires_at)
  on public.posts to authenticated;
grant update (body, image_paths, expires_at) on public.posts to authenticated;   -- kind never changes
grant delete on public.posts to authenticated;

-- ---------------------------------------------------------------------------
-- post_interests: "관심" replaces likes. The author sees WHO is interested (a potential customer).
-- ---------------------------------------------------------------------------
create table public.post_interests (
  post_id    uuid not null references public.posts (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, company_id)
);

create index post_interests_company_idx on public.post_interests (company_id);

alter table public.post_interests enable row level security;

create policy post_interests_select on public.post_interests
  for select to authenticated
  using (
    public.is_company_member(company_id)                       -- my own interests
    or public.is_company_member(public.post_company_id(post_id)) -- the author sees who is interested
  );

create policy post_interests_insert on public.post_interests
  for insert to authenticated
  with check (
    public.is_company_member(company_id)
    and public.post_company_id(post_id) <> company_id          -- not on your own post
  );

create policy post_interests_delete on public.post_interests
  for delete to authenticated
  using (public.is_company_member(company_id));

revoke all on public.post_interests from anon, authenticated;
grant select, insert, delete on public.post_interests to authenticated;

-- Anyone signed in can see how many companies showed interest (counts only, not who).
create function public.post_interest_count(p_post_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.post_interests i where i.post_id = p_post_id;
$$;

revoke all on function public.post_interest_count(uuid) from public, anon;
grant execute on function public.post_interest_count(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- post_saves: private bookmarks.
-- ---------------------------------------------------------------------------
create table public.post_saves (
  post_id    uuid not null references public.posts (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, company_id)
);

alter table public.post_saves enable row level security;

create policy post_saves_own_select on public.post_saves
  for select to authenticated using (public.is_company_member(company_id));
create policy post_saves_own_insert on public.post_saves
  for insert to authenticated with check (public.is_company_member(company_id));
create policy post_saves_own_delete on public.post_saves
  for delete to authenticated using (public.is_company_member(company_id));

revoke all on public.post_saves from anon, authenticated;
grant select, insert, delete on public.post_saves to authenticated;

-- ---------------------------------------------------------------------------
-- post_comments: public questions and answers (price, quantity, lead time). One reply level.
-- ---------------------------------------------------------------------------
create table public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  parent_id  uuid references public.post_comments (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index post_comments_post_idx on public.post_comments (post_id, created_at);

create function public.check_comment_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.post_comments c
    where c.id = new.parent_id and c.post_id = new.post_id and c.parent_id is null
  ) then
    raise exception 'invalid_comment_parent';
  end if;
  return new;
end;
$$;

create trigger post_comments_check_parent
  before insert on public.post_comments
  for each row execute function public.check_comment_parent();

create trigger post_comments_reject_contact_info
  before insert on public.post_comments
  for each row execute function public.reject_contact_info();

alter table public.post_comments enable row level security;

create policy post_comments_select on public.post_comments
  for select to authenticated using (true);

create policy post_comments_member_insert on public.post_comments
  for insert to authenticated
  with check (public.is_company_member(company_id));

create policy post_comments_member_delete on public.post_comments
  for delete to authenticated
  using (public.is_company_member(company_id) or public.is_company_member(public.post_company_id(post_id)));

revoke all on public.post_comments from anon, authenticated;
grant select, delete on public.post_comments to authenticated;
grant insert (post_id, company_id, parent_id, body) on public.post_comments to authenticated;

-- Supabase grants EXECUTE on new functions to anon by default; helpers are for signed-in use only.
revoke all on function public.post_company_id(uuid) from public, anon;
revoke all on function public.contains_contact_info(text) from public, anon;
revoke all on function public.reject_contact_info() from public, anon, authenticated;
revoke all on function public.check_comment_parent() from public, anon, authenticated;
grant execute on function public.post_company_id(uuid) to authenticated;
grant execute on function public.contains_contact_info(text) to authenticated;
