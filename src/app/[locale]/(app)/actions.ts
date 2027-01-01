"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { DEAL_DURATIONS, isPostKind, kindAllowsPhotos, MAX_POST_IMAGES, type DealDuration } from "@/lib/feed";

export type FormState = { error?: string; body?: string } | undefined;

const uuid = z.string().uuid();

/** Photos are uploaded by the browser into `product-images/{companyId}/{uuid}.{png|jpg|webp}`; the action only accepts such names. */
const IMAGE_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/i;

/** Database exception -> `errors.*` translation key. */
function mapError(message: string | undefined) {
  if (message?.includes("contact_info_not_allowed")) return "contact_info_not_allowed";
  if (message?.includes("posts_one_buy_per_rfq")) return "buy_post_exists";
  if (message?.includes("posts_buy_needs_rfq")) return "rfq_required";
  if (message?.includes("posts_sell_needs_product") || message?.includes("posts_deal_needs_product")) return "product_required";
  // a request or listing that is not yours, closed, expired or unpublished is refused by the insert policy
  if (message?.includes("row-level security")) return "link_not_available";
  return "generic";
}

export async function createPostAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, company, locale } = await getAppContext();
  const body = String(formData.get("body") ?? "").trim();
  const kind = formData.get("kind");

  if (!isPostKind(kind)) return { error: "invalid_post_kind", body };
  if (body.length < 1 || body.length > 3000) return { error: "body_required", body };

  let expiresAt: string | null = null;
  if (kind === "deal") {
    const duration = String(formData.get("duration") ?? "") as DealDuration;
    if (!(duration in DEAL_DURATIONS)) return { error: "invalid_duration", body };
    expiresAt = new Date(Date.now() + DEAL_DURATIONS[duration] * 3_600_000).toISOString();
  }

  let dealId: string | null = null;
  if (kind === "done") {
    const parsed = uuid.safeParse(formData.get("dealId"));
    if (!parsed.success) return { error: "deal_required", body };
    dealId = parsed.data;
  }

  // A buy post always carries one of your open requests for quotes: that is what sellers answer.
  let rfqId: string | null = null;
  if (kind === "buy") {
    const parsed = uuid.safeParse(formData.get("rfqId"));
    if (!parsed.success) return { error: "rfq_required", body };
    rfqId = parsed.data;
  }

  // Sell and special-deal posts always carries one of your published products or services: buyers answer by requesting a quote on it.
  let productId: string | null = null;
  if (kind === "sell" || kind === "deal") {
    const parsed = uuid.safeParse(formData.get("productId"));
    if (!parsed.success) return { error: "product_required", body };
    productId = parsed.data;
  }

  // Photos: only for kinds that allow them, at most MAX_POST_IMAGES, each inside my own folder.
  const images = kindAllowsPhotos(kind) ? [...new Set(formData.getAll("image").map(String))] : [];
  if (images.length > MAX_POST_IMAGES) return { error: "too_many_images", body };
  if (images.some((path) => !IMAGE_PATH.test(path) || !path.startsWith(`${company.id}/`))) return { error: "invalid_image", body };

  const { error } = await supabase.from("posts").insert({
    company_id: company.id,
    kind,
    body,
    image_paths: images,
    expires_at: expiresAt,
    deal_id: dealId,
    rfq_id: rfqId,
    product_id: productId,
  });
  if (error) return { error: mapError(error.message), body };

  revalidatePath(`/${locale}/home`);
  redirect(`/${locale}/home`);
}

export async function addCommentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, company, locale } = await getAppContext();
  const body = String(formData.get("body") ?? "").trim();
  const postId = uuid.safeParse(formData.get("postId"));
  const parentRaw = formData.get("parentId");
  const parentId = parentRaw ? uuid.safeParse(parentRaw) : null;

  if (!postId.success || (parentId && !parentId.success)) return { error: "generic", body };
  if (body.length < 1 || body.length > 1000) return { error: "body_required", body };

  const { error } = await supabase.from("post_comments").insert({
    post_id: postId.data,
    company_id: company.id,
    parent_id: parentId?.success ? parentId.data : null,
    body,
  });
  if (error) return { error: mapError(error.message), body };

  revalidatePath(`/${locale}/home`);
  return { body: "" };
}

/** Interest and save are plain toggles posted from a form; `intent` says which way. */
async function toggle(table: "post_interests" | "post_saves", formData: FormData) {
  const { supabase, company, locale } = await getAppContext();
  const postId = uuid.safeParse(formData.get("postId"));
  if (!postId.success) return;
  if (formData.get("intent") === "remove") {
    await supabase.from(table).delete().eq("post_id", postId.data).eq("company_id", company.id);
  } else {
    await supabase.from(table).insert({ post_id: postId.data, company_id: company.id });
  }
  revalidatePath(`/${locale}/home`);
}

export async function toggleInterestAction(formData: FormData) {
  await toggle("post_interests", formData);
}

export async function toggleSaveAction(formData: FormData) {
  await toggle("post_saves", formData);
}

export async function deletePostAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return;
  const { data: row } = await supabase.from("posts").select("image_paths").eq("id", id.data).maybeSingle();
  const { error } = await supabase.from("posts").delete().eq("id", id.data); // RLS: only your own company's posts
  // Photos belong to this one post: remove the files too (best effort; a failure only leaves an unused file).
  const files = (row?.image_paths as string[] | null | undefined) ?? [];
  if (!error && files.length) await supabase.storage.from("product-images").remove(files).catch(() => undefined);
  revalidatePath(`/${locale}/home`);
}

export async function deleteCommentAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return;
  await supabase.from("post_comments").delete().eq("id", id.data); // RLS: commenter or post author
  revalidatePath(`/${locale}/home`);
}
