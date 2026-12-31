import { useLocale, useTranslations } from "next-intl";
import { KIND_TONE } from "@/components/listing-card";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/money";
import type { Deal } from "@/lib/quote";

export function DealCard({ deal, myCompanyId }: { deal: Deal; myCompanyId: string }) {
  const t = useTranslations("deals");
  const tm = useTranslations("market");
  const locale = useLocale();
  const other = deal.buyer_company_id === myCompanyId ? deal.seller : deal.buyer;
  return (
    <Link href={`/deals/deal/${deal.id}`} className="block">
      <Card className="space-y-1.5 p-4 transition-colors hover:bg-brand-50">
        <div className="flex items-center gap-2">
          {deal.rfq && <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${KIND_TONE[deal.rfq.kind]}`}>{tm(`kinds.${deal.rfq.kind}`)}</span>}
          <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${deal.status === "cancelled" ? "bg-brand-100 text-brand-700" : deal.status === "completed" ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}>{t(`deal.status.${deal.status}`)}</span>
        </div>
        <p className="line-clamp-2 font-medium text-ink">{deal.rfq?.title}</p>
        {deal.quote && <p className="text-sm text-muted">{formatMoney(deal.quote.unit_price_minor, deal.quote.currency, locale)}</p>}
        {other && <p className="text-sm font-medium text-brand-900">{other.name}</p>}
      </Card>
    </Link>
  );
}
