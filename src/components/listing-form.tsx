"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { saveListingAction } from "@/app/[locale]/(app)/market/actions";
import { ImageUploader } from "@/components/image-uploader";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import type { CategoryGroup } from "@/lib/categories";
import { LISTING_KINDS, MAX_IMAGES, MAX_TIERS, type ListingKind } from "@/lib/listing";
import { CURRENCIES } from "@/lib/money";

export type ListingInitial = {
  id?: string;
  kind: ListingKind;
  title: string;
  description: string;
  categoryId: string;
  currency: string;
  tiers: { qty: string; price: string }[];
  minOrderQty: string;
  priceNote: string;
  images: string[];
  status: "draft" | "published";
};

export function ListingForm({
  companyId,
  groups,
  initial,
}: {
  companyId: string;
  groups: CategoryGroup[];
  initial: ListingInitial;
}) {
  const t = useTranslations("market.form");
  const tm = useTranslations("market");
  const te = useTranslations("errors");
  const [state, action, pending] = useActionState(saveListingAction, undefined);

  const [kind, setKind] = useState(initial.kind);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [currency, setCurrency] = useState(initial.currency);
  const [tiers, setTiers] = useState(
    Array.from({ length: MAX_TIERS }, (_, i) => initial.tiers[i] ?? { qty: "", price: "" }),
  );
  const [moq, setMoq] = useState(initial.minOrderQty);
  const [note, setNote] = useState(initial.priceNote);
  const [images, setImages] = useState(initial.images);
  const [status, setStatus] = useState(initial.status);

  const setTier = (i: number, patch: Partial<{ qty: string; price: string }>) =>
    setTiers((all) => all.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  return (
    <form action={action} className="space-y-6">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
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

      <Field label={t("title")} htmlFor="title">
        <Input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("titlePlaceholder")} maxLength={160} required />
      </Field>

      <Field label={t("category")} htmlFor="categoryId">
        <Select id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
          <option value="" disabled>
            {t("categoryPlaceholder")}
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

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-ink">{t("prices")}</legend>
        <p className="text-sm text-muted">{t("pricesHint")}</p>
        <Field label={t("currency")} htmlFor="currency">
          <Select id="currency" name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        {tiers.map((row, i) => (
          <div key={i} className="grid grid-cols-2 gap-3">
            <Input name="tierQty" inputMode="numeric" value={row.qty} onChange={(e) => setTier(i, { qty: e.target.value })} placeholder={t("tierQty")} aria-label={`${t("tierQty")} ${i + 1}`} />
            <Input name="tierPrice" inputMode="decimal" value={row.price} onChange={(e) => setTier(i, { price: e.target.value })} placeholder={t("tierPrice")} aria-label={`${t("tierPrice")} ${i + 1}`} />
          </div>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("moq")} htmlFor="minOrderQty">
          <Input id="minOrderQty" name="minOrderQty" inputMode="numeric" value={moq} onChange={(e) => setMoq(e.target.value)} required />
        </Field>
        <Field label={t("priceNote")} optionalLabel={tm("optionalHint")} hint={t("priceNoteHint")} htmlFor="priceNote">
          <Input id="priceNote" name="priceNote" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </Field>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">{t("images")}</p>
        <p className="text-sm text-muted">{t("imagesHint", { max: MAX_IMAGES })}</p>
        <ImageUploader companyId={companyId} paths={images} onChange={setImages} />
      </div>

      <Field label={t("status")} htmlFor="status">
        <Select id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value as "draft" | "published")}>
          <option value="draft">{t("saveDraft")}</option>
          <option value="published">{t("savePublish")}</option>
        </Select>
      </Field>

      <Button type="submit" disabled={pending} className="w-full">
        {t("save")}
      </Button>
    </form>
  );
}
