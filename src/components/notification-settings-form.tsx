"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { savePreferencesAction } from "@/app/[locale]/(app)/notifications/settings/actions";
import { Alert, Button, Card } from "@/components/ui";

export function SettingsForm({ initial }: { initial: { email: boolean; push: boolean } }) {
  const t = useTranslations("notifications.settings");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(savePreferencesAction, undefined);
  return (
    <form action={action}>
      <Card className="space-y-3">
        {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
        {state?.saved && <Alert tone="info">{t("saved")}</Alert>}
        <label className="flex min-h-11 items-start gap-3">
          <input type="checkbox" name="email" defaultChecked={initial.email} className="mt-1 h-5 w-5" />
          <span>
            <span className="block font-medium text-ink">{t("email")}</span>
            <span className="block text-sm text-muted">{t("emailHint")}</span>
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3">
          <input type="checkbox" name="push" defaultChecked={initial.push} className="mt-1 h-5 w-5" />
          <span>
            <span className="block font-medium text-ink">{t("push")}</span>
            <span className="block text-sm text-muted">{t("pushHint")}</span>
          </span>
        </label>
        <Button type="submit" disabled={pending}>
          {t("save")}
        </Button>
      </Card>
    </form>
  );
}
