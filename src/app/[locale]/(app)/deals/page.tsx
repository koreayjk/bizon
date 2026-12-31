import { getTranslations } from "next-intl/server";
import { DealCard } from "@/components/deal-card";
import { QuoteCard } from "@/components/quote-card";
import { RfqCard } from "@/components/rfq-card";
import { buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { DEAL_SELECT, QUOTE_SELECT, type Deal, type Quote } from "@/lib/quote";
import { RFQ_SELECT, RFQ_TABS, type Rfq, type RfqTab } from "@/lib/rfq";
import { currentTime } from "@/lib/time";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = await getTranslations("deals");
  const { tab: tabParam } = await searchParams;
  const tab: RfqTab = (RFQ_TABS as readonly string[]).includes(tabParam ?? "") ? (tabParam as RfqTab) : "sent";
  const { supabase, company } = await getAppContext();
  const now = currentTime();

  let rfqs: Rfq[] = [];
  let quotes: Quote[] = [];
  let deals: Deal[] = [];
  if (tab === "sent" || tab === "open") {
    let query = supabase.from("rfqs").select(RFQ_SELECT).order("created_at", { ascending: false }).limit(50);
    if (tab === "sent") {
      query = query.eq("buyer_company_id", company.id);
    } else {
      query = query
        .eq("status", "open")
        .neq("buyer_company_id", company.id)
        .or(`expires_at.is.null,expires_at.gt.${new Date(now).toISOString()}`);
    }
    rfqs = ((await query).data ?? []) as unknown as Rfq[];
  } else if (tab === "quoted") {
    const { data } = await supabase.from("quotes").select(QUOTE_SELECT).eq("seller_company_id", company.id).order("created_at", { ascending: false }).limit(50);
    quotes = (data ?? []) as unknown as Quote[];
  } else {
    const { data } = await supabase.from("deals").select(DEAL_SELECT).order("accepted_at", { ascending: false }).limit(50);
    deals = (data ?? []) as unknown as Deal[];
  }
  const count = rfqs.length + quotes.length + deals.length;
  const tabLabel = { sent: "tabSent", open: "tabOpen", quoted: "tabQuoted", deals: "tabDeals" } as const;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
        <Link href="/deals/new" className={`${buttonClass("primary")} shrink-0 whitespace-nowrap`}>
          {t("newRequest")}
        </Link>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label={t("title")}>
        {RFQ_TABS.map((k) => (
          <Link
            key={k}
            href={`/deals?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={buttonClass(tab === k ? "primary" : "secondary")}
          >
            {t(tabLabel[k])}
          </Link>
        ))}
      </nav>

      {count === 0 ? (
        <Card className="text-center text-muted">{t(`empty.${tab}`)}</Card>
      ) : (
        <div className="space-y-3">
          {rfqs.map((r) => (
            <RfqCard key={r.id} rfq={r} now={now} showBuyer={tab === "open"} />
          ))}
          {quotes.map((q) => (
            <Link key={q.id} href={`/deals/${q.rfq_id}`} className="block">
              <p className="mb-1 line-clamp-1 px-1 text-sm font-medium text-ink">{q.rfq?.title}</p>
              <QuoteCard quote={q} showSeller={false} />
            </Link>
          ))}
          {deals.map((d) => (
            <DealCard key={d.id} deal={d} myCompanyId={company.id} />
          ))}
        </div>
      )}
    </div>
  );
}
