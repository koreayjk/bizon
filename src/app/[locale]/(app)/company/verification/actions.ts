"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAppContext } from "@/lib/app-context";
import { applicationSchema } from "@/lib/verification";

export type ApplyState = { error?: string; note?: string } | undefined;

const KNOWN = [
  "documents_required", "too_many_documents", "invalid_document", "invalid_note", "invalid_level",
  "already_verified", "business_required", "already_pending", "not_authenticated", "company_required",
] as const;

export async function applyVerificationAction(_prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const { supabase, locale } = await getAppContext();
  const note = String(formData.get("note") ?? "");
  const parsed = applicationSchema.safeParse({
    level: formData.get("level"),
    documents: formData.getAll("doc").map(String),
    note,
  });
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "";
    return { error: (KNOWN as readonly string[]).includes(msg) ? msg : "generic", note };
  }
  const v = parsed.data;
  const { error } = await supabase.rpc("submit_verification", {
    p_level: v.level,
    p_document_paths: v.documents,
    p_note: v.note,
  });
  if (error) return { error: (KNOWN as readonly string[]).find((k) => error.message.includes(k)) ?? "generic", note };

  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/company/verification?sent=1`);
}
