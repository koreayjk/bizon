"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getIsAdmin } from "@/lib/admin";
import { getAppContext } from "@/lib/app-context";

const schema = z.object({ id: z.string().uuid(), decision: z.enum(["remove", "dismiss"]) });

export async function resolveReportAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  if (!(await getIsAdmin())) redirect(`/${locale}/home`);
  const parsed = schema.safeParse({ id: formData.get("id"), decision: formData.get("decision") });
  if (!parsed.success) redirect(`/${locale}/admin/reports?done=failed`);

  const { error } = await supabase.rpc("resolve_report", { p_report: parsed.data.id, p_action: parsed.data.decision });
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/admin/reports?done=${error ? "failed" : parsed.data.decision === "remove" ? "removed" : "dismissed"}`);
}
