"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getIsAdmin } from "@/lib/admin";
import { getAppContext } from "@/lib/app-context";

const schema = z.object({ id: z.string().uuid(), resolved: z.enum(["1", "0"]) });

export async function resolveErrorAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  if (!(await getIsAdmin())) redirect(`/${locale}/home`);
  const parsed = schema.safeParse({ id: formData.get("id"), resolved: formData.get("resolved") });
  if (!parsed.success) redirect(`/${locale}/admin/errors?done=failed`);
  const { error } = await supabase.rpc("resolve_error", { p_id: parsed.data.id, p_resolved: parsed.data.resolved === "1" });
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/admin/errors?done=${error ? "failed" : parsed.data.resolved === "1" ? "resolved" : "reopened"}`);
}
