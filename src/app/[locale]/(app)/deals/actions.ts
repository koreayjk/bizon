"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { parseTarget, rfqSchema } from "@/lib/rfq";

export type RfqFormState = { error?: string } | undefined;

const KNOWN = [
  "invalid_title", "invalid_price", "invalid_currency", "invalid_quantity", "invalid_listing_kind",
  "invalid_date", "invalid_country", "category_required", "contact_info_not_allowed", "quantity_required", "not_found",
] as const;
const known = (m: string | undefined) => (KNOWN as readonly string[]).find((k) => m?.includes(k)) ?? "generic";

export async function createRfqAction(_prev: RfqFormState, formData: FormData): Promise<RfqFormState> {
  const { supabase, company, locale } = await getAppContext();

  const productRaw = String(formData.get("productId") ?? "");
  const parsed = rfqSchema.safeParse({
    kind: formData.get("kind") ?? "",
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    categoryId: formData.get("categoryId") ?? "",
    productId: productRaw === "" ? null : productRaw,
    quantity: formData.get("quantity") ?? "",
    unit: formData.get("unit") ?? "",
    currency: formData.get("currency") ?? "",
    targetPrice: formData.get("targetPrice") ?? "",
    neededBy: formData.get("neededBy") ?? "",
    country: String(formData.get("country") ?? "").toUpperCase(),
    city: formData.get("city") ?? "",
    validDays: formData.get("validDays") ?? "14",
  });
  if (!parsed.success) return { error: known(parsed.error.issues[0]?.message) };
  const v = parsed.data;

  if (v.kind === "product" && (v.quantity === null || Number(v.quantity) < 1)) return { error: "quantity_required" };
  const target = parseTarget(v.targetPrice, v.currency);
  if (target === "invalid_price") return { error: "invalid_price" };

  const expires = new Date(Date.now() + v.validDays * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("rfqs")
    .insert({
      buyer_company_id: company.id,
      kind: v.kind,
      product_id: v.productId,
      category_id: v.categoryId,
      title: v.title,
      description: v.description,
      quantity: v.quantity === null ? null : Number(v.quantity),
      unit: v.unit,
      target_unit_price_minor: target,
      currency: v.currency,
      needed_by: v.neededBy,
      ship_to_country: v.country,
      ship_to_city: v.city,
      expires_at: expires,
    })
    .select("id")
    .single();
  if (error || !data) return { error: known(error?.message) };

  revalidatePath(`/${locale}/deals`);
  redirect(`/${locale}/deals/${data.id}`);
}

export async function setRfqStatusAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = z.string().uuid().safeParse(formData.get("id"));
  const status = String(formData.get("status") ?? "");
  if (!id.success || !["open", "closed", "cancelled"].includes(status)) return;
  await supabase.from("rfqs").update({ status }).eq("id", id.data); // RLS: own company, never 'awarded'
  revalidatePath(`/${locale}/deals`);
}
