import { cache } from "react";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type MyCompany = {
  id: string;
  name: string;
  country_code: string;
  size_tier: "scout" | "ranger" | "captain" | "titan";
  verification_level: "unverified" | "business_verified" | "advanced_verified";
  join_cohort: "founding" | "pioneer" | "regular";
};

/**
 * The signed-in user's company. Redirects to login (no session) or onboarding (no company yet),
 * so every page inside the (app) group can rely on both existing.
 */
export const getAppContext = cache(async () => {
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/home`)}`);

  const { data: membership } = await supabase
    .from("company_members")
    .select("company:companies!company_id(id, name, country_code, size_tier, verification_level, join_cohort)")
    .maybeSingle();
  const company = membership?.company as MyCompany | undefined;
  if (!company) redirect(`/${locale}/onboarding`);

  return { supabase, userId: auth.user.id, company, locale };
});
