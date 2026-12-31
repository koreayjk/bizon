-- 15  "구해요" (buy) posts end in a trade action: every buy post carries one of the author's open
--     requests for quotes (rfq_id), and one request can have only one buy post.
--     Posts written before this migration are not rechecked (NOT VALID), only new and changed rows.

alter table public.posts
  add constraint posts_buy_needs_rfq check (kind <> 'buy' or rfq_id is not null) not valid;

create unique index posts_one_buy_per_rfq
  on public.posts (rfq_id) where kind = 'buy' and rfq_id is not null;

-- Same policy as before, plus: a buy post may only point at a request that is still open.
drop policy posts_member_insert on public.posts;

create policy posts_member_insert on public.posts
  for insert to authenticated
  with check (
    public.is_company_member(company_id)
    and (product_id is null or exists (
          select 1 from public.products p where p.id = product_id and p.company_id = posts.company_id))
    and (rfq_id is null or exists (
          select 1 from public.rfqs r
          where r.id = rfq_id
            and r.buyer_company_id = posts.company_id
            and (posts.kind <> 'buy' or (r.status = 'open' and (r.expires_at is null or r.expires_at > now())))))
    and (deal_id is null or exists (
          select 1 from public.deals d
          where d.id = deal_id and posts.company_id in (d.buyer_company_id, d.seller_company_id)))
  );
