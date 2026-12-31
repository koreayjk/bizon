"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { notificationHref, type NotificationRow } from "@/lib/notifications";

/** Marks one notification read and goes where it points. */
export async function openNotificationAction(formData: FormData) {
  const { supabase, locale } = await getAppContext();
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) redirect(`/${locale}/notifications`);

  const { data } = await supabase.from("notifications").select("id, type, payload, read_at, created_at").eq("id", id.data).maybeSingle(); // RLS: own only
  if (data) {
    const n = data as unknown as NotificationRow;
    if (!n.read_at) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id);
    const href = notificationHref(n);
    revalidatePath(`/${locale}/notifications`);
    redirect(`/${locale}${href ?? "/notifications"}`);
  }
  redirect(`/${locale}/notifications`);
}

export async function markAllReadAction() {
  const { supabase, locale } = await getAppContext();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath(`/${locale}`, "layout");
}
