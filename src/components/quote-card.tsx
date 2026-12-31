import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/money";
import type { Quote } from "@/lib/quote";

const TONE: Record<Quote["status"], string> = {
  submitted: "bg-brand-100 text-brand-700",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-brand-100 text-brand-700",
  withdrawn: "bg-brand-100 text-brand-700",
};

export function QuoteCard({ quote, showSeller, children }: { quote: Quote; showSeller: boolean; children?: ReactNode }) {
  const t = useTranslations("deals.quote");
  const locale = useLocale();
  const country = quote.seller
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(quote.seller.country_code) ?? quote.seller.country_code)
    : "";
  const facts = [
    quote.min_qty ? t("minQtyLabel", { n: quote.min_qty.toLocaleString(locale) }) : null,
    quote.lead_time_days !== null ? t("leadDays", { n: quote.lead_time_days }) : null,
  ].filter(Boolean);

  return (
    <Card className="space-y-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-lg font-semibold tabular-nums text-brand-900">{formatMoney(quote.unit_price_minor, quote.currency, locale)}</p>
        <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${TONE[quote.status]}`}>{t(`status.${quote.status}`)}</span>
      </div>
      {facts.length > 0 && <p className="text-sm text-muted">{facts.join(" · ")}</p>}
      {quote.terms && <p className="whitespace-pre-wrap break-words text-sm">{quote.terms}</p>}
      {showSeller && quote.seller && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={`/company/${quote.seller.id}`} className="text-sm font-medium text-brand-900 hover:underline">{quote.seller.name}</Link>
          <span className="text-xs text-muted">{country}</span>
          <VerificationBadge level={quote.seller.verification_level} />
          <SizeBadge tier={quote.seller.size_tier} />
        </div>
      )}
      {children}
    </Card>
  );
}
