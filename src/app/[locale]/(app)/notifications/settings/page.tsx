import { getTranslations } from "next-intl/server";
import { PushSetup } from "@/components/push-setup";
import { SettingsForm } from "@/components/notification-settings-form";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAppContext } from "@/lib/app-context";

export default async function NotificationSettingsPage() {
  const t = await getTranslations("notifications.settings");
  const { supabase, userId } = await getAppContext();
  const { data } = await supabase
    .from("notification_preferences")
    .select("email_enabled, push_enabled")
    .eq("user_id", userId)
    .maybeSingle();
  const prefs = { email: data?.email_enabled ?? true, push: data?.push_enabled ?? true };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/notifications" className="inline-flex min-h-11 items-center text-brand-600 underline">
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-brand-900">{t("title")}</h1>
      <p className="text-muted">{t("intro")}</p>
      <SettingsForm initial={prefs} />
      <Card className="space-y-2">
        <h2 className="font-semibold text-brand-900">{t("deviceTitle")}</h2>
        <PushSetup vapidPublicKey={process.env.VAPID_PUBLIC_KEY?.trim() || null} />
      </Card>
    </div>
  );
}
