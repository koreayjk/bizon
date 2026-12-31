import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { SizeBadge, VerificationBadge } from "@/components/badges";
import { KIND_TONE, PriceLine, type Listing } from "@/components/listing-card";
import { buttonClass, Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { LISTING_SELECT } from "@/lib/listing";
import { formatMoney } from "@/lib/money";
import { productImageUrl } from "@/lib/storage";
import { setListingStatusAction } from "../actions";

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("market");
  const tReport = await getTranslations("report");
  const locale = await getLocale();
  const { supabase, company } = await getAppContext();

  const { data } = await supabase.from("products").select(LISTING_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound(); // RLS hides other companies' drafts
  const l = data as unknown as Listing;
  const mine = l.company_id === company.id;
  const country = l.company
    ? (new Intl.DisplayNames([locale], { type: "region" }).of(l.company.country_code) ?? l.company.country_code)
    : "";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/market" className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>

      {l.image_paths.length > 0 && (
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {l.image_paths.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={productImageUrl(p)} alt="" className="h-64 w-auto max-w-full shrink-0 snap-center rounded-xl border border-line object-cover" />
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${KIND_TONE[l.kind]}`}>{t(`kinds.${l.kind}`)}</span>
          {l.category && <span className="text-sm text-muted">{locale === "ko" ? l.category.name_ko : l.category.name_en}</span>}
          {mine && l.status !== "published" && (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">{t(`status.${l.status}`)}</span>
          )}
        </div>
        <h1 className="text-2xl font-semibold text-brand-900">{l.title}</h1>
        <PriceLine listing={l} />
      </div>

      {l.price_tiers.length > 0 && (
        <Card className="space-y-2">
          <h2 className="font-semibold text-brand-900">{t("priceTiers")}</h2>
          <ul className="divide-y divide-line">
            {l.price_tiers.map((p) => (
              <li key={p.min_qty} className="flex justify-between py-2">
                <span className="text-muted">{t("tierQty", { qty: p.min_qty.toLocaleString(locale) })}</span>
                <span className="font-medium tabular-nums">{formatMoney(p.unit_price_minor, l.currency, locale)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-sm text-muted">
        {t("moqLabel")}: <span className="font-medium text-ink">{l.min_order_qty.toLocaleString(locale)}</span>
      </p>

      {l.description && (
        <div className="space-y-1.5">
          <h2 className="font-semibold text-brand-900">{t("description")}</h2>
          <p className="whitespace-pre-wrap break-words">{l.description}</p>
        </div>
      )}

      {l.company && (
        <Card className="space-y-2">
          <h2 className="text-sm font-medium text-muted">{t("seller")}</h2>
          <p className="text-lg font-semibold text-brand-900">
            <Link href={`/company/${l.company.id}`} className="hover:underline">{l.company.name}</Link>
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted">{country}</span>
            <VerificationBadge level={l.company.verification_level} />
            <SizeBadge tier={l.company.size_tier} />
          </div>
        </Card>
      )}

      {mine && l.status === "published" && (
        <Card className="space-y-2">
          <p className="text-sm text-muted">{t("feedHint")}</p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/post/new?kind=sell&product=${l.id}`} className={buttonClass("secondary")}>
              {t("postToFeed")}
            </Link>
            <Link href={`/post/new?kind=deal&product=${l.id}`} className={buttonClass("secondary")}>
              {t("postAsDeal")}
            </Link>
          </div>
        </Card>
      )}

      {mine ? (
        <div className="flex flex-wrap gap-2">
          <Link href={`/market/${l.id}/edit`} className={buttonClass("secondary")}>
            {t("edit")}
          </Link>
          <form action={setListingStatusAction}>
            <input type="hidden" name="id" value={l.id} />
            <input type="hidden" name="status" value={l.status === "published" ? "draft" : "published"} />
            <Button type="submit" variant="secondary">
              {l.status === "published" ? t("unpublish") : t("publish")}
            </Button>
          </form>
        </div>
      ) : (
        <div className="space-y-2">
          <Link href={{ pathname: "/deals/new", query: { product: l.id } }} className={`${buttonClass("primary")} w-full`}>{t("requestQuote")}</Link>
          <p className="text-center">
            <Link href={`/report?type=listing&id=${l.id}`} className="inline-flex min-h-11 items-center px-3 text-sm text-muted underline hover:text-danger">
              {tReport("link")}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
