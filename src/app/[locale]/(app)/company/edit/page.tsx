import { getTranslations } from "next-intl/server";
import { ProfileForm } from "@/components/profile-form";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";
import { getCategoryGroups } from "@/lib/categories";
import { SIZE_TIERS, type SizeTier } from "@/lib/company-options";
import { countryOptions } from "@/lib/countries";
import { settingDefaults } from "@config/defaults";

export default async function EditProfilePage() {
  const t = await getTranslations("profile.edit");
  const { supabase, company, locale } = await getAppContext();

  const [groups, { data: c }, { data: cats }, { data: tags }, { data: contact }, { data: setting }] = await Promise.all([
    getCategoryGroups(supabase, locale),
    supabase.from("companies").select("name, country_code, description, website, logo_path, size_tier").eq("id", company.id).single(),
    supabase.from("company_categories").select("category_id").eq("company_id", company.id),
    supabase.from("company_tags").select("tag").eq("company_id", company.id),
    supabase.from("company_contacts").select("phone, email, address_line1, address_line2, city, region, postal_code").eq("company_id", company.id).maybeSingle(),
    supabase.from("app_settings").select("value").eq("key", "profile.max_categories").maybeSingle(),
  ]);
  const max = typeof setting?.value === "number" ? setting.value : settingDefaults["profile.max_categories"];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href={`/company/${company.id}`} className="block text-sm text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <ProfileForm
        companyId={company.id}
        groups={groups}
        countries={countryOptions(locale)}
        maxCategories={max}
        initial={{
          name: (c?.name as string) ?? company.name,
          country: (c?.country_code as string) ?? company.country_code,
          description: (c?.description as string | null) ?? "",
          website: (c?.website as string | null) ?? "",
          logo: (c?.logo_path as string | null) ?? null,
          sizeTier: (SIZE_TIERS as readonly string[]).includes(c?.size_tier as string) ? (c?.size_tier as SizeTier) : "scout",
          categories: (cats ?? []).map((r) => r.category_id as string),
          tags: (tags ?? []).map((r) => r.tag as string),
          phone: contact?.phone ?? "",
          contactEmail: contact?.email ?? "",
          addressLine1: contact?.address_line1 ?? "",
          addressLine2: contact?.address_line2 ?? "",
          city: contact?.city ?? "",
          region: contact?.region ?? "",
          postalCode: contact?.postal_code ?? "",
        }}
      />
    </div>
  );
}
