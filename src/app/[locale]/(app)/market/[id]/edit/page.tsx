import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/listing-form";
import type { Listing } from "@/components/listing-card";
import { getAppContext } from "@/lib/app-context";
import { getCategoryGroups } from "@/lib/categories";
import { LISTING_SELECT } from "@/lib/listing";
import { toInputAmount } from "@/lib/money";

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("market.form");
  const { supabase, company, locale } = await getAppContext();

  const { data } = await supabase.from("products").select(LISTING_SELECT).eq("id", id).eq("company_id", company.id).maybeSingle();
  if (!data) notFound();
  const l = data as unknown as Listing;
  const groups = await getCategoryGroups(supabase, locale);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("editTitle")}</h1>
      <ListingForm
        companyId={company.id}
        groups={groups}
        initial={{
          id: l.id,
          kind: l.kind,
          title: l.title,
          description: l.description ?? "",
          categoryId: l.category?.id ?? "",
          currency: l.currency,
          tiers: l.price_tiers.map((p) => ({ qty: String(p.min_qty), price: toInputAmount(p.unit_price_minor, l.currency) })),
          minOrderQty: String(l.min_order_qty),
          priceNote: l.price_note ?? "",
          images: l.image_paths,
          status: l.status === "published" ? "published" : "draft",
        }}
      />
    </div>
  );
}
