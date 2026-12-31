"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { REPORT_REASONS, REPORT_TARGETS, reportError } from "@/lib/reports";

export type ReportState = { error?: string; done?: { blocked: boolean } } | undefined;

const schema = z.object({
  type: z.enum(REPORT_TARGETS),
  id: z.string().uuid(),
  reason: z.enum(REPORT_REASONS),
  note: z.string().trim().max(500, "invalid_note"),
});

export async function submitReportAction(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const { supabase, company, locale } = await getAppContext();
  const parsed = schema.safeParse({
    type: formData.get("type"),
    id: formData.get("id"),
    reason: formData.get("reason") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue?.path[0] === "reason" ? "reason_required" : issue?.message === "invalid_note" ? "invalid_note" : "generic" };
  }
  const r = parsed.data;

  const { data: reportId, error } = await supabase.rpc("submit_report", {
    p_type: r.type,
    p_target: r.id,
    p_reason: r.reason,
    p_note: r.note === "" ? null : r.note,
  });
  if (error) return { error: reportError(error.message) };

  // "Also block": the reporter can read their own report, which names the company behind the content.
  let blocked = false;
  if (formData.get("alsoBlock") === "on" && typeof reportId === "string") {
    const { data: report } = await supabase.from("reports").select("target_company_id").eq("id", reportId).maybeSingle();
    const target = report?.target_company_id as string | undefined;
    if (target && target !== company.id) {
      const { error: blockError } = await supabase.from("blocks").insert({ blocker_company_id: company.id, blocked_company_id: target });
      blocked = !blockError || blockError.code === "23505";
    }
  }
  revalidatePath(`/${locale}`, "layout");
  return { done: { blocked } };
}
