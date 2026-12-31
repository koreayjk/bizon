-- 17  "거래 완료" (done) posts: only for completed deals, and each company posts a deal once.
--     The app posts one automatically when a buyer completes a deal (they can untick it); the other
--     company, or the buyer who unticked it, can still share it by hand. Both end up here.

create unique index posts_one_done_per_deal_company
  on public.posts (deal_id, company_id) where kind = 'done' and deal_id is not null;

-- Same policy as before, plus: a done post may only point at a completed deal.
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
          where d.id = deal_id
            and posts.company_id in (d.buyer_company_id, d.seller_company_id)
            and (posts.kind <> 'done' or d.status = 'completed')))
  );
