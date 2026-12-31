import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { KIND_TONE } from "@/components/listing-card";
import { displayStatus } from "@/components/rfq-card";
import { AcceptQuoteButton } from "@/components/accept-quote-button";
import { QuoteCard } from "@/components/quote-card";
import { QuoteForm } from "@/components/quote-form";
import { buttonClass, Button, Card } from "@/components/ui";
import { settingDefaults } from "@config/defaults";
import { QUOTE_SELECT, type Quote } from "@/lib/quote";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { formatMoney } from "@/lib/money";
import { RFQ_SELECT, type Rfq } from "@/lib/rfq";
import { currentTime } from "@/lib/time";
import { setRfqStatusAction } from "../actions";

export default async function RfqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("deals");
  const tm = await getTranslations("market");
  const { supabase, company, locale } = await getAppContext();
  const now = currentTime();

  const { data } = await supabase.from("rfqs").select(RFQ_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound(); // RLS hides closed requests of other companies
  const r = data as unknown as Rfq;
  const mine = r.buyer_company_id === company.id;
  const status = displayStatus(r, now);
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const fmtDate = (d: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d));
  const country = (c: string) => names.of(c) ?? c;
  const facts = [
    r.quantity ? t("qty", { qty: `${r.quantity.toLocaleString(locale)}${r.unit ? ` ${r.unit}` : ""}` }) : null,
    r.target_unit_price_minor !== null ? t("target", { price: formatMoney(r.target_unit_price_minor, r.currency, locale) }) : null,
    r.needed_by ? t("neededBy", { date: fmtDate(r.needed_by) }) : null,
    r.expires_at && status === "open" ? t("validUntil", { date: fmtDate(r.expires_at) }) : null,
  ].filter(Boolean) as string[];
  const open = r.status === "open" && !(r.expires_at && new Date(r.expires_at).getTime() <= now);

  // Buyer: every quote on the request (price order). Seller: only their own quote (RLS).
  const { data: qdata } = mine
    ? await supabase.from("quotes").select(QUOTE_SELECT).eq("rfq_id", r.id).order("unit_price_minor", { ascending: true })
    : await supabase.from("quotes").select(QUOTE_SELECT).eq("rfq_id", r.id).eq("seller_company_id", company.id);
  const quotes = (qdata ?? []) as unknown as Quote[];
  const myQuote = mine ? null : (quotes[0] ?? null);
  const { data: deal } = await supabase.from("deals").select("id").eq("rfq_id", r.id).maybeSingle();
  const { data: feedPost } = mine && open ? await supabase.from("posts").select("id").eq("kind", "buy").eq("rfq_id", r.id).maybeSingle() : { data: null };

  let cost: number = settingDefaults["credits.quote_cost"];
  let balance = 0;
  if (!mine && open && !myQuote) {
    const [{ data: setting }, { data: bal }] = await Promise.all([
      supabase.from("app_settings").select("value").eq("key", "credits.quote_cost").maybeSingle(),
      supabase.rpc("credit_balance", { p_company_id: company.id }),
    ]);
    if (typeof setting?.value === "number") cost = setting.value;
    balance = typeof bal === "number" ? bal : 0;
  }
  const ship = [r.ship_to_city, r.ship_to_country ? country(r.ship_to_country) : null].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/deals" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${KIND_TONE[r.kind]}`}>{tm(`kinds.${r.kind}`)}</span>
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${status === "open" ? "bg-green-100 text-green-800" : "bg-brand-100 text-brand-700"}`}>
            {t(`status.${status}`)}
          </span>
          {r.category && <span className="text-sm text-muted">{locale === "ko" ? r.category.name_ko : r.category.name_en}</span>}
        </div>
        <h1 className="text-2xl font-semibold text-brand-900">{r.title}</h1>
      </div>

      {facts.length > 0 && (
        <Card>
          <ul className="space-y-1.5">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
            {ship && (
              <li>
                {t("shipTo")}: {ship}
              </li>
            )}
          </ul>
        </Card>
      )}

      {r.description && (
        <div className="space-y-1.5">
          <h2 className="font-semibold text-brand-900">{t("detail.details")}</h2>
          <p className="whitespace-pre-wrap break-words">{r.description}</p>
        </div>
      )}

      {r.product && (
        <p className="text-sm text-muted">
          {t("detail.about")}:{" "}
          <Link href={`/market/${r.product.id}`} className="text-brand-600 underline">
            {r.product.title}
          </Link>
        </p>
      )}

      {r.buyer && (
        <Card className="space-y-2">
          <h2 className="text-sm font-medium text-muted">{t("detail.buyer")}</h2>
          <p className="text-lg font-semibold text-brand-900">
            <Link href={`/company/${r.buyer.id}`} className="hover:underline">{r.buyer.name}</Link>
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted">{country(r.buyer.country_code)}</span>
            <VerificationBadge level={r.buyer.verification_level} />
            <SizeBadge tier={r.buyer.size_tier} />
          </div>
        </Card>
      )}

      {mine && open && (
        <Card className="space-y-2">
          {feedPost ? (
            <>
              <p className="text-sm text-muted">{t("detail.onFeed")}</p>
              <Link href="/home?kind=buy" className="inline-flex min-h-11 items-center text-brand-600 underline">
                {t("detail.viewOnFeed")}
              </Link>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">{t("detail.feedHint")}</p>
              <Link href={`/post/new?kind=buy&rfq=${r.id}`} className={buttonClass("secondary")}>
                {t("detail.postToFeed")}
              </Link>
            </>
          )}
        </Card>
      )}

      {mine && (r.status === "open" || r.status === "closed") && (
        <div className="flex flex-wrap gap-2">
          {r.status === "open" ? (
            <>
              <form action={setRfqStatusAction}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="closed" />
                <Button type="submit" variant="secondary">{t("detail.closeRequest")}</Button>
              </form>
              <form action={setRfqStatusAction}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="cancelled" />
                <Button type="submit" variant="ghost">{t("detail.cancelRequest")}</Button>
              </form>
            </>
          ) : (
            <form action={setRfqStatusAction}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="open" />
              <Button type="submit" variant="secondary">{t("detail.reopen")}</Button>
            </form>
          )}
        </div>
      )}

      {deal && (
        <Link href={`/deals/deal/${deal.id}`} className={`${buttonClass("primary")} w-full`}>
          {t("quote.viewDeal")}
        </Link>
      )}

      {mine ? (
        <section className="space-y-3">
          <h2 className="font-semibold text-brand-900">{t("quote.received", { n: quotes.length })}</h2>
          {quotes.length === 0 ? (
            <Card className="text-center text-muted">{t("quote.none")}</Card>
          ) : (
            quotes.map((q) => (
              <QuoteCard key={q.id} quote={q} showSeller>
                {r.status === "open" && q.status === "submitted" && <AcceptQuoteButton quoteId={q.id} />}
              </QuoteCard>
            ))
          )}
        </section>
      ) : myQuote ? (
        <section className="space-y-3">
          <h2 className="font-semibold text-brand-900">{t("quote.mine")}</h2>
          <QuoteCard quote={myQuote} showSeller={false} />
        </section>
      ) : open ? (
        <QuoteForm rfqId={r.id} currency={r.currency} cost={cost} balance={balance} />
      ) : (
        <p className="text-sm text-muted">{r.status === "awarded" ? t("quote.wonNote") : t("quote.closedNote")}</p>
      )}
    </div>
  );
}
