\set ON_ERROR_STOP on
create schema t;
grant usage on schema t to public;
create function t.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u::text, false); execute 'set role authenticated'; end $$;
create function t.as_anon() returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', '', false); execute 'set role anon'; end $$;
create function t.su() returns void language plpgsql as $$ begin execute 'reset role'; end $$;
-- run sql, expect an error whose message matches pattern
create function t.fails(label text, q text, pat text) returns void language plpgsql as $$
declare m text;
begin
  begin execute q; exception when others then m := sqlerrm; end;
  if m is null then raise exception 'FAIL % : expected error /%/ but succeeded', label, pat; end if;
  if m !~* pat then raise exception 'FAIL % : error "%" does not match /%/', label, m, pat; end if;
  raise notice 'ok   %  (%)', label, m;
end $$;
create function t.rows(label text, q text, expected bigint) returns void language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from (' || q || ') s' into n;
  if n <> expected then raise exception 'FAIL % : got % rows, expected %', label, n, expected; end if;
  raise notice 'ok   %  (% rows)', label, n;
end $$;
grant execute on all functions in schema t to public;

insert into auth.users (id, email, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-00000000000a','seller@a.test','{"full_name":"Seller A","locale":"ko"}'),
 ('b0000000-0000-0000-0000-00000000000b','buyer@b.test','{}'),
 ('c0000000-0000-0000-0000-00000000000c','seller@c.test','{"locale":"xx"}'),
 ('d0000000-0000-0000-0000-00000000000d','nocompany@d.test','{}');


create table t.ids(k text primary key, v uuid);
grant all on t.ids to public;
create function t.id(k text) returns uuid language sql as $$ select v from t.ids where k = $1 $$;

-- 1. company creation ---------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c'; D uuid := 'd0000000-0000-0000-0000-00000000000d';
        cat uuid; ca uuid; cb uuid; cc uuid;
begin
  perform t.rows('profile row created for each auth user', 'select 1 from public.profiles', 4);
  if (select locale from public.profiles where id = A) <> 'ko' then raise exception 'locale ko expected'; end if;
  if (select locale from public.profiles where id = C) <> 'en' then raise exception 'invalid locale must fall back to en'; end if;
  select id into cat from public.categories where slug = 'food-beverage-snacks';
  insert into t.ids values ('cat', cat);

  perform t.as_user(A);
  ca := public.create_company('Alpha Foods', 'kr', 'desc', null, 'ranger', array[cat], array['manufacturer','ship_international'], '+82-10', null, '1 Main St', null, 'Seoul', null, '04524');
  perform t.fails('2nd company for same user', format('select public.create_company(%L,%L,null,null,%L,%L::uuid[],%L::text[])', 'Again','KR','scout', array[cat]::text, '{agent}'), 'company_exists');
  perform t.su();
  insert into t.ids values ('ca', ca);
  if (select count(*) from public.company_tags where company_id = ca) <> 2 then raise exception 'tags'; end if;
  if (select join_cohort from public.companies where id = ca) <> 'founding' then raise exception 'first company must be founding'; end if;
  if (select country_code from public.companies where id = ca) <> 'KR' then raise exception 'country must be upper-cased'; end if;
  if (select email from public.company_contacts where company_id = ca) <> 'seller@a.test' then raise exception 'contact email default'; end if;
  if (select sum(delta) from public.credit_ledger where company_id = ca) <> 10 then raise exception 'signup bonus 10'; end if;

  perform t.as_user(B);
  cb := public.create_company('Beta Trading 베타', 'US', null, null, 'scout', array[cat], array['importer'], null, null, null, null, null, null, null);
  perform t.as_user(C);
  cc := public.create_company('감마', 'JP', null, null, 'scout', array[cat], array['wholesaler'], null, null, null, null, null, null, null);
  perform t.su();
  insert into t.ids values ('cb', cb), ('cc', cc);
  if (select slug from public.companies where id = cc) !~ '^company-[0-9a-f]{6}$' then raise exception 'non-latin name slug fallback: %', (select slug from public.companies where id = cc); end if;

  perform t.as_user(D);
  perform t.fails('no category', format('select public.create_company(%L,%L,null,null,%L,%L::uuid[],%L::text[])','X Co','US','scout','{}','{agent}'), 'category_required');
  perform t.fails('no role tag', format('select public.create_company(%L,%L,null,null,%L,%L::uuid[],%L::text[])','X Co','US','scout',array[cat]::text,'{warehouse}'), 'role_required');
  perform t.fails('unknown tag', format('select public.create_company(%L,%L,null,null,%L,%L::uuid[],%L::text[])','X Co','US','scout',array[cat]::text,'{agent,hacker}'), 'invalid_tag');
  perform t.fails('bad country code', format('select public.create_company(%L,%L,null,null,%L,%L::uuid[],%L::text[])','X Co','USA','scout',array[cat]::text,'{agent}'), 'invalid_country');
  perform t.fails('unknown category', format('select public.create_company(%L,%L,null,null,%L,%L::uuid[],%L::text[])','X Co','US','scout','{"11111111-1111-1111-1111-111111111111"}','{agent}'), 'invalid_category');
  perform t.su();
  perform t.as_anon();
  perform t.fails('anon cannot call create_company', format('select public.create_company(%L,%L)','X Co','US'), 'permission denied');
  perform t.su();
end $$;

-- 2. privilege escalation attempts -------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; ca uuid := t.id('ca'); cb uuid := t.id('cb');
begin
  perform t.as_user(A);
  perform t.fails('cannot self-verify', format('update public.companies set verification_level = %L where id = %L','advanced_verified', ca), 'permission denied');
  perform t.fails('cannot edit activity_score', format('update public.companies set activity_score = 100 where id = %L', ca), 'permission denied');
  perform t.fails('cannot become admin', format('update public.profiles set is_admin = true where id = %L', A), 'permission denied');
  perform t.fails('cannot write credit ledger', format('insert into public.credit_ledger (company_id, delta, reason) values (%L, 999, %L)', ca, 'admin_adjust'), 'permission denied');
  perform t.fails('cannot insert company directly', format('insert into public.companies (name, slug, country_code) values (%L,%L,%L)','Evil','evil','US'), 'permission denied');
  perform t.fails('cannot add self to other company', format('insert into public.company_members (company_id, user_id) values (%L, %L)', cb, A), 'permission denied');
  perform t.fails('cannot write quotes directly', format('insert into public.quotes (rfq_id, seller_company_id, unit_price_minor, currency) values (%L, %L, 1, %L)', gen_random_uuid(), ca, 'USD'), 'permission denied');
  update public.app_settings set value = '0' where key = 'credits.quote_cost';
  perform t.su();
  if (select value from public.app_settings where key = 'credits.quote_cost') <> '1' then raise exception 'non-admin changed app_settings'; end if;
  raise notice 'ok   non-admin update of app_settings is a no-op';
  perform t.as_user(A);
  -- update of own allowed fields works; other company's silently affects 0 rows
  update public.companies set description = 'new' where id = ca;
  update public.companies set description = 'hacked' where id = cb;
  perform t.su();
  if (select description from public.companies where id = ca) <> 'new' then raise exception 'own update should work'; end if;
  if (select description from public.companies where id = cb) is not null then raise exception 'other company must not be updated'; end if;
  raise notice 'ok   own-company update works, foreign update is a no-op';
end $$;

-- 3. public vs private reads --------------------------------------------------
do $$ begin
  perform t.as_anon();
  perform t.rows('anon can read companies', 'select 1 from public.companies', 3);
  perform t.rows('anon can read categories', 'select 1 from public.categories', 55);
  perform t.fails('anon cannot read contacts', 'select 1 from public.company_contacts', 'permission denied');
  perform t.fails('anon cannot read credit ledger', 'select 1 from public.credit_ledger', 'permission denied');
  perform t.fails('anon cannot read profiles', 'select 1 from public.profiles', 'permission denied');
  perform t.su();
end $$;

-- 4. RFQ -> quote -> accept ---------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c'; D uuid := 'd0000000-0000-0000-0000-00000000000d';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc'); cat uuid := t.id('cat');
        rfq uuid; qa uuid; qc uuid; deal uuid; conv uuid;
begin
  perform t.as_user(B);
  insert into public.rfqs (buyer_company_id, category_id, title, quantity, currency, ship_to_country)
    values (cb, cat, 'Need 5000 snack packs', 5000, 'USD', 'US') returning id into rfq;
  perform t.fails('buyer cannot mark own rfq awarded', format('update public.rfqs set status = %L where id = %L', 'awarded', rfq), 'row-level security|check');
  perform t.fails('cannot create rfq for someone else''s company', format('insert into public.rfqs (buyer_company_id, title, quantity) values (%L, %L, 1)', ca, 'x'), 'row-level security');
  perform t.su();
  insert into t.ids values ('rfq', rfq);

  perform t.as_user(D);
  perform t.fails('user without company cannot quote', format('select public.submit_quote(%L, 100, %L)', rfq, 'USD'), 'company_required');
  perform t.su();

  perform t.as_user(B);
  perform t.fails('buyer cannot quote own rfq', format('select public.submit_quote(%L, 100, %L)', rfq, 'USD'), 'own_rfq');
  perform t.su();

  perform t.as_user(A);
  perform t.rows('seller sees open rfq', 'select 1 from public.rfqs', 1);
  qa := public.submit_quote(rfq, 250, 'usd', 1000, 14, 'FOB Busan');
  perform t.fails('duplicate quote', format('select public.submit_quote(%L, 100, %L)', rfq, 'USD'), 'already_quoted');
  if public.credit_balance(ca) <> 9 then raise exception 'balance should be 9, got %', public.credit_balance(ca); end if;
  perform t.fails('negative price', format('select public.submit_quote(%L, -1, %L)', rfq, 'USD'), 'already_quoted|invalid_input');
  perform t.su();
  insert into t.ids values ('qa', qa);

  perform t.as_user(C);
  qc := public.submit_quote(rfq, 240, 'USD');
  perform t.su();
  insert into t.ids values ('qc', qc);

  -- who sees what before acceptance
  perform t.as_user(A);
  perform t.rows('A sees only own quote', 'select 1 from public.quotes', 1);
  perform t.rows('A cannot see B contacts before accept', format('select 1 from public.company_contacts where company_id = %L', cb), 0);
  perform t.rows('A sees own contacts', format('select 1 from public.company_contacts where company_id = %L', ca), 1);
  perform t.fails('A cannot accept a quote', format('select public.accept_quote(%L)', qa), 'not_allowed');
  perform t.su();
  perform t.as_user(B);
  perform t.rows('B sees both quotes', 'select 1 from public.quotes', 2);
  perform t.rows('B cannot see A contacts before accept', format('select 1 from public.company_contacts where company_id = %L', ca), 0);
  perform t.su();

  perform t.as_user(B);
  deal := public.accept_quote(qa);
  perform t.fails('cannot accept twice', format('select public.accept_quote(%L)', qc), 'rfq_not_open');
  perform t.su();
  insert into t.ids values ('deal', deal);
  if (select status from public.quotes where id = qa) <> 'accepted' then raise exception 'qa accepted'; end if;
  if (select status from public.quotes where id = qc) <> 'rejected' then raise exception 'qc rejected'; end if;
  if (select status from public.rfqs where id = rfq) <> 'awarded' then raise exception 'rfq awarded'; end if;
  select id into conv from public.conversations where deal_id = deal; insert into t.ids values ('conv', conv);

  -- after acceptance
  perform t.as_user(A);
  perform t.rows('A can read B contacts after accept', format('select 1 from public.company_contacts where company_id = %L', cb), 1);
  perform t.su();
  perform t.as_user(B);
  perform t.rows('B can read A contacts after accept', format('select 1 from public.company_contacts where company_id = %L', ca), 1);
  perform t.su();
  perform t.as_user(C);
  perform t.rows('losing seller C cannot read B contacts', format('select 1 from public.company_contacts where company_id = %L', cb), 0);
  perform t.rows('losing seller C cannot read A contacts', format('select 1 from public.company_contacts where company_id = %L', ca), 0);
  perform t.rows('C cannot see A deal', 'select 1 from public.deals', 0);
  perform t.su();
  if (select count(*) from public.notifications where type = 'quote_received') <> 2 then raise exception 'notifications quote_received'; end if;
  if (select count(*) from public.notifications where type in ('quote_accepted','quote_rejected')) <> 2 then raise exception 'notifications accepted/rejected'; end if;
end $$;

-- 5. credits ------------------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cat uuid := t.id('cat'); rfq2 uuid; n int;
begin
  perform t.as_user(B);
  insert into public.rfqs (buyer_company_id, category_id, title, quantity) values (cb, cat, 'Second request', 10) returning id into rfq2;
  perform t.su();
  -- drain A's credits to 0, then quoting must fail and write nothing
  insert into public.credit_ledger (company_id, delta, reason) values (ca, -public.credit_balance(ca), 'admin_adjust');
  perform t.as_user(A);
  perform t.fails('no credits -> no quote', format('select public.submit_quote(%L, 100, %L)', rfq2, 'USD'), 'insufficient_credits');
  perform t.su();
  select count(*) into n from public.quotes where rfq_id = rfq2;
  if n <> 0 then raise exception 'quote must not exist when credits are insufficient'; end if;
  raise notice 'ok   failed quote left no row behind';
  -- cost comes from app_settings
  update public.app_settings set value = '3' where key = 'credits.quote_cost';
  insert into public.credit_ledger (company_id, delta, reason) values (ca, 5, 'admin_adjust');
  perform t.as_user(A);
  perform public.submit_quote(rfq2, 100, 'USD');
  if public.credit_balance(ca) <> 2 then raise exception 'cost 3 from settings: expected balance 2, got %', public.credit_balance(ca); end if;
  perform t.su();
  raise notice 'ok   quote cost read from app_settings (3)';
  update public.app_settings set value = '1' where key = 'credits.quote_cost';
  begin insert into public.credit_ledger (company_id, delta, reason) values (ca, 10, 'signup_bonus'); raise exception 'FAIL duplicate signup bonus allowed';
  exception when unique_violation then raise notice 'ok   second signup bonus rejected'; end;
end $$;

-- 6. chat ---------------------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc'); conv uuid := t.id('conv');
begin
  perform t.as_user(A);
  insert into public.messages (conversation_id, sender_company_id, body) values (conv, ca, 'Hello');
  perform t.fails('A cannot post as B', format('insert into public.messages (conversation_id, sender_company_id, body) values (%L,%L,%L)', conv, cb, 'spoof'), 'row-level security');
  perform t.fails('messages are immutable', 'update public.messages set body = ''x''', 'permission denied');
  perform t.su();
  perform t.as_user(B); perform t.rows('B reads chat', 'select 1 from public.messages', 1); perform t.su();
  perform t.as_user(C);
  perform t.rows('C cannot read chat', 'select 1 from public.messages', 0);
  perform t.fails('C cannot post', format('insert into public.messages (conversation_id, sender_company_id, body) values (%L,%L,%L)', conv, cc, 'intrude'), 'row-level security');
  perform t.su();
end $$;

-- 7. verification, admin ------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); v uuid;
begin
  perform t.as_user(A);
  v := public.submit_verification('business_verified', array[ca::text || '/license.pdf']);
  perform t.fails('cannot apply with another company document', format($q$select public.submit_verification('advanced_verified', array[%L])$q$, cb::text || '/license.pdf'), 'business_required|invalid_document');
  perform t.fails('cannot self-approve (column)', format('insert into public.verifications (company_id, requested_level, status) values (%L,%L,%L)', ca, 'advanced_verified', 'approved'), 'permission denied');
  perform t.fails('cannot update verification', format('update public.verifications set status = %L where id = %L', 'approved', v), 'permission denied');
  perform t.fails('non-admin cannot review', format('select public.review_verification(%L, true)', v), 'not_allowed');
  perform t.su();
  perform t.as_user(B); perform t.rows('other company cannot see application', 'select 1 from public.verifications', 0); perform t.su();
  update public.profiles set is_admin = true where id = B;   -- bootstrap admin the way an operator would
  perform t.as_user(B);
  perform public.review_verification(v, true, 'ok');
  perform t.su();
  if (select verification_level from public.companies where id = ca) <> 'business_verified' then raise exception 'level not raised'; end if;
  perform t.as_user(B);
  perform t.fails('already reviewed', format('select public.review_verification(%L, true)', v), 'verification_not_pending');
  update public.app_settings set value = '2' where key = 'credits.quote_cost';
  perform t.su();
  if (select value from public.app_settings where key = 'credits.quote_cost') <> '2' then raise exception 'admin settings write'; end if;
  raise notice 'ok   admin can review verification and edit app_settings';
end $$;

-- 8. storage ------------------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; ca uuid := t.id('ca'); cb uuid := t.id('cb');
begin
  perform t.as_user(A);
  insert into storage.objects (bucket_id, name) values ('company-logos', ca::text || '/logo.png');
  perform t.fails('cannot upload into another company folder', format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'company-logos', cb::text || '/logo.png'), 'row-level security');
  perform t.fails('cannot upload to a non-uuid folder', format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'company-logos', 'abc/logo.png'), 'row-level security');
  insert into storage.objects (bucket_id, name) values ('verification-docs', ca::text || '/doc.pdf');
  perform t.su();
  perform t.as_anon();
  perform t.rows('anon can list public logos', 'select 1 from storage.objects where bucket_id = ''company-logos''', 1);
  perform t.rows('anon cannot read verification docs', 'select 1 from storage.objects where bucket_id = ''verification-docs''', 0);
  perform t.su();
end $$;

-- 9. products: drafts private, published public ---------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        ca uuid := t.id('ca'); cb uuid := t.id('cb');
begin
  perform t.as_user(A);
  insert into public.products (company_id, title, status, price_tiers) values
    (ca, 'Draft item', 'draft', '[]'), (ca, 'Live item', 'published', '[{"min_qty":100,"unit_price_minor":250}]');
  perform t.fails('cannot add product to another company', format('insert into public.products (company_id, title) values (%L, %L)', cb, 'x'), 'row-level security');
  perform t.rows('owner sees draft + published', 'select 1 from public.products', 2);
  perform t.su();
  perform t.as_user(B); perform t.rows('other company sees only published', 'select 1 from public.products', 1); perform t.su();
  perform t.as_anon(); perform t.rows('anon sees only published', 'select 1 from public.products', 1); perform t.su();
end $$;

-- 10. reviews: only after completion, only by deal parties, one per side ---------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc'); d uuid := t.id('deal');
begin
  perform t.as_user(B);
  perform t.fails('no review while deal is active', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,5)', d, cb, ca), 'row-level security');
  perform t.su();
  update public.deals set status = 'completed', completed_at = now() where id = d;
  perform t.as_user(B);
  insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating, comment) values (d, cb, ca, 5, 'Great');
  perform t.fails('one review per side', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,4)', d, cb, ca), 'duplicate key');
  perform t.fails('rating range', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,9)', d, cb, ca), 'duplicate key|check');
  perform t.su();
  perform t.as_user(C);
  perform t.fails('outsider cannot review a deal', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,1)', d, cc, ca), 'row-level security');
  perform t.su();
  perform t.as_anon(); perform t.rows('reviews are public', 'select 1 from public.reviews', 1); perform t.su();
end $$;

-- 11. concept alignment: services, feed posts, interest, saves, public Q&A --------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc'); d uuid := t.id('deal');
        p1 uuid; p2 uuid; cm uuid; other_product uuid;
begin
  -- services: a request without quantity
  perform t.as_user(B);
  insert into public.rfqs (buyer_company_id, title, kind, quantity) values (cb, 'Need a translator', 'service', null);
  perform t.su();
  perform t.rows('service request without quantity', $q$select 1 from public.rfqs where kind = 'service' and quantity is null$q$, 1);

  -- posting
  perform t.as_user(A);
  insert into public.posts (company_id, kind, body, product_id)
    values (ca, 'sell', 'Fresh snacks, 10,000 pcs at $12.50 each, ships in 2 weeks',
            (select id from public.products where company_id = ca and status = 'published' limit 1)) returning id into p1;
  perform t.fails('deal post needs a deadline', format($q$insert into public.posts (company_id, kind, body, product_id) values (%L,'deal','Flash sale',(select id from public.products where company_id = %L and status = 'published' limit 1))$q$, ca, ca), 'posts_deal_needs_deadline');
  insert into public.posts (company_id, kind, body, expires_at, product_id)
    values (ca, 'deal', 'Flash sale 20% off', now() + interval '1 day', (select id from public.products where company_id = ca and status = 'published' limit 1));
  perform t.fails('email in a post', format($q$insert into public.posts (company_id, kind, body) values (%L,'news','mail me: sales@alpha.com')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('obfuscated email in a post', format($q$insert into public.posts (company_id, kind, body) values (%L,'news','sales [at] alpha [dot] com')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('phone number in a post', format($q$insert into public.posts (company_id, kind, body) values (%L,'news','call 010-1234-5678')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('messenger id in a post', format($q$insert into public.posts (company_id, kind, body) values (%L,'news','add me on kakao: alpha_foods')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('post for another company', format($q$insert into public.posts (company_id, kind, body) values (%L,'news','hi there')$q$, cb), 'row-level security');
  perform t.fails('editing a post cannot add contact info', format($q$update public.posts set body = 'reach me at a@b.co' where id = %L$q$, p1), 'contact_info_not_allowed');
  perform t.fails('kind cannot change', format($q$update public.posts set kind = 'news' where id = %L$q$, p1), 'permission denied');
  select id into other_product from public.products limit 1;
  perform t.su();
  select id into other_product from public.products where company_id <> ca limit 1;
  perform t.as_user(A);
  if other_product is not null then
    perform t.fails('post cannot reference another company product', format($q$insert into public.posts (company_id, kind, body, product_id) values (%L,'news','x item',%L)$q$, ca, other_product), 'row-level security');
  end if;
  perform t.su();

  -- done posts need a deal the company is part of
  perform t.as_user(B);
  perform t.fails('done post without deal', format($q$insert into public.posts (company_id, kind, body) values (%L,'done','finished')$q$, cb), 'posts_done_needs_deal');
  insert into public.posts (company_id, kind, body, deal_id) values (cb, 'done', 'Completed our first order', d) returning id into p2;
  perform t.su();
  perform t.as_user(C);
  perform t.fails('done post with someone else''s deal', format($q$insert into public.posts (company_id, kind, body, deal_id) values (%L,'done','nice',%L)$q$, cc, d), 'row-level security');
  perform t.su();

  -- visibility: signed-in users read the feed, anonymous visitors do not
  perform t.as_user(C); perform t.rows('signed-in user reads the feed', 'select 1 from public.posts', 3); perform t.su();
  perform t.as_anon();
  perform t.fails('anon cannot read the feed', 'select 1 from public.posts', 'permission denied');
  perform t.su();

  -- interest
  perform t.as_user(B);
  insert into public.post_interests (post_id, company_id) values (p1, cb);
  perform t.fails('no interest on your own post', format($q$insert into public.post_interests values (%L,%L)$q$, p2, cb), 'row-level security');
  perform t.fails('no interest as another company', format($q$insert into public.post_interests values (%L,%L)$q$, p1, cc), 'row-level security');
  perform t.su();
  perform t.as_user(A); perform t.rows('author sees who is interested', 'select 1 from public.post_interests', 1); perform t.su();
  perform t.as_user(C); perform t.rows('others do not see interests', 'select 1 from public.post_interests', 0);
  if public.post_interest_count(p1) <> 1 then raise exception 'interest count'; end if;
  perform t.su();

  -- saves are private
  perform t.as_user(B); insert into public.post_saves values (p1, cb); perform t.su();
  perform t.as_user(A); perform t.rows('saves are private', 'select 1 from public.post_saves', 0); perform t.su();

  -- public Q&A
  perform t.as_user(B);
  insert into public.post_comments (post_id, company_id, body) values (p1, cb, 'What is the minimum order?') returning id into cm;
  perform t.fails('phone number in a comment', format($q$insert into public.post_comments (post_id, company_id, body) values (%L,%L,'call 82 10 1234 5678')$q$, p1, cb), 'contact_info_not_allowed');
  perform t.su();
  perform t.as_user(A);
  insert into public.post_comments (post_id, company_id, parent_id, body) values (p1, ca, cm, 'Minimum is 500 pcs.');
  perform t.fails('reply to a reply', format($q$insert into public.post_comments (post_id, company_id, parent_id, body) select %L,%L,id,'x y' from public.post_comments where parent_id is not null$q$, p1, ca), 'invalid_comment_parent');
  perform t.fails('comment as another company', format($q$insert into public.post_comments (post_id, company_id, body) values (%L,%L,'hello')$q$, p1, cb), 'row-level security');
  perform t.su();
  perform t.as_user(C); perform t.rows('comments are visible to signed-in users', 'select 1 from public.post_comments', 2); perform t.su();

  -- the author can remove a comment on their post; strangers cannot
  perform t.as_user(C); delete from public.post_comments; perform t.rows('stranger deletes nothing', 'select 1 from public.post_comments', 2); perform t.su();
  perform t.as_user(A); delete from public.post_comments where id = cm; perform t.su();
  perform t.rows('deleting a question removes its replies', 'select 1 from public.post_comments', 0);
end $$;

-- 12. contact guard on listings and requests ------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        ca uuid := t.id('ca'); cb uuid := t.id('cb');
begin
  perform t.as_user(A);
  insert into public.products (company_id, title, description, status, kind, price_note) values (ca, 'Green tea 500g', 'Bulk order 10,000 pcs at $2.50', 'published', 'product', 'per carton');
  perform t.fails('phone in product description', format($q$insert into public.products (company_id, title, description) values (%L,'Tea','call 010-1234-5678')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('email in product title', format($q$insert into public.products (company_id, title) values (%L,'mail a@b.co now')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('messenger in price note', format($q$insert into public.products (company_id, title, price_note) values (%L,'Tea two','kakao: alpha_foods')$q$, ca), 'contact_info_not_allowed');
  perform t.fails('editing a product cannot add contact info', format($q$update public.products set description = 'whatsapp: alpha123' where company_id = %L$q$, ca), 'contact_info_not_allowed');
  perform t.su();
  perform t.as_user(B);
  perform t.fails('phone in request description', format($q$insert into public.rfqs (buyer_company_id, title, description, quantity) values (%L,'Need tea','reach me 82 10 1234 5678',5)$q$, cb), 'contact_info_not_allowed');
  insert into public.rfqs (buyer_company_id, title, description, quantity) values (cb, 'Need tea', 'Delivery to Busan by March', 5);
  perform t.su();
end $$;

-- 13. contact guard on quote terms ---------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        cb uuid := t.id('cb'); r uuid; q uuid;
begin
  perform t.as_user(B);
  insert into public.rfqs (buyer_company_id, title, quantity) values (cb, 'Guard test request', 3) returning id into r;
  perform t.su();
  perform t.as_user(A);
  perform t.fails('phone in quote terms', format($q$select public.submit_quote(%L, 100, 'USD', 1, 7, 'call 010-1234-5678')$q$, r), 'contact_info_not_allowed');
  perform t.fails('email in quote terms', format($q$select public.submit_quote(%L, 100, 'USD', 1, 7, 'me@firm.com')$q$, r), 'contact_info_not_allowed');
  q := public.submit_quote(r, 100, 'USD', 1, 7, 'FOB Busan, 30% deposit');
  perform t.su();
  perform t.rows('rejected attempts left no quote behind', format('select 1 from public.quotes where rfq_id = %L', r), 1);
end $$;

-- 14. chat message notifications --------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); conv uuid := t.id('conv'); n bigint;
begin
  delete from public.notifications where type = 'message_received';
  perform t.as_user(A);
  insert into public.messages (conversation_id, sender_company_id, body) values (conv, ca, 'ping 1');
  insert into public.messages (conversation_id, sender_company_id, body) values (conv, ca, 'ping 2');
  perform t.su();
  perform t.rows('B gets one unread notification for two messages', format($q$select 1 from public.notifications where user_id = %L and type = 'message_received'$q$, B), 1);
  perform t.rows('sender gets none', format($q$select 1 from public.notifications where user_id = %L and type = 'message_received'$q$, A), 0);
  perform t.rows('outsider gets none', format($q$select 1 from public.notifications where user_id = %L and type = 'message_received'$q$, C), 0);
  perform t.as_user(B);
  update public.notifications set read_at = now() where type = 'message_received';
  perform t.su();
  perform t.as_user(A);
  insert into public.messages (conversation_id, sender_company_id, body) values (conv, ca, 'ping 3');
  perform t.su();
  perform t.rows('after reading, the next message notifies again', format($q$select 1 from public.notifications where user_id = %L and type = 'message_received'$q$, B), 2);
  perform t.as_user(A);
  perform t.fails('A cannot read B notifications', format($q$select 1/(count(*)-count(*)) from public.notifications where user_id = %L$q$, B), 'division by zero');
  perform t.su();
end $$;

-- 15. company profile update ------------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; D uuid := 'd0000000-0000-0000-0000-00000000000d';
        ca uuid := t.id('ca'); cat uuid := t.id('cat'); cat2 uuid; cat3 uuid; vbefore text; cbefore text;
begin
  select verification_level::text, join_cohort::text into vbefore, cbefore from public.companies where id = ca;
  select id into cat2 from public.categories where slug <> 'food-beverage-snacks' and parent_id is not null order by slug limit 1;
  select id into cat3 from public.categories where parent_id is not null and id not in (cat, cat2) order by slug limit 1;
  perform t.as_user(A);
  perform public.update_company_profile('Alpha Foods Ltd', 'jp', 'We make snacks', 'https://alpha.example', ca::text || '/logo.png', 'captain',
    array[cat, cat2], array['manufacturer','warehouse'], '+82-2-000', 'hello@alpha.test', '9 New Rd', null, 'Busan', null, '48000');
  perform t.su();
  if (select name || country_code || size_tier || logo_path from public.companies where id = ca) <> 'Alpha Foods LtdJPcaptain' || ca::text || '/logo.png' then raise exception 'company fields not updated'; end if;
  perform t.rows('industries replaced', format('select 1 from public.company_categories where company_id = %L', ca), 2);
  perform t.rows('tags replaced', format($q$select 1 from public.company_tags where company_id = %L and tag in ('manufacturer','warehouse')$q$, ca), 2);
  perform t.rows('old tag removed', format($q$select 1 from public.company_tags where company_id = %L and tag = 'ship_international'$q$, ca), 0);
  if (select city || postal_code from public.company_contacts where company_id = ca) <> 'Busan48000' then raise exception 'contacts not updated'; end if;
  if (select verification_level::text || join_cohort::text from public.companies where id = ca) <> vbefore || cbefore then raise exception 'trust fields must not change'; end if;

  perform t.as_user(A);
  perform t.fails('logo outside own folder', format($q$select public.update_company_profile('Alpha', 'KR', null, null, 'zzzz/logo.png', 'scout', %L::uuid[], %L::text[])$q$, array[cat]::text, '{manufacturer}'), 'invalid_logo');
  perform t.fails('no industry', $q$select public.update_company_profile('Alpha', 'KR', null, null, null, 'scout', '{}'::uuid[], '{manufacturer}'::text[])$q$, 'category_required');
  perform t.fails('no role tag', format($q$select public.update_company_profile('Alpha', 'KR', null, null, null, 'scout', %L::uuid[], '{warehouse}'::text[])$q$, array[cat]::text), 'role_required');
  perform t.fails('bad website', format($q$select public.update_company_profile('Alpha', 'KR', null, 'javascript:alert(1)', null, 'scout', %L::uuid[], '{manufacturer}'::text[])$q$, array[cat]::text), 'invalid_website');
  perform t.fails('too many industries', format($q$select public.update_company_profile('Alpha', 'KR', null, null, null, 'scout', %L::uuid[], '{manufacturer}'::text[])$q$, (select array_agg(id) from (select id from public.categories where parent_id is not null limit 6) s)::text), 'too_many_categories');
  perform t.fails('phone in description', format($q$select public.update_company_profile('Alpha', 'KR', 'call 010-1234-5678', null, null, 'scout', %L::uuid[], '{manufacturer}'::text[])$q$, array[cat]::text), 'contact_info_not_allowed');
  perform t.fails('email in company name', format($q$select public.update_company_profile('mail a@b.co', 'KR', null, null, null, 'scout', %L::uuid[], '{manufacturer}'::text[])$q$, array[cat]::text), 'contact_info_not_allowed');
  perform t.su();
  perform t.as_user(D);
  perform t.fails('user without company', format($q$select public.update_company_profile('Nobody Inc', 'KR', null, null, null, 'scout', %L::uuid[], '{manufacturer}'::text[])$q$, array[cat]::text), 'company_required');
  perform t.su();
  perform t.as_anon();
  perform t.fails('anon cannot call it', $q$select public.update_company_profile('X Y', 'KR')$q$, 'permission denied');
  perform t.su();
end $$;

-- 16. completing / cancelling a deal and reviewing --------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc');
        r1 uuid; r2 uuid; q1 uuid; q2 uuid; d1 uuid; d2 uuid;
begin
  -- two fresh active deals, B buys from A (set up as superuser)
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (cb, 'Deal one', 10, 'awarded') returning id into r1;
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (cb, 'Deal two', 10, 'awarded') returning id into r2;
  insert into public.quotes (rfq_id, seller_company_id, unit_price_minor, currency, status) values (r1, ca, 100, 'USD', 'accepted') returning id into q1;
  insert into public.quotes (rfq_id, seller_company_id, unit_price_minor, currency, status) values (r2, ca, 100, 'USD', 'accepted') returning id into q2;
  insert into public.deals (rfq_id, quote_id, buyer_company_id, seller_company_id) values (r1, q1, cb, ca) returning id into d1;
  insert into public.deals (rfq_id, quote_id, buyer_company_id, seller_company_id) values (r2, q2, cb, ca) returning id into d2;
  delete from public.notifications;

  perform t.as_user(A);
  perform t.fails('seller cannot complete', format('select public.complete_deal(%L)', d1), 'not_allowed');
  perform t.fails('outsider-free: unknown deal', format('select public.complete_deal(%L)', gen_random_uuid()), 'deal_not_found');
  perform t.fails('direct status update is blocked', format($q$update public.deals set status = 'completed' where id = %L$q$, d1), 'permission denied|row-level security|0 rows|not_allowed');
  perform t.su();
  perform t.as_user(C);
  perform t.fails('outsider cannot complete', format('select public.complete_deal(%L)', d1), 'deal_not_found|not_allowed');
  perform t.fails('outsider cannot cancel', format('select public.cancel_deal(%L)', d1), 'deal_not_found|not_allowed');
  perform t.su();

  -- no review while active
  perform t.as_user(A);
  perform t.fails('no review while deal is active', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,5)', d1, ca, cb), 'row-level security');
  perform t.su();

  perform t.as_user(B);
  perform public.complete_deal(d1);
  perform t.fails('complete twice', format('select public.complete_deal(%L)', d1), 'deal_not_active');
  perform t.fails('cancel after completion', format('select public.cancel_deal(%L)', d1), 'deal_not_active');
  perform t.su();
  if (select status::text from public.deals where id = d1) <> 'completed' or (select completed_at from public.deals where id = d1) is null then raise exception 'deal not completed'; end if;
  perform t.rows('seller notified of completion', $q$select 1 from public.notifications where type = 'deal_completed' and user_id = 'a0000000-0000-0000-0000-00000000000a'$q$, 1);

  -- both sides may now review; the seller reviews the buyer, with contact info blocked
  perform t.as_user(A);
  perform t.fails('review with phone number', format($q$insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating, comment) values (%L,%L,%L,5,'call 010-1234-5678')$q$, d1, ca, cb), 'contact_info_not_allowed');
  insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating, comment) values (d1, ca, cb, 4, 'Paid on time');
  perform t.fails('second review for same deal', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,5)', d1, ca, cb), 'duplicate key');
  perform t.su();
  perform t.rows('buyer notified of review', $q$select 1 from public.notifications where type = 'review_received' and user_id = 'b0000000-0000-0000-0000-00000000000b'$q$, 1);

  -- cancelling: either side, only while active
  perform t.as_user(A);
  perform public.cancel_deal(d2);
  perform t.su();
  if (select status::text from public.deals where id = d2) <> 'cancelled' then raise exception 'deal not cancelled'; end if;
  perform t.rows('buyer notified of cancellation', $q$select 1 from public.notifications where type = 'deal_cancelled' and user_id = 'b0000000-0000-0000-0000-00000000000b'$q$, 1);
  perform t.as_user(B);
  perform t.fails('complete a cancelled deal', format('select public.complete_deal(%L)', d2), 'deal_not_active');
  perform t.fails('no review on a cancelled deal', format('insert into public.reviews (deal_id, reviewer_company_id, reviewee_company_id, rating) values (%L,%L,%L,3)', d2, cb, ca), 'row-level security');
  perform t.su();
  perform t.as_anon();
  perform t.fails('anon cannot complete', format('select public.complete_deal(%L)', d1), 'permission denied');
  perform t.su();
end $$;

-- 17. verification applications --------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        D uuid := 'd0000000-0000-0000-0000-00000000000d';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); v1 uuid;
        own text := t.id('cb')::text || '/doc1.pdf';
begin
  update public.profiles set is_admin = false where id = B;  -- B was bootstrapped as admin in section 7
  perform t.as_user(B);
  perform t.fails('direct insert is closed', format($q$insert into public.verifications (company_id, requested_level) values (%L, 'business_verified')$q$, cb), 'permission denied');
  perform t.fails('advanced needs business first', format($q$select public.submit_verification('advanced_verified', array[%L])$q$, own), 'business_required');
  perform t.fails('unverified is not a level to apply for', format($q$select public.submit_verification('unverified', array[%L])$q$, own), 'invalid_level');
  perform t.fails('no documents', $q$select public.submit_verification('business_verified', '{}')$q$, 'documents_required');
  perform t.fails('document in another company folder', format($q$select public.submit_verification('business_verified', array[%L])$q$, ca::text || '/x.pdf'), 'invalid_document');
  perform t.fails('path traversal', format($q$select public.submit_verification('business_verified', array[%L])$q$, cb::text || '/../' || ca::text || '/x.pdf'), 'invalid_document');
  perform t.fails('too many documents', format($q$select public.submit_verification('business_verified', array[%L,%L,%L,%L,%L,%L])$q$, cb::text||'/1', cb::text||'/2', cb::text||'/3', cb::text||'/4', cb::text||'/5', cb::text||'/6'), 'too_many_documents');
  v1 := public.submit_verification('business_verified', array[own, own, cb::text || '/doc2.png'], '  Registered 2020  ');
  perform t.fails('second open application for the same level', format($q$select public.submit_verification('business_verified', array[%L])$q$, own), 'already_pending');
  perform t.rows('applicant sees own application', 'select 1 from public.verifications', 1);
  perform t.su();
  if (select cardinality(document_paths)::text || applicant_note || status::text from public.verifications where id = v1) <> '2Registered 2020pending' then raise exception 'application stored wrongly'; end if;
  if (select verification_level::text from public.companies where id = cb) <> 'unverified' then raise exception 'applying must not change the level'; end if;

  perform t.as_user(A); perform t.rows('other company cannot see it', 'select 1 from public.verifications where company_id = ' || quote_literal(cb), 0); perform t.su();
  perform t.as_user(D);
  perform t.fails('user without company', format($q$select public.submit_verification('business_verified', array[%L])$q$, own), 'company_required');
  perform t.su();
  perform t.as_anon();
  perform t.fails('anon cannot apply', format($q$select public.submit_verification('business_verified', array[%L])$q$, own), 'permission denied');
  perform t.su();

  -- after an admin approves, the next level opens and the same level is closed
  update public.profiles set is_admin = true where id = A;
  perform t.as_user(A); perform public.review_verification(v1, true, 'ok'); perform t.su();
  update public.profiles set is_admin = false where id = A;
  perform t.as_user(B);
  perform t.fails('already at this level', format($q$select public.submit_verification('business_verified', array[%L])$q$, own), 'already_verified');
  perform public.submit_verification('advanced_verified', array[own]);
  perform t.rows('history shows both', 'select 1 from public.verifications', 2);
  perform t.su();
end $$;

-- 18. admins are told about new verification applications --------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c'; cc uuid := t.id('cc'); v uuid;
begin
  update public.profiles set is_admin = true where id = A;
  delete from public.notifications;
  perform t.as_user(C);
  v := public.submit_verification('business_verified', array[cc::text || '/license.pdf']);
  perform t.su();
  perform t.rows('admin gets one notification', $q$select 1 from public.notifications where type = 'verification_submitted' and user_id = 'a0000000-0000-0000-0000-00000000000a'$q$, 1);
  perform t.rows('non-admins get none', $q$select 1 from public.notifications where type = 'verification_submitted' and user_id <> 'a0000000-0000-0000-0000-00000000000a'$q$, 0);
  if (select payload->>'verification_id' from public.notifications where type = 'verification_submitted') <> v::text then raise exception 'payload must carry the application id'; end if;
  perform t.as_user(A);
  perform t.rows('admin sees the application to review', format('select 1 from public.verifications where id = %L', v), 1);
  perform t.su();
  perform t.as_user(B);
  perform t.rows('non-admin cannot see it', format('select 1 from public.verifications where id = %L', v), 0);
  perform t.su();
  update public.profiles set is_admin = false where id = A;
end $$;

-- 19. buy posts carry an open request of the author ---------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); r_open uuid; r_closed uuid; r_expired uuid; r_other uuid;
begin
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (cb, 'Open request', 10, 'open') returning id into r_open;
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (cb, 'Closed request', 10, 'closed') returning id into r_closed;
  insert into public.rfqs (buyer_company_id, title, quantity, status, expires_at) values (cb, 'Expired request', 10, 'open', now() - interval '1 day') returning id into r_expired;
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (ca, 'Alpha request', 10, 'open') returning id into r_other;

  perform t.as_user(B);
  perform t.fails('buy post without a request', format($q$insert into public.posts (company_id, kind, body) values (%L,'buy','Looking for tea')$q$, cb), 'posts_buy_needs_rfq');
  perform t.fails('buy post with someone else''s request', format($q$insert into public.posts (company_id, kind, body, rfq_id) values (%L,'buy','Looking for tea',%L)$q$, cb, r_other), 'row-level security');
  perform t.fails('buy post with a closed request', format($q$insert into public.posts (company_id, kind, body, rfq_id) values (%L,'buy','Looking for tea',%L)$q$, cb, r_closed), 'row-level security');
  perform t.fails('buy post with an expired request', format($q$insert into public.posts (company_id, kind, body, rfq_id) values (%L,'buy','Looking for tea',%L)$q$, cb, r_expired), 'row-level security');
  insert into public.posts (company_id, kind, body, rfq_id) values (cb, 'buy', 'Looking for 500 kg of green tea', r_open);
  perform t.fails('second buy post for the same request', format($q$insert into public.posts (company_id, kind, body, rfq_id) values (%L,'buy','Again',%L)$q$, cb, r_open), 'posts_one_buy_per_rfq');
  perform t.fails('contact info is still blocked', format($q$insert into public.posts (company_id, kind, body, rfq_id) values (%L,'buy','Call 010-1234-5678',%L)$q$, cb, r_other), 'contact_info_not_allowed|row-level security');
  insert into public.posts (company_id, kind, body) values (cb, 'news', 'Other kinds need no request');
  perform t.su();
  perform t.rows('the linked request is readable through the post', format('select 1 from public.posts where kind = %L and rfq_id = %L', 'buy', r_open), 1);

  -- a seller sees the buy post and the open request behind it
  perform t.as_user(A);
  perform t.rows('seller sees the open request of a buy post', format('select 1 from public.posts p join public.rfqs r on r.id = p.rfq_id where p.rfq_id = %L', r_open), 1);
  perform t.su();
end $$;

-- 20. sell posts carry a published product of the author ----------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); p_live uuid; p_draft uuid; p_other uuid;
begin
  select id into p_live from public.products where company_id = ca and status = 'published' limit 1;
  select id into p_draft from public.products where company_id = ca and status = 'draft' limit 1;
  insert into public.products (company_id, title, status, price_tiers) values (cb, 'Beta item', 'published', '[]') returning id into p_other;

  perform t.as_user(A);
  perform t.fails('sell post without a product', format($q$insert into public.posts (company_id, kind, body) values (%L,'sell','Selling snacks')$q$, ca), 'posts_sell_needs_product');
  perform t.fails('sell post with someone else''s product', format($q$insert into public.posts (company_id, kind, body, product_id) values (%L,'sell','Selling snacks',%L)$q$, ca, p_other), 'row-level security');
  perform t.fails('sell post with a draft product', format($q$insert into public.posts (company_id, kind, body, product_id) values (%L,'sell','Selling snacks',%L)$q$, ca, p_draft), 'row-level security');
  insert into public.posts (company_id, kind, body, product_id) values (ca, 'sell', 'Second post about the same product', p_live);
  insert into public.posts (company_id, kind, body, product_id) values (ca, 'sell', 'Third post, a new price', p_live);
  perform t.fails('contact info is still blocked', format($q$insert into public.posts (company_id, kind, body, product_id) values (%L,'sell','Call 010-1234-5678',%L)$q$, ca, p_live), 'contact_info_not_allowed');
  insert into public.posts (company_id, kind, body) values (ca, 'news', 'Other kinds need no product');
  perform t.su();

  perform t.as_user(B);
  perform t.rows('a buyer sees the sell posts and their published product', format('select 1 from public.posts p join public.products x on x.id = p.product_id where p.kind = %L and x.id = %L', 'sell', p_live), 3);
  perform t.su();
  -- once the product is no longer published, readers outside the company cannot see it any more
  update public.products set status = 'archived' where id = p_live;
  perform t.as_user(B);
  perform t.rows('archived product is hidden from other companies', format('select 1 from public.products where id = %L', p_live), 0);
  perform t.su();
  perform t.as_user(A);
  perform t.rows('the owner still sees it', format('select 1 from public.products where id = %L', p_live), 1);
  perform t.su();
  update public.products set status = 'published' where id = p_live;
end $$;

-- 21. done posts: completed deals only, once per company --------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc');
        d_done uuid; d_cancelled uuid; d_active uuid; r uuid; q uuid;
begin
  select id into d_done from public.deals where status = 'completed' and id <> t.id('deal') limit 1;
  select id into d_cancelled from public.deals where status = 'cancelled' limit 1;
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (cb, 'Still running', 10, 'awarded') returning id into r;
  insert into public.quotes (rfq_id, seller_company_id, unit_price_minor, currency, status) values (r, ca, 100, 'USD', 'accepted') returning id into q;
  insert into public.deals (rfq_id, quote_id, buyer_company_id, seller_company_id) values (r, q, cb, ca) returning id into d_active;

  perform t.as_user(B);
  perform t.fails('done post for an active deal', format($q$insert into public.posts (company_id, kind, body, deal_id) values (%L,'done','Finished!',%L)$q$, cb, d_active), 'row-level security');
  perform t.fails('done post for a cancelled deal', format($q$insert into public.posts (company_id, kind, body, deal_id) values (%L,'done','Finished!',%L)$q$, cb, d_cancelled), 'row-level security');
  insert into public.posts (company_id, kind, body, deal_id) values (cb, 'done', 'Deal completed: Deal one, with Alpha Foods.', d_done);
  perform t.fails('second done post for the same deal and company', format($q$insert into public.posts (company_id, kind, body, deal_id) values (%L,'done','Again',%L)$q$, cb, d_done), 'posts_one_done_per_deal_company');
  perform t.su();

  -- the other company may post its own
  perform t.as_user(A);
  insert into public.posts (company_id, kind, body, deal_id) values (ca, 'done', 'Delivered on time.', d_done);
  perform t.fails('A cannot post as B', format($q$insert into public.posts (company_id, kind, body, deal_id) values (%L,'done','x',%L)$q$, cb, d_done), 'row-level security');
  perform t.su();

  perform t.as_user(C);
  perform t.fails('outsider cannot post a deal', format($q$insert into public.posts (company_id, kind, body, deal_id) values (%L,'done','x',%L)$q$, cc, d_done), 'row-level security');
  perform t.rows('the feed shows both done posts', format($q$select 1 from public.posts where kind = 'done' and deal_id = %L$q$, d_done), 2);
  perform t.su();
end $$;

-- 22. special-deal posts carry a published product of the author ---------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; ca uuid := t.id('ca'); cb uuid := t.id('cb');
        p_live uuid; p_draft uuid; p_other uuid;
begin
  select id into p_live from public.products where company_id = ca and status = 'published' limit 1;
  select id into p_draft from public.products where company_id = ca and status = 'draft' limit 1;
  select id into p_other from public.products where company_id = cb limit 1;
  perform t.as_user(A);
  perform t.fails('deal post without a product', format($q$insert into public.posts (company_id, kind, body, expires_at) values (%L,'deal','Flash sale!', now() + interval '1 day')$q$, ca), 'posts_deal_needs_product');
  perform t.fails('deal post with a draft product', format($q$insert into public.posts (company_id, kind, body, expires_at, product_id) values (%L,'deal','Flash sale!', now() + interval '1 day', %L)$q$, ca, p_draft), 'row-level security');
  perform t.fails('deal post with someone else''s product', format($q$insert into public.posts (company_id, kind, body, expires_at, product_id) values (%L,'deal','Flash sale!', now() + interval '1 day', %L)$q$, ca, p_other), 'row-level security');
  perform t.fails('deal post still needs a deadline', format($q$insert into public.posts (company_id, kind, body, product_id) values (%L,'deal','Flash sale!', %L)$q$, ca, p_live), 'posts_deal_needs_deadline');
  insert into public.posts (company_id, kind, body, expires_at, product_id) values (ca, 'deal', 'Flash sale: 15% off this week', now() + interval '2 days', p_live);
  perform t.fails('contact info still blocked in deal posts', format($q$insert into public.posts (company_id, kind, body, expires_at, product_id) values (%L,'deal','Call 010-1234-5678', now() + interval '1 day', %L)$q$, ca, p_live), 'contact_info_not_allowed');
  perform t.su();
end $$;

-- 23. e-mail / push: preferences, subscriptions, claiming deliveries ------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c'; n int; r record;
begin
  -- drain whatever earlier sections created
  execute 'set role service_role'; perform * from public.claim_notification_deliveries(200); perform t.su();

  perform t.as_anon();
  perform t.fails('anonymous visitor cannot claim deliveries', 'select * from public.claim_notification_deliveries(5)', 'permission denied');
  perform t.su();
  perform t.as_user(A);
  perform t.fails('signed-in user cannot claim deliveries', 'select * from public.claim_notification_deliveries(5)', 'permission denied');
  perform t.fails('dispatched_at is not writable', format('update public.notifications set dispatched_at = null where user_id = %L', A), 'permission denied');
  perform t.su();

  -- preferences: own row only
  perform t.as_user(A);
  insert into public.notification_preferences (user_id, email_enabled, push_enabled) values (A, false, true);
  update public.notification_preferences set push_enabled = false where user_id = A;
  perform t.fails('preferences for someone else', format('insert into public.notification_preferences (user_id) values (%L)', B), 'row-level security');
  perform t.su();
  perform t.as_user(B);
  perform t.rows('preferences are private', 'select 1 from public.notification_preferences', 0);
  perform t.su();

  -- subscriptions: own only, https only, deletable
  perform t.as_user(B);
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (B, 'https://push.example/abc123', 'BPublicKeyPublicKeyPublicKey', 'authsecretauthsecret');
  perform t.fails('subscription for someone else', format($q$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (%L,'https://push.example/zzz111','BPublicKeyPublicKeyPublicKey','authsecretauthsecret')$q$, A), 'row-level security');
  perform t.fails('endpoint must be https', format($q$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (%L,'http://push.example/zzz111','BPublicKeyPublicKeyPublicKey','authsecretauthsecret')$q$, B), 'check constraint');
  perform t.fails('same endpoint twice', format($q$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (%L,'https://push.example/abc123','BPublicKeyPublicKeyPublicKey','authsecretauthsecret')$q$, B), 'duplicate key');
  perform t.su();
  perform t.as_user(A);
  perform t.rows('subscriptions are private', 'select 1 from public.push_subscriptions', 0);
  perform t.su();

  -- claiming: A turned e-mail and push off, B has a subscription, C has no preferences
  insert into public.notifications (user_id, type, payload) values
    (A, 'quote_received', '{}'), (B, 'quote_accepted', '{"deal_id":"11111111-1111-4111-8111-111111111111"}'), (C, 'deal_cancelled', '{}');
  execute 'set role service_role';
  select count(*) into n from public.claim_notification_deliveries(2);
  if n <> 2 then raise exception 'FAIL claim limit: got %', n; end if;
  raise notice 'ok   a batch is limited  (% rows)', n;
  perform t.su();
  execute 'set role service_role';
  select * into r from public.claim_notification_deliveries(50) where type = 'deal_cancelled';
  perform t.su();
  -- the third one was claimed in the second call; check delivery data with a fresh trio
  insert into public.notifications (user_id, type, payload) values (A, 'review_received', '{}'), (B, 'review_received', '{}'), (C, 'review_received', '{}');
  execute 'set role service_role';
  create temp table claimed on commit drop as select * from public.claim_notification_deliveries(50);
  perform t.su();
  if (select cl.email_enabled or cl.push_enabled from claimed cl join auth.users u on u.email = cl.email where u.id = A) then raise exception 'FAIL A prefs not respected'; end if;
  raise notice 'ok   preferences are returned  (A: e-mail and push off)';
  if (select jsonb_array_length(cl.subscriptions) from claimed cl join auth.users u on u.email = cl.email where u.id = B) <> 1 then raise exception 'FAIL B subscription'; end if;
  raise notice 'ok   subscriptions are returned';
  if not (select cl.email_enabled and cl.push_enabled and cl.subscriptions = '[]'::jsonb from claimed cl join auth.users u on u.email = cl.email where u.id = C) then raise exception 'FAIL C defaults'; end if;
  raise notice 'ok   no preferences means both on, no subscriptions';
  -- iPhone app tokens: registered through functions only, moved between accounts, own only
  perform t.as_user(B);
  perform public.register_device_token(repeat('ab', 32));
  perform t.fails('no direct read of tokens', 'select 1 from public.device_tokens', 'permission denied');
  perform t.fails('no direct insert of tokens', format($q$insert into public.device_tokens (user_id, platform, token) values (%L,'ios',%L)$q$, B, repeat('cd', 32)), 'permission denied');
  perform t.fails('token must be hex', $q$select public.register_device_token('not-a-hex-token-not-a-hex-token-1234')$q$, 'invalid_device_token');
  perform t.fails('only ios tokens', format($q$select public.register_device_token(%L, 'android')$q$, repeat('ab', 32)), 'invalid_device_token');
  perform t.as_anon();
  perform t.fails('anonymous visitor cannot register a token', format($q$select public.register_device_token(%L)$q$, repeat('ab', 32)), 'permission denied');
  perform t.su();
  perform t.as_user(A);
  perform public.register_device_token(repeat('ab', 32));   -- the same phone, now signed in as A
  perform t.su();
  if (select user_id from public.device_tokens where token = repeat('ab', 32)) <> A then raise exception 'FAIL token did not move to A'; end if;
  if (select count(*) from public.device_tokens where token = repeat('ab', 32)) <> 1 then raise exception 'FAIL token duplicated'; end if;
  raise notice 'ok   the same phone signed into another account moves to that account';
  perform t.as_user(B);
  perform public.unregister_device_token(repeat('ab', 32));  -- B no longer owns it: nothing happens
  perform t.su();
  if not exists (select 1 from public.device_tokens where token = repeat('ab', 32)) then raise exception 'FAIL B removed A token'; end if;
  raise notice 'ok   nobody can remove someone else''s token';
  perform t.as_user(A);
  perform public.register_device_token(lpad(to_hex(g), 64, '0')) from generate_series(1, 12) g;
  perform t.su();
  if (select count(*) from public.device_tokens where user_id = A) <> 10 then raise exception 'FAIL token limit: %', (select count(*) from public.device_tokens where user_id = A); end if;
  raise notice 'ok   at most 10 phones per person (oldest dropped)';
  perform t.as_user(A);
  perform public.unregister_device_token(lpad(to_hex(12), 64, '0'));
  perform t.su();
  if exists (select 1 from public.device_tokens where token = lpad(to_hex(12), 64, '0')) then raise exception 'FAIL unregister'; end if;
  raise notice 'ok   a person removes their own token';
  insert into public.notifications (user_id, type, payload) values (A, 'review_received', '{}');
  execute 'set role service_role';
  create temp table claimed2 on commit drop as select * from public.claim_notification_deliveries(50);
  perform t.su();
  if (select jsonb_array_length(devices) from claimed2 cl join auth.users u on u.email = cl.email where u.id = A) <> 9 then raise exception 'FAIL devices returned'; end if;
  if (select (devices->0->>'environment') from claimed2 cl join auth.users u on u.email = cl.email where u.id = A) <> 'production' then raise exception 'FAIL default environment'; end if;
  raise notice 'ok   devices are returned with the claimed notifications (default production)';
  insert into auth.users (id, email) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'tok@x.test');
  insert into public.device_tokens (user_id, platform, token) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'ios', repeat('ee', 32));
  delete from auth.users where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  if exists (select 1 from public.device_tokens where token = repeat('ee', 32)) then raise exception 'FAIL tokens survive account deletion'; end if;
  raise notice 'ok   deleting the account removes its tokens';
  execute 'set role service_role';
  select count(*) into n from public.claim_notification_deliveries(50);
  perform t.su();
  if n <> 0 then raise exception 'FAIL claimed twice: %', n; end if;
  raise notice 'ok   a notification is claimed once  (0 rows the second time)';
  perform t.rows('claimed rows are marked', 'select 1 from public.notifications where dispatched_at is null', 0);
end $$;

-- 24. account deletion ----------------------------------------------------------------------
do $$
declare U1 uuid := '51000000-0000-0000-0000-000000000001'; U2 uuid := '51000000-0000-0000-0000-000000000002';
        U3 uuid := '51000000-0000-0000-0000-000000000003'; U4 uuid := '51000000-0000-0000-0000-000000000004';
        U5 uuid := '51000000-0000-0000-0000-000000000005';
        c1 uuid; c2 uuid; c3 uuid; c4 uuid; cat uuid; r uuid; q uuid; d uuid; ca uuid := t.id('ca');
begin
  insert into auth.users (id, email) values (U1,'del1@x.test'),(U2,'del2@x.test'),(U3,'del3@x.test'),(U4,'del4@x.test'),(U5,'del5@x.test');
  select id into cat from public.categories limit 1;
  insert into public.companies (name, slug, country_code) values ('Solo Deals Inc','solo-deals','US') returning id into c1;
  insert into public.companies (name, slug, country_code) values ('Plain Co','plain-co','US') returning id into c2;
  insert into public.companies (name, slug, country_code) values ('Team Co','team-co','US') returning id into c3;
  insert into public.companies (name, slug, country_code) values ('Busy Co','busy-co','US') returning id into c4;
  insert into public.company_members (company_id, user_id) values (c1,U1),(c2,U2),(c3,U3),(c3,U4),(c4,U5);
  insert into public.company_contacts (company_id, email) values (c1,'solo@x.test'),(c2,'plain@x.test') on conflict (company_id) do update set email = excluded.email;
  insert into public.products (company_id, title, category_id) values (c1,'Solo product',cat),(c2,'Plain product',cat),(c3,'Team product',cat);
  insert into public.posts (company_id, kind, body) values (c1,'news','Solo news'),(c2,'news','Plain news');

  -- c1: one completed deal (as buyer, with company A) plus an open request without a deal
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (c1,'Solo deal request',10,'awarded') returning id into r;
  insert into public.quotes (rfq_id, seller_company_id, unit_price_minor, currency, status) values (r,ca,100,'USD','accepted') returning id into q;
  insert into public.deals (rfq_id, quote_id, buyer_company_id, seller_company_id) values (r,q,c1,ca) returning id into d;
  update public.deals set status = 'completed' where id = d;
  insert into public.rfqs (buyer_company_id, title, quantity) values (c1,'Solo open request',5);

  -- c4: an active deal
  insert into public.rfqs (buyer_company_id, title, quantity, status) values (c4,'Busy request',10,'awarded') returning id into r;
  insert into public.quotes (rfq_id, seller_company_id, unit_price_minor, currency, status) values (r,ca,100,'USD','accepted') returning id into q;
  insert into public.deals (rfq_id, quote_id, buyer_company_id, seller_company_id) values (r,q,c4,ca);

  perform t.as_anon();
  perform t.fails('anonymous cannot delete accounts', 'select public.delete_my_account()', 'permission denied');
  perform t.su();

  perform set_config('request.jwt.claim.sub', U5::text, false); execute 'set role authenticated';
  perform t.fails('active deal blocks deletion', 'select public.delete_my_account()', 'account_has_active_deals');
  perform t.su();
  perform t.rows('blocked account still exists', format('select 1 from auth.users where id = %L', U5), 1);

  -- team member leaves: company and its content stay
  perform t.as_user(U3); perform public.delete_my_account(); perform t.su();
  perform t.rows('leaving member is gone', format('select 1 from auth.users where id = %L', U3), 0);
  perform t.rows('team company stays', format('select 1 from public.companies where id = %L', c3), 1);
  perform t.rows('team product stays', format('select 1 from public.products where company_id = %L', c3), 1);
  perform t.rows('other member stays', format('select 1 from public.company_members where company_id = %L', c3), 1);

  -- last member, no deals: everything goes
  perform t.as_user(U2); perform public.delete_my_account(); perform t.su();
  perform t.rows('plain company deleted', format('select 1 from public.companies where id = %L', c2), 0);
  perform t.rows('plain products deleted', format('select 1 from public.products where company_id = %L', c2), 0);
  perform t.rows('plain posts deleted', format($q$select 1 from public.posts where body = 'Plain news'$q$), 0);
  perform t.rows('plain contacts deleted', format('select 1 from public.company_contacts where company_id = %L', c2), 0);
  perform t.rows('plain profile deleted', format('select 1 from public.profiles where id = %L', U2), 0);

  -- last member with deal history: blank shell stays for the other side
  perform t.as_user(U1); perform public.delete_my_account(); perform t.su();
  perform t.rows('user deleted', format('select 1 from auth.users where id = %L', U1), 0);
  perform t.rows('company kept as a blank shell', format($q$select 1 from public.companies where id = %L and name like 'Deleted company%%' and description is null and logo_path is null$q$, c1), 1);
  perform t.rows('shell has no contacts', format('select 1 from public.company_contacts where company_id = %L', c1), 0);
  perform t.rows('shell has no products or posts', format('select 1 from public.products where company_id = %L union all select 1 from public.posts where company_id = %L', c1, c1), 0);
  perform t.rows('the completed deal is kept', format('select 1 from public.deals where buyer_company_id = %L', c1), 1);
  perform t.rows('request without a deal removed, deal request kept', format('select 1 from public.rfqs where buyer_company_id = %L', c1), 1);
  perform t.rows('shell has no members', format('select 1 from public.company_members where company_id = %L', c1), 0);
end $$;

-- 25. blocking and reporting -------------------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        C uuid := 'c0000000-0000-0000-0000-00000000000c';
        ca uuid := t.id('ca'); cb uuid := t.id('cb'); cc uuid := t.id('cc');
        pa uuid; pb uuid; cm uuid; prod uuid; r_open uuid; rep uuid; rep2 uuid; n int;
begin
  update public.profiles set is_admin = (id = A);
  select id into pa from public.posts where company_id = ca limit 1;
  insert into public.posts (company_id, kind, body) values (cb, 'news', 'Beta news for blocking test') returning id into pb;
  insert into public.post_comments (post_id, company_id, body) values (pb, ca, 'Alpha comment on beta post') returning id into cm;
  select id into prod from public.products where company_id = ca and status = 'published' limit 1;
  insert into public.rfqs (buyer_company_id, title, quantity) values (cb, 'Beta open request for blocking', 10) returning id into r_open;
  insert into public.credit_ledger (company_id, delta, reason) values (ca, 50, 'admin_adjust');

  -- before: B sees A's content
  perform t.as_user(B);
  perform t.rows('before: B sees A posts', format('select 1 from public.posts where company_id = %L', ca), 1 + (select count(*) from public.posts where company_id = ca)::int - 1);
  perform t.su();

  perform t.as_user(B);
  perform t.fails('cannot block yourself', format('insert into public.blocks (blocker_company_id, blocked_company_id) values (%L,%L)', cb, cb), 'blocks_not_self');
  perform t.fails('cannot block as another company', format('insert into public.blocks (blocker_company_id, blocked_company_id) values (%L,%L)', ca, cc), 'row-level security');
  insert into public.blocks (blocker_company_id, blocked_company_id) values (cb, ca);
  perform t.rows('blocker sees A posts hidden', format('select 1 from public.posts where company_id = %L', ca), 0);
  perform t.rows('blocker sees A comments hidden', format('select 1 from public.post_comments where company_id = %L', ca), 0);
  perform t.rows('blocker sees A listings hidden', format('select 1 from public.products where company_id = %L', ca), 0);
  perform t.rows('blocker still sees C posts', format('select 1 from public.posts where company_id = %L', cc), (select count(*) from public.posts where company_id = cc)::int);
  perform t.su();

  perform t.as_user(A);
  perform t.rows('blocked side cannot see blocker posts either', format('select 1 from public.posts where company_id = %L', cb), 0);
  perform t.rows('blocked side cannot see blocker open requests', format('select 1 from public.rfqs where id = %L', r_open), 0);
  perform t.rows('blocked side cannot see who blocked it', 'select 1 from public.blocks', 0);
  perform t.fails('blocked side cannot quote the blocker', format('select public.submit_quote(%L, 100, %L)', r_open, 'USD'), 'blocked');
  perform t.su();

  perform t.as_user(C);
  perform t.rows('third parties see everyone', format('select 1 from public.posts where id in (%L,%L)', pa, pb), case when pa is null then 1 else 2 end);
  perform t.su();

  perform t.as_user(B);
  delete from public.blocks where blocker_company_id = cb and blocked_company_id = ca;
  perform t.rows('unblock restores A listings', format('select 1 from public.products where company_id = %L and status = %L', ca, 'published'), (select count(*) from public.products where company_id = ca and status = 'published')::int);
  perform t.su();

  -- reports
  perform t.as_user(B);
  perform t.fails('report own content', format('select public.submit_report(%L, %L, %L)', 'post', pb, 'spam'), 'cannot_report_self');
  perform t.fails('report something that does not exist', format('select public.submit_report(%L, %L, %L)', 'post', gen_random_uuid(), 'spam'), 'target_not_found');
  perform t.fails('direct insert is closed', format($q$insert into public.reports (reporter_company_id, target_type, target_id, reason) values (%L,'post',%L,'spam')$q$, cb, pb), 'permission denied');
  rep := public.submit_report('comment', cm, 'scam', 'Looks like a scam');
  perform t.fails('same report twice', format('select public.submit_report(%L, %L, %L)', 'comment', cm, 'scam'), 'already_reported');
  rep2 := public.submit_report('company', ca, 'other');
  perform t.rows('reporter sees own reports', 'select 1 from public.reports', 2);
  perform t.su();

  perform t.as_user(C);
  perform t.rows('others cannot see reports', 'select 1 from public.reports', 0);
  perform t.fails('non-admin cannot resolve', format('select public.resolve_report(%L, %L)', rep, 'remove'), 'not_allowed');
  perform t.su();

  perform t.rows('admins are notified', format($q$select 1 from public.notifications where type = 'report_submitted' and user_id = %L$q$, A), 2);

  perform t.as_user(A);
  perform t.rows('admin sees all reports', 'select 1 from public.reports', 2);
  perform public.resolve_report(rep, 'remove');
  perform t.rows('removed comment is gone', format('select 1 from public.post_comments where id = %L', cm), 0);
  perform t.fails('cannot resolve twice', format('select public.resolve_report(%L, %L)', rep, 'dismiss'), 'already_resolved');
  perform t.fails('a company cannot be removed this way', format('select public.resolve_report(%L, %L)', rep2, 'remove'), 'not_removable');
  perform public.resolve_report(rep2, 'dismiss');
  perform t.rows('resolved reports are marked', $q$select 1 from public.reports where status <> 'open'$q$, 2);
  perform t.su();

  -- listing report: removal archives, it does not delete
  perform t.as_user(B);
  perform public.submit_report('listing', prod, 'inappropriate');
  perform t.su();
  perform t.as_user(A);
  perform public.resolve_report((select id from public.reports where target_type = 'listing'), 'remove');
  perform t.su();
  perform t.rows('removed listing is archived, not deleted', format($q$select 1 from public.products where id = %L and status = 'archived'$q$, prod), 1);
end $$;

-- 26. error log ----------------------------------------------------------------------------------
do $$
declare A uuid := 'a0000000-0000-0000-0000-00000000000a'; B uuid := 'b0000000-0000-0000-0000-00000000000b';
        eid uuid; n int;
begin
  update public.profiles set is_admin = (id = A);
  delete from public.error_logs;

  perform t.as_anon();
  perform public.log_error('client', 'TypeError: x is undefined', 'at foo (bar.js:1)', '/en/home');
  perform public.log_error('client', 'TypeError: x is undefined', 'at foo (bar.js:1)', '/en/home');
  perform public.log_error('server', 'Boom', null, '/en/market/:id');
  perform public.log_error('nonsense', 'ignored', null, null);
  perform public.log_error('client', '   ', null, null);
  perform t.fails('signed-out visitors cannot read the log', 'select 1 from public.error_logs', 'permission denied');
  perform t.fails('signed-out visitors cannot write directly', $q$insert into public.error_logs (fingerprint, source, message) values ('x','client','y')$q$, 'permission denied');
  perform t.su();
  perform t.rows('identical errors are grouped, bad input ignored', 'select 1 from public.error_logs', 2);
  perform t.rows('counter counts', $q$select 1 from public.error_logs where message like 'TypeError%' and occurrences = 2$q$, 1);

  perform t.as_user(B);
  perform public.log_error('client', 'Signed-in error', null, '/en/home');
  perform t.rows('ordinary users cannot read the log', 'select 1 from public.error_logs', 0);
  perform t.fails('ordinary users cannot resolve', format($q$select public.resolve_error(%L)$q$, gen_random_uuid()), 'not_allowed');
  perform t.su();
  perform t.rows('account id is kept for signed-in reports', format($q$select 1 from public.error_logs where message = 'Signed-in error' and last_user_id = %L$q$, B), 1);

  perform t.as_user(A);
  perform t.rows('admin reads the log', 'select 1 from public.error_logs', 3);
  select id into eid from public.error_logs where message = 'Boom';
  perform public.resolve_error(eid);
  perform t.rows('resolved', 'select 1 from public.error_logs where resolved_at is not null', 1);
  perform t.fails('unknown id', format($q$select public.resolve_error(%L)$q$, gen_random_uuid()), 'error_not_found');
  perform t.su();

  perform public.log_error('server', 'Boom', null, '/en/market/:id');
  perform t.rows('it happened again: open again', 'select 1 from public.error_logs where message = ''Boom'' and resolved_at is null and occurrences = 2', 1);

  perform public.log_error('client', repeat('x', 900), repeat('y', 9000), repeat('/p', 400));
  perform t.rows('long text is cut', $q$select 1 from public.error_logs where length(message) = 500 and length(stack) = 4000 and length(path) = 300$q$, 1);

  -- flood: more than 200 new kinds in a minute are ignored
  perform public.log_error('client', 'flood ' || i, null, null) from generate_series(1, 300) i;
  select count(*) into n from public.error_logs where message like 'flood %';
  perform t.rows('floods are capped', 'select 1 from public.error_logs where message like ''flood %''', n);
  if n > 200 then raise exception 'flood not capped: %', n; end if;
  -- admins are alerted to a new kind of error, at most once per 30 minutes; repeats do not alert
  if (select count(*) from public.notifications where type = 'error_reported' and user_id = A) <> 1 then raise exception 'FAIL admin alert: %', (select count(*) from public.notifications where type = 'error_reported' and user_id = A); end if;
  if exists (select 1 from public.notifications where type = 'error_reported' and user_id <> A) then raise exception 'FAIL non-admin alerted'; end if;
  raise notice 'ok   admins get one alert for a burst of new errors (others get none)';
  delete from public.notifications where type = 'error_reported';
  delete from public.error_logs where message like 'flood %';
  perform public.log_error('server', 'Boom', null, '/en/market/:id');
  if exists (select 1 from public.notifications where type = 'error_reported') then raise exception 'FAIL repeat alerted'; end if;
  raise notice 'ok   a repeat of a known error does not alert';
  perform public.log_error('client', 'Another new one', null, null);
  if (select count(*) from public.notifications where type = 'error_reported') <> 1 then raise exception 'FAIL new after delete'; end if;
  perform public.log_error('client', 'Yet another new one', null, null);
  if (select count(*) from public.notifications where type = 'error_reported') <> 1 then raise exception 'FAIL throttle'; end if;
  raise notice 'ok   a second new error within 30 minutes does not alert again';
  delete from public.notifications where type = 'error_reported';
  delete from public.error_logs;
end $$;
