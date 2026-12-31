"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { listingSchema, parseTiers, LISTING_STATUSES } from "@/lib/listing";

export type ListingFormState = { error?: string } | undefined;

const uuid = z.string().uuid();

/** Error codes the listing form may show; each has an `errors.*` translation. */
const KNOWN = [
  "invalid_title", "invalid_price", "invalid_currency", "invalid_moq", "invalid_listing_kind",
  "too_many_images", "invalid_image", "category_required", "contact_info_not_allowed", "not_found",
] as const;
const known = (m: string | undefined) => (KNOWN as readonly string[]).find((k) => m?.includes(k)) ?? "generic";

export async function saveListingAction(_prev: ListingFormState, formData: FormData): Promise<ListingFormState> {
  const { supabase, company, locale } = await getAppContext();

  const idRaw = formData.get("id");
  const id = idRaw ? uuid.safeParse(idRaw) : null;
  if (id && !id.success) return { error: "not_found" };

  const parsed = listingSchema.safeParse({
    kind: formData.get("kind") ?? "",
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    categoryId: formData.get("categoryId") ?? "",
    currency: formData.get("currency") ?? "",
    minOrderQty: formData.get("minOrderQty") ?? "1",
    priceNote: formData.get("priceNote") ?? "",
    status: formData.get("status") ?? "draft",
    images: formData.getAll("image").map(String),
  });
  if (!parsed.success) return { error: known(parsed.error.issues[0]?.message) };
  const v = parsed.data;

  // Photos must live in this company's own folder of the product-images bucket.
  const folder = `${company.id}/`;
  if (v.images.some((p) => !p.startsWith(folder) || p.includes("..") || p.length <= folder.length)) {
    return { error: "invalid_image" };
  }

  const tiers = parseTiers(formData.getAll("tierQty").map(String), formData.getAll("tierPrice").map(String), v.currency);
  if (tiers === "invalid_price") return { error: "invalid_price" };

  const row = {
    kind: v.kind,
    title: v.title,
    description: v.description,
    category_id: v.categoryId,
    currency: v.currency,
    price_tiers: tiers,
    min_order_qty: v.minOrderQty,
    price_note: v.priceNote,
    image_paths: v.images,
    status: v.status,
  };

  let listingId: string;
  if (id?.success) {
    const { data, error } = await supabase.from("products").update(row).eq("id", id.data).select("id").maybeSingle();
    if (error) return { error: known(error.message) };
    if (!data) return { error: "not_found" };
    listingId = data.id as string;
  } else {
    const { data, error } = await supabase.from("products").insert({ ...row, company_id: company.id }).select("id").single();
    if (error || !data) return { error: known(error?.message) };
    listingId = data.id as string;
  }

  revalidatePath(`/${locale}/market`);
  redirect(`/${locale}/market/${listingId}`);
}

export async function setListingStatusAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  if (!id.success || !(LISTING_STATUSES as readonly string[]).includes(status)) return;
  await supabase.from("products").update({ status }).eq("id", id.data); // RLS: own company only
  revalidatePath(`/${locale}/market`);
}

export async function deleteListingAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return;
  await supabase.from("products").delete().eq("id", id.data); // RLS: own company only
  revalidatePath(`/${locale}/market`);
}
