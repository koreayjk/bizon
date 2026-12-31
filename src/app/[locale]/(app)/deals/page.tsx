import { getTranslations } from "next-intl/server";
import { RfqCard } from "@/components/rfq-card";
import { buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { RFQ_SELECT, RFQ_TABS, type Rfq, type RfqTab } from "@/lib/rfq";
import { currentTime } from "@/lib/time";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = await getTranslations("deals");
  const { tab: tabParam } = await searchParams;
  const tab: RfqTab = (RFQ_TABS as readonly string[]).includes(tabParam ?? "") ? (tabParam as RfqTab) : "sent";
  const { supabase, company } = await getAppContext();
  const now = currentTime();

  let query = supabase.from("rfqs").select(RFQ_SELECT).order("created_at", { ascending: false }).limit(50);
  if (tab === "sent") {
    query = query.eq("buyer_company_id", company.id);
  } else {
    query = query
      .eq("status", "open")
      .neq("buyer_company_id", company.id)
      .or(`expires_at.is.null,expires_at.gt.${new Date(now).toISOString()}`);
  }
  const { data } = await query;
  const rfqs = (data ?? []) as unknown as Rfq[];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
        <Link href="/deals/new" className={`${buttonClass("primary")} shrink-0 whitespace-nowrap`}>
          {t("newRequest")}
        </Link>
      </div>

      <nav className="flex gap-2" aria-label={t("title")}>
        {RFQ_TABS.map((k) => (
          <Link
            key={k}
            href={`/deals?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={buttonClass(tab === k ? "primary" : "secondary")}
          >
            {t(k === "sent" ? "tabSent" : "tabOpen")}
          </Link>
        ))}
      </nav>

      {rfqs.length === 0 ? (
        <Card className="text-center text-muted">{t(`empty.${tab}`)}</Card>
      ) : (
        <div className="space-y-3">
          {rfqs.map((r) => (
            <RfqCard key={r.id} rfq={r} now={now} showBuyer={tab === "open"} />
          ))}
        </div>
      )}
    </div>
  );
}
