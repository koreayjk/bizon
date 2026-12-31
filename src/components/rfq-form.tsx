"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { createRfqAction } from "@/app/[locale]/(app)/deals/actions";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import type { CategoryGroup } from "@/lib/categories";
import { LISTING_KINDS, type ListingKind } from "@/lib/listing";
import { CURRENCIES } from "@/lib/money";
import { RFQ_VALID_DAYS } from "@/lib/rfq";

export type RfqInitial = {
  productId: string;
  productTitle: string;
  kind: ListingKind;
  title: string;
  categoryId: string;
  currency: string;
  quantity: string;
};

export function RfqForm({
  groups,
  countries,
  initial,
  homeCountry,
}: {
  groups: CategoryGroup[];
  countries: { code: string; name: string }[];
  initial: RfqInitial;
  homeCountry: string;
}) {
  const t = useTranslations("deals.form");
  const tm = useTranslations("market");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(createRfqAction, undefined);

  const [kind, setKind] = useState(initial.kind);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [quantity, setQuantity] = useState(initial.quantity);
  const [unit, setUnit] = useState("");
  const [currency, setCurrency] = useState(initial.currency);
  const [target, setTarget] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [country, setCountry] = useState(homeCountry);
  const [city, setCity] = useState("");
  const [days, setDays] = useState("14");

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="productId" value={initial.productId} />
      {initial.productId && <p className="text-sm text-muted">{t("regarding", { title: initial.productTitle })}</p>}
      {state?.error && <Alert>{te(state.error as "generic")}</Alert>}

      <Field label={t("kind")} htmlFor="kind">
        <Select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as ListingKind)}>
          {LISTING_KINDS.map((k) => (
            <option key={k} value={k}>
              {tm(`kinds.${k}`)}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t("name")} htmlFor="title">
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("namePlaceholder")} maxLength={160} required />
      </Field>

      <Field label={t("category")} htmlFor="categoryId">
        <Select id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
          <option value="" disabled>
            {tm("form.categoryPlaceholder")}
          </option>
          {groups.map((g) => (
            <optgroup key={g.id} label={g.name}>
              {g.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </Field>

      <Field label={t("description")} optionalLabel={tm("optionalHint")} hint={t("contactHint")} htmlFor="description">
        <Textarea id="description" name="description" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("descriptionPlaceholder")} maxLength={5000} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === "product" ? t("quantity") : t("quantityOptional")} htmlFor="quantity">
          <Input id="quantity" name="quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} required={kind === "product"} />
        </Field>
        <Field label={t("unit")} optionalLabel={tm("optionalHint")} htmlFor="unit">
          <Input id="unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t("unitPlaceholder")} maxLength={30} />
        </Field>
        <Field label={t("currency")} htmlFor="currency">
          <Select id="currency" name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("target")} optionalLabel={tm("optionalHint")} htmlFor="targetPrice">
          <Input id="targetPrice" name="targetPrice" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
      </div>
      <p className="-mt-3 text-sm text-muted">{t("targetHint")}</p>

      <Field label={t("neededBy")} optionalLabel={tm("optionalHint")} htmlFor="neededBy">
        <Input id="neededBy" name="neededBy" type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t("country")} optionalLabel={tm("optionalHint")} htmlFor="country">
          <Select id="country" name="country" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">{t("countryPlaceholder")}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("city")} optionalLabel={tm("optionalHint")} htmlFor="city">
          <Input id="city" name="city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={120} />
        </Field>
      </div>

      <Field label={t("valid")} htmlFor="validDays">
        <Select id="validDays" name="validDays" value={days} onChange={(e) => setDays(e.target.value)}>
          {RFQ_VALID_DAYS.map((n) => (
            <option key={n} value={n}>
              {t("days", { n })}
            </option>
          ))}
        </Select>
      </Field>

      <Button type="submit" disabled={pending} className="w-full">
        {t("send")}
      </Button>
    </form>
  );
}
