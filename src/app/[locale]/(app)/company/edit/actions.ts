"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/app-context";
import { firstValidationError, mapRpcError, profileSchema } from "@/lib/company-schema";

export type ProfileState = { error?: string } | undefined;

export async function updateProfileAction(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const { supabase, company, locale } = await getAppContext();

  const parsed = profileSchema.safeParse({
    name: formData.get("name") ?? "",
    country: formData.get("country") ?? "",
    description: formData.get("description") ?? "",
    website: formData.get("website") ?? "",
    sizeTier: formData.get("sizeTier") ?? "scout",
    categories: formData.getAll("category").map(String),
    tags: formData.getAll("tag").map(String),
    phone: formData.get("phone") ?? "",
    contactEmail: formData.get("contactEmail") ?? "",
    addressLine1: formData.get("addressLine1") ?? "",
    addressLine2: formData.get("addressLine2") ?? "",
    city: formData.get("city") ?? "",
    region: formData.get("region") ?? "",
    postalCode: formData.get("postalCode") ?? "",
    logo: formData.get("logo") ?? "",
  });
  if (!parsed.success) return { error: firstValidationError(parsed.error) };
  const v = parsed.data;

  // Name, details, industries, tags and contacts change together in one transaction.
  const { error } = await supabase.rpc("update_company_profile", {
    p_name: v.name,
    p_country_code: v.country,
    p_description: v.description,
    p_website: v.website,
    p_logo_path: v.logo,
    p_size_tier: v.sizeTier,
    p_category_ids: v.categories,
    p_tags: v.tags,
    p_phone: v.phone,
    p_contact_email: v.contactEmail,
    p_address_line1: v.addressLine1,
    p_address_line2: v.addressLine2,
    p_city: v.city,
    p_region: v.region,
    p_postal_code: v.postalCode,
  });
  if (error) return { error: mapRpcError(error.message) };

  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/company/${company.id}`);
}
