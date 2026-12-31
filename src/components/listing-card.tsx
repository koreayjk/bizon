import { useLocale, useTranslations } from "next-intl";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { lowestPrice, type ListingKind, type ListingStatus, type PriceTier } from "@/lib/listing";
import { formatMoney } from "@/lib/money";
import { productImageUrl } from "@/lib/storage";

export type Listing = {
  id: string;
  kind: ListingKind;
  title: string;
  description: string | null;
  image_paths: string[];
  currency: string;
  price_tiers: PriceTier[];
  min_order_qty: number;
  price_note: string | null;
  status: ListingStatus;
  created_at: string;
  company_id: string;
  category: { id: string; name_en: string; name_ko: string } | null;
  company: {
    id: string;
    name: string;
    country_code: string;
    size_tier: "scout" | "ranger" | "captain" | "titan";
    verification_level: "unverified" | "business_verified" | "advanced_verified";
  } | null;
};

export const KIND_TONE: Record<ListingKind, string> = {
  product: "bg-sky-100 text-sky-800",
  service: "bg-violet-100 text-violet-800",
};

export function PriceLine({ listing }: { listing: Pick<Listing, "price_tiers" | "currency" | "price_note"> }) {
  const t = useTranslations("market");
  const locale = useLocale();
  const low = lowestPrice(listing.price_tiers);
  return (
    <p className="font-semibold text-brand-900">
      {low === null ? t("priceOnRequest") : t("from", { price: formatMoney(low, listing.currency, locale) })}
      {listing.price_note && <span className="ml-1 text-sm font-normal text-muted">· {listing.price_note}</span>}
    </p>
  );
}

export function ListingCard({ listing, hideCompany = false }: { listing: Listing; hideCompany?: boolean }) {
  const t = useTranslations("market");
  const locale = useLocale();
  const cover = listing.image_paths[0];
  const country = listing.company
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(listing.company.country_code) ?? listing.company.country_code)
    : "";

  return (
    <Link href={`/market/${listing.id}`} className="block">
      <Card className="flex gap-4 p-4 transition-colors hover:bg-brand-50">
        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-line bg-brand-50 sm:h-28 sm:w-28">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={productImageUrl(cover)} alt="" className="h-full w-full object-cover" loading="lazy" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${KIND_TONE[listing.kind]}`}>
              {t(`kinds.${listing.kind}`)}
            </span>
            {listing.category && (
              <span className="truncate text-xs text-muted">{locale === "ko" ? listing.category.name_ko : listing.category.name_en}</span>
            )}
          </div>
          <p className="line-clamp-2 font-medium text-ink">{listing.title}</p>
          <PriceLine listing={listing} />
          <p className="text-sm text-muted">{t("moq", { qty: listing.min_order_qty.toLocaleString(locale) })}</p>
          {listing.company && !hideCompany && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-medium text-brand-900">{listing.company.name}</span>
              <span className="text-xs text-muted">{country}</span>
              <VerificationBadge level={listing.company.verification_level} />
              <SizeBadge tier={listing.company.size_tier} />
            </div>
          )}
        </div>
      </Card>
    </Link>
  );
}
