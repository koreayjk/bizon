"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { cancelDealAction, completeDealAction } from "@/app/[locale]/(app)/deals/actions";
import { Alert, Button } from "@/components/ui";

/** Completing or cancelling a deal cannot be undone, so each takes a second tap. */
export function DealActions({ dealId, canComplete }: { dealId: string; canComplete: boolean }) {
  const t = useTranslations("deals.finish");
  const te = useTranslations("errors");
  const [done, doneAction, donePending] = useActionState(completeDealAction, undefined);
  const [cancelled, cancelAction, cancelPending] = useActionState(cancelDealAction, undefined);
  const [mode, setMode] = useState<"complete" | "cancel" | null>(null);
  const error = done?.error ?? cancelled?.error;

  return (
    <section className="space-y-3" aria-label={t("title")}>
      {error && <Alert>{te(error as "generic")}</Alert>}
      {mode === null && (
        <div className="flex flex-wrap gap-2">
          {canComplete && (
            <Button type="button" onClick={() => setMode("complete")}>
              {t("complete")}
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={() => setMode("cancel")}>
            {t("cancel")}
          </Button>
        </div>
      )}
      {mode === "complete" && (
        <form action={doneAction} className="space-y-3 rounded-lg border border-line bg-brand-50 p-3">
          <input type="hidden" name="dealId" value={dealId} />
          <p className="text-sm text-ink">{t("completeConfirm")}</p>
          <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="share" defaultChecked className="h-5 w-5" />
            {t("share")}
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={donePending}>
              {t("completeYes")}
            </Button>
            <Button type="button" variant="secondary" disabled={donePending} onClick={() => setMode(null)}>
              {t("back")}
            </Button>
          </div>
        </form>
      )}
      {mode === "cancel" && (
        <form action={cancelAction} className="space-y-3 rounded-lg border border-line bg-brand-50 p-3">
          <input type="hidden" name="dealId" value={dealId} />
          <p className="text-sm text-ink">{t("cancelConfirm")}</p>
          <div className="flex gap-2">
            <Button type="submit" disabled={cancelPending}>
              {t("cancelYes")}
            </Button>
            <Button type="button" variant="secondary" disabled={cancelPending} onClick={() => setMode(null)}>
              {t("back")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
