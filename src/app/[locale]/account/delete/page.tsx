import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { Alert } from "@/components/ui";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export default async function DeleteAccountPage() {
  const locale = await getLocale();
  const t = await getTranslations("account.delete");
  if (!getSupabaseEnv()) {
    const ta = await getTranslations("auth");
    return <Alert tone="info">{ta("notConfigured")}</Alert>;
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/account/delete`)}`);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <p className="text-muted">{t("intro")}</p>
      <section className="space-y-2">
        <h2 className="font-semibold text-brand-900">{t("removedTitle")}</h2>
        <ul className="list-disc space-y-1 pl-5 text-ink">
          <li>{t("removed1")}</li>
          <li>{t("removed2")}</li>
          <li>{t("removed3")}</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold text-brand-900">{t("keptTitle")}</h2>
        <ul className="list-disc space-y-1 pl-5 text-ink">
          <li>{t("kept1")}</li>
          <li>{t("kept2")}</li>
        </ul>
      </section>
      <Alert tone="info">{t("activeDeals")}</Alert>
      <DeleteAccountForm />
    </div>
  );
}
