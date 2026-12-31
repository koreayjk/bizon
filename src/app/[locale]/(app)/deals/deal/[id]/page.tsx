import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { DealActions } from "@/components/deal-actions";
import { ReviewForm } from "@/components/review-form";
import { buttonClass, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { formatMoney } from "@/lib/money";
import { DEAL_SELECT, type Deal } from "@/lib/quote";

type Contact = {
  phone: string | null;
  email: string | null;
  messenger: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
};

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("deals");
  const { supabase, company, locale } = await getAppContext();

  const { data } = await supabase.from("deals").select(DEAL_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound(); // RLS: only the two companies of the deal
  const d = data as unknown as Deal;
  const other = d.buyer_company_id === company.id ? d.seller : d.buyer;
  const mineBuyer = d.buyer_company_id === company.id;

  const { data: reviewRows } = await supabase
    .from("reviews")
    .select("reviewer_company_id, rating, comment")
    .eq("deal_id", d.id);
  const reviews = (reviewRows ?? []) as { reviewer_company_id: string; rating: number; comment: string | null }[];
  const myReview = reviews.find((r) => r.reviewer_company_id === company.id);
  const theirReview = reviews.find((r) => r.reviewer_company_id !== company.id);
  const country = (c: string) => new Intl.DisplayNames([locale], { type: "region" }).of(c) ?? c;

  // Readable only because a deal exists (company_contacts RLS).
  const { data: contactRow } = other
    ? await supabase
        .from("company_contacts")
        .select("phone, email, messenger, address_line1, address_line2, city, region, postal_code")
        .eq("company_id", other.id)
        .maybeSingle()
    : { data: null };
  const c = contactRow as Contact | null;
  const address = c ? [c.address_line1, c.address_line2, c.city, c.region, c.postal_code].filter(Boolean).join(", ") : "";
  const lines = c
    ? ([
        [t("deal.phone"), c.phone],
        [t("deal.email"), c.email],
        [t("deal.messenger"), c.messenger],
        [t("deal.address"), address],
      ] as const).filter(([, v]) => v)
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/deals?tab=deals" className="block text-sm text-brand-600 underline">
        {t("deal.backList")}
      </Link>

      <div className="space-y-2">
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${d.status === "cancelled" ? "bg-brand-100 text-brand-700" : d.status === "completed" ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"}`}
        >
          {t(`deal.status.${d.status}`)}
        </span>
        <h1 className="text-2xl font-semibold text-brand-900">{d.rfq?.title}</h1>
        <Link href={`/deals/${d.rfq_id}`} className="block text-sm text-brand-600 underline">
          {t("deal.request")}
        </Link>
      </div>

      {d.quote && (
        <Card className="space-y-1.5">
          <h2 className="font-semibold text-brand-900">{t("deal.agreed")}</h2>
          <p>
            {t("deal.price")}: <span className="font-semibold tabular-nums">{formatMoney(d.quote.unit_price_minor, d.quote.currency, locale)}</span>
          </p>
          {d.rfq?.quantity && (
            <p>{t("qty", { qty: `${d.rfq.quantity.toLocaleString(locale)}${d.rfq.unit ? ` ${d.rfq.unit}` : ""}` })}</p>
          )}
          {d.quote.min_qty && <p>{t("quote.minQtyLabel", { n: d.quote.min_qty.toLocaleString(locale) })}</p>}
          {d.quote.lead_time_days !== null && <p>{t("quote.leadDays", { n: d.quote.lead_time_days })}</p>}
          {d.quote.terms && (
            <p className="whitespace-pre-wrap break-words text-sm">
              <span className="text-muted">{t("deal.terms")}: </span>
              {d.quote.terms}
            </p>
          )}
        </Card>
      )}

      {other && (
        <Card className="space-y-3">
          <h2 className="text-sm font-medium text-muted">{t("deal.counterpart")}</h2>
          <p className="text-lg font-semibold text-brand-900">
            <Link href={`/company/${other.id}`} className="hover:underline">{other.name}</Link>
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted">{country(other.country_code)}</span>
            <VerificationBadge level={other.verification_level} />
            <SizeBadge tier={other.size_tier} />
          </div>
          <div className="space-y-1.5 border-t border-line pt-3">
            <h3 className="font-medium text-ink">{t("deal.contact")}</h3>
            <p className="text-sm text-muted">{t("deal.contactNote")}</p>
            {lines.length === 0 ? (
              <p className="text-sm text-muted">{t("deal.noContacts")}</p>
            ) : (
              <dl className="space-y-1">
                {lines.map(([k, v]) => (
                  <div key={k} className="flex gap-3">
                    <dt className="w-20 shrink-0 text-muted">{k}</dt>
                    <dd className="min-w-0 break-words font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </Card>
      )}

      {d.status === "active" && (
        <div className="space-y-2">
          <DealActions dealId={d.id} canComplete={mineBuyer} />
          {!mineBuyer && <p className="text-sm text-muted">{t("finish.sellerWaits")}</p>}
        </div>
      )}

      {d.status === "completed" && other && (
        <Card className="space-y-4">
          <h2 className="font-semibold text-brand-900">{t("review.title")}</h2>
          {theirReview && (
            <div className="space-y-1">
              <p className="text-sm text-muted">{t("review.theirs")}</p>
              <p>
                <span aria-label={t("review.stars", { n: theirReview.rating })}>{"★".repeat(theirReview.rating)}</span>
                <span className="text-brand-300">{"★".repeat(5 - theirReview.rating)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{theirReview.comment ?? t("review.noComment")}</p>
            </div>
          )}
          {myReview ? (
            <div className="space-y-1">
              <p className="text-sm text-muted">{t("review.yours")}</p>
              <p>
                <span aria-label={t("review.stars", { n: myReview.rating })}>{"★".repeat(myReview.rating)}</span>
                <span className="text-brand-300">{"★".repeat(5 - myReview.rating)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{myReview.comment ?? t("review.noComment")}</p>
              <p className="text-sm text-muted">{t("review.thanks")}</p>
            </div>
          ) : (
            <ReviewForm dealId={d.id} revieweeId={other.id} revieweeName={other.name} />
          )}
        </Card>
      )}

      <Link href={`/deals/deal/${d.id}/chat`} className={`${buttonClass("primary")} w-full`}>
        {t("chat.open")}
      </Link>
    </div>
  );
}
