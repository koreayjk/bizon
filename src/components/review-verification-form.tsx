"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { reviewVerificationAction } from "@/app/[locale]/(app)/admin/verifications/actions";
import { Alert, Button, Field, Textarea } from "@/components/ui";

export function ReviewVerificationForm({ id, levelLabel }: { id: string; levelLabel: string }) {
  const t = useTranslations("admin.verifications");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(reviewVerificationAction, undefined);

  return (
    <form action={action} className="space-y-3 border-t border-line pt-3">
      <input type="hidden" name="id" value={id} />
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
      <Field label={t("note")} hint={t("noteHint")} optionalLabel={t("optional")} htmlFor={`note-${id}`}>
        <Textarea id={`note-${id}`} name="note" rows={3} maxLength={2000} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approve" disabled={pending} aria-label={t("approveAria", { level: levelLabel })}>
          {t("approve")}
        </Button>
        <Button type="submit" name="decision" value="reject" variant="secondary" disabled={pending}>
          {t("reject")}
        </Button>
      </div>
    </form>
  );
}
