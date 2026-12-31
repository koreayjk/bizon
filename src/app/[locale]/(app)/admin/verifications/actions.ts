"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getIsAdmin } from "@/lib/admin";
import { getAppContext } from "@/lib/app-context";

export type ReviewState = { error?: string } | undefined;

const schema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z
    .string()
    .trim()
    .max(2000, "invalid_note")
    .transform((v) => (v === "" ? null : v)),
});

export async function reviewVerificationAction(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const { supabase, locale } = await getAppContext();
  if (!(await getIsAdmin())) return { error: "not_allowed" };

  const parsed = schema.safeParse({ id: formData.get("id"), decision: formData.get("decision"), note: formData.get("note") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message === "invalid_note" ? "invalid_note" : "generic" };
  const v = parsed.data;
  // The applicant has to be told why, so a rejection needs a note.
  if (v.decision === "reject" && !v.note) return { error: "note_required" };

  const { error } = await supabase.rpc("review_verification", {
    p_verification_id: v.id,
    p_approve: v.decision === "approve",
    p_note: v.note,
  });
  if (error) {
    if (error.message.includes("verification_not_pending")) return { error: "verification_not_pending" };
    if (error.message.includes("not_allowed")) return { error: "not_allowed" };
    return { error: "generic" };
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/admin/verifications?done=${v.decision === "approve" ? "approved" : "rejected"}`);
}
