"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { submitReviewAction } from "@/app/[locale]/(app)/deals/actions";
import { Alert, Button, Field, Textarea } from "@/components/ui";

export function ReviewForm({ dealId, revieweeId, revieweeName }: { dealId: string; revieweeId: string; revieweeName: string }) {
  const t = useTranslations("deals.review");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(submitReviewAction, undefined);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="dealId" value={dealId} />
      <input type="hidden" name="revieweeId" value={revieweeId} />
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
      <fieldset className="space-y-2">
        <legend className="font-medium text-ink">{t("ratingLabel", { name: revieweeName })}</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-full border border-line bg-surface px-3 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-600 has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600"
            >
              <input type="radio" name="rating" value={n} defaultChecked={state?.rating === String(n)} className="sr-only" required />
              <span aria-hidden>★</span>
              <span>{n}</span>
              <span className="sr-only">{t("starsOf", { n })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t("comment")} hint={t("commentHint")} optionalLabel={t("optional")} htmlFor="review-comment">
        <Textarea id="review-comment" name="comment" rows={4} maxLength={2000} defaultValue={state?.comment ?? ""} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {t("submit")}
      </Button>
    </form>
  );
}
