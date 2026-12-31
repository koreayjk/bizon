import { getTranslations } from "next-intl/server";
import { RfqForm } from "@/components/rfq-form";
import { getAppContext } from "@/lib/app-context";
import { getCategoryGroups } from "@/lib/categories";
import { countryOptions } from "@/lib/countries";
import { isListingKind } from "@/lib/listing";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function NewRfqPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const t = await getTranslations("deals.form");
  const { product: productParam } = await searchParams;
  const { supabase, company, locale } = await getAppContext();
  const groups = await getCategoryGroups(supabase, locale);

  // "Request a quote" on a listing prefills the form from it (never from your own listing).
  let initial = { productId: "", productTitle: "", kind: "product" as "product" | "service", title: "", categoryId: "", currency: "USD", quantity: "" };
  if (productParam && UUID.test(productParam)) {
    const { data: p } = await supabase
      .from("products")
      .select("id, title, kind, category_id, currency, min_order_qty, company_id")
      .eq("id", productParam)
      .eq("status", "published")
      .maybeSingle();
    if (p && p.company_id !== company.id) {
      initial = {
        productId: p.id as string,
        productTitle: p.title as string,
        kind: isListingKind(p.kind) ? p.kind : "product",
        title: p.title as string,
        categoryId: (p.category_id as string | null) ?? "",
        currency: p.currency as string,
        quantity: String(p.min_order_qty ?? ""),
      };
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <RfqForm groups={groups} countries={countryOptions(locale)} initial={initial} homeCountry={company.country_code} />
    </div>
  );
}
