"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { submitQuoteAction } from "@/app/[locale]/(app)/deals/actions";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { CURRENCIES } from "@/lib/money";

export function QuoteForm({
  rfqId,
  currency,
  cost,
  balance,
}: {
  rfqId: string;
  currency: string;
  cost: number;
  balance: number;
}) {
  const t = useTranslations("deals.quote");
  const tm = useTranslations("market");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(submitQuoteAction, undefined);
  const [price, setPrice] = useState("");
  const [cur, setCur] = useState(currency);
  const [minQty, setMinQty] = useState("");
  const [lead, setLead] = useState("");
  const [terms, setTerms] = useState("");
  const enough = balance >= cost;

  return (
    <form action={action} className="space-y-4 rounded-xl border border-line bg-surface p-5 shadow-sm">
      <h2 className="font-semibold text-brand-900">{t("formTitle")}</h2>
      <input type="hidden" name="rfqId" value={rfqId} />
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}
      <Alert tone="info">{enough ? t("cost", { cost, balance }) : t("insufficient", { cost, balance })}</Alert>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t("price")} htmlFor="price">
          <Input id="price" name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} required />
        </Field>
        <Field label={t("currency")} htmlFor="currency">
          <Select id="currency" name="currency" value={cur} onChange={(e) => setCur(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("minQty")} optionalLabel={tm("optionalHint")} htmlFor="minQty">
          <Input id="minQty" name="minQty" inputMode="numeric" value={minQty} onChange={(e) => setMinQty(e.target.value)} />
        </Field>
        <Field label={t("leadTime")} optionalLabel={tm("optionalHint")} htmlFor="leadTime">
          <Input id="leadTime" name="leadTime" inputMode="numeric" value={lead} onChange={(e) => setLead(e.target.value)} />
        </Field>
      </div>
      <Field label={t("terms")} optionalLabel={tm("optionalHint")} hint={t("contactHint")} htmlFor="terms">
        <Textarea id="terms" name="terms" rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder={t("termsPlaceholder")} maxLength={3000} />
      </Field>
      <Button type="submit" disabled={pending || !enough} className="w-full">
        {t("send")}
      </Button>
    </form>
  );
}
