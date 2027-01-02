"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { parseTarget, rfqSchema } from "@/lib/rfq";
import { priceToMinor, quoteSchema } from "@/lib/quote";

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

export type QuoteFormState = { error?: string } | undefined;

const QUOTE_ERRORS = [
  "insufficient_credits", "rfq_not_open", "own_rfq", "already_quoted", "invalid_input", "contact_info_not_allowed",
  "not_allowed", "quote_not_available", "not_authenticated", "company_required",
] as const;
const quoteError = (m: string | undefined) => {
  if (m?.includes("rfq_not_found") || m?.includes("quote_not_found")) return "not_found";
  return (QUOTE_ERRORS as readonly string[]).find((k) => m?.includes(k)) ?? "generic";
};

export async function submitQuoteAction(_prev: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  const { supabase, locale } = await getAppContext();
  const parsed = quoteSchema.safeParse({
    rfqId: formData.get("rfqId") ?? "",
    price: formData.get("price") ?? "",
    currency: formData.get("currency") ?? "",
    minQty: formData.get("minQty") ?? "",
    leadTime: formData.get("leadTime") ?? "",
    terms: formData.get("terms") ?? "",
  });
  if (!parsed.success) return { error: known(parsed.error.issues[0]?.message) };
  const v = parsed.data;
  const price = priceToMinor(v.price, v.currency);
  if (price === null) return { error: "invalid_price" };
  if (v.minQty !== null && Number(v.minQty) < 1) return { error: "invalid_min_qty" };

  // submit_quote spends the credit and creates the quote in one transaction.
  const { error } = await supabase.rpc("submit_quote", {
    p_rfq_id: v.rfqId,
    p_unit_price_minor: price,
    p_currency: v.currency,
    p_min_qty: v.minQty === null ? null : Number(v.minQty),
    p_lead_time_days: v.leadTime === null ? null : Number(v.leadTime),
    p_terms: v.terms,
  });
  if (error) return { error: quoteError(error.message) };

  revalidatePath(`/${locale}/deals`);
  redirect(`/${locale}/deals/${v.rfqId}`);
}

export async function acceptQuoteAction(_prev: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  const { supabase, locale } = await getAppContext();
  const id = z.string().uuid().safeParse(formData.get("quoteId"));
  if (!id.success) return { error: "not_found" };

  const { data, error } = await supabase.rpc("accept_quote", { p_quote_id: id.data });
  if (error || !data) return { error: quoteError(error?.message) };

  revalidatePath(`/${locale}/deals`);
  redirect(`/${locale}/deals/deal/${data}`);
}

const DEAL_ERRORS = ["contact_info_not_allowed", "deal_not_active", "not_allowed", "not_authenticated", "invalid_rating", "already_reviewed"] as const;
const dealError = (m: string | undefined) => {
  if (m?.includes("deal_not_found")) return "not_found";
  if (m?.includes("duplicate key") || m?.includes("reviews_one_per_side")) return "already_reviewed";
  if (m?.includes("row-level security")) return "not_allowed"; // review before completion or by an outsider
  return (DEAL_ERRORS as readonly string[]).find((k) => m?.includes(k)) ?? "generic";
};

export type DealActionState = { error?: string } | undefined;

/**
 * Posts a "deal done" item to the feed for the buyer who just completed a deal. Best effort: the deal is already
 * completed, so a failed post (e.g. already shared) is ignored; the buyer can still share it by hand.
 */
async function shareCompletedDeal(dealId: string) {
  const { supabase, company, locale } = await getAppContext();
  const { data } = await supabase
    .from("deals")
    .select("rfq:rfqs!rfq_id(title), seller:companies!deals_seller_company_id_fkey(name)")
    .eq("id", dealId)
    .maybeSingle();
  const row = data as unknown as { rfq: { title: string } | null; seller: { name: string } | null } | null;
  if (!row?.rfq || !row.seller) return;
  const t = await getTranslations({ locale, namespace: "post" });
  await supabase
    .from("posts")
    .insert({ company_id: company.id, kind: "done", body: t("autoDone", { title: row.rfq.title, company: row.seller.name }), deal_id: dealId });
}

async function changeDeal(formData: FormData, fn: "complete_deal" | "cancel_deal"): Promise<DealActionState> {
  const { supabase, locale } = await getAppContext();
  const id = z.string().uuid().safeParse(formData.get("dealId"));
  if (!id.success) return { error: "not_found" };
  const { error } = await supabase.rpc(fn, { p_deal_id: id.data });
  if (error) return { error: dealError(error.message) };
  if (fn === "complete_deal" && formData.get("share") === "on") await shareCompletedDeal(id.data);
  revalidatePath(`/${locale}/deals`, "layout");
  redirect(`/${locale}/deals/deal/${id.data}`);
}

export async function completeDealAction(_prev: DealActionState, formData: FormData) {
  return changeDeal(formData, "complete_deal");
}

export async function cancelDealAction(_prev: DealActionState, formData: FormData) {
  return changeDeal(formData, "cancel_deal");
}

export type ReviewState = { error?: string; rating?: string; comment?: string } | undefined;

const reviewSchema = z.object({
  dealId: z.string().uuid(),
  revieweeId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v === "" ? null : v)),
});

export async function submitReviewAction(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const { supabase, company, locale } = await getAppContext();
  const rating = String(formData.get("rating") ?? "");
  const comment = String(formData.get("comment") ?? "");
  const parsed = reviewSchema.safeParse({ dealId: formData.get("dealId"), revieweeId: formData.get("revieweeId"), rating, comment });
  if (!parsed.success) {
    const bad = parsed.error.issues[0]?.path[0];
    return { error: bad === "rating" ? "invalid_rating" : "generic", rating, comment };
  }
  const v = parsed.data;
  const { error } = await supabase.from("reviews").insert({
    deal_id: v.dealId,
    reviewer_company_id: company.id,
    reviewee_company_id: v.revieweeId,
    rating: v.rating,
    comment: v.comment,
  });
  if (error) return { error: dealError(error.message), rating, comment };

  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/deals/deal/${v.dealId}`);
}
