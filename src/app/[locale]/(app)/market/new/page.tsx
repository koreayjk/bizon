import { getTranslations } from "next-intl/server";
import { ListingForm } from "@/components/listing-form";
import { getAppContext } from "@/lib/app-context";
import { getCategoryGroups } from "@/lib/categories";

export default async function NewListingPage() {
  const t = await getTranslations("market.form");
  const { supabase, company, locale } = await getAppContext();
  const groups = await getCategoryGroups(supabase, locale);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("newTitle")}</h1>
      <ListingForm
        companyId={company.id}
        groups={groups}
        initial={{ kind: "product", title: "", description: "", categoryId: "", currency: "USD", tiers: [], minOrderQty: "1", priceNote: "", images: [], status: "published" }}
      />
    </div>
  );
}
