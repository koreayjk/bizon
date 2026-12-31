"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { DEAL_DURATIONS, isPostKind, type DealDuration } from "@/lib/feed";

export type FormState = { error?: string; body?: string } | undefined;

const uuid = z.string().uuid();

/** Database exception -> `errors.*` translation key. */
function mapError(message: string | undefined) {
  return message?.includes("contact_info_not_allowed") ? "contact_info_not_allowed" : "generic";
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

  const { error } = await supabase
    .from("posts")
    .insert({ company_id: company.id, kind, body, expires_at: expiresAt, deal_id: dealId });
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
  await supabase.from("posts").delete().eq("id", id.data); // RLS: only your own company's posts
  revalidatePath(`/${locale}/home`);
}

export async function deleteCommentAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return;
  await supabase.from("post_comments").delete().eq("id", id.data); // RLS: commenter or post author
  revalidatePath(`/${locale}/home`);
}
