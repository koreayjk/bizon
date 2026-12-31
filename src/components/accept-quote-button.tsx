"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { acceptQuoteAction } from "@/app/[locale]/(app)/deals/actions";
import { Alert, Button } from "@/components/ui";

/** Accepting is final (other quotes are declined, contacts are shared), so it takes a second tap. */
export function AcceptQuoteButton({ quoteId }: { quoteId: string }) {
  const t = useTranslations("deals.quote");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(acceptQuoteAction, undefined);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button type="button" onClick={() => setConfirming(true)}>
        {t("accept")}
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-lg border border-line bg-brand-50 p-3">
      <input type="hidden" name="quoteId" value={quoteId} />
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
      <p className="text-sm text-ink">{t("acceptConfirm")}</p>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {t("acceptYes")}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
