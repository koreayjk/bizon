import { useLocale, useTranslations } from "next-intl";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { KIND_TONE } from "@/components/listing-card";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/money";
import type { Rfq } from "@/lib/rfq";
import { relativeTime } from "@/lib/time";

/** Status as shown to people: an open request past its end date reads as expired. */
export const displayStatus = (r: Pick<Rfq, "status" | "expires_at">, now: number) =>
  r.status === "open" && r.expires_at && new Date(r.expires_at).getTime() <= now ? "expired" : r.status;

export function RfqCard({ rfq, now, showBuyer }: { rfq: Rfq; now: number; showBuyer: boolean }) {
  const t = useTranslations("deals");
  const tm = useTranslations("market");
  const locale = useLocale();
  const status = displayStatus(rfq, now);
  const country = rfq.buyer
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(rfq.buyer.country_code) ?? rfq.buyer.country_code)
    : "";

  return (
    <Link href={`/deals/${rfq.id}`} className="block">
      <Card className="space-y-1.5 p-4 transition-colors hover:bg-brand-50">
        <div className="flex items-center gap-2">
          <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${KIND_TONE[rfq.kind]}`}>{tm(`kinds.${rfq.kind}`)}</span>
          <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${status === "open" ? "bg-green-100 text-green-800" : "bg-brand-100 text-brand-700"}`}>
            {t(`status.${status}`)}
          </span>
          {rfq.category && <span className="truncate text-xs text-muted">{locale === "ko" ? rfq.category.name_ko : rfq.category.name_en}</span>}
        </div>
        <p className="line-clamp-2 font-medium text-ink">{rfq.title}</p>
        <p className="text-sm text-muted">
          {[
            rfq.quantity ? t("qty", { qty: `${rfq.quantity.toLocaleString(locale)}${rfq.unit ? ` ${rfq.unit}` : ""}` }) : null,
            rfq.target_unit_price_minor !== null ? t("target", { price: formatMoney(rfq.target_unit_price_minor, rfq.currency, locale) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {rfq.expires_at && status === "open" && (
          <p className="text-xs text-muted">{t("expiresIn", { when: relativeTime(new Date(rfq.expires_at), locale, now) })}</p>
        )}
        {showBuyer && rfq.buyer && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-medium text-brand-900">{rfq.buyer.name}</span>
            <span className="text-xs text-muted">{country}</span>
            <VerificationBadge level={rfq.buyer.verification_level} />
            <SizeBadge tier={rfq.buyer.size_tier} />
          </div>
        )}
      </Card>
    </Link>
  );
}
