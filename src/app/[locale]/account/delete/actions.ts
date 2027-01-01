"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type DeleteAccountState = { error?: string } | undefined;

const ERRORS = ["account_has_active_deals", "not_authenticated"] as const;

/** Files that belong to a company that is about to disappear, collected before the rows are gone. */
async function collectFiles(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data: mine } = await supabase.from("company_members").select("company_id").eq("user_id", userId).maybeSingle();
  const companyId = mine?.company_id as string | undefined;
  if (!companyId) return null;
  const { count } = await supabase.from("company_members").select("user_id", { count: "exact", head: true }).eq("company_id", companyId).neq("user_id", userId);
  if ((count ?? 0) > 0) return null; // others stay, so the company's files stay

  const [{ data: company }, { data: products }, { data: posts }, { data: verifications }] = await Promise.all([
    supabase.from("companies").select("logo_path").eq("id", companyId).maybeSingle(),
    supabase.from("products").select("image_paths").eq("company_id", companyId),
    supabase.from("posts").select("image_paths").eq("company_id", companyId),
    supabase.from("verifications").select("document_paths").eq("company_id", companyId),
  ]);
  return {
    logos: company?.logo_path ? [company.logo_path as string] : [],
    images: [...(products ?? []), ...(posts ?? [])].flatMap((p) => (p.image_paths as string[]) ?? []),
    docs: (verifications ?? []).flatMap((v) => (v.document_paths as string[]) ?? []),
  };
}

/** Best effort: the account is already gone, so a failure here must not bring it back. */
async function removeFiles(files: NonNullable<Awaited<ReturnType<typeof collectFiles>>>) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return;
  const admin = createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const jobs: [string, string[]][] = [["company-logos", files.logos], ["product-images", files.images], ["verification-docs", files.docs]];
  for (const [bucket, paths] of jobs) {
    if (paths.length) await admin.storage.from(bucket).remove(paths).catch(() => undefined);
  }
}

export async function deleteAccountAction(_prev: DeleteAccountState, formData: FormData): Promise<DeleteAccountState> {
  if (formData.get("confirm") !== "on") return { error: "confirm_required" };
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${locale}/login`);

  const files = await collectFiles(supabase, auth.user.id);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: ERRORS.find((k) => error.message.includes(k)) ?? "generic" };

  if (files) await removeFiles(files);
  await supabase.auth.signOut().catch(() => undefined); // the session is already invalid
  redirect(`/${locale}?deleted=1`);
}
