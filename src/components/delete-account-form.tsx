"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { deleteAccountAction } from "@/app/[locale]/account/delete/actions";
import { Alert, Button, Card } from "@/components/ui";

export function DeleteAccountForm() {
  const t = useTranslations("account.delete");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(deleteAccountAction, undefined);
  return (
    <form action={action}>
      <Card className="space-y-4 border-red-200">
        {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
        <label className="flex min-h-11 items-start gap-3">
          <input type="checkbox" name="confirm" required className="mt-1 h-5 w-5" />
          <span className="text-ink">{t("confirm")}</span>
        </label>
        <Button type="submit" disabled={pending}>
          {t("submit")}
        </Button>
      </Card>
    </form>
  );
}
