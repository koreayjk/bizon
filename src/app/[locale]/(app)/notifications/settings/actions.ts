"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAppContext } from "@/lib/app-context";

export type SettingsState = { saved?: boolean; error?: string } | undefined;

export async function savePreferencesAction(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, userId, locale } = await getAppContext();
  const { error } = await supabase.from("notification_preferences").upsert(
    {
      user_id: userId,
      email_enabled: formData.get("email") === "on",
      push_enabled: formData.get("push") === "on",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) return { error: "generic" };
  revalidatePath(`/${locale}/notifications/settings`);
  return { saved: true };
}

const subscription = z.object({
  endpoint: z.string().url().startsWith("https://").max(2000),
  p256dh: z.string().min(10).max(200),
  auth: z.string().min(10).max(100),
});

/** Remembers this browser for push. A browser that is already saved counts as saved. */
export async function savePushSubscriptionAction(input: { endpoint: string; p256dh: string; auth: string }): Promise<{ ok: boolean }> {
  const { supabase, userId } = await getAppContext();
  const parsed = subscription.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { error } = await supabase.from("push_subscriptions").insert({ user_id: userId, ...parsed.data });
  return { ok: !error || error.message.includes("duplicate key") };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<{ ok: boolean }> {
  const { supabase } = await getAppContext();
  if (typeof endpoint !== "string" || endpoint.length > 2000) return { ok: false };
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint); // RLS: own only
  return { ok: !error };
}

const deviceToken = z.string().regex(/^[0-9a-fA-F]{32,200}$/);

/** Remembers this phone (iPhone app) for push. A phone that was signed into another account moves to this one. */
export async function registerDeviceTokenAction(token: string): Promise<{ ok: boolean }> {
  const { supabase } = await getAppContext();
  const parsed = deviceToken.safeParse(token);
  if (!parsed.success) return { ok: false };
  const { error } = await supabase.rpc("register_device_token", { p_token: parsed.data, p_platform: "ios" });
  return { ok: !error };
}

export async function unregisterDeviceTokenAction(token: string): Promise<{ ok: boolean }> {
  const { supabase } = await getAppContext();
  const parsed = deviceToken.safeParse(token);
  if (!parsed.success) return { ok: false };
  const { error } = await supabase.rpc("unregister_device_token", { p_token: parsed.data });
  return { ok: !error };
}
