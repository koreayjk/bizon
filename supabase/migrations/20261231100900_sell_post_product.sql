-- 16  "팝니다" (sell) posts end in a trade action too: every sell post carries one of the author's
--     published products or services (product_id), and buyers answer with a request for quotes on it.
--     Several posts may promote the same product over time. Older posts are not rechecked (NOT VALID).

alter table public.posts
  add constraint posts_sell_needs_product check (kind <> 'sell' or product_id is not null) not valid;

-- Same policy as before, plus: a sell post may only point at a product that is published.
drop policy posts_member_insert on public.posts;

create policy posts_member_insert on public.posts
  for insert to authenticated
  with check (
    public.is_company_member(company_id)
    and (product_id is null or exists (
          select 1 from public.products p
          where p.id = product_id
            and p.company_id = posts.company_id
            and (posts.kind <> 'sell' or p.status = 'published')))
    and (rfq_id is null or exists (
          select 1 from public.rfqs r
          where r.id = rfq_id
            and r.buyer_company_id = posts.company_id
            and (posts.kind <> 'buy' or (r.status = 'open' and (r.expires_at is null or r.expires_at > now())))))
    and (deal_id is null or exists (
          select 1 from public.deals d
          where d.id = deal_id and posts.company_id in (d.buyer_company_id, d.seller_company_id)))
  );
