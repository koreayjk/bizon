"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";

const uuid = z.string().uuid();

export async function blockCompanyAction(formData: FormData) {
  const { supabase, company, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("companyId"));
  if (!id.success || id.data === company.id) redirect(`/${locale}/company/blocked`);

  const { error } = await supabase.from("blocks").insert({ blocker_company_id: company.id, blocked_company_id: id.data });
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/company/blocked?done=${!error || error.code === "23505" ? "blocked" : "failed"}`);
}

export async function unblockCompanyAction(formData: FormData) {
  const { supabase, company, locale } = await getAppContext();
  const id = uuid.safeParse(formData.get("companyId"));
  if (id.success) {
    await supabase.from("blocks").delete().eq("blocker_company_id", company.id).eq("blocked_company_id", id.data);
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/company/blocked?done=unblocked`);
}
