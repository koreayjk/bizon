"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { submitReportAction } from "@/app/[locale]/(app)/report/actions";
import { Alert, Button, buttonClass, Card, Field, Textarea } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { REPORT_REASONS, type ReportTarget } from "@/lib/reports";

export function ReportForm({ type, id, ownerName }: { type: ReportTarget; id: string; ownerName: string | null }) {
  const t = useTranslations("report");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(submitReportAction, undefined);

  if (state?.done) {
    return (
      <Card className="space-y-3" role="status" data-report-done>
        <h2 className="text-lg font-semibold text-brand-900">{t("doneTitle")}</h2>
        <p className="text-ink">{t("doneBody")}</p>
        {state.done.blocked && <p className="text-ink">{t("doneBlocked")}</p>}
        <Link href="/home" className={buttonClass("secondary")}>
          {t("backHome")}
        </Link>
      </Card>
    );
  }

  return (
    <form action={action}>
      <Card className="space-y-4">
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="id" value={id} />
        {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
        <fieldset className="space-y-1">
          <legend className="mb-1 font-medium text-brand-900">{t("reasonLabel")}</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="reason" value={r} required className="h-5 w-5" />
              <span className="text-ink">{t(`reasons.${r}`)}</span>
            </label>
          ))}
        </fieldset>
        <Field label={t("note")} hint={t("noteHint")} optionalLabel={t("optional")} htmlFor="report-note">
          <Textarea id="report-note" name="note" rows={3} maxLength={500} />
        </Field>
        {ownerName && (
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" name="alsoBlock" className="mt-1 h-5 w-5" />
            <span className="text-ink">{t("alsoBlock", { name: ownerName })}</span>
          </label>
        )}
        <Button type="submit" disabled={pending}>
          {t("submit")}
        </Button>
      </Card>
    </form>
  );
}
